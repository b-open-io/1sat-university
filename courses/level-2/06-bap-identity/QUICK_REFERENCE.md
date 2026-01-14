# BAP Identity - Quick Reference Card

## Module Structure

**Total Content**: 3,493 lines across 6 comprehensive lessons

### Lesson Overview

1. **Identity Key Derivation** (12KB)
   - Type42 vs BIP32 key derivation
   - Two-level hierarchy (member + signing keys)
   - Multiple identity support
   - Encryption key derivation

2. **Creating BAP Profiles** (15KB)
   - BAP transaction structure
   - Using bap CLI tool
   - Setting profile attributes
   - Profile discovery via Sigma Identity API

3. **Attestations and Verification** (16KB)
   - Creating attestation transactions
   - Signature verification
   - Trust networks and web of trust
   - Reputation systems

4. **Identity Rotation** (18KB)
   - Key compromise recovery
   - BIP32 to Type42 migration
   - Rotation transaction creation
   - Security best practices

5. **Social Graph** (21KB)
   - Follow/unfollow patterns
   - Mutual connections
   - Social graph queries
   - Influence calculation

## Key Commands

### bap CLI

```bash
# Initialize
bap init                          # Create new identity
bap init --import <WIF>          # Import existing

# Identity management
bap list                         # List all identities
bap id 0                        # Create ID transaction

# Profile attributes
bap alias 0 name "Alice"        # Set name
bap alias 0 description "Bio"  # Set bio
bap alias 0 image "url"        # Set avatar

# Attestations
bap attest 0 <id_key> <urn>    # Create attestation
bap attestations 0              # List attestations

# View profile
bap profile 0                   # Full profile
```

## Key Concepts

### Type42 Derivation
```
Master Key
  └─> Member Key (invoice: "bap:0")
      └─> Signing Key (invoice: "1-bap-identity")
          └─> Identity Address
```

### Transaction Types
- **ID**: Register identity
- **ALIAS**: Set attributes
- **ATTEST**: Verify others

### Standard URNs
```typescript
'urn:bap:id:verify'           // Identity verification
'urn:bap:social:follow'       // Follow someone
'urn:bap:social:unfollow'     // Unfollow
'urn:bap:social:block'        // Block identity
```

## Code Snippets

### Derive Identity
```typescript
import { PrivateKey } from '@bsv/sdk'

const masterKey = PrivateKey.fromWif('L5EZ...')
const memberKey = masterKey.deriveChild(
  masterKey.toPublicKey(),
  'bap:0'
)
const signingKey = memberKey.deriveChild(
  memberKey.toPublicKey(),
  '1-bap-identity'
)
const address = signingKey.toPublicKey().toAddress()
```

### Create Attestation
```typescript
const tx = createAttestationTransaction(
  myIdentity,
  theirIdentityKey,
  'urn:bap:social:follow',
  1,  // sequence
  paymentUtxo,
  paymentKey
)
await tx.broadcast()
```

### Query Profile
```typescript
const response = await fetch(
  `https://api.sigmaidentity.com/api/v1/profile/${address}`
)
const profile = await response.json()
```

## Important Constants

```typescript
const BAP_PREFIX = '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT'
const BAP_PROTOCOL_PREFIX = 424150  // "BAP" in ASCII
const BAP_INVOICE = '1-bap-identity'
const SIGNING_PATH = 'm/424150\'/0\'/0\''  // BIP32
```

## Security Checklist

Identity Creation:
- [ ] Use strong random master key
- [ ] Backup with bitcoin-backup
- [ ] Test key derivation
- [ ] Verify addresses match expected

Profile Management:
- [ ] Set minimal attributes initially
- [ ] Use ORDFS for images
- [ ] Verify transactions before broadcasting
- [ ] Monitor indexer for confirmation

Attestations:
- [ ] Verify signatures always
- [ ] Use standard URNs for interoperability
- [ ] Increment sequences for updates
- [ ] Handle revocations properly

Identity Rotation:
- [ ] Backup new key before rotation
- [ ] Sign with OLD key
- [ ] Verify rotation transaction
- [ ] Update all applications

## API Endpoints

### Sigma Identity API
```
GET  /api/v1/profile/{address}
POST /api/v1/identity/get
GET  /api/v1/identity/search?q={query}
POST /api/v1/identity/validByAddress
GET  /api/v1/autofill?q={query}
GET  /api/v1/subscribe/{topics}
```

## Resources

- [BAP Protocol Spec](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md)
- [Sigma Identity API](https://api.sigmaidentity.com/)
- [bap CLI](https://github.com/BitcoinSchema/bap)
- [@bsv/sdk Docs](https://docs.bsvblockchain.org/)
- [BSocial Platform](https://bsocial.sigmaidentity.com/)

## Module Completion

**Prerequisites**: Level 1 complete, BMAP knowledge
**Time Estimate**: 8-10 hours
**Difficulty**: Intermediate to Advanced

**Assessment**:
- [ ] Complete all 5 lessons
- [ ] Pass quiz (80%+)
- [ ] Create 2+ test identities
- [ ] Issue attestations
- [ ] Submit profile system project

**Next Steps**:
- Module 7: 1Sat Ordinals
- Module 8: Authentication Systems
- Build BAP-integrated applications

---

**Tip:** Start with lesson 1-2 to understand fundamentals, then explore attestations (lesson 3) and social features (lesson 5). Save rotation (lesson 4) for when you need it.

**Goal:** Master decentralized identity on Bitcoin using BAP to build self-sovereign applications with portable reputation and social graphs.
