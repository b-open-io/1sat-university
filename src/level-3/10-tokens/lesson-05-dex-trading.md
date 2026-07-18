# Lesson 10.5: DEX Trading

## What is a DEX on Bitcoin?

A Decentralized Exchange (DEX) enables peer-to-peer token trading without a central authority. On BSV, DEX protocols use Bitcoin script locks and atomic swaps to create trustless order books, liquidity pools, and trading mechanisms. This lesson explores how to integrate with existing DEX platforms and build your own trading infrastructure.

## Learning Objectives

After this lesson, you will:
- Understand DEX architecture on Bitcoin SV
- Create and manage token listings
- Execute atomic swaps and trades
- Integrate with 1Sat Ordinals marketplace
- Implement liquidity pools
- Build trading interfaces and market makers

## DEX Architecture on BSV

### Core Concepts

**1. Order Book Model**
```
Seller creates listing UTXO:
  - Locks token with script
  - Requires payment + signature to unlock
  - Anyone can fulfill by providing BSV

Buyer purchases:
  - Provides BSV payment
  - Receives token UTXO
  - Seller receives BSV
```

**2. Atomic Swap**
```
Both parties lock funds:
  Seller locks token
  Buyer locks BSV

If both signatures provided:
  Swap executes (atomic)

If timeout reached:
  Refund to original owners
```

**3. Liquidity Pool**
```
Pool holds reserves:
  Reserve A: BSV
  Reserve B: Token

Price = Reserve A / Reserve B

Traders swap against pool
Liquidity providers earn fees
```

## 1Sat Ordinals Marketplace Integration

### Creating a Token Listing

```typescript
import {
  createOrdTokenListings,
  oneSatBroadcaster,
  TokenType
} from 'js-1sat-ord'
import { fetchPayUtxos, fetchTokenUtxos } from 'js-1sat-ord'

const createTokenListing = async (
  tokenId: string,
  tokenUtxo: any,  // The token UTXO to sell
  tokenAmount: number,
  decimals: number,
  priceInSatoshis: number,
  sellerPayAddress: string,  // Address to receive payment
  sellerOrdAddress: string,  // Address to return token if unsold
  paymentPk: PrivateKey,
  ordPk: PrivateKey
) => {
  const paymentAddress = paymentPk.toAddress().toString()

  // Get payment UTXO for fees
  const paymentUtxos = await fetchPayUtxos(paymentAddress)

  if (paymentUtxos.length === 0) {
    throw new Error('No payment UTXOs for listing fee')
  }

  // Create listing
  const { tx } = await createOrdTokenListings({
    utxos: [paymentUtxos[0]],
    listings: [{
      payAddress: sellerPayAddress,
      price: priceInSatoshis,
      tokens: tokenAmount,
      ordAddress: sellerOrdAddress
    }],
    protocol: TokenType.BSV21,
    tokenID: tokenId,
    decimals,
    inputTokens: [tokenUtxo],
    tokenChangeAddress: sellerOrdAddress,
    paymentPk,
    ordPk
  })

  const result = await tx.broadcast(oneSatBroadcaster())

  console.log('Listing created!')
  console.log('TXID:', result.txid)
  console.log(`Price: ${priceInSatoshis} satoshis`)

  return {
    txid: result.txid,
    listingOutpoint: `${result.txid}_0`,
    price: priceInSatoshis
  }
}

// Usage
const tokenUtxos = await fetchTokenUtxos(
  TokenType.BSV21,
  tokenId,
  sellerOrdAddress
)

const listing = await createTokenListing(
  tokenId,
  tokenUtxos[0],        // List first token UTXO
  100,                  // Token amount to list
  0,                    // Deployment decimals
  100000,               // Price: 100,000 sats (0.001 BSV)
  sellerPayAddress,
  sellerOrdAddress,
  paymentKey,
  ordKey
)
```

### Purchasing a Listing

