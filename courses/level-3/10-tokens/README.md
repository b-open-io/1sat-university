# Module 10: Token Systems - BSV20 and BSV21

![Tokens](../../../assets/images/level-3/header-tokens.png)

## Learning Objectives

After completing this module, you will:
- Understand token protocols on Bitcoin SV (BSV20 and BSV21)
- Master fungible token creation, minting, and transfers
- Distinguish fungible token protocols from 1Sat Ordinal NFTs and MAP collections
- Implement token balance tracking and UTXO management
- Integrate with DEX platforms and marketplaces
- Build production-ready token applications

## Estimated Time: 10-12 hours

## Prerequisites
- Completed Level 1 and Level 2 (especially Module 7: 1Sat Ordinals)
- Strong understanding of UTXO model and transaction building
- Familiarity with `@1sat/actions` or the `1sat` CLI
- Understanding of ordinal inscriptions
- Knowledge of @bsv/sdk transaction construction

## Lessons

### Lesson 10.1: Token Protocol Overview
[→ Start Lesson](./lesson-01-token-protocols.md)

**Topics Covered:**
- History of Bitcoin tokens
- BSV20 vs BSV21 comparison
- Token protocol specifications
- Use cases and economics
- Ecosystem overview

### Lesson 10.2: Fungible Tokens (BSV20 and BSV21)
[→ Start Lesson](./lesson-02-fungible-tokens.md)

**Topics Covered:**
- BSV20 protocol structure
- Deploying fungible tokens
- Minting token supply
- Transfer mechanics
- Balance tracking with UTXOs

### Lesson 10.3: NFT Standards (1Sat Ordinals + MAP)
[→ Start Lesson](./lesson-03-nft-standards.md)

**Topics Covered:**
- Ordinal inscriptions and MAP collection metadata
- Creating NFT collections
- Metadata standards
- Collection management
- Royalties and provenance

### Lesson 10.4: Token Transfers
[→ Start Lesson](./lesson-04-token-transfers.md)

**Topics Covered:**
- Transfer mechanics and validation
- Multi-recipient distributions
- Token splitting and merging
- Balance verification
- Error handling

### Lesson 10.5: DEX Trading
[→ Start Lesson](./lesson-05-dex-trading.md)

**Topics Covered:**
- Decentralized exchange concepts
- Creating token listings
- Liquidity pools
- Swaps and trading
- Market making

## Hands-On Workshops

### Workshop 10A: Token Launcher
[→ Start Workshop](./workshop-token-launcher.md)

Build a CLI tool that:
- Deploys BSV20 tokens
- Manages token supply
- Transfers to multiple recipients
- Tracks balances
- Exports token metadata

**Duration:** 2-3 hours

### Workshop 10B: NFT Collection Manager
[→ Start Workshop](./workshop-nft-collection.md)

Build a web application to:
- Create 1Sat Ordinal collections
- Batch mint NFTs with metadata
- Display collection gallery
- Track ownership
- Handle transfers

**Duration:** 3-4 hours

### Workshop 10C: Token DEX Interface
[→ Start Workshop](./workshop-dex-interface.md)

Implement a trading interface:
- Browse token listings
- Create buy/sell orders
- Execute swaps
- Manage liquidity
- Display market data

**Duration:** 4-5 hours

## Module Assessment

### Quiz: Token Systems
[→ Take Quiz](./quiz-tokens.md)

- 30 multiple choice questions
- BSV20 vs BSV21 differences
- Token transfer mechanics
- DEX concepts
- 80% passing score

### Project: Full-Stack Token Platform
[→ View Project](./project-token-platform.md)

Build a complete token platform featuring:
- Token creation dashboard
- Portfolio tracker
- Trading interface
- Collection explorer
- Analytics and charts

**Estimated Time:** 12-15 hours
**Technologies:** Next.js, `@1sat/actions`, `@bsv/sdk`, PostgreSQL, Vercel

## Additional Resources

### Protocol Documentation
- [1Sat Ordinals](https://1satordinals.com/) - Official ordinals platform
- [BRC Standards](https://brc.dev/) - Bitcoin Request for Comments

### Development Libraries
- [js-1sat-ord](https://www.npmjs.com/package/js-1sat-ord) - Core token library
- [@bsv/sdk](https://www.npmjs.com/package/@bsv/sdk) - Bitcoin SDK
- [1sat-indexer](https://github.com/shruggr/1sat-indexer) - Token indexing

### APIs and Indexers
- [1Sat API](https://ordinals.gorillapool.io/api/) - Token data and marketplace
- [GorillaPool](https://gorilla.gorillapool.io/) - UTXO and token APIs
- [WhatsOnChain](https://whatsonchain.com/) - Block explorer

### Community Resources
- [Discord: #tokens](https://discord.gg/bitcoinsv) - Token discussions
- [1Sat Ordinals Discord](https://discord.gg/1sat) - Official community
- [GitHub: js-1sat-ord](https://github.com/shruggr/js-1sat-ord) - Code examples

## Real-World Examples

### Production Token Applications
1. **Fungible Tokens**
   - Loyalty points platforms
   - Gaming currencies
   - Stablecoins and wrapped assets
   - Community tokens

2. **NFT Collections**
   - Art collections
   - Gaming assets
   - Digital collectibles
   - Membership tokens

3. **DEX Platforms**
   - 1Sat Ordinals Marketplace
   - Token swap platforms
   - Liquidity pools
   - Order books

4. **Token Infrastructure**
   - Portfolio trackers
   - Token analytics
   - Market data aggregators
   - Wallet integrations

## Module Completion Checklist

- [ ] Complete all 5 lessons
- [ ] Finish 3 hands-on workshops
- [ ] Pass the tokens quiz (80%+)
- [ ] Submit token platform project
- [ ] Deploy at least one test token
- [ ] Create a small NFT collection
- [ ] Execute a test trade on 1Sat marketplace
- [ ] Join token community discussions

## Key Concepts

### Technical Concepts
- **BSV20**: Fungible token protocol using ordinal inscriptions
- **BSV21**: Fungible token protocol identified by a deployment outpoint
- **NFT collections**: 1Sat Ordinal inscriptions linked by MAP `collection` and `collectionItem` metadata
- **Token UTXO**: Each token amount is a separate UTXO
- **Split/Merge**: Dividing or combining token amounts
- **Atomic Swaps**: Trustless token exchanges

### Practical Skills
- Deploying and transferring tokens with `@1sat/actions` or `1sat tokens`
- Managing token UTXOs efficiently
- Building token transfer logic
- Integrating marketplace APIs
- Creating DEX interfaces

### Business Understanding
- Token economics and supply management
- Pricing and market dynamics
- Liquidity provision
- Regulatory considerations
- Community building

## What's Next

After completing this module, you can continue to:
- **Module 11: Advanced Cryptography** - Sigma protocols and encryption
- **Module 12: AI Integration** - MCP and AI-powered tools
- **Level 4: Production Applications** - Build scalable token platforms

---

**Tip**: Start with small token amounts when testing. Token transfers are irreversible, so always verify addresses and amounts before broadcasting transactions.

**Goal**: Launch your own token, build a collection, and integrate with existing marketplaces.

## Why Token Systems Matter

Tokens on BSV represent a significant advancement in digital assets:
- **True Ownership**: Non-custodial, on-chain assets
- **Micro-Transactions**: 1 satoshi ordinals enable tiny denominations
- **Scalability**: BSV's massive blocks support millions of tokens
- **Low Fees**: Transaction costs measured in fractions of cents
- **Composability**: Tokens work with all BSV infrastructure

BSV20 and BSV21 use Bitcoin's security model while providing rich token functionality. Unlike other blockchains, BSV tokens are true UTXOs with all the properties of Bitcoin transactions.
