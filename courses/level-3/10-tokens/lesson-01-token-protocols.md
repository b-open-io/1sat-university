# Lesson 10.1: Token Protocol Overview

## What are Tokens on Bitcoin?

Tokens on Bitcoin SV represent digital assets tracked through ordinal inscriptions. Unlike account-based systems (Ethereum), BSV tokens use the UTXO model, where each token amount is a distinct unspent transaction output. This provides true ownership, parallel processing, and Bitcoin's security guarantees.

## Learning Objectives

After this lesson, you will:
- Understand the evolution of Bitcoin token protocols
- Know the differences between BSV20 and BSV21
- Understand 1Sat Ordinals as the foundation for tokens
- Recognize token use cases and economics
- Navigate the BSV token ecosystem

## History of Bitcoin Tokens

### Early Approaches (2012-2018)
- **Colored Coins**: First attempt at Bitcoin tokens using marked satoshis
- **Counterparty**: Meta-protocol on Bitcoin for assets
- **Limitations**: Complex tracking, lack of standardization

### Ordinals Revolution (2023)
- **Bitcoin Ordinals**: Each satoshi gets a unique serial number
- **Inscriptions**: Data inscribed directly on satoshis
- **True Ownership**: Tokens move with satoshis in UTXOs

### BSV Token Protocols (2024+)
- **BSV20**: Fungible tokens (like ERC-20)
- **BSV21**: Non-fungible tokens with collections (like ERC-721)
- **1Sat Ordinals**: The infrastructure powering both protocols

## What are 1Sat Ordinals?

1Sat Ordinals are inscriptions written to Bitcoin at 1 satoshi outputs. They provide:

**Foundation for Tokens:**
```typescript
// Every token is an ordinal inscription
{
  satoshis: 1,  // Always 1 satoshi
  script: "ordinal_script_with_token_data"
}
```

**Key Properties:**
- Minimal on-chain footprint (1 sat per inscription)
- Immutable data inscribed on-chain
- Native Bitcoin transaction model
- Scales to millions of tokens

## BSV20: Fungible Tokens

BSV20 is the fungible token standard, similar to ERC-20 on Ethereum.

### Protocol Structure

**Deploy Transaction:**
```json
{
  "p": "bsv-20",
  "op": "deploy",
  "tick": "DURO",
  "max": "21000000",
  "lim": "1000"
}
```

- `p`: Protocol identifier (always "bsv-20")
- `op`: Operation type (deploy, mint, transfer)
- `tick`: 4-letter ticker symbol
- `max`: Maximum supply
- `lim`: Per-mint limit

**Mint Transaction:**
```json
{
  "p": "bsv-20",
  "op": "mint",
  "tick": "DURO",
  "amt": "1000"
}
```

**Transfer Transaction:**
```json
{
  "p": "bsv-20",
  "op": "transfer",
  "tick": "DURO",
  "amt": "500"
}
```

### BSV20 Characteristics

1. **Fungible**: All tokens of same ticker are identical
2. **Divisible**: Can split and merge amounts
3. **Fair Launch**: Anyone can mint within limits
4. **Supply Cap**: Maximum supply enforced by protocol
5. **UTXO-Based**: Each amount is separate UTXO

### Real-World BSV20 Example

```typescript
import { deployBsv21Token } from 'js-1sat-ord'

// Deploy a fungible token
const { tx, tokenId } = await deployBsv21Token({
  symbol: "DURO",
  decimals: 8,
  icon: iconOutpoint, // Optional icon inscription
  utxos: paymentUtxos,
  initialDistribution: {
    address: founderAddress,
    tokens: 1000000 // Initial supply
  },
  paymentPk: privateKey,
  destinationAddress: tokenAddress
})

console.log('Token deployed:', tokenId)
// tokenId format: "txid_vout"
```

## BSV21: Non-Fungible Tokens

BSV21 is the NFT standard with native collection support.

### Protocol Structure

**Collection Deploy:**
```json
{
  "p": "bsv-21",
  "op": "deploy",
  "name": "BSV Punks",
  "symbol": "BSVPUNK",
  "description": "10,000 unique punks on BSV"
}
```

**NFT Mint (within collection):**
```json
{
  "p": "bsv-21",
  "op": "mint",
  "collectionId": "abc123_0",
  "name": "BSV Punk #1234",
  "traits": {
    "background": "blue",
    "hat": "beanie",
    "rarity": "rare"
  }
}
```

### BSV21 Characteristics

1. **Non-Fungible**: Each token is unique
2. **Collections**: Group related NFTs together
3. **Rich Metadata**: JSON attributes on-chain
4. **Media Inscriptions**: Images, videos, etc.
5. **Provenance**: Complete ownership history

### Real-World BSV21 Example