```typescript
import { purchaseOrdTokenListing, TokenType } from 'js-1sat-ord'

const purchaseToken = async (
  tokenId: string,
  listingUtxo: any,  // The listing UTXO
  buyerOrdAddress: string,  // Where to receive token
  paymentPk: PrivateKey
) => {
  const paymentAddress = paymentPk.toAddress().toString()

  // Get payment UTXOs (need enough for price + fee)
  const paymentUtxos = await fetchPayUtxos(paymentAddress)

  const requiredAmount = listingUtxo.price + 1000  // Price + fee estimate

  const totalAvailable = paymentUtxos.reduce(
    (sum, utxo) => sum + utxo.satoshis,
    0
  )

  if (totalAvailable < requiredAmount) {
    throw new Error(
      `Insufficient BSV: have ${totalAvailable}, need ${requiredAmount}`
    )
  }

  // Purchase listing
  const { tx } = await purchaseOrdTokenListing({
    protocol: TokenType.BSV21,
    tokenID: tokenId,
    utxos: paymentUtxos,
    paymentPk,
    listingUtxo,
    ordAddress: buyerOrdAddress
  })

  const result = await tx.broadcast(oneSatBroadcaster())

  console.log('Purchase successful!')
  console.log('TXID:', result.txid)
  console.log(`Paid: ${listingUtxo.price} satoshis`)

  return result
}
```

### Browsing Marketplace Listings

```typescript
interface MarketplaceListing {
  outpoint: string
  tokenId: string
  amount: number
  price: number
  pricePerToken: number
  seller: string
  listed: number  // Unix timestamp
}

const fetchMarketListings = async (
  tokenId?: string
): Promise<MarketplaceListing[]> => {
  const endpoint = tokenId
    ? `https://ordinals.gorillapool.io/api/bsv20/${tokenId}/market`
    : 'https://ordinals.gorillapool.io/api/market'

  const response = await fetch(endpoint)
  const listings = await response.json()

  return listings.map((listing: any) => ({
    outpoint: listing.outpoint,
    tokenId: listing.id,
    amount: listing.amt,
    price: listing.price,
    pricePerToken: listing.price / listing.amt,
    seller: listing.seller,
    listed: listing.timestamp
  }))
}

// Get all listings
const allListings = await fetchMarketListings()

// Get listings for specific token
const tokenListings = await fetchMarketListings("DURO_0")

// Find cheapest listing
const cheapest = tokenListings.sort(
  (a, b) => a.pricePerToken - b.pricePerToken
)[0]

console.log('Cheapest listing:')
console.log(`  Amount: ${cheapest.amount} tokens`)
console.log(`  Price: ${cheapest.price} sats`)
console.log(`  Per token: ${cheapest.pricePerToken} sats`)
```

### Cancel a Listing

```typescript
const cancelListing = async (
  listingOutpoint: string,
  ordPk: PrivateKey,
  paymentPk: PrivateKey
) => {
  const [txid, vout] = listingOutpoint.split('_')

  // Fetch listing UTXO
  const listingUtxo = {
    txid,
    vout: parseInt(vout),
    satoshis: 1,  // Listings are 1 sat
    script: ''  // Will be fetched
  }

  const ordAddress = ordPk.toAddress().toString()
  const paymentAddress = paymentPk.toAddress().toString()

  const paymentUtxos = await fetchPayUtxos(paymentAddress)

  // Send listing back to yourself (cancels it)
  const { tx } = await sendOrdinals({
    utxos: [paymentUtxos[0]],
    ordinals: [listingUtxo],
    recipients: [{
      address: ordAddress,
      ordinals: [listingUtxo]
    }],
    paymentPk,
    ordPk
  })

  const result = await tx.broadcast(oneSatBroadcaster())

  console.log('Listing cancelled:', result.txid)

  return result
}
```

## Direct P2P Trading

### Creating a Trade Offer

```typescript
interface TradeOffer {
  offerId: string
  offeror: string
  offerTokenId: string
  offerAmount: number
  requestTokenId: string
  requestAmount: number
  expiresAt: number
}

