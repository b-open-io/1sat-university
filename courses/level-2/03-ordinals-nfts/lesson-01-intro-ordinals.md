# Lesson 3.1: Introduction to 1Sat Ordinals

## What Are 1Sat Ordinals?

1Sat Ordinals are NFTs and digital assets on the Bitcoin SV blockchain. Unlike traditional NFT systems that rely on external metadata storage, 1Sat Ordinals embed the actual data directly into Bitcoin transactions, creating immutable and self-contained digital assets.

## Learning Objectives

- How 1Sat Ordinals differ from traditional NFTs
- Core concepts of ordinal theory
- Advantages of on-chain data storage
- Different types of ordinal inscriptions
- The relationship between ordinals and BSV's scaling capabilities

## The Problem with Traditional NFTs

### Off-Chain Dependencies
Most NFT systems have critical flaws:

```javascript
// Traditional NFT (simplified)
const token = {
  tokenId: 123,
  tokenURI: 'https://example.com/metadata/123.json'
};

// The actual metadata lives off-chain:
// https://example.com/metadata/123.json
const metadata = {
  name: 'Cool NFT #123',
  image: 'https://ipfs.io/ipfs/QmXXX...',
  attributes: []
};
```

**Problems:**
-  **Link rot**: URLs can break
-  **Centralization**: Dependent on external servers
-  **Additional costs**: Hosting and maintenance
-  **Censorship**: Content can be removed

## The 1Sat Ordinals Solution

### On-Chain Data Storage
1Sat Ordinals solve these problems by storing everything on-chain:

```javascript
// 1Sat Ordinal transaction structure
const transaction = {
  inputs: [],
  outputs: [
    {
      satoshis: 1,
      script: {
        OP_0: true,
        OP_IF: true,
        data: {
          contentType: 'image/png',
          content: '<image-bytes>'
        },
        OP_ENDIF: true
      }
    }
  ]
};
```

**Advantages:**
-  **Immutable**: Data can't be changed or deleted
-  **Self-contained**: No external dependencies
-  **Timestamped**: Blockchain provides proof of creation time
-  **Transferable**: Ownership transfers with the UTXO

## 1Sat Ordinal Tracking Basics

### Origin outpoints

The 1Sat software stack identifies an inscription by its transaction outpoint and tracks an `origin` outpoint as the asset moves. Do not rely on BTC-style rarity numbering when building a 1Sat application. The wallet stores owned inscriptions in the `ordinals` basket with content-type and origin tags.

Historical ordinal theory numbers satoshis based on:

1. **Order of mining**: First satoshi mined gets number 0
2. **Block height**: Satoshis from earlier blocks have lower numbers
3. **Transaction position**: Earlier transactions in a block come first
4. **Output position**: Earlier outputs come first

```javascript
// Example ordinal numbering
const firstSatoshi = 0;  // Very first satoshi ever mined
const blockReward = 5000000000;  // 50 BTC in satoshis

// First satoshi of block 1
const block1FirstSat = blockReward;  // 5,000,000,000

// First satoshi of block 2  
const block2FirstSat = blockReward * 2;  // 10,000,000,000
```

### Inscription Process
To create an ordinal:

1. **Choose a satoshi** to inscribe (usually the first in a UTXO)
2. **Create inscription data** (image, text, HTML, etc.)
3. **Build a transaction** with an inscription envelope in an output locking script
4. **Broadcast transaction** to include in blockchain

## Types of Inscriptions

### 1. Text Inscriptions
Simple text stored on-chain:

```javascript
// Text inscription example
const textInscription = {
  contentType: 'text/plain',
  content: 'Hello, BSV Ordinals!'
};
```

### 2. Image Inscriptions
Images encoded as base64:

```javascript
// Image inscription example
const imageInscription = {
  contentType: 'image/png',
  content: Buffer.from(imageData).toString('base64')
};
```

### 3. HTML Inscriptions
Interactive content with HTML/CSS/JavaScript:

```html
<!-- HTML inscription example -->
<!DOCTYPE html>
<html>
<head>
    <style>
        body { background: linear-gradient(45deg, #ff6b6b, #4ecdc4); }
        .nft { animation: pulse 2s infinite; }
    </style>
</head>
<body>
    <div class="nft">
        <h1>Interactive NFT</h1>
        <button onclick="alert('Hello from the blockchain!')">Click me!</button>
    </div>
</body>
</html>
```

### 4. JSON Inscriptions
Structured content can be inscribed as `application/json`. Collection membership itself is expressed with the MAP fields implemented by the collection actions, not with an invented NFT token document:

```json
{
  "name": "Build receipt",
  "commit": "abc123",
  "builder": "alice"
}
```

### 5. ORDFS Directory Inscriptions
An `ord-fs/json` inscription can map paths to other inscription outpoints:

```json
{
  ".": "abc123def456..._0",
  "app.js": "def456abc123..._0"
}
```

## Current Tooling Quick Start

For command-line use, install the current CLI and let the wallet handle funding, change, and the inscription output:

```bash
bun add -g @1sat/cli
1sat init
1sat ordinals mint --file ./hello.txt
1sat ordinals list
```

Application code uses a BRC-100 wallet through `@1sat/actions`:

```typescript
import { createContext, inscribe } from '@1sat/actions'

const ctx = createContext(wallet, { chain: 'main' })
const result = await inscribe.execute(ctx, {
  base64Content: Buffer.from('Hello, 1Sat Ordinals!').toString('base64'),
  contentType: 'text/plain',
  map: { app: 'ordinal-course', type: 'post', name: 'Hello' }
})

if (result.error) throw new Error(result.error)
console.log(`${result.txid}_0`)
```

