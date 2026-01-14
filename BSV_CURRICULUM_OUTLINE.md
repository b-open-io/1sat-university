# BSV Development Curriculum: A Comprehensive Knowledge Map

## Overview

This curriculum is organized from beginner to advanced levels, showing dependencies between projects and key learning objectives. Each section builds upon previous knowledge, creating a comprehensive path to BSV mastery.

## Core Technology Stack

### Languages & Runtimes
- **TypeScript/JavaScript**: Primary language for most projects
- **Go**: High-performance services and tools
- **Python**: Scripting and specialized tools
- **Bun**: Modern JavaScript runtime (replacing Node.js in many projects)

### Key BSV Libraries
- `@bsv/sdk`: Core BSV functionality (TypeScript)
- `go-sdk`: BSV SDK for Go applications
- `bitcoin-auth`: Authentication using Bitcoin keys
- `bmapjs`: Bitcoin data protocol parser

## Curriculum Structure

## 🟢 Level 1: Foundations (Beginner)

### 1.1 Bitcoin Basics & Key Management
**Projects**: `bit`, `bitcoin-auth`, `bitcoin-backup`
- **Topics**:
  - Bitcoin addresses and private keys
  - WIF format and key derivation
  - Digital signatures (ECDSA)
  - Secure key storage and encryption
- **Key Skills**:
  - Generate and manage Bitcoin keys
  - Sign and verify messages
  - Implement secure backup solutions
- **Dependencies**: None (entry point)

### 1.2 Transaction Fundamentals
**Projects**: `ts-sdk`, `go-sdk`, `go-bt`
- **Topics**:
  - Transaction structure (inputs/outputs)
  - Script basics (P2PKH)
  - UTXOs and transaction building
  - Fee calculation
- **Key Skills**:
  - Create simple transactions
  - Understand transaction verification
  - Work with different SDKs
- **Dependencies**: 1.1 (key management)

### 1.3 Development Environment Setup
**Projects**: `bsv-faucet`, `bsv-mcp`
- **Topics**:
  - Setting up testnet access
  - Using faucets for test coins
  - MCP (Model Context Protocol) integration
  - Development tools and debugging
- **Key Skills**:
  - Configure development environment
  - Obtain testnet coins
  - Use AI-assisted development tools
- **Dependencies**: 1.1, 1.2

## 🟡 Level 2: Data & Protocols (Intermediate)

### 2.1 Bitcoin Data Protocols
**Projects**: `bmap`, `go-bmap`, `bmap-api`
- **Topics**:
  - OP_RETURN data storage
  - B, MAP, AIP protocols
  - Protocol detection and parsing
  - Data indexing strategies
- **Key Skills**:
  - Store data on-chain
  - Parse protocol-formatted data
  - Build protocol-aware applications
- **Dependencies**: Level 1 complete

### 2.2 Identity & Attestation
**Projects**: `bap`, `go-bap`, `bitcoin-auth-pwa`
- **Topics**:
  - Bitcoin Attestation Protocol (BAP)
  - Identity creation and management
  - Attestation chains
  - OAuth integration with Bitcoin
- **Key Skills**:
  - Create decentralized identities
  - Implement authentication systems
  - Build identity-aware applications
- **Dependencies**: 2.1, authentication concepts

### 2.3 Ordinals & NFTs
**Projects**: `1sat-ordinals`, `js-1sat-ord`, `go-1sat-ord`
- **Topics**:
  - Ordinal theory on BSV
  - Inscription creation
  - NFT standards (collections, metadata)
  - Marketplace integration
- **Key Skills**:
  - Mint and transfer ordinals
  - Create NFT collections
  - Build ordinal explorers
- **Dependencies**: 2.1, advanced scripting

## 🔴 Level 3: Advanced Services (Advanced)

### 3.1 Real-time Data Processing
**Projects**: `go-junglebus`, `1sat-api`
- **Topics**:
  - Transaction streaming
  - WebSocket/SSE connections
  - Event-driven architectures
  - High-performance indexing