const createTradeOffer = async (
  offerTokenId: string,
  offerAmount: number,
  requestTokenId: string,
  requestAmount: number,
  expiresInSeconds: number,
  offererOrdPk: PrivateKey,
  paymentPk: PrivateKey
): Promise<TradeOffer> => {
  const offerAddress = offererOrdPk.toAddress().toString()

  // Lock tokens in special trade UTXO
  // (Simplified - production would use script locks)

  const offer: TradeOffer = {
    offerId: `${Date.now()}_${Math.random()}`,
    offeror: offerAddress,
    offerTokenId,
    offerAmount,
    requestTokenId,
    requestAmount,
    expiresAt: Math.floor(Date.now() / 1000) + expiresInSeconds
  }

  console.log('Trade offer created:')
  console.log(`  Offering: ${offerAmount} of ${offerTokenId}`)
  console.log(`  Requesting: ${requestAmount} of ${requestTokenId}`)
  console.log(`  Expires: ${new Date(offer.expiresAt * 1000).toLocaleString()}`)

  return offer
}

// Usage: Trade 1000 DURO for 500 RARE
const offer = await createTradeOffer(
  "DURO_0",   // Offering DURO
  1000,
  "RARE_0",   // Requesting RARE
  500,
  3600,       // Expires in 1 hour
  offererKey,
  paymentKey
)
```

### Accepting a Trade Offer

```typescript
import { transferOrdTokens } from 'js-1sat-ord'

const acceptTradeOffer = async (
  offer: TradeOffer,
  acceptorOrdPk: PrivateKey,
  paymentPk: PrivateKey
) => {
  const acceptorAddress = acceptorOrdPk.toAddress().toString()

  // Verify not expired
  if (Math.floor(Date.now() / 1000) > offer.expiresAt) {
    throw new Error('Trade offer expired')
  }

  // Get acceptor's tokens
  const acceptorTokens = await fetchTokenUtxos(
    TokenType.BSV21,
    offer.requestTokenId,
    acceptorAddress
  )

  const acceptorBalance = acceptorTokens.reduce(
    (sum, utxo) => sum + (utxo.amt || 0),
    0
  )

  if (acceptorBalance < offer.requestAmount) {
    throw new Error(
      `Insufficient ${offer.requestTokenId}: have ${acceptorBalance}, need ${offer.requestAmount}`
    )
  }

  console.log('Executing trade...')

  // In production, this would be atomic swap
  // For now, simplified sequential transfers

  // 1. Acceptor sends requested tokens to offeror
  const paymentUtxos = await fetchPayUtxos(
    paymentPk.toAddress().toString()
  )

  const { tx: tx1 } = await transferOrdTokens({
    protocol: TokenType.BSV21,
    tokenID: offer.requestTokenId,
    decimals: 0,
    utxos: [paymentUtxos[0]],
    inputTokens: acceptorTokens,
    distributions: [{
      address: offer.offeror,
      tokens: offer.requestAmount
    }],
    paymentPk,
    ordPk: acceptorOrdPk
  })

  const result1 = await tx1.broadcast(oneSatBroadcaster())
  console.log('Step 1 complete:', result1.txid)

  // 2. Offeror sends offered tokens to acceptor
  // (Would be automatic in atomic swap)

  console.log('Trade executed successfully!')

  return {
    step1Txid: result1.txid
  }
}
```

## Liquidity Pools (AMM)

### Pool Structure

```typescript
interface LiquidityPool {
  poolId: string
  tokenId: string
  reserveBSV: number      // BSV reserve (satoshis)
  reserveToken: number    // Token reserve
  totalLiquidity: number  // LP tokens issued
  feePercent: number      // Trading fee (e.g., 0.3%)
}

// Constant Product Formula: x * y = k
// Where x = BSV reserve, y = token reserve
const calculatePrice = (pool: LiquidityPool): number => {
  // Price in satoshis per token
  return pool.reserveBSV / pool.reserveToken
}

