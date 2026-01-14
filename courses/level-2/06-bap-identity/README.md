# Module 6: Bitcoin Attestation Protocol (BAP) - Identity on Bitcoin

![BAP Identity](../../../assets/images/level-2/header-bap-identity.png)

## Learning Objectives

- Understand how BAP creates decentralized identity on Bitcoin
- Master Type42 key derivation for BAP identity keys
- Create, publish, and manage BAP profiles
- Sign and verify attestations on-chain
- Understand identity rotation and key migration
- Build social graphs using BAP connections
- Implement BAP-based authentication in applications

**Estimated Time:** 8-10 hours

## Prerequisites
- Completed Level 1 (Bitcoin fundamentals through transaction building)
- Understanding of cryptographic key pairs and signatures
- Familiarity with BMAP and on-chain data storage (Module 5)
- Basic knowledge of identity systems and PKI

## Lessons

### Lesson 6.1: Identity Key Derivation
[→ Start Lesson](./lesson-01-identity-key-derivation.md)

**Topics Covered:**
- Type42 vs BIP32 key derivation
- BAP's two-level hierarchy (member key, signing key)
- Deriving identity keys from master keys
- Invoice-based derivation patterns
- Multiple identity support
- Encryption key derivation

### Lesson 6.2: Creating BAP Profiles
[→ Start Lesson](./lesson-02-creating-bap-profiles.md)

**Topics Covered:**
- BAP protocol structure and transaction format
- Creating identity transactions (ID)
- Setting profile attributes (name, description, image)
- Using the bap CLI tool
- Publishing identities to the blockchain
- Profile discovery and indexing

### Lesson 6.3: Attestations and Verification
[→ Start Lesson](./lesson-03-attestations-verification.md)

**Topics Covered:**
- What are attestations and why they matter
- Creating attestations (ATTEST transactions)
- Signing attestations for others
- Verifying attestation chains
- Attestation types (social, credentials, reputation)
- Trust networks and web of trust

### Lesson 6.4: Identity Rotation
[→ Start Lesson](./lesson-04-identity-rotation.md)

**Topics Covered:**
- Why identity rotation is necessary
- Creating rotation transactions
- Migrating from BIP32 to Type42
- Linking old and new identities
- Maintaining attestation continuity
- Security considerations

### Lesson 6.5: Social Graph on Bitcoin
[→ Start Lesson](./lesson-05-social-graph.md)

**Topics Covered:**
- Building social connections with BAP
- Follow/unfollow patterns
- Mutual connections and friend graphs
- Querying the social graph
- Privacy considerations
- Real-world BSocial applications

## Hands-On Workshops

### Workshop 6A: BAP Identity CLI
[→ Start Workshop](./workshop-identity-cli.md)

Build a command-line tool that:
- Creates BAP identities using Type42 derivation
- Sets profile attributes (name, avatar, bio)
- Lists all identities from a master key
- Exports identity data
- Verifies identity signatures

**Duration:** 2 hours

### Workshop 6B: Attestation System
[→ Start Workshop](./workshop-attestation-system.md)

Build an attestation platform:
- Issue attestations to other identities
- Verify attestation chains
- Query attestations by type
- Display trust scores
- Revoke attestations

**Duration:** 3 hours

### Workshop 6C: Social Network Backend
[→ Start Workshop](./workshop-social-backend.md)

Implement a social graph API:
- Index BAP identities and connections
- Follow/unfollow functionality
- Query mutual connections
- Social feed generation
- Real-time updates via JungleBus

**Duration:** 3 hours

## Module Assessment

### Quiz: BAP Identity
[→ Take Quiz](./quiz-bap.md)

- 25 multiple choice questions
- Key derivation and cryptography
- Protocol specifications
- Attestation mechanics
- Social graph patterns
- 80% passing score

### Project: Decentralized Profile System
[→ View Project](./project-profile-system.md)

Build a complete identity platform featuring:
- User registration with BAP identities
- Profile creation and editing
- Attestation issuance and verification
- Social connections (follow/followers)
- Trust score calculation
- Identity search and discovery

**Estimated Time:** 8-10 hours
**Technologies:** Next.js, @bsv/sdk, bap CLI, Sigma Identity API

## Additional Resources

