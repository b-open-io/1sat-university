# BSV Development Curriculum Overview

## Core Learning Objectives

By completing 1Sat University, students will be able to:

1. **Understand Bitcoin Fundamentals**
   - How Bitcoin works at a technical level
   - UTXO model and transaction structure
   - Script and smart contract capabilities
   - SPV and scaling principles

2. **Master BSV Development Tools**
   - Use TypeScript and Go SDKs effectively
   - Implement authentication and identity systems
   - Build and deploy ordinals (NFTs)
   - Create token systems

3. **Build Production Applications**
   - Design scalable BSV architectures
   - Implement real-time data processing
   - Deploy secure, production-ready services
   - Integrate with existing BSV infrastructure

## Curriculum Map

### Foundation Layer (Weeks 1-4)
```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  Bitcoin Basics │────▶│ Key Management   │────▶│  Transactions   │
└─────────────────┘     └──────────────────┘     └─────────────────┘
         │                       │                         │
         └───────────────────────┴─────────────────────────┘
                                 │
                                 ▼
                        ┌─────────────────┐
                        │   Development   │
                        │   Environment   │
                        └─────────────────┘
```

### Protocol Layer (Weeks 5-8)
```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│      BMAP       │     │       BAP        │     │    Ordinals     │
│ (Data Storage)  │     │   (Identity)     │     │     (NFTs)      │
└─────────────────┘     └──────────────────┘     └─────────────────┘
         │                       │                         │
         └───────────────────────┴─────────────────────────┘
                                 │
                                 ▼
                        ┌─────────────────┐
                        │  Authentication  │
                        │   & Security    │
                        └─────────────────┘
```

### Service Layer (Weeks 9-12)
```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   JungleBus     │     │  Token Systems   │     │      APIs       │
│  (Streaming)    │     │   (BSV20/21)     │     │   & Services    │
└─────────────────┘     └──────────────────┘     └─────────────────┘
         │                       │                         │
         └───────────────────────┴─────────────────────────┘
                                 │
                                 ▼
                        ┌─────────────────┐
                        │  Integration    │
                        │    Patterns     │
                        └─────────────────┘
```

### Application Layer (Weeks 13-16)
```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│      PWAs       │     │   Discord Bots   │     │   Multi-tenant  │
│   (Frontend)    │     │  (Automation)    │     │   Platforms     │
└─────────────────┘     └──────────────────┘     └─────────────────┘
         │                       │                         │
         └───────────────────────┴─────────────────────────┘
                                 │
                                 ▼
                        ┌─────────────────┐
                        │   Production    │
                        │   Deployment    │
                        └─────────────────┘
```

## Learning Resources

### From Your Repositories

1. **SDKs & Core Libraries**
   - `go-sdk`: Comprehensive Go implementation
   - `ts-sdk`: TypeScript/JavaScript SDK
   - `bitcoin-auth`: Authentication library
   - `bitcoin-backup`: Secure key storage

2. **Protocol Implementations**
   - `bmap`: Bitcoin data protocol
   - `bap`: Identity and attestation
   - `js-1sat-ord`: Ordinals library
   - `go-bap`, `go-bmap`: Go implementations

3. **Services & Infrastructure**
   - `go-junglebus`: Real-time blockchain data
   - `bsv-mcp`: AI assistant integration
   - `1sat-api`: Production API example
   - Various indexers and overlays

4. **Applications**
   - `bitcoin-auth-pwa`: Authentication template
   - `1sat-discord-bot`: Bot implementation
   - `droplit`: Multi-tenant SaaS
   - `agent-master`: Desktop application

### External Resources

1. **Official Documentation**
   - BSV Wiki: Technical specifications
   - BRC Standards: Protocol specifications
   - BitcoinSV.io: Developer resources

2. **Community Resources**
   - BSV DevCon presentations
   - Community tutorials and guides
   - Open-source project examples

3. **Tools & Services**
   - WhatsOnChain: Blockchain explorer
   - GorillaPool: Mining and APIs
   - 1SatOrdinals: NFT marketplace

## Assessment Strategy

### Continuous Assessment
- Code reviews on workshop submissions
- Weekly quizzes on concepts
- Peer review of projects

### Milestone Projects
1. **Level 1**: Build a basic wallet
2. **Level 2**: Create an identity system
3. **Level 3**: Implement a token
4. **Level 4**: Deploy a full application

### Final Certification
- Comprehensive project showcasing all skills
- Code quality and best practices
- Documentation and deployment
- Presentation to community

## Success Metrics

Students will be evaluated on:

1. **Technical Proficiency** (40%)
   - Code quality and correctness
   - Understanding of BSV concepts
   - Problem-solving ability

2. **Project Implementation** (30%)
   - Functionality and features
   - User experience
   - Innovation

3. **Best Practices** (20%)
   - Security considerations
   - Documentation
   - Testing

4. **Community Contribution** (10%)
   - Helping other students
   - Open-source contributions
   - Knowledge sharing