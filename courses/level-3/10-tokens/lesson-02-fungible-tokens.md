# Lesson 10.2: Fungible Tokens (BSV20)

## What are Fungible Tokens?

Fungible tokens are interchangeable digital assets where each unit has the same value. Like dollars or Bitcoin itself, one token is equivalent to any other token of the same type. BSV20 is the fungible token standard on Bitcoin SV, enabling currencies, points systems, and tradable assets.

## Learning Objectives

After this lesson, you will:
- Understand BSV20 protocol structure in detail
- Deploy your own fungible tokens
- Mint token supply according to protocol rules
- Transfer tokens between addresses
- Track balances using UTXO queries
- Handle errors and edge cases

## BSV20 Protocol Deep Dive

### Three Core Operations

BSV20 has exactly three operations:

1. **Deploy**: Create a new token ticker
2. **Mint**: Create new token supply (within limits)
3. **Transfer**: Move tokens between addresses

### Deploy Transaction Structure

```json
{
  "p": "bsv-20",
  "op": "deploy",
  "tick": "DURO",
  "max": "21000000",
  "lim": "1000",
  "dec": "8"
}
```

**Field Specifications:**
- `p`: Must be exactly `"bsv-20"` (case-sensitive)
- `op`: Must be `"deploy"` for deployment
- `tick`: 4-character ticker symbol (case-insensitive)
- `max`: Maximum total supply (string number)
- `lim`: Maximum amount per mint (string number)
- `dec`: Decimal places (optional, default: 0)

**Validation Rules:**
- Ticker must be exactly 4 characters
- Ticker is case-insensitive (DURO = duro = DuRo)
- First deployment of a ticker is the valid one
- Duplicate ticker deployments are ignored

### Mint Transaction Structure

```json
{
  "p": "bsv-20",
  "op": "mint",
  "id": "txid_vout",
  "amt": "1000"
}
```

**Field Specifications:**
- `p`: Must be `"bsv-20"`
- `op`: Must be `"mint"`
- `id`: Token ID (deploy transaction outpoint)
- `amt`: Amount to mint (must be ≤ `lim`)

**Validation Rules:**
- Mint amount cannot exceed `lim` from deploy
- Total minted across all mints cannot exceed `max`
- Invalid mints are ignored by indexers
- Minting continues until max supply reached

### Transfer Transaction Structure

```json
{
  "p": "bsv-20",
  "op": "transfer",
  "id": "txid_vout",
  "amt": "500"
}
```

**Field Specifications:**
- `p`: Must be `"bsv-20"`
- `op`: Must be `"transfer"`
- `id`: Token ID (deploy transaction outpoint)
- `amt`: Amount to transfer

**Validation Rules:**
- Must consume token UTXOs as inputs
- Output amount must match consumed input amounts
- Transfers create new token UTXOs
- Change is handled like Bitcoin (remainder goes back)

## Deploying Tokens with js-1sat-ord

### Basic Token Deployment

```typescript
import { deployBsv21Token } from 'js-1sat-ord'
import { PrivateKey } from '@bsv/sdk'
import { fetchPayUtxos } from 'js-1sat-ord'

// Setup keys and addresses
const paymentPk = PrivateKey.fromWif('your-payment-wif')
const paymentAddress = paymentPk.toAddress().toString()
const tokenAddress = 'destination-address-for-tokens'

// Fetch payment UTXOs
const utxos = await fetchPayUtxos(paymentAddress)

if (utxos.length === 0) {
  throw new Error('No UTXOs available for payment')
}

// Deploy token
const { tx, tokenId } = await deployBsv21Token({
  symbol: "DURO",
  decimals: 8,
  utxos: [utxos[0]],
  initialDistribution: {
    address: tokenAddress,
    tokens: 1000000  // Initial supply: 1,000,000 tokens
  },
  paymentPk,
  destinationAddress: tokenAddress
})

// Broadcast
const result = await tx.broadcast(oneSatBroadcaster())

console.log('Token deployed!')
console.log('Token ID:', tokenId)
console.log('Transaction:', result.txid)
```