### Protocol Documentation
- [BAP Protocol Specification](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md) - Official spec
- [BAP on BitcoinSchema](https://bitcoinschema.org/protocol/bap/) - Schema registry
- [Type42 Derivation](https://github.com/bitcoin-sv/ts-sdk/blob/master/docs/invoices.md) - Key derivation docs
- [Sigma Identity](https://sigmaidentity.com/) - Production BAP implementation

### Development Libraries
- [bap CLI](https://github.com/BitcoinSchema/bap) - Command-line tool
- [@bsv/sdk](https://www.npmjs.com/package/@bsv/sdk) - Core SDK with Type42 support
- [bsv-bap](https://www.npmjs.com/package/bsv-bap) - BAP library (npm)
- [bitcoin-backup](https://www.npmjs.com/package/bitcoin-backup) - Backup format with BAP support

### APIs and Indexers
- [Sigma Identity API](https://api.sigmaidentity.com/) - BAP indexer and query API
- [BAP Planaria](https://github.com/rohenaz/bap-planaria) - Custom indexer
- [WhatsOnChain](https://whatsonchain.com/) - Block explorer with BAP support

### Community Resources
- [Discord: #bap](https://discord.gg/bitcoinsv) - Protocol discussions
- [GitHub: BAP](https://github.com/BitcoinSchema/bap) - Reference implementation
- [Sigma Identity Docs](https://docs.sigmaidentity.com/) - Integration guides

## Real-World Examples

### Production BAP Applications
1. **Social Platforms**
   - BSocial - Twitter-like platform with BAP identities
   - Sigma Identity - Professional identity profiles
   - RelayX - Wallet with social features

2. **Authentication Systems**
   - Bitcoin-auth - REST API authentication
   - PayMail directory services
   - SSO implementations

3. **Reputation Systems**
   - Attestation marketplaces
   - Credential verification
   - Professional networks

4. **Content Attribution**
   - Author signatures on posts
   - Content ownership proofs
   - Creator attribution systems

## Module Completion Checklist

- [ ] Complete all 5 lessons
- [ ] Finish 3 hands-on workshops
- [ ] Pass the BAP quiz (80%+)
- [ ] Submit profile system project
- [ ] Create at least 2 test BAP identities
- [ ] Issue attestations to other identities
- [ ] Query Sigma Identity API
- [ ] Join BAP community discussions

## Key Concepts to Master

### Technical Concepts
- **Type42 Derivation**: Non-hardened key derivation using invoices
- **Two-Level Hierarchy**: Member key and identity signing key
- **Attestations**: On-chain signatures linking identities
- **Identity Rotation**: Secure key migration process
- **Social Graph**: Decentralized connections between identities

### Practical Skills
- Deriving identity keys from master keys
- Creating BAP transactions with bap CLI
- Signing and verifying attestations
- Querying identity data from indexers
- Building identity-aware applications
- Implementing social features

### Business Understanding
- Decentralized identity vs centralized systems
- Privacy considerations with public identities
- Attestation economics and incentives
- Legal implications of on-chain identity
- Reputation system design

## What's Next

After completing this module, you can move on to:
- **Module 7: 1Sat Ordinals** - NFTs with BAP attribution
- **Module 8: Authentication Systems** - Bitcoin-based auth
- **Level 3: Advanced Systems** - Production identity services

---

## Why BAP Matters

Bitcoin Attestation Protocol represents a fundamental shift in digital identity:

- **Self-Sovereign**: You own your identity, no intermediaries
- **Permanent**: Identity records never disappear
- **Verifiable**: Cryptographic proof of attestations
- **Portable**: One identity across all applications
- **Censorship Resistant**: No central authority can revoke
- **Cost Effective**: BSV's scaling makes identity affordable

Traditional identity systems:
- Centralized (Facebook, Google, government IDs)
- Siloed (different credentials per platform)
- Revocable (accounts can be deleted)
- Privacy-invasive (platforms track everything)

BAP enables:
- Universal login across BSV applications
- Portable reputation and social graphs
- Verifiable credentials without intermediaries
- Privacy-preserving attestations
- Decentralized social networks

## BAP vs Other Identity Systems

| Feature | BAP | OAuth/SSO | DIDs | Traditional PKI |
|---------|-----|-----------|------|-----------------|
| Decentralized | ✅ | ❌ | ✅ | ❌ |
| On-chain | ✅ | ❌ | Varies | ❌ |
| Self-sovereign | ✅ | ❌ | ✅ | ❌ |
| Low cost | ✅ | ❌ | Varies | ✅ |
| Scalable | ✅ | ✅ | ❌ | ✅ |
| Permanent | ✅ | ❌ | Varies | ❌ |
| Bitcoin native | ✅ | ❌ | ❌ | ❌ |

## Use Cases

### Personal Identity
- Universal profile across BSV apps
- Portable social connections
- Reputation that follows you

### Professional Credentials
- Verifiable education certificates
- Employment attestations
- Skill endorsements

### Business Identity
- Company verification
- Authorized representatives
- Business relationships

### Content Creator Attribution
- Author signatures on posts
- NFT creator verification
- Content licensing

---

**Tip:** Start by creating a test identity using the bap CLI before building applications. Understanding the key derivation and transaction structure will make integration much easier.

**Goal:** By the end of this module, you should be able to implement BAP-based identity in any BSV application and understand how major platforms like BSocial handle identity.

## Learning Path

This module follows a progressive structure:

1. **Foundations** (Lesson 1-2): Understand key derivation and create your first identity
2. **Advanced Features** (Lesson 3-4): Master attestations and identity rotation
3. **Applications** (Lesson 5): Build social features using BAP
4. **Integration** (Workshops): Implement BAP in real applications

Each lesson builds on the previous one, so follow them in order for the best learning experience.