```typescript
import { createOrdinals, type CreateOrdinalsConfig } from 'js-1sat-ord'

// Create NFT with image
const imageData = await readFile('nft-image.png')

const config: CreateOrdinalsConfig = {
  utxos: [paymentUtxo],
  destinations: [{
    address: nftAddress,
    inscription: {
      dataB64: imageData.toString('base64'),
      contentType: 'image/png',
      map: {
        app: 'my-nft-collection',
        type: 'ord',
        name: 'BSV Punk #1234',
        collection: collectionId,
        rarity: 'rare'
      }
    }
  }],
  paymentPk
}

const { tx } = await createOrdinals(config)
await tx.broadcast(oneSatBroadcaster())
```

## BSV20 vs BSV21 Comparison

| Feature | BSV20 | BSV21 |
|---------|-------|-------|
| **Type** | Fungible | Non-Fungible |
| **Use Case** | Currencies, points, shares | Art, collectibles, gaming items |
| **Uniqueness** | All tokens identical | Each token unique |
| **Divisibility** | Divisible amounts | Indivisible (1 NFT = 1 UTXO) |
| **Metadata** | Minimal (ticker, amount) | Rich (name, traits, media) |
| **Collections** | N/A | Native collection support |
| **Supply** | Capped by deploy | Unlimited (per collection) |
| **Typical Size** | ~100 bytes | 1KB - 1MB+ (with media) |

## Token Use Cases

### BSV20 Use Cases

1. **Loyalty Programs**
   - Reward points systems
   - Customer incentives
   - Gamification tokens

2. **Gaming Currencies**
   - In-game gold/credits
   - Cross-game currencies
   - Reward tokens

3. **Community Tokens**
   - DAO governance
   - Social tokens
   - Creator coins

4. **Financial Instruments**
   - Stablecoins
   - Wrapped assets
   - Synthetic tokens

### BSV21 Use Cases

1. **Digital Art**
   - Generative art collections
   - 1/1 artwork pieces
   - Photography portfolios

2. **Gaming NFTs**
   - Character skins
   - Weapons and items
   - Land parcels

3. **Collectibles**
   - Trading cards
   - Sports memorabilia
   - Limited editions

4. **Memberships**
   - Access passes
   - Event tickets
   - Subscription tokens

## Token Economics

### Fair Launch Model

BSV20 typically uses fair launch:
```typescript
{
  "max": "21000000",  // Total supply cap
  "lim": "1000"       // Anyone can mint up to 1000 per tx
}
```

**Benefits:**
- No pre-mine or insider allocation
- Community-driven distribution
- Transparent launch process
- Equal opportunity participation

### Initial Distribution (BSV21)

BSV21 supports initial distribution:
```typescript
const { tx, tokenId } = await deployBsv21Token({
  symbol: "ASSET",
  initialDistribution: {
    address: founderAddress,
    tokens: 1000000
  }
})
```

**Benefits:**
- Controlled supply distribution
- Team/investor allocations
- Treasury management
- Airdrop campaigns

### Cost Economics

**BSV20 Costs:**
- Deploy: ~$0.001 (single transaction)
- Mint: ~$0.001 per mint transaction
- Transfer: ~$0.001 per transfer

**BSV21 Costs:**
- Collection deploy: ~$0.001
- NFT mint: $0.001 - $0.10 (depends on media size)
- Transfer: ~$0.001

BSV's low fees make micro-transactions viable.

## The BSV Token Ecosystem

### Core Infrastructure

**1Sat Ordinals Marketplace**
- Official marketplace for BSV tokens
- API: `https://ordinals.gorillapool.io/api/`
- Buy/sell listings
- Collection galleries

**Indexers**
- GorillaPool 1Sat Indexer
- Real-time token tracking
- Balance calculations
- Transaction history

**Wallets**
- Yours Wallet (Chrome extension)
- Panda Wallet
- RareCandy

### Development Tools

**js-1sat-ord**
```bash
bun add js-1sat-ord
```

Primary library for token operations:
- Deploy tokens
- Mint supply
- Transfer tokens
- Query balances
- Marketplace integration

**@bsv/sdk**
```bash
bun add @bsv/sdk
```

Core Bitcoin transaction building:
- UTXO management
- Script construction
- Transaction signing
- Broadcasting

### APIs and Services

**1Sat Ordinals API**
```typescript
// Fetch token UTXOs
const tokenUtxos = await fetch(
  `https://ordinals.gorillapool.io/api/txos/address/${address}/unspent?bsv20=true`
).then(r => r.json())