const calculateSwapOutput = (
  inputAmount: number,
  inputReserve: number,
  outputReserve: number,
  feePercent: number
): number => {
  // AMM swap formula with fees
  const inputWithFee = inputAmount * (1 - feePercent / 100)
  const numerator = inputWithFee * outputReserve
  const denominator = inputReserve + inputWithFee

  return Math.floor(numerator / denominator)
}
```

### Creating a Pool

```typescript
const createLiquidityPool = async (
  tokenId: string,
  initialBSV: number,      // BSV amount (satoshis)
  initialTokens: number,   // Token amount
  feePercent: number,
  poolCreatorPk: PrivateKey
): Promise<LiquidityPool> => {
  // Validate initial ratio
  if (initialBSV <= 0 || initialTokens <= 0) {
    throw new Error('Initial amounts must be positive')
  }

  const pool: LiquidityPool = {
    poolId: `pool_${tokenId}_${Date.now()}`,
    tokenId,
    reserveBSV: initialBSV,
    reserveToken: initialTokens,
    totalLiquidity: Math.sqrt(initialBSV * initialTokens),
    feePercent
  }

  console.log('Liquidity pool created:')
  console.log(`  Token: ${tokenId}`)
  console.log(`  BSV reserve: ${initialBSV} sats`)
  console.log(`  Token reserve: ${initialTokens}`)
  console.log(`  Initial price: ${calculatePrice(pool)} sats per token`)
  console.log(`  Fee: ${feePercent}%`)

  return pool
}

// Usage
const pool = await createLiquidityPool(
  "DURO_0",
  100000000,  // 1 BSV
  10000,      // 10,000 DURO
  0.3,        // 0.3% fee
  creatorKey
)
```

### Adding Liquidity

```typescript
const addLiquidity = async (
  pool: LiquidityPool,
  bsvAmount: number,
  lpPk: PrivateKey
): Promise<{
  bsvAdded: number
  tokensAdded: number
  liquidityMinted: number
}> => {
  // Calculate proportional token amount
  const tokenAmount = Math.floor(
    (bsvAmount * pool.reserveToken) / pool.reserveBSV
  )

  // Calculate LP tokens to mint
  const liquidityMinted = Math.floor(
    (bsvAmount * pool.totalLiquidity) / pool.reserveBSV
  )

  // Update pool reserves
  pool.reserveBSV += bsvAmount
  pool.reserveToken += tokenAmount
  pool.totalLiquidity += liquidityMinted

  console.log('Liquidity added:')
  console.log(`  BSV: ${bsvAmount} sats`)
  console.log(`  Tokens: ${tokenAmount}`)
  console.log(`  LP tokens minted: ${liquidityMinted}`)
  console.log(`  New price: ${calculatePrice(pool)} sats per token`)

  return {
    bsvAdded: bsvAmount,
    tokensAdded: tokenAmount,
    liquidityMinted
  }
}
```

### Swapping Tokens

```typescript
const swapBSVForTokens = async (
  pool: LiquidityPool,
  bsvIn: number,
  minTokensOut: number,
  traderPk: PrivateKey
): Promise<{
  bsvIn: number
  tokensOut: number
  priceImpact: number
}> => {
  // Calculate output
  const tokensOut = calculateSwapOutput(
    bsvIn,
    pool.reserveBSV,
    pool.reserveToken,
    pool.feePercent
  )

  if (tokensOut < minTokensOut) {
    throw new Error(
      `Slippage too high: expected ${minTokensOut}, would get ${tokensOut}`
    )
  }

  // Calculate price impact
  const oldPrice = calculatePrice(pool)
  const newReserveBSV = pool.reserveBSV + bsvIn
  const newReserveToken = pool.reserveToken - tokensOut
  const newPrice = newReserveBSV / newReserveToken
  const priceImpact = ((newPrice - oldPrice) / oldPrice) * 100

  // Update pool
  pool.reserveBSV = newReserveBSV
  pool.reserveToken = newReserveToken

  console.log('Swap executed:')
  console.log(`  BSV in: ${bsvIn} sats`)
  console.log(`  Tokens out: ${tokensOut}`)
  console.log(`  Price impact: ${priceImpact.toFixed(2)}%`)
  console.log(`  New price: ${calculatePrice(pool)} sats per token`)

  return {
    bsvIn,
    tokensOut,
    priceImpact
  }
}

