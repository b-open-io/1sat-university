# Module 3: 1Sat Ordinals & NFTs

![Ordinals & NFTs](../../../assets/images/level-2/header-ordinals-nfts.png)

## Learning Objectives

- Understand the 1Sat Ordinals protocol and how it differs from other NFT systems
- Create various types of inscriptions (text, HTML, images, metadata)
- Create inscriptions with wallet-native `@1sat/actions` and the `1sat` CLI
- Build collections using the implemented MAP collection metadata
- Transfer, list, buy, and cancel ordinal listings without confusing NFTs with BSV-21 fungible tokens

**Estimated Time:** 10-12 hours

## Prerequisites
- Completed Level 2 Modules 1-2
- Understanding of transactions and UTXOs
- Basic knowledge of JSON and metadata structures

## Lessons

### Lesson 3.1: Introduction to 1Sat Ordinals
[→ Start Lesson](./lesson-01-intro-ordinals.md)

**Topics Covered:**
- What are 1Sat Ordinals vs traditional NFTs
- Ordinal theory and satoshi tracking
- Why ordinals matter for BSV
- Comparison with other blockchain NFT systems

### Lesson 3.2: The Inscription Process
[→ Start Lesson](./lesson-02-inscription-process.md)

**Topics Covered:**
- Understanding inscription mechanics and structure
- Using the `inscribe` action and `1sat ordinals mint`
- Creating text, image, HTML, and JSON inscriptions
- UTXO management for ordinals
- Cost calculation and optimization
- Error handling and verification

### Lesson 3.3: Collections and Metadata
[→ Start Lesson](./lesson-03-collections-metadata.md)