// Get token metadata
const tokenInfo = await fetch(
  `https://ordinals.gorillapool.io/api/bsv20/${tokenId}`
).then(r => r.json())
```

**WhatsOnChain API**
```typescript
// Get transaction details
const tx = await fetch(
  `https://api.whatsonchain.com/v1/bsv/main/tx/hash/${txid}`
).then(r => r.json())
```

## Token Standards and BRCs

### BRC (Bitcoin Request for Comments)

Similar to Ethereum's ERC standards:

- **BRC-20**: (Different from BSV20!) Early Bitcoin token standard
- **BSV20**: BSV-specific fungible token standard
- **BSV21**: BSV-specific NFT standard

### Key Differences from Other Chains

**vs Ethereum ERC-20:**
- UTXO model instead of account balances
- No smart contract required
- Much lower fees
- Native Bitcoin security

**vs Solana SPL Tokens:**
- Immutable ledger (Bitcoin)
- No network congestion issues
- Simpler programming model
- Better decentralization

**vs Ordinals on BTC:**
- Massive scalability (BSV)
- Lower fees (under $0.01)
- Faster confirmations
- Better infrastructure

## Understanding Token IDs

### BSV20 Token ID
```
Format: "tick_symbol"
Example: "DURO"
```

### BSV21 Token ID
```
Format: "txid_vout"
Example: "abc123def456...789_0"
```

The token ID is the outpoint (txid + output index) of the deploy transaction.

### Collection ID
```
Format: "collection_deploy_txid_vout"
Example: "def456abc123...321_0"
```

## Checking Token Balances

```typescript
import { fetchTokenUtxos, TokenType } from 'js-1sat-ord'

// Fetch BSV20 token balance
const tokenUtxos = await fetchTokenUtxos(
  TokenType.BSV20,
  "DURO_0",  // tokenId
  ownerAddress
)

// Calculate total balance
const totalBalance = tokenUtxos.reduce(
  (sum, utxo) => sum + (utxo.amt || 0),
  0
)

console.log(`Balance: ${totalBalance} DURO`)
```

## Protocol Validation

Token protocols have strict validation rules:

**BSV20 Rules:**
- Ticker must be exactly 4 characters
- Max supply must be valid number
- Mint amount cannot exceed `lim`
- Total minted cannot exceed `max`
- Transfers must have valid token UTXOs

**BSV21 Rules:**
- Collection ID must be valid outpoint
- NFT must reference valid collection
- Metadata must be valid JSON
- Each NFT is unique (1 UTXO = 1 NFT)

**Indexer Enforcement:**
Indexers validate all rules and ignore invalid transactions. Always test with small amounts first.

## Hands-On Exercise

### Explore Existing Tokens

1. **Browse 1Sat Marketplace:**
   - Visit https://1satordinals.com/
   - Explore BSV20 tokens
   - View NFT collections
   - Check token metadata

2. **Query Token Data:**
```typescript
// Get all BSV20 tokens
const tokens = await fetch(
  'https://ordinals.gorillapool.io/api/bsv20'
).then(r => r.json())

console.log('Total BSV20 tokens:', tokens.length)

// Get specific token info
const duroToken = await fetch(
  'https://ordinals.gorillapool.io/api/bsv20/DURO_0'
).then(r => r.json())

console.log('DURO stats:', duroToken)
```

3. **Analyze Token Economics:**
   - Find total supply
   - Check mint limits
   - Calculate market cap
   - Track holder distribution

## Key Takeaways

1. **BSV20 is for fungible tokens** (currencies, points)
2. **BSV21 is for NFTs** (art, collectibles, gaming items)
3. **1Sat Ordinals provide the foundation** for both protocols
4. **UTXO model** gives true ownership and parallel processing
5. **Low fees** enable micro-transactions and mass adoption
6. **Fair launch** model supports community-driven tokens

## Check Your Understanding

1. What is the difference between BSV20 and BSV21?
2. Why do tokens use 1 satoshi outputs?
3. What does "fair launch" mean in BSV20 context?
4. How is a token ID constructed for BSV21?
5. Name three use cases for BSV20 tokens.

## What's Next?

The next lesson covers BSV20 fungible tokens in depth, including how to deploy, mint, and transfer them using js-1sat-ord.

[→ Continue to Lesson 10.2: Fungible Tokens (BSV20)](./lesson-02-fungible-tokens.md)

---

## Additional Resources

- [1Sat Ordinals Docs](https://docs.1satordinals.com/) - Official documentation
- [BSV20 Specification](https://docs.1satordinals.com/bsv20) - Protocol spec
- [BSV21 Standard](https://docs.1satordinals.com/bsv21) - NFT standard
- [js-1sat-ord GitHub](https://github.com/shruggr/js-1sat-ord) - Library source code
- [BRC Standards](https://brc.dev/) - Bitcoin Request for Comments

---

**Tip**: Always check the 1Sat marketplace before deploying a new BSV20 ticker. Popular tickers may already be taken.