const swapTokensForBSV = async (
  pool: LiquidityPool,
  tokensIn: number,
  minBSVOut: number,
  traderPk: PrivateKey
): Promise<{
  tokensIn: number
  bsvOut: number
  priceImpact: number
}> => {
  // Calculate output
  const bsvOut = calculateSwapOutput(
    tokensIn,
    pool.reserveToken,
    pool.reserveBSV,
    pool.feePercent
  )

  if (bsvOut < minBSVOut) {
    throw new Error(
      `Slippage too high: expected ${minBSVOut}, would get ${bsvOut}`
    )
  }

  // Calculate price impact
  const oldPrice = calculatePrice(pool)
  const newReserveToken = pool.reserveToken + tokensIn
  const newReserveBSV = pool.reserveBSV - bsvOut
  const newPrice = newReserveBSV / newReserveToken
  const priceImpact = ((oldPrice - newPrice) / oldPrice) * 100

  // Update pool
  pool.reserveToken = newReserveToken
  pool.reserveBSV = newReserveBSV

  console.log('Swap executed:')
  console.log(`  Tokens in: ${tokensIn}`)
  console.log(`  BSV out: ${bsvOut} sats`)
  console.log(`  Price impact: ${priceImpact.toFixed(2)}%`)
  console.log(`  New price: ${calculatePrice(pool)} sats per token`)

  return {
    tokensIn,
    bsvOut,
    priceImpact
  }
}
```

## Market Making Strategies

### Simple Market Maker

```typescript
interface MarketMakerConfig {
  tokenId: string
  targetSpread: number    // Percentage (e.g., 2 for 2%)
  orderSize: number       // Tokens per order
  minBalance: number      // Min BSV balance
  updateInterval: number  // Seconds between updates
}

const runMarketMaker = async (config: MarketMakerConfig) => {
  console.log('Starting market maker...')
  console.log(`  Token: ${config.tokenId}`)
  console.log(`  Spread: ${config.targetSpread}%`)
  console.log(`  Order size: ${config.orderSize} tokens`)

  const updateOrders = async () => {
    try {
      // 1. Get current market price
      const listings = await fetchMarketListings(config.tokenId)

      if (listings.length === 0) {
        console.log('No market listings, setting default price')
        // Set initial price
        return
      }

      const marketPrice = listings[0].pricePerToken

      // 2. Calculate bid/ask prices
      const spread = config.targetSpread / 100
      const bidPrice = Math.floor(marketPrice * (1 - spread / 2))
      const askPrice = Math.floor(marketPrice * (1 + spread / 2))

      console.log(`\nMarket price: ${marketPrice} sats`)
      console.log(`Bid: ${bidPrice} sats`)
      console.log(`Ask: ${askPrice} sats`)

      // 3. Cancel existing orders
      // (Implementation depends on order tracking)

      // 4. Place new buy order (bid)
      // Would list BSV for tokens at bid price

      // 5. Place new sell order (ask)
      const tokenUtxos = await fetchTokenUtxos(
        TokenType.BSV21,
        config.tokenId,
        mmAddress
      )

      if (tokenUtxos.length > 0) {
        await createTokenListing(
          config.tokenId,
          tokenUtxos[0],
          askPrice * config.orderSize,
          mmPayAddress,
          mmOrdAddress,
          paymentKey,
          ordKey
        )

        console.log(` Sell order placed: ${config.orderSize} @ ${askPrice}`)
      }

    } catch (error) {
      console.error('Error updating orders:', error)
    }
  }

  // Initial update
  await updateOrders()

  // Periodic updates
  setInterval(updateOrders, config.updateInterval * 1000)
}