- **Key Skills**:
  - Build real-time applications
  - Process blockchain events
  - Implement efficient caching
- **Dependencies**: Level 2, distributed systems

### 3.2 Token Protocols
**Projects**: `satoshi-token`, `bsv20/bsv21 in ordinals`
- **Topics**:
  - Fungible token standards
  - Token minting and transfers
  - DEX integration
  - Token economics
- **Key Skills**:
  - Create custom tokens
  - Build token management systems
  - Implement token swaps
- **Dependencies**: 3.1, smart contract concepts

### 3.3 Advanced Cryptography
**Projects**: `sigma`, `go-sigma`
- **Topics**:
  - Sigma protocol signatures
  - Threshold signatures
  - Advanced authentication
  - Zero-knowledge proofs
- **Key Skills**:
  - Implement advanced signing schemes
  - Build privacy-preserving applications
  - Create trustless systems
- **Dependencies**: All previous levels

## 🟣 Level 4: Production Applications (Expert)

### 4.1 Full-Stack Applications
**Projects**: `1sat-discord-bot`, `bitcoin-auth-pwa`, `tonicpow-website`
- **Topics**:
  - Production architecture
  - Microservices design
  - API development
  - Frontend/backend integration
- **Key Skills**:
  - Build production-ready apps
  - Implement monitoring/logging
  - Handle scale and performance
- **Dependencies**: All previous levels

### 4.2 Infrastructure & DevOps
**Projects**: Various deployment configs, `flow`
- **Topics**:
  - Docker containerization
  - CI/CD pipelines
  - Cloud deployment (AWS, Railway)
  - Performance optimization
- **Key Skills**:
  - Deploy BSV applications
  - Monitor blockchain services
  - Optimize for production
- **Dependencies**: 4.1, cloud platforms

## Project Relationships & Dependencies

### Core Dependencies Graph
```
Foundation Layer:
├── @bsv/sdk (TypeScript SDK)
├── go-sdk (Go SDK)
└── bitcoin-auth (Authentication)

Protocol Layer:
├── BMAP (Data protocols)
├── BAP (Identity)
└── 1Sat Ordinals (NFTs)

Service Layer:
├── JungleBus (Streaming)
├── APIs (REST/GraphQL)
└── Faucets (Testing)

Application Layer:
├── PWAs (Web apps)
├── Bots (Automation)
└── Marketplaces (Commerce)
```

## Learning Path Recommendations

### For Web Developers
1. Start with `ts-sdk` and `bitcoin-auth`
2. Learn BMAP protocols
3. Build with `bitcoin-auth-pwa` template
4. Explore ordinals and tokens

### For Backend Engineers
1. Begin with `go-sdk` 
2. Master JungleBus streaming
3. Build high-performance indexers
4. Implement production services

### For Full-Stack Developers
1. Complete both web and backend paths
2. Focus on integration projects
3. Build complete applications
4. Deploy to production

## Key Learning Resources

### Documentation
- Each project's README files
- API documentation (API.md files)
- Integration examples
- Test suites as learning tools

### Practical Projects
1. **Beginner**: Simple wallet with backup
2. **Intermediate**: Data storage application
3. **Advanced**: NFT marketplace
4. **Expert**: Full social platform

### External Resources
- BSV Academy courses
- Protocol specifications (BRCs)
- Community forums and Discord
- Conference talks and workshops

## Assessment Criteria

### Beginner Level
- Can create and sign transactions
- Understands key management
- Can use basic tools and SDKs

### Intermediate Level
- Implements data protocols
- Builds identity systems
- Creates and manages NFTs

### Advanced Level
- Designs scalable services
- Implements custom protocols
- Optimizes performance

### Expert Level
- Architects complete systems
- Contributes to core libraries
- Mentors other developers

## Next Steps

1. Choose your learning path based on background
2. Set up development environment
3. Start with foundation projects
4. Build increasingly complex applications
5. Contribute to open-source BSV projects