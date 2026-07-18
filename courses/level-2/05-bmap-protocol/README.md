# Module 5: BMAP Protocol - Data on Bitcoin

![BMAP Protocol](../../../assets/images/level-2/header-bmap-protocol.png)

## Learning Objectives

- Understand how OP_RETURN enables data storage on Bitcoin
- Master the BMAP (Bitcoin Metadata and Attributes Protocol) structure
- Write structured data using MAP, B, and AIP protocols
- Query and index on-chain data efficiently
- Build applications that use on-chain metadata and content
- Understand the role of BMAP in the BSV ecosystem

**Estimated Time:** 10-12 hours

## Prerequisites
- Completed Level 1 (Bitcoin fundamentals through transaction building)
- Understanding of transaction structure and scripts
- Basic knowledge of JSON and metadata structures
- Familiarity with TypeScript or JavaScript

## Lessons

### Lesson 5.1: Understanding OP_RETURN
[→ Start Lesson](./lesson-01-op-return.md)

**Topics Covered:**
- What is OP_RETURN and how it works
- Data storage capabilities and limits
- OP_RETURN vs other data storage methods
- Script structure for data transactions
- False return scripts and optimization

### Lesson 5.2: BMAP Protocol Structure
[→ Start Lesson](./lesson-02-bmap-structure.md)

**Topics Covered:**
- BMAP architecture and design principles
- Multiple protocol composition (MAP, B, AIP, SIGMA)
- Protocol prefix standards
- Metadata schema design
- Interoperability between protocols

### Lesson 5.3: Writing Data to Bitcoin
[→ Start Lesson](./lesson-03-writing-data.md)

**Topics Covered:**
- Creating MAP (Magic Attribute Protocol) transactions
- Using B:// protocol for content addressing
- Adding AIP author signatures with the `15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva` identifier
- Using the distinct `SIGMA` transaction-bound authorship protocol (`BSM` is usually its algorithm field)
- Combining multiple protocols in one transaction

### Lesson 5.4: Querying BMAP Data
[→ Start Lesson](./lesson-04-querying-data.md)

**Topics Covered:**
- Understanding BMAP indexers
- Querying transactions by protocol
- JungleBus for real-time streaming
- Building custom indexers
- API integration patterns

### Lesson 5.5: Building BMAP Applications
[→ Start Lesson](./lesson-05-bmap-applications.md)

**Topics Covered:**
- On-chain social applications (BSocial)
- Content management systems
- Metadata-driven marketplaces
- Real-world BMAP use cases
- Best practices and optimization

### Lesson 5.6: BSocial Protocol
[→ Start Lesson](./lesson-06-bsocial-protocol.md)

**Topics Covered:**
- BSocial protocol overview and structure
- Creating posts, replies, likes, and reposts
- Following and unfollowing users
- Reading social feeds from Sigma Identity API
- Real-time updates with JungleBus
- Building complete BSocial client applications

## Hands-On Workshops

### Workshop 5A: Data Transaction Builder
[→ Start Workshop](./workshop-data-builder.md)

Build a CLI tool that:
- Creates OP_RETURN data transactions
- Supports MAP metadata
- Handles B:// content storage
- Adds AIP signatures
- Broadcasts to network

**Duration:** 2 hours

### Workshop 5B: On-Chain Note Taking App
[→ Start Workshop](./workshop-notes-app.md)

Build a web application to:
- Create notes stored on-chain
- Use MAP for metadata (title, tags, timestamp)
- Query and display your notes
- Search by tags and content
- Export notes history

**Duration:** 3 hours

### Workshop 5C: BMAP Indexer
[→ Start Workshop](./workshop-indexer.md)

Implement a basic indexer:
- Subscribe to BMAP transactions
- Parse multiple protocol formats
- Store in database
- Provide query API
- Real-time updates

**Duration:** 3 hours

## Module Assessment

### Quiz: BMAP and On-Chain Data
[→ Take Quiz](./quiz-bmap.md)

- 25 multiple choice questions
- OP_RETURN and script structure
- Protocol specifications
- Indexing and querying
- 80% passing score

### Project: On-Chain Content Platform
[→ View Project](./project-content-platform.md)

Build a complete content platform featuring:
- User-generated content storage
- MAP metadata for organization
- Search and filtering
- Real-time updates
- Social features (likes, comments)