### Token with Icon

```typescript
import { createOrdinals, deployBsv21Token } from 'js-1sat-ord'
import { readFileSync } from 'fs'

// First, inscribe the icon
const iconData = readFileSync('./token-icon.png')

const iconConfig = {
  utxos: [paymentUtxo],
  destinations: [{
    address: tokenAddress,
    inscription: {
      dataB64: iconData.toString('base64'),
      contentType: 'image/png'
    }
  }],
  paymentPk
}

const { tx: iconTx } = await createOrdinals(iconConfig)
const iconResult = await iconTx.broadcast(oneSatBroadcaster())
const iconOutpoint = `${iconResult.txid}_0`

// Wait for confirmation (or use immediately)
await new Promise(resolve => setTimeout(resolve, 5000))

// Deploy token with icon
const { tx, tokenId } = await deployBsv21Token({
  symbol: "DURO",
  decimals: 8,
  icon: iconOutpoint,  // Reference to icon inscription
  utxos: [paymentUtxo2],
  initialDistribution: {
    address: tokenAddress,
    tokens: 1000000
  },
  paymentPk,
  destinationAddress: tokenAddress
})

console.log('Token with icon deployed:', tokenId)
```

### Fair Launch Deployment

For community tokens with no pre-mine:

```typescript
// Deploy without initial distribution
const { tx, tokenId } = await deployBsv21Token({
  symbol: "FAIR",
  decimals: 0,
  // No initialDistribution = fair launch
  // Anyone can mint up to the limit
  utxos: [paymentUtxo],
  paymentPk,
  destinationAddress: tokenAddress
})

// Note: For true fair launch, set parameters in the deployment
// to allow public minting with limits
```

## Minting Token Supply

### Understanding Mint Mechanics

BSV20 minting works differently than traditional smart contracts:

```typescript
// Deploy with mint limit
const deployConfig = {
  symbol: "MINT",
  decimals: 0,
  utxos: [paymentUtxo],
  initialDistribution: {
    address: tokenAddress,
    tokens: 0  // Start with zero supply
  },
  paymentPk,
  destinationAddress: tokenAddress,
  // Minting parameters are in the deploy inscription
  maxSupply: 21000000,
  mintLimit: 1000
}
```

### Mint Transaction Example

```typescript
import { mintBsv20Token } from 'js-1sat-ord'

// Mint tokens (if deploy allows public minting)
const mintResult = await mintBsv20Token({
  tokenId: "abc123_0",
  amount: 1000,  // Must be ≤ mint limit
  utxos: [paymentUtxo],
  paymentPk,
  destinationAddress: receiverAddress
})

console.log('Minted 1000 tokens:', mintResult.txid)
```

**Important**: Not all tokens allow public minting. Check the token's deploy transaction for mint permissions.

### Checking Mint Progress

```typescript
// Query token info from 1Sat API
const tokenInfo = await fetch(
  `https://ordinals.gorillapool.io/api/bsv20/${tokenId}`
).then(r => r.json())

console.log('Total supply:', tokenInfo.supply)
console.log('Max supply:', tokenInfo.max)
console.log('Remaining:', tokenInfo.max - tokenInfo.supply)
console.log('Mint limit:', tokenInfo.lim)
```

## Token Transfers

### Basic Transfer

```typescript
import { transferOrdToken, TokenType } from 'js-1sat-ord'
import { fetchPayUtxos, fetchTokenUtxos } from 'js-1sat-ord'

// Get payment and token UTXOs
const paymentUtxos = await fetchPayUtxos(senderPayAddress)
const tokenUtxos = await fetchTokenUtxos(
  TokenType.BSV20,
  tokenId,
  senderTokenAddress
)

// Transfer tokens
const { tx } = await transferOrdToken({
  protocol: TokenType.BSV20,
  tokenID: tokenId,
  utxos: [paymentUtxos[0]],
  inputTokens: tokenUtxos.slice(0, 2), // Use 2 token UTXOs
  distributions: [{
    address: recipientAddress,
    tokens: 500
  }],
  paymentPk,
  ordPk: senderTokenPk
})