// Usage
runMarketMaker({
  tokenId: "DURO_0",
  targetSpread: 2,       // 2% spread
  orderSize: 100,        // 100 tokens per order
  minBalance: 10000000,  // 0.1 BSV minimum
  updateInterval: 60     // Update every minute
})
```

### Arbitrage Bot

```typescript
interface ArbitrageOpportunity {
  tokenId: string
  buyExchange: string
  sellExchange: string
  buyPrice: number
  sellPrice: number
  profit: number
  profitPercent: number
}

const findArbitrageOpportunities = async (
  tokenId: string
): Promise<ArbitrageOpportunity[]> => {
  // In production, would check multiple DEXs/exchanges
  const opportunities: ArbitrageOpportunity[] = []

  // Example: Check 1Sat marketplace vs liquidity pool
  const marketListings = await fetchMarketListings(tokenId)

  if (marketListings.length === 0) return opportunities

  const marketPrice = marketListings[0].pricePerToken

  // Compare with pool price
  const poolPrice = 95000  // Example pool price

  const spread = Math.abs(marketPrice - poolPrice)
  const profitPercent = (spread / Math.min(marketPrice, poolPrice)) * 100

  if (profitPercent > 1) {  // 1% profit threshold
    opportunities.push({
      tokenId,
      buyExchange: marketPrice < poolPrice ? 'Marketplace' : 'Pool',
      sellExchange: marketPrice < poolPrice ? 'Pool' : 'Marketplace',
      buyPrice: Math.min(marketPrice, poolPrice),
      sellPrice: Math.max(marketPrice, poolPrice),
      profit: spread,
      profitPercent
    })
  }

  return opportunities
}

// Monitor for arbitrage
const monitorArbitrage = async (tokenIds: string[]) => {
  console.log('Monitoring arbitrage opportunities...')

  setInterval(async () => {
    for (const tokenId of tokenIds) {
      const opportunities = await findArbitrageOpportunities(tokenId)

      for (const opp of opportunities) {
        console.log(`\n Arbitrage found for ${opp.tokenId}:`)
        console.log(`  Buy on ${opp.buyExchange}: ${opp.buyPrice} sats`)
        console.log(`  Sell on ${opp.sellExchange}: ${opp.sellPrice} sats`)
        console.log(`  Profit: ${opp.profit} sats (${opp.profitPercent.toFixed(2)}%)`)

        // Execute arbitrage if profitable
        if (opp.profitPercent > 2) {  // 2% threshold
          // await executeArbitrage(opp)
          console.log('   Would execute (disabled in example)')
        }
      }
    }
  }, 30000)  // Check every 30 seconds
}
```

## Building a Trading Interface

### React Trading Component

```typescript
import { useState, useEffect } from 'react'

interface TradingPanelProps {
  tokenId: string
  userAddress: string
}

