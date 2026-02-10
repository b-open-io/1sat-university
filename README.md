# 1Sat University

> BSV blockchain development curriculum — from first principles to production.

## Overview

1Sat University is a structured course for learning Bitcoin SV development. It covers fundamental concepts, protocol-level tooling, and application architecture across four progressive levels.

## Course Levels

### Level 1: Foundations
- Bitcoin basics and key concepts
- Development environment setup
- Transactions and the UTXO model
- Wallet operations

### Level 2: Building Blocks
- Bitcoin data protocols (BMAP, BAP)
- Identity and authentication
- Ordinals and NFTs
- Smart contracts and templates

### Level 3: Advanced Systems
- Real-time blockchain data with JungleBus
- Token protocols
- Cryptography and signatures
- AI integration

### Level 4: Production Applications
- Production API design
- SaaS architecture on BSV
- Bots and automation
- Desktop and mobile applications

## Learning Paths

### Web Developer
1. TypeScript/JavaScript SDK fundamentals
2. Building Progressive Web Apps with BSV
3. Real-time data with Server-Sent Events
4. Frontend authentication patterns

### Backend Engineer
1. Go SDK deep dive
2. High-performance service architecture
3. Blockchain indexing and querying
4. Infrastructure and scaling

### Full-Stack
1. Complete both paths above
2. Integration patterns
3. End-to-end application development
4. Production deployment strategies

## Getting Started

1. **Prerequisites** — Basic programming knowledge in JavaScript or Go
2. **Setup** — Follow the [Environment Setup Guide](./courses/level-1/02-development-setup/README.md)
3. **Pick a path** — Choose the learning path that fits your background
4. **Build the ebook** — Run `bun run ebook:build:v1` to generate the Volume 1 PDF

## Project Structure

```
1sat-university/
├── courses/
│   ├── level-1/          # Foundations
│   ├── level-2/          # Building Blocks
│   ├── level-3/          # Advanced Systems
│   └── level-4/          # Production Applications
├── ebooks/               # Ebook manifests and build output
│   ├── manifests/
│   └── volume-1/
├── scripts/              # Build and tooling scripts
└── assets/               # Images and static resources
```

## Technologies

- **Languages**: TypeScript, JavaScript, Go
- **Runtime**: Bun
- **BSV Libraries**: @bsv/sdk, bitcoin-auth, bsv-bap, js-1sat-ord
- **Protocols**: BMAP, BAP, BRC standards

## License

Course material is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).