// Broadcast
const result = await tx.broadcast(oneSatBroadcaster())
console.log('Transferred 500 tokens:', result.txid)
```

### Multi-Recipient Transfer

```typescript
// Send to multiple addresses
const { tx } = await transferOrdToken({
  protocol: TokenType.BSV20,
  tokenID: tokenId,
  utxos: [paymentUtxo],
  inputTokens: tokenUtxos.slice(0, 5), // Use 5 UTXOs
  distributions: [
    { address: recipient1, tokens: 100 },
    { address: recipient2, tokens: 200 },
    { address: recipient3, tokens: 300 }
  ],
  paymentPk,
  ordPk: senderTokenPk
})

console.log('Multi-recipient transfer complete')
```

### Transfer with Change

Token transfers automatically handle change:

```typescript
// You have 1000 tokens, send 300
const { tx } = await transferOrdToken({
  protocol: TokenType.BSV20,
  tokenID: tokenId,
  utxos: [paymentUtxo],
  inputTokens: tokenUtxos, // Contains 1000 total
  distributions: [{
    address: recipientAddress,
    tokens: 300
  }],
  paymentPk,
  ordPk: senderTokenPk
})

// Result:
// - 300 tokens to recipient
// - 700 tokens back to you (change)
// - Works just like Bitcoin change
```

## Balance Tracking with UTXOs

### Fetching Token Balance

```typescript
import { fetchTokenUtxos, TokenType } from 'js-1sat-ord'

const calculateBalance = async (
  tokenId: string,
  address: string
): Promise<number> => {
  // Fetch all token UTXOs for address
  const utxos = await fetchTokenUtxos(
    TokenType.BSV20,
    tokenId,
    address
  )

  // Sum up token amounts
  const balance = utxos.reduce(
    (sum, utxo) => sum + (utxo.amt || 0),
    0
  )

  return balance
}

// Usage
const balance = await calculateBalance("DURO_0", userAddress)
console.log(`Balance: ${balance} DURO`)
```

### Listing Token UTXOs

```typescript
interface TokenUtxo {
  txid: string
  vout: number
  satoshis: number
  script: string
  amt?: number  // Token amount
  id?: string   // Token ID
}

const listTokenUtxos = async (
  tokenId: string,
  address: string
): Promise<TokenUtxo[]> => {
  const utxos = await fetchTokenUtxos(
    TokenType.BSV20,
    tokenId,
    address
  )

  console.log(`Found ${utxos.length} token UTXOs:`)

  for (const utxo of utxos) {
    console.log(`- ${utxo.txid}:${utxo.vout}`)
    console.log(`  Amount: ${utxo.amt} tokens`)
    console.log(`  Satoshis: ${utxo.satoshis}`)
  }

  return utxos
}
```

### UTXO Selection for Transfers

```typescript
const selectUtxosForTransfer = (
  utxos: TokenUtxo[],
  targetAmount: number
): TokenUtxo[] => {
  // Sort by amount (largest first for efficiency)
  const sorted = [...utxos].sort((a, b) =>
    (b.amt || 0) - (a.amt || 0)
  )

  const selected: TokenUtxo[] = []
  let total = 0

  for (const utxo of sorted) {
    if (total >= targetAmount) break

    selected.push(utxo)
    total += (utxo.amt || 0)
  }

  if (total < targetAmount) {
    throw new Error(
      `Insufficient balance: have ${total}, need ${targetAmount}`
    )
  }

  return selected
}

// Usage
const utxosToUse = selectUtxosForTransfer(allUtxos, 1000)
console.log(`Using ${utxosToUse.length} UTXOs for transfer`)
```

## Complete Token Workflow Example

```typescript
import {
  deployBsv21Token,
  transferOrdToken,
  fetchPayUtxos,
  fetchTokenUtxos,
  oneSatBroadcaster,
  TokenType
} from 'js-1sat-ord'
import { PrivateKey } from '@bsv/sdk'