**Estimated Time:** 8-10 hours
**Technologies:** Next.js, @bsv/sdk, JungleBus, PostgreSQL

## Additional Resources

### Protocol Documentation
- [BMAP Specification](https://bmap.app/) - Official BMAP docs
- [MAP Protocol](https://map.sv/) - Magic Attribute Protocol
- [B:// Protocol](https://b.bitdb.network/) - Bitcoin file protocol
- [AIP Specification](https://github.com/BitcoinFiles/AUTHOR_IDENTITY_PROTOCOL) - Author Identity Protocol
- [BitcoinSchema.org](https://bitcoinschema.org/) - All BSV schemas

### Development Libraries
- [@bsv/sdk](https://www.npmjs.com/package/@bsv/sdk) - Core SDK with OP_RETURN support
- [bmap-js](https://www.npmjs.com/package/bmap-js) - BMAP transaction builder
- [planaria](https://planaria.network/) - Indexing framework
- [JungleBus](https://junglebus.gorillapool.io/) - Real-time transaction streaming

### Indexers and APIs
- [Bitbus](https://bitbus.network/) - BMAP indexer
- [WhatsOnChain](https://whatsonchain.com/) - Block explorer API
- [GorillaPool APIs](https://gorilla.gorillapool.io/) - Multiple indexing services
- [Sigma Identity API](https://api.sigmaidentity.com/) - Social and identity data

### Community Resources
- [Discord: #bmap](https://discord.gg/bitcoinsv) - Protocol discussions
- [GitHub: BMAP](https://github.com/rohenaz/bmap) - Code examples
- [BitcoinSchema Registry](https://bitcoinschema.org/schemas) - Protocol registry

## Real-World Examples

### Production BMAP Applications
1. **Social Platforms**
   - BSocial - On-chain social network
   - Twetch - Twitter-like platform
   - Bit.sv - Microblogging

2. **Content Management**
   - BitPaste - Pastebin alternative
   - Bit.sv files - File storage
   - WeatherSV - Weather data archive

3. **Data Marketplaces**
   - Preev - Price feed data
   - BitBoss - Game data storage
   - Various IoT data platforms

4. **Identity and Reputation**
   - Sigma Identity - BAP profiles
   - RelayX - User profiles
   - PayMail directory services

## Module Completion Checklist

- [ ] Complete all 6 lessons
- [ ] Finish 3 hands-on workshops
- [ ] Pass the BMAP quiz (80%+)
- [ ] Submit content platform project
- [ ] Create at least 5 test BMAP transactions
- [ ] Create a BSocial post on mainnet
- [ ] Query data from a public indexer
- [ ] Join BMAP community discussions

## Key Concepts to Master

### Technical Concepts
- **OP_RETURN**: Bitcoin's data storage opcode
- **BMAP Structure**: Multi-protocol transaction format
- **Protocol Prefixes**: Standard identifiers (MAP, B, AIP, etc.)
- **Indexing**: Parsing and storing on-chain data
- **Content Addressing**: B:// protocol for file references

### Practical Skills
- Creating data transactions with @bsv/sdk
- Building multi-protocol outputs
- Querying indexers efficiently
- Real-time data streaming
- Application architecture for on-chain data

### Business Understanding
- Cost economics of on-chain data
- When to use BMAP vs other storage
- Privacy considerations
- Scalability patterns
- Regulatory compliance

## What's Next

After completing this module, you can move on to:
- **Module 6: Bitcoin Attestation Protocol** - Identity and attestations
- **Module 7: 1Sat Ordinals** - NFTs with BMAP metadata
- **Level 3: Advanced Systems** - Building production indexers

---

**Tip:** Start with simple MAP transactions before combining multiple protocols. Understanding how indexers parse your data will help you design better schemas.

**Goal:** By the end of this module, you should understand how major BSV applications store and retrieve data, and be able to build your own on-chain data-driven applications.

## Why BMAP Matters

BMAP represents a fundamental shift in how we think about data:
- **Permanent Storage**: Data never disappears
- **Timestamped**: Immutable proof of when data was created
- **Censorship Resistant**: No central authority can remove data
- **Globally Accessible**: Anyone can read the blockchain
- **Low Cost**: BSV's scaling makes data storage affordable

This module is critical for understanding how the BSV ecosystem differs from other blockchains and why applications built on BSV have unique advantages.
