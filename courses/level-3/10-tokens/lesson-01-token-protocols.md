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
- **BSV20**: Fungible tokens identified by a ticker
- **BSV21**: Fungible tokens identified by their deployment outpoint
- **NFTs**: 1Sat Ordinal inscriptions, with MAP metadata for collections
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

### BSV20 Tooling Note

The current `@1sat/actions` token module is BSV21-first. Do not use a BSV21
deployment helper and label the result BSV20. When maintaining a BSV20 system,
use protocol-specific legacy tooling and test its indexer compatibility.

## BSV21: Fungible Tokens with Outpoint IDs

BSV21 is a fungible token protocol. Unlike ticker-based BSV20, a BSV21 token's
deployment outpoint is its identity, so two deployments may use the same symbol
without being the same asset.

### Protocol and API Model

The current `@1sat/actions` implementation supports fixed-supply and
authority-based BSV21 deployments. The CLI exposes both paths:

```bash
# Fixed supply; the result includes tokenId = <deploy-txid>_0
1sat tokens deploy-mint --symbol POINTS --amount 1000000 --decimals 2

# Mintable supply; keep the returned auth outpoint safe
1sat tokens deploy-auth --symbol CREDITS --decimals 0
1sat tokens mint --token-id <deploy-txid>_0 --amount 1000

1sat tokens send --token-id <deploy-txid>_0 --to <address> --amount 250
```

### BSV21 Characteristics

1. **Fungible**: Units with the same token ID and amount are interchangeable
2. **Outpoint identity**: The deployment outpoint is the token ID
3. **Explicit decimals**: Display precision is part of the token definition
4. **Fixed or authorized minting**: Deployment selects the supply model
5. **UTXO balances**: Transfers split and merge token amounts

### Real-World NFT Example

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
| **Type** | Fungible | Fungible |
| **Identity** | Ticker | Deployment outpoint (`txid_vout`) |
| **Units** | Interchangeable per ticker | Interchangeable per token ID |
| **Divisibility** | Protocol-defined | Explicit `decimals` value |
| **Supply** | Deploy/mint rules | Fixed supply or an authorization UTXO |
| **Collections** | Not part of the token protocol | Not part of the token protocol; use MAP metadata |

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

1. **Loyalty and reward points** with a unique issuer-defined token ID
2. **Game currencies** that need split and merge transfers
3. **Credits and vouchers** with fixed or authorized minting
4. **Tokenized shares** where symbol collisions must not identify the asset

NFT art, collectibles, and unique game items use 1Sat Ordinal inscriptions.
MAP `collection` and `collectionItem` records group those inscriptions.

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
```bash
1sat tokens deploy-mint \
  --symbol ASSET \
  --amount 1000000 \
  --decimals 0 \
  --to <founder-address>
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
- Deployment and transfer fees depend on serialized transaction size
- Token transfers normally carry small scripts, unlike media inscriptions
- Estimate fees from the actual transaction instead of hard-coding a USD price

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
- **BSV21**: BSV-specific fungible token protocol with outpoint identity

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

Collection IDs identify ordinal collection inscriptions; they are MAP metadata,
not BSV21 token IDs.

## Checking Token Balances

```bash
1sat tokens balances
1sat tokens list --token-id <deploy-txid>_0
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
- Token ID must be the deployment outpoint
- Input and output amounts must balance unless the mint authorization permits supply creation
- Decimal precision is defined by the deployment
- Transfers must preserve the BSV21 locking-script rules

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
2. **BSV21 is also fungible**, but uses the deployment outpoint as identity
3. **NFTs are 1Sat Ordinal inscriptions**; MAP metadata links collections and items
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

The next lesson covers fungible tokens in depth using `@1sat/actions` and the
`1sat` CLI, with legacy `js-1sat-ord` notes where migration matters.

[→ Continue to Lesson 10.2: Fungible Tokens (BSV20)](./lesson-02-fungible-tokens.md)

---

## Additional Resources

- [`@1sat/actions`](https://www.npmjs.com/package/@1sat/actions) - Current wallet actions
- [js-1sat-ord GitHub](https://github.com/shruggr/js-1sat-ord) - Library source code
- [BRC Standards](https://brc.dev/) - Bitcoin Request for Comments

---

**Tip**: Always check the 1Sat marketplace before deploying a new BSV20 ticker. Popular tickers may already be taken.