const TradingPanel = ({ tokenId, userAddress }: TradingPanelProps) => {
  const [listings, setListings] = useState<MarketplaceListing[]>([])
  const [balance, setBalance] = useState(0)
  const [price, setPrice] = useState(0)
  const [amount, setAmount] = useState(0)

  useEffect(() => {
    // Load listings
    fetchMarketListings(tokenId).then(setListings)

    // Load user balance
    getDetailedBalance(tokenId, userAddress).then(b => {
      setBalance(b.balance)
    })
  }, [tokenId, userAddress])

  const handleBuy = async () => {
    const cheapest = listings[0]

    if (amount > cheapest.amount) {
      alert('Not enough tokens in listing')
      return
    }

    try {
      await purchaseToken(cheapest, userAddress, paymentKey)
      alert('Purchase successful!')
      // Refresh balance and listings
    } catch (error) {
      alert(`Purchase failed: ${error}`)
    }
  }

  const handleSell = async () => {
    if (amount > balance) {
      alert('Insufficient balance')
      return
    }

    try {
      const tokenUtxos = await fetchTokenUtxos(
        TokenType.BSV21,
        tokenId,
        userAddress
      )

      await createTokenListing(
        tokenId,
        tokenUtxos[0],
        price * amount,
        payAddress,
        ordAddress,
        paymentKey,
        ordKey
      )

      alert('Listing created!')
    } catch (error) {
      alert(`Listing failed: ${error}`)
    }
  }

  return (
    <div className="p-4 border rounded-lg">
      <h2 className="text-2xl font-bold mb-4">Trade {tokenId}</h2>

      <div className="mb-4">
        <p>Your balance: {balance} tokens</p>
        <p>Market price: {listings[0]?.pricePerToken || 0} sats/token</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Buy Panel */}
        <div className="border p-4 rounded">
          <h3 className="font-bold mb-2">Buy</h3>
          <input
            type="number"
            placeholder="Amount"
            value={amount}
            onChange={e => setAmount(Number(e.target.value))}
            className="w-full mb-2 p-2 border rounded"
          />
          <p className="mb-2">
            Total: {amount * (listings[0]?.pricePerToken || 0)} sats
          </p>
          <button
            onClick={handleBuy}
            className="w-full bg-green-500 text-white p-2 rounded"
          >
            Buy
          </button>
        </div>

        {/* Sell Panel */}
        <div className="border p-4 rounded">
          <h3 className="font-bold mb-2">Sell</h3>
          <input
            type="number"
            placeholder="Amount"
            value={amount}
            onChange={e => setAmount(Number(e.target.value))}
            className="w-full mb-2 p-2 border rounded"
          />
          <input
            type="number"
            placeholder="Price per token (sats)"
            value={price}
            onChange={e => setPrice(Number(e.target.value))}
            className="w-full mb-2 p-2 border rounded"
          />
          <p className="mb-2">Total: {amount * price} sats</p>
          <button
            onClick={handleSell}
            className="w-full bg-red-500 text-white p-2 rounded"
          >
            Create Listing
          </button>
        </div>
      </div>

      {/* Order Book */}
      <div className="mt-4">
        <h3 className="font-bold mb-2">Order Book</h3>
        <table className="w-full">
          <thead>
            <tr>
              <th>Price</th>
              <th>Amount</th>
              <th>Total</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {listings.map(listing => (
              <tr key={listing.outpoint}>
                <td>{listing.pricePerToken}</td>
                <td>{listing.amount}</td>
                <td>{listing.price}</td>
                <td>
                  <button className="text-blue-500">Buy</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
```

## Key Takeaways

1. **DEX trading on BSV uses UTXO locks** and atomic swaps
2. **1Sat marketplace provides listing APIs** for token trading
3. **Liquidity pools use constant product formula** (x * y = k)
4. **Market makers provide liquidity** and earn spreads
5. **Atomic swaps ensure trustless** peer-to-peer trades
6. **Price impact increases** with larger trades in pools

## Check Your Understanding

1. How does a token listing work on 1Sat marketplace?
2. What is the constant product formula for AMM pools?
3. How do market makers earn profit?
4. What is price impact and why does it matter?
5. How are atomic swaps trustless?

## Module Complete

You have completed the Token Systems module. You now understand:
- BSV20 and BSV21 token protocols
- Deploying and minting tokens
- Transfer mechanics and UTXO management
- DEX integration and trading
- Liquidity pools and market making

## What's Next?

Continue to the next module:
- **Module 11: Advanced Cryptography** - Sigma protocols, encryption, ZK proofs
- **Module 12: AI Integration** - MCP servers and AI-powered tools
- **Level 4: Production Applications** - Build scalable token platforms

---

## Additional Resources

- [1Sat Ordinals API](https://ordinals.gorillapool.io/api/docs) - Marketplace API
- [js-1sat-ord Documentation](https://github.com/shruggr/js-1sat-ord) - Trading functions
- [AMM Design Patterns](https://uniswap.org/whitepaper.pdf) - Liquidity pool concepts
- [Atomic Swap Specification](https://en.bitcoin.it/wiki/Atomic_swap) - Trustless swaps

---

**Tip**: When trading, always set slippage tolerance to avoid unexpected price changes. For illiquid tokens, use limit orders instead of market orders.
