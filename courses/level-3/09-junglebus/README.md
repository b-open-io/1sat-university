# Module 9: Real-time Data - JungleBus and Streaming

![JungleBus](../../../assets/images/level-3/header-junglebus.png)

## Learning Objectives

After completing this module, you will:
- Understand event streaming architecture for blockchain data
- Master JungleBus subscriptions and real-time transaction processing
- Build custom indexers for specific protocols and use cases
- Implement efficient transaction parsing and protocol detection
- Scale event processing with queues and workers
- Deploy production-ready real-time BSV applications

## Estimated Time: 10-12 hours

## Prerequisites
- Completed Level 2 (Identity, Ordinals, BMAP)
- Strong understanding of transaction structure
- Proficiency with TypeScript or Go
- Basic knowledge of event-driven architecture
- Familiarity with event-driven application design

## Lessons

### Lesson 9.1: Event Streaming Architecture
[→ Start Lesson](./lesson-01-event-streaming.md)

**Topics Covered:**
- Why real-time blockchain data matters
- Event streaming vs polling architectures
- Streaming transport concepts and official JungleBus clients
- WebSocket alternatives
- Choosing the right streaming pattern

### Lesson 9.2: JungleBus Subscriptions
[→ Start Lesson](./lesson-02-junglebus-subscriptions.md)

**Topics Covered:**
- JungleBus architecture and API
- Creating subscriptions by address, protocol, or pattern
- Handling connection lifecycle
- Error recovery and reconnection strategies
- Subscription management at scale

### Lesson 9.3: Processing Blockchain Events
[→ Start Lesson](./lesson-03-processing-events.md)

**Topics Covered:**
- Transaction parsing strategies
- Protocol detection (BMAP, Ordinals, BSV21)
- Extracting metadata from OP_RETURN outputs
- Handling UTXO state changes
- Performance optimization techniques

### Lesson 9.4: Building Custom Indexers
[→ Start Lesson](./lesson-04-building-indexers.md)

**Topics Covered:**
- Indexer architecture patterns
- Database design for blockchain data
- Handling reorgs and chain updates
- Building queryable APIs
- Sync from genesis vs recent blocks

### Lesson 9.5: Scaling Event Processing
[→ Start Lesson](./lesson-05-scaling-processing.md)

**Topics Covered:**
- Message queues for transaction processing
- Worker pools and horizontal scaling
- State management across workers
- Monitoring and observability
- Production deployment strategies

## Hands-On Workshops

### Workshop 9A: JungleBus Client
[→ Start Workshop](./workshop-junglebus-client.md)

Build a JungleBus client that:
- Subscribes to multiple addresses
- Handles reconnections automatically
- Logs transactions to console
- Parses BMAP data
- Saves to database

**Duration:** 2 hours

### Workshop 9B: Real-time BSV Dashboard
[→ Start Workshop](./workshop-realtime-dashboard.md)

Create a live dashboard showing:
- Transaction feed for specific addresses
- Ordinals marketplace activity
- Token transfers (BSV21)
- Social posts (BSocial)
- Network statistics

**Duration:** 4 hours

### Workshop 9C: Protocol Indexer
[→ Start Workshop](./workshop-protocol-indexer.md)

Build a production indexer:
- Subscribe to all BMAP transactions
- Parse MAP, AIP, SIGMA protocols
- Store in PostgreSQL
- Provide REST API
- Real-time WebSocket updates

**Duration:** 4 hours

## Module Assessment

### Quiz: Real-time Data and JungleBus
[→ Take Quiz](./quiz-junglebus.md)

- 25 multiple choice questions
- Event streaming concepts
- JungleBus API and subscriptions
- Indexer architecture
- Scaling patterns
- 80% passing score

### Project: Live Ordinals Marketplace Tracker
[→ View Project](./project-marketplace-tracker.md)

Build a complete marketplace tracker featuring:
- Real-time listing detection
- Sale notifications
- Price history tracking
- Collection analytics
- Public API and WebSocket feed

**Estimated Time:** 10-12 hours
**Technologies:** Bun, Hono, JungleBus, PostgreSQL, WebSockets

## Additional Resources

