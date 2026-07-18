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
   - `identity-{N}` signing-key rotation
   - Rotation transaction creation
   - Security best practices

5. **Social Graph** (21KB)
   - Follow/unfollow patterns
   - Mutual connections
   - Social graph queries
   - Influence calculation

## Key Commands

### 1Sat CLI

```bash
bun add -g @1sat/cli
1sat init
1sat identity create
1sat identity info
1sat identity update-profile --profile '{"@type":"Person","name":"Alice"}'
1sat identity sign --message "hello"
```

## Key Concepts

### Wallet Key Derivation
```
protocolID = [1, "sigma"]
identity-0 = root key and BAP ID source
identity-1 = signing key declared by sequence 1
identity-N = signing key declared by sequence N
```

`publishIdentity` signs the first ID record with `identity-0` and declares
`identity-1`. Each rotation is signed by the outgoing key and declares the next
one. The BAP ID remains `base58(ripemd160(sha256(identity-0.address)))`.

### Transaction Types
- **ID**: Register identity
- **ALIAS**: Set attributes
- **ATTEST**: Publish an attestation hash and counter
- **REVOKE**: Revoke an earlier claim

Every record is AIP-signed. Do not append a bare signature field and call the
result BAP.

### Standard URNs
```typescript
'urn:bap:id:verify'           // Identity verification
'urn:bap:social:follow'       // Follow someone
'urn:bap:social:unfollow'     // Unfollow
'urn:bap:social:block'        // Block identity
```

## Code Snippets

### Publish and Resolve Identity
```typescript
import { createContext, publishIdentity, resolveBapId } from '@1sat/actions'

const ctx = createContext(wallet, { services })
const published = await publishIdentity.execute(ctx, {})
if (published.error) throw new Error(published.error)

console.log(published.bapId, published.txid)
console.log(await resolveBapId(ctx))
```

### Create Attestation
```typescript
import { attest } from '@1sat/actions'
import { Hash, Utils } from '@bsv/sdk'

const urn = `urn:bap:id:${subjectBapId}:follow:${nonce}`
const attestationHash = Utils.toHex(Hash.sha256(urn, 'utf8'))
const result = await attest.execute(ctx, { attestationHash, counter: '0' })
if (result.error) throw new Error(result.error)
```

### Query Profile
```typescript
import { getProfile } from '@1sat/actions'

const result = await getProfile.execute(ctx, {})
if (result.error) throw new Error(result.error)
console.log(result.bapId, result.profile)
```

## Important Constants

```typescript
const BAP_PREFIX = '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT'
const BAP_PROTOCOL_ID = [1, 'sigma'] as const
const ROOT_KEY_ID = 'identity-0'
const FIRST_SIGNING_KEY_ID = 'identity-1'
const AIP_PREFIX = '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva'
```

## Security Checklist

Identity Creation:
- [ ] Initialize and back up the BRC-100 wallet
- [ ] Publish with `1sat identity create` or `publishIdentity`
- [ ] Check `resolveBapId` after publication
- [ ] Keep derived private keys inside the wallet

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
- [ ] Confirm wallet recovery before rotation
- [ ] Let `rotateIdentity` sign with the outgoing sequence key
- [ ] Verify the new ID record's AIP proof
- [ ] Confirm the BAP ID did not change

## API Endpoints

### Sigma Identity API
```
GET  /v1/profile/{address}
POST /v1/identity/get
GET  /v1/identity/search?q={query}
POST /v1/identity/validByAddress
GET  /v1/autofill?q={query}
GET  /v1/subscribe/{topics}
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