## Why BSV for Ordinals?

### Scalability
BSV's unlimited block size allows for:
- **Large files**: Images, videos, documents
- **Low fees**: Cost-effective inscription
- **Fast processing**: Quick confirmation times

### Cost Model

Inscription cost depends on serialized transaction size and the wallet's current satoshis-per-kilobyte fee policy. Calculate or preview the actual transaction instead of hard-coding fiat comparisons.

### Technical Advantages

1. **UTXO Model**: Natural ownership tracking
2. **Script Capabilities**: Complex logic support
3. **Data Storage**: No artificial size limits
4. **SPV**: Lightweight verification

## Ordinals vs Traditional NFTs

| Feature | Traditional NFTs | 1Sat Ordinals |
|---------|------------------|----------------|
| **Data Storage** | Off-chain (IPFS, servers) | On-chain (Bitcoin) |
| **Immutability** | Metadata can change | Truly immutable |
| **Dependencies** | External systems | Self-contained |
| **Ownership** | Smart contract | UTXO ownership |
| **Transfer** | Contract calls | Bitcoin transactions |
| **Verification** | Trust metadata | Cryptographic proof |
| **Cost** | High (gas fees) | Low (data fees) |
| **Scalability** | Limited by network | Unlimited scaling |

## Real-World Applications

### Art and Collectibles
- **Digital art collections** with on-chain provenance
- **Trading cards** with embedded game mechanics
- **Music albums** with interactive artwork

### Utility NFTs
- **Event tickets** that can't be counterfeited
- **Certificates** with permanent verification
- **Membership tokens** with embedded benefits

### Gaming Assets
- **In-game items** that persist beyond games
- **Character profiles** with stats and history
- **Achievement badges** with proof of completion

### Documents and Records
- **Legal documents** with timestamp proof
- **Academic credentials** with verification
- **Medical records** with patient control

## The 1Sat Ordinals Ecosystem

### Key Components

1. **Protocol Specification**: Rules for creating ordinals
2. **Indexer Services**: Track and resolve ordinals
3. **Marketplaces**: Trade and discover ordinals
4. **Development Libraries**: Tools for builders
5. **Wallet Support**: Store and manage ordinals

### Major Players

- **1SatOrdinals.com**: Primary marketplace
- **RelayX**: Wallet with ordinal support
- **HandCash**: Consumer-friendly wallet
- **Various indexers**: Track ordinal data

## Hands-On Exercise

### Explore Existing Ordinals

1. **Visit the marketplace**: https://1satordinals.com/
2. **Browse collections**: Look at different inscription types
3. **Examine metadata**: See how collections are structured
4. **Check transactions**: Use WhatsOnChain to see raw data

### Analysis Questions
- What makes certain ordinals more valuable?
- How do collections maintain consistency?
- What creative uses of HTML inscriptions do you see?
- How do rare satoshis affect pricing?

## Technical Deep Dive

### Inscription Script Structure

```javascript
// Simplified inscription script
const inscriptionScript = [
  'OP_0',               // Begin the non-executing envelope
  'OP_IF',              // Begin inscription
  'ord',                // Protocol identifier
  'OP_1',               // Field 1: MIME type
  'image/png',          // Content type
  'OP_0',               // Field 0: content
  '<image-data>',       // Actual content
  'OP_ENDIF'            // End inscription
];
```

### Resolution Process

1. **Transaction parsing**: Extract inscription data
2. **Content validation**: Verify format and structure
3. **Ordinal tracking**: Follow ownership through transfers
4. **Metadata extraction**: Parse collection information

## Common Misconceptions

### "Ordinals are just storing files on Bitcoin"
**Reality**: Ordinals create unique, trackable digital assets with provable ownership and transfer history.

### "The data makes Bitcoin too expensive"
**Reality**: BSV's scaling allows data storage at extremely low costs, often cheaper than traditional hosting.

### "Ordinals are just a fad"
**Reality**: They represent a fundamental improvement in digital asset technology with real utility.

## Key Takeaways

1. **1Sat Ordinals are truly decentralized NFTs** with on-chain data
2. **BSV's scaling makes ordinals practical** with low fees
3. **Multiple inscription types** enable diverse use cases
4. **Ordinal theory provides unique identification** for every satoshi
5. **The ecosystem is growing rapidly** with tools and marketplaces

## Check Your Understanding

1. What's the main difference between 1Sat Ordinals and traditional NFTs?
2. How does ordinal theory assign unique numbers to satoshis?
3. What are the five main types of inscriptions?
4. Why is BSV particularly suited for ordinals?
5. Name three real-world applications of ordinals beyond art.

## What's Next?

In the next lesson, we'll dive deeper into the different inscription types and formats, learning how to create each type and when to use them.

[→ Continue to Lesson 3.2: The Inscription Process](./lesson-02-inscription-process.md)

---

## Additional Resources

- [1Sat Ordinals Documentation](https://docs.1satordinals.com/)
- [Ordinal Theory Explained](https://docs.ordinals.com/)
- [BSV Scaling and Data Storage](https://wiki.bitcoinsv.io/)
- [1Sat Ordinals Marketplace](https://1satordinals.com/)

---

The first 1Sat Ordinal was inscribed in early 2023, and the ecosystem has grown to include thousands of collections and hundreds of thousands of individual ordinals.