const runTokenWorkflow = async () => {
  // 1. Setup
  const paymentPk = PrivateKey.fromWif(process.env.PAYMENT_WIF!)
  const tokenPk = PrivateKey.fromWif(process.env.TOKEN_WIF!)
  const paymentAddress = paymentPk.toAddress().toString()
  const tokenAddress = tokenPk.toAddress().toString()

  console.log('Starting token workflow...')

  // 2. Deploy Token
  console.log('\n1. Deploying token...')
  const payUtxos = await fetchPayUtxos(paymentAddress)

  const { tx: deployTx, tokenId } = await deployBsv21Token({
    symbol: "TEST",
    decimals: 8,
    utxos: [payUtxos[0]],
    initialDistribution: {
      address: tokenAddress,
      tokens: 1000000
    },
    paymentPk,
    destinationAddress: tokenAddress
  })

  const deployResult = await deployTx.broadcast(oneSatBroadcaster())
  console.log(`✓ Token deployed: ${tokenId}`)
  console.log(`  TXID: ${deployResult.txid}`)

  // Wait for confirmation
  await new Promise(resolve => setTimeout(resolve, 10000))

  // 3. Check Balance
  console.log('\n2. Checking balance...')
  const tokenUtxos = await fetchTokenUtxos(
    TokenType.BSV20,
    tokenId,
    tokenAddress
  )

  const balance = tokenUtxos.reduce(
    (sum, utxo) => sum + (utxo.amt || 0),
    0
  )
  console.log(`✓ Balance: ${balance} TEST tokens`)

  // 4. Transfer Tokens
  console.log('\n3. Transferring tokens...')
  const recipientAddress = 'recipient-address-here'
  const payUtxos2 = await fetchPayUtxos(paymentAddress)

  const { tx: transferTx } = await transferOrdToken({
    protocol: TokenType.BSV20,
    tokenID: tokenId,
    utxos: [payUtxos2[0]],
    inputTokens: [tokenUtxos[0]],
    distributions: [{
      address: recipientAddress,
      tokens: 100000
    }],
    paymentPk,
    ordPk: tokenPk
  })

  const transferResult = await transferTx.broadcast(oneSatBroadcaster())
  console.log(`✓ Transferred 100,000 TEST tokens`)
  console.log(`  TXID: ${transferResult.txid}`)

  // 5. Verify Final Balance
  await new Promise(resolve => setTimeout(resolve, 10000))

  const finalUtxos = await fetchTokenUtxos(
    TokenType.BSV20,
    tokenId,
    tokenAddress
  )

  const finalBalance = finalUtxos.reduce(
    (sum, utxo) => sum + (utxo.amt || 0),
    0
  )
  console.log(`\n4. Final balance: ${finalBalance} TEST tokens`)
  console.log('✓ Workflow complete!')
}

runTokenWorkflow().catch(console.error)
```

## Error Handling

### Common Errors

**1. Insufficient Payment UTXOs**
```typescript
const payUtxos = await fetchPayUtxos(paymentAddress)

if (payUtxos.length === 0) {
  throw new Error('No payment UTXOs. Send BSV to payment address.')
}

// Check UTXO has enough satoshis for fee
const minSatoshis = 1000 // Minimum for fees
const suitableUtxo = payUtxos.find(u => u.satoshis >= minSatoshis)

if (!suitableUtxo) {
  throw new Error(`No UTXO with at least ${minSatoshis} satoshis`)
}
```

**2. Insufficient Token Balance**
```typescript
const requiredAmount = 1000
const availableUtxos = await fetchTokenUtxos(
  TokenType.BSV20,
  tokenId,
  address
)

const totalBalance = availableUtxos.reduce(
  (sum, utxo) => sum + (utxo.amt || 0),
  0
)