### JungleBus Documentation
- [JungleBus API Docs](https://junglebus.gorillapool.io/) - Official documentation
- [GorillaPool Services](https://gorilla.gorillapool.io/) - All GP services
- [Public REST tip](https://junglebus.gorillapool.io/v1/block_header/tip) - No-key live endpoint

### Development Libraries
- [@bsv/sdk](https://www.npmjs.com/package/@bsv/sdk) - Transaction parsing
- [`@gorillapool/js-junglebus`](https://www.npmjs.com/package/@gorillapool/js-junglebus) - Official JavaScript client
- [better-sqlite3](https://www.npmjs.com/package/better-sqlite3) - Fast local database
- [bullmq](https://www.npmjs.com/package/bullmq) - Redis-based job queue

### Indexer Examples
- [Sigma Identity API](https://api.sigmaidentity.com/) - BSocial indexer
- [1Sat Ordinals API](https://ordinals.gorillapool.io/) - NFT and token indexer
- [WhatsOnChain](https://whatsonchain.com/) - General purpose indexer
- [Planaria](https://planaria.network/) - Indexing framework

### Monitoring Tools
- [Grafana](https://grafana.com/) - Metrics visualization
- [Prometheus](https://prometheus.io/) - Time-series database
- [Sentry](https://sentry.io/) - Error tracking
- [Datadog](https://www.datadoghq.com/) - APM and monitoring

## Real-World Examples

### Production JungleBus Applications
1. **Social Networks**
   - BSocial - Real-time post streaming
   - Sigma Identity - Profile updates
   - Twetch - Live feed updates

2. **NFT Marketplaces**
   - 1Sat Ordinals - Listing detection
   - RelayX - Sale notifications
   - Marketplace aggregators

3. **Analytics Platforms**
   - Transaction monitors
   - Wallet trackers
   - Protocol usage statistics
   - Network health dashboards

4. **Trading Bots**
   - DEX arbitrage
   - Token price tracking
   - Liquidity monitoring
   - Automated trading systems

## Module Completion Checklist

- [ ] Complete all 5 lessons
- [ ] Finish 3 hands-on workshops
- [ ] Pass the JungleBus quiz (80%+)
- [ ] Submit marketplace tracker project
- [ ] Create a working JungleBus subscription
- [ ] Build and deploy a custom indexer
- [ ] Implement error recovery in streaming client

## Key Concepts

### Technical Concepts
- **Event Streaming**: Push-based real-time data delivery
- **Subscription ID**: Dashboard-created server-side query used by official clients
- **Subscription Patterns**: Address, protocol, and wildcard subscriptions
- **Backpressure**: Managing fast producers and slow consumers
- **State Synchronization**: Keeping indexers in sync with blockchain

### Practical Skills
- Managing official client subscriptions and replay cursors
- Transaction parsing at scale
- Database schema design for blockchain data
- Queue-based processing architectures
- Monitoring and alerting for production systems

### Business Understanding
- Cost of running indexers vs using APIs
- When to build custom vs use existing indexers
- Latency requirements for different applications
- Scalability planning for growth
- Operational complexity trade-offs

## What's Next

After completing this module, you can continue to:
- **Module 10: Token Systems** - BSV20/BSV21 with real-time tracking
- **Module 11: Advanced Cryptography** - Sigma protocols
- **Module 12: AI Integration** - MCP servers for blockchain data

---

**Tip**: Start with simple subscriptions on testnet addresses before building production indexers. Understanding how JungleBus delivers transactions will inform your architecture decisions.

**Goal**: Build production-ready real-time applications that process blockchain events efficiently and reliably.

## Why JungleBus Matters

JungleBus changes how blockchain applications work:
- **Real-time**: Sub-second transaction notifications
- **Efficient**: No polling, no wasted resources
- **Scalable**: Subscribe to exactly what you need
- **Reliable**: Official clients handle transport, replay, and reconnection
- **Low Cost**: Free for reasonable usage

Real-time data streaming underpins modern BSV applications. Whether you're building a social network, marketplace, or analytics platform, JungleBus provides the foundation for responsive applications that match user expectations from Web2 while using blockchain's unique properties.