**Topics Covered:**
- Collection architecture (parent-child relationships)
- Bitcoin Schema standards (MAP, B://, SIGMA)
- Creating collection parents and items
- Trait systems and rarity calculation
- Provenance and authenticity verification
- Metadata best practices

### Lesson 3.4: Trading and Transfers
[→ Start Lesson](./lesson-04-trading-transfers.md)

**Topics Covered:**
- UTXO-based ordinal ownership
- Sending ordinals to other addresses
- Creating marketplace listings
- Purchasing listed ordinals
- Offer and auction systems
- Marketplace API integration

### Lesson 3.5: Advanced Ordinals
[→ Start Lesson](./lesson-05-advanced-ordinals.md)

**Topics Covered:**
- Parent-child inscription relationships
- Recursive inscriptions and composition
- ORDFS (Ordinal File System) usage
- Interactive ordinals and on-chain games
- Generative art ordinals
- Best practices for advanced techniques

### Lesson 3.6: ORDFS Gateway
[→ Start Lesson](./lesson-06-ordfs-gateway.md)

**Topics Covered:**
- Understanding ORDFS as HTTP gateway for on-chain content
- ORDFS URL structure and API patterns
- Query parameters for content manipulation
- Sequence versioning for updatable inscriptions
- Directory-based inscriptions (ord-fs/json)
- Recursive inscription composition
- Building production apps with ORDFS
- Caching strategies and performance optimization

## Hands-On Workshops

### Workshop 3A: Simple Ordinal Creator
[→ Start Workshop](./workshop-ordinal-creator.md)

Build a command-line tool that:
- Creates text and image inscriptions
- Handles metadata properly
- Tracks creation costs
- Verifies successful inscription

**Duration:** 2 hours

### Workshop 3B: NFT Collection Generator

**Extension brief:** Apply Lesson 3.3 to generate a small collection with `mintCollection` and `mintCollectionItem`. This repository does not currently include a separate workshop file.

Build a tool to:
- Generate art collections with traits
- Create proper metadata schemas
- Batch mint collections efficiently
- Track rarity and distribution

**Duration:** 3 hours

### Workshop 3C: Token System Implementation

**Extension brief:** Explore BSV-21 separately as a fungible-token exercise. This repository does not currently include a separate workshop file.

Implement:
- BSV-20 token deployment
- Minting and transfer logic
- Balance tracking system
- Integration with wallets

**Duration:** 2 hours

## Module Assessment

### Self-Check: Ordinals and Tokens

Use the lesson questions as the module self-check; there is no separate quiz file in this repository.

- 25 multiple choice questions
- Protocol specifications
- Technical implementation
- Best practices
- 80% passing score

### Project: NFT Marketplace

**Suggested capstone:** Build the marketplace described below. There is no separate project brief file in this repository.

Build a complete NFT marketplace featuring:
- Ordinal minting interface
- Collection browsing
- Trading functionality
- Rarity analysis
- BSV-20 token integration

**Estimated Time:** 8-10 hours
**Technologies:** Next.js, `@1sat/actions`, a BRC-100 wallet, and 1Sat services

## Additional Resources

### Official Documentation
- [1Sat Ordinals Documentation](https://docs.1satordinals.com/) - Complete protocol specs
- [1Sat Ordinals Protocol Specification](https://docs.1satordinals.com/protocol-specification) - Technical details
- [BSV-20 Token Standard](https://docs.1satordinals.com/fungible-tokens/bsv-20) - Fungible tokens
- [BSV-21 Standard](https://docs.1satordinals.com/fungible-tokens/bsv-21) - Fungible tokens, not NFTs

### Development Libraries
- [`@1sat/actions`](https://www.npmjs.com/package/@1sat/actions) - Current wallet-native actions
- [`@1sat/cli`](https://www.npmjs.com/package/@1sat/cli) - Current `1sat` command-line client
- [`js-1sat-ord`](https://www.npmjs.com/package/js-1sat-ord) - Legacy library for maintaining migrated applications
- [1Sat Ordinals APIs](https://docs.1satordinals.com/public-apis) - REST endpoints
- [Test Vectors](https://docs.1satordinals.com/test-vectors) - Protocol validation

### Community Resources
- [1Sat Ordinals Marketplace](https://1satordinals.com/) - Live examples
- [Discord: #ordinals](https://discord.gg/1sat) - Developer discussions
- [GitHub Examples](https://github.com/1sat-ordinals) - Code repositories

### Advanced Topics
- [Handling Large Files](https://docs.1satordinals.com/handling-large-files) - Optimization
- [Ordinal Lock](https://docs.1satordinals.com/ordinal-lock) - Security features
- [PSBTs for Ordinals](https://docs.1satordinals.com/partially-signed-transactions) - Advanced transactions
- [ORDFS Gateway](https://ordfs.network) - HTTP gateway for on-chain content
- [go-ordfs-server](https://github.com/b-open-io/go-ordfs-server) - ORDFS implementation

## Real-World Examples

### Successful Ordinal Projects
1. **Art Collections**
   - CryptoPunks BSV
   - Pixel Zoide
   - BSV Apes

2. **Utility NFTs**
   - Event tickets
   - Membership cards
   - Certificates

3. **Gaming Assets**
   - In-game items
   - Character NFTs
   - Achievement badges

4. **Interactive NFTs**
   - HTML/CSS/JS inscriptions
   - Mini-games
   - Dynamic content

## Module Completion Checklist

- [ ] Complete all 6 lessons
- [ ] Finish the hands-on workshop
- [ ] Complete the lesson self-check questions
- [ ] Draft or implement the suggested marketplace capstone
- [ ] Create at least 3 test ordinals
- [ ] Deploy a BSV-20 token
- [ ] Join ordinals community discussions

## Key Concepts to Master

### Technical Concepts
- **Ordinal Theory**: How satoshis are tracked and numbered
- **Inscription Process**: How data gets embedded in transactions
- **Metadata Schemas**: Structured data for collections
- **Asset Boundaries**: 1Sat Ordinals are NFTs; BSV-21 is a separate fungible-token protocol
- **UTXO Management**: Handling ordinal transfers

### Practical Skills
- Creating various inscription types
- Building collection management systems
- Implementing token functionality
- Optimizing for cost and efficiency
- Security best practices

### Business Understanding
- NFT market dynamics
- Collection valuation
- Rarity and provenance
- Legal considerations
- Platform economics

## What's Next

After completing this module, you can move on to:
- **Module 8: Authentication Systems** - Secure ordinal ownership
- **Level 3: Advanced Systems** - Real-time ordinal tracking
- **Level 4: Production Applications** - Building ordinal marketplaces

---

**Tip:** Start with simple text inscriptions before moving to complex collections. Understanding the basics thoroughly will make advanced features much easier to implement.

**Goal:** By the end of this module, you should be able to launch your own ordinal collection and understand how major NFT marketplaces work under the hood.