if (totalBalance < requiredAmount) {
  throw new Error(
    `Insufficient tokens: have ${totalBalance}, need ${requiredAmount}`
  )
}
```

**3. Invalid Token ID**
```typescript
const isValidTokenId = (id: string): boolean => {
  // Token ID format: "txid_vout"
  const parts = id.split('_')
  if (parts.length !== 2) return false

  const [txid, vout] = parts

  // TXID is 64 hex characters
  if (!/^[a-f0-9]{64}$/i.test(txid)) return false

  // Vout is a number
  if (!/^\d+$/.test(vout)) return false

  return true
}

if (!isValidTokenId(tokenId)) {
  throw new Error(`Invalid token ID format: ${tokenId}`)
}
```

**4. Transaction Broadcast Failures**
```typescript
try {
  const result = await tx.broadcast(oneSatBroadcaster())

  if (result.status !== 'success') {
    console.error('Broadcast failed:', result.message)
    throw new Error(`Broadcast error: ${result.message}`)
  }

  console.log('Success:', result.txid)
} catch (error) {
  console.error('Failed to broadcast:', error)

  // Retry logic
  console.log('Retrying in 5 seconds...')
  await new Promise(resolve => setTimeout(resolve, 5000))

  const retryResult = await tx.broadcast(oneSatBroadcaster())
  console.log('Retry result:', retryResult)
}
```

## Hands-On Exercise

### Build a Token Manager CLI

Create a command-line tool with these features:

```typescript
// token-manager.ts
import { Command } from 'commander'

const program = new Command()

program
  .name('token-manager')
  .description('BSV20 token management tool')
  .version('1.0.0')

program
  .command('deploy')
  .description('Deploy a new BSV20 token')
  .requiredOption('-t, --ticker <string>', 'Token ticker (4 chars)')
  .requiredOption('-s, --supply <number>', 'Maximum supply')
  .option('-d, --decimals <number>', 'Decimal places', '8')
  .action(async (options) => {
    // Implement deploy logic
    console.log('Deploying token:', options.ticker)
  })

program
  .command('balance')
  .description('Check token balance')
  .requiredOption('-t, --token <string>', 'Token ID')
  .requiredOption('-a, --address <string>', 'Address to check')
  .action(async (options) => {
    // Implement balance check
  })

program
  .command('transfer')
  .description('Transfer tokens')
  .requiredOption('-t, --token <string>', 'Token ID')
  .requiredOption('-to, --recipient <string>', 'Recipient address')
  .requiredOption('-a, --amount <number>', 'Amount to transfer')
  .action(async (options) => {
    // Implement transfer logic
  })

program.parse()
```

## Key Takeaways

1. **BSV20 has three operations**: deploy, mint, transfer
2. **Token ID is the deploy transaction outpoint** (txid_vout)
3. **Each token amount is a separate UTXO** (not account balance)
4. **Transfers work like Bitcoin** with inputs, outputs, and change
5. **Always fetch fresh UTXOs** before building transactions
6. **Balance = sum of all token UTXO amounts** for an address

## Check Your Understanding

1. What are the three BSV20 operations?
2. How is a BSV20 token ID constructed?
3. What happens to excess tokens in a transfer?
4. How do you calculate a BSV20 balance?
5. Why must token UTXOs use the same private key as the owner?

## What's Next?

The next lesson covers BSV21 NFT standards, including collection management, metadata, and unique token properties.

[→ Continue to Lesson 10.3: NFT Standards (BSV21)](./lesson-03-nft-standards.md)

---

## Additional Resources

- [js-1sat-ord Documentation](https://github.com/shruggr/js-1sat-ord) - Library docs
- [BSV20 Specification](https://docs.1satordinals.com/bsv20) - Protocol spec
- [1Sat Ordinals API](https://ordinals.gorillapool.io/api/docs) - API reference
- [GorillaPool APIs](https://gorilla.gorillapool.io/) - UTXO services

---

**Tip**: Keep separate keys for payments (funding transactions) and tokens (receiving/holding tokens). This makes UTXO management simpler.
