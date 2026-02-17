# Module 7: 1Sat Ordinals & NFTs

![Ordinals & NFTs](../../../assets/images/level-2/header-ordinals-nfts.png)

## Learning Objectives

- Understand the 1Sat Ordinals protocol and how it differs from other NFT systems
- Create various types of inscriptions (text, HTML, images, metadata)
- Build collections and manage rare satoshis
- Understand fungible tokens (BSV-20, BSV-21) on the ordinals protocol
- Build a complete NFT marketplace with minting, trading, and collection features

**Estimated Time:** 10-12 hours

## Prerequisites
- Completed Module 1-6 (Bitcoin fundamentals through BAP)
- Understanding of transactions and UTXOs
- Basic knowledge of JSON and metadata structures

## Lessons

### Lesson 7.1: Introduction to 1Sat Ordinals
[→ Start Lesson](./lesson-01-intro-ordinals.md)

**Topics Covered:**
- What are 1Sat Ordinals vs traditional NFTs
- Ordinal theory and satoshi tracking
- Why ordinals matter for BSV
- Comparison with other blockchain NFT systems

### Lesson 7.2: The Inscription Process
[→ Start Lesson](./lesson-02-inscription-process.md)

**Topics Covered:**
- Understanding inscription mechanics and structure
- Using js-1sat-ord library for ordinal creation
- Creating text, image, HTML, and JSON inscriptions
- UTXO management for ordinals
- Cost calculation and optimization
- Error handling and verification

### Lesson 7.3: Collections and Metadata
[→ Start Lesson](./lesson-03-collections-metadata.md)

**Topics Covered:**
- Collection architecture (parent-child relationships)
- Bitcoin Schema standards (MAP, B://, SIGMA)
- Creating collection parents and items
- Trait systems and rarity calculation
- Provenance and authenticity verification
- Metadata best practices

### Lesson 7.4: Trading and Transfers
[→ Start Lesson](./lesson-04-trading-transfers.md)

**Topics Covered:**
- UTXO-based ordinal ownership
- Sending ordinals to other addresses
- Creating marketplace listings
- Purchasing listed ordinals
- Offer and auction systems
- Marketplace API integration

### Lesson 7.5: Advanced Ordinals
[→ Start Lesson](./lesson-05-advanced-ordinals.md)

**Topics Covered:**
- Parent-child inscription relationships
- Recursive inscriptions and composition
- ORDFS (Ordinal File System) usage
- Interactive ordinals and on-chain games
- Generative art ordinals
- Best practices for advanced techniques

### Lesson 7.6: ORDFS Gateway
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

### Workshop 7A: Simple Ordinal Creator
[→ Start Workshop](./workshop-ordinal-creator.md)

Build a command-line tool that:
- Creates text and image inscriptions
- Handles metadata properly
- Tracks creation costs
- Verifies successful inscription

**Duration:** 2 hours

### Workshop 7B: NFT Collection Generator
[→ Start Workshop](./workshop-collection-generator.md)

Build a tool to:
- Generate art collections with traits
- Create proper metadata schemas
- Batch mint collections efficiently
- Track rarity and distribution

**Duration:** 3 hours

### Workshop 7C: Token System Implementation
[→ Start Workshop](./workshop-token-system.md)

Implement:
- BSV-20 token deployment
- Minting and transfer logic
- Balance tracking system
- Integration with wallets

**Duration:** 2 hours

## Module Assessment

### Quiz: Ordinals and Tokens
[→ Take Quiz](./quiz-ordinals.md)

- 25 multiple choice questions
- Protocol specifications
- Technical implementation
- Best practices
- 80% passing score

### Project: NFT Marketplace
[→ View Project](./project-nft-marketplace.md)

Build a complete NFT marketplace featuring:
- Ordinal minting interface
- Collection browsing
- Trading functionality
- Rarity analysis
- BSV-20 token integration

**Estimated Time:** 8-10 hours
**Technologies:** Next.js, js-1sat-ord, 1Sat Ordinals APIs

## Additional Resources

### Official Documentation
- [1Sat Ordinals Documentation](https://docs.1satordinals.com/) - Complete protocol specs
- [1Sat Ordinals Protocol Specification](https://docs.1satordinals.com/protocol-specification) - Technical details
- [BSV-20 Token Standard](https://docs.1satordinals.com/fungible-tokens/bsv-20) - Fungible tokens
- [BSV-21 Standard](https://docs.1satordinals.com/fungible-tokens/bsv-21) - Advanced tokens

### Development Libraries
- [js-1sat-ord](https://www.npmjs.com/package/js-1sat-ord) - JavaScript library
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

- [ ] Complete all 7 lessons
- [ ] Finish 3 hands-on workshops
- [ ] Pass the ordinals quiz (80%+)
- [ ] Submit NFT marketplace project
- [ ] Create at least 3 test ordinals
- [ ] Deploy a BSV-20 token
- [ ] Join ordinals community discussions

## Key Concepts to Master

### Technical Concepts
- **Ordinal Theory**: How satoshis are tracked and numbered
- **Inscription Process**: How data gets embedded in transactions
- **Metadata Schemas**: Structured data for collections
- **Token Standards**: BSV-20 and BSV-21 implementations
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