# Lesson 6.1: Identity Key Derivation

## Learning Objectives

- Type42 vs BIP32 key derivation methods
- BAP's two-level key hierarchy
- Deriving identity signing keys
- Creating multiple identities from one master key
- Invoice-based derivation patterns
- Encryption key derivation

## Introduction

Bitcoin Attestation Protocol (BAP) uses a sophisticated key derivation system to create verifiable, portable identities on Bitcoin. Unlike traditional identity systems that rely on usernames and passwords, BAP identities are cryptographically rooted in Bitcoin keys.

The key innovation is the two-level derivation hierarchy that separates member identity from signing authority, enabling secure identity rotation and multiple identities from a single master key.

## Key Derivation Methods

### Type42 vs BIP32

BAP supports two key derivation methods:

**Type42 (Recommended)**:
- Uses invoice-based derivation
- Non-hardened derivation with enhanced privacy
- Simpler backup format (single WIF)
- Native to @bsv/sdk
- Better for modern applications

**BIP32 (Legacy)**:
- Uses hierarchical deterministic (HD) paths
- Hardened derivation (m/424150'/0'/0'/...)
- Requires xprv backup
- Supported for backwards compatibility
- Used by older BAP implementations

### Why Type42?

Type42 offers several advantages:
- **Simpler**: Invoice strings instead of numeric paths
- **Portable**: WIF format universally compatible
- **Flexible**: Arbitrary string invoices enable creative patterns
- **Secure**: ECDH secrets protect derivation

## BAP's Two-Level Hierarchy

BAP uses a two-level key derivation structure:

```
Master Key (Root Private Key)
    │
    ├─> Member Key (Level 1: "bap:0", "bap:1", etc.)
    │       │
    │       └─> Identity Signing Key (Level 2: "1-bap-identity")
    │
    └─> Multiple identities supported
```

### Level 1: Member Key

The member key represents a unique identity instance. Multiple member keys can be derived from the same master key, enabling:
- Multiple personas (personal, professional, anonymous)
- Identity separation
- Privacy compartmentalization

**Derivation Invoice**: `"bap:0"`, `"bap:1"`, `"bap:2"`, etc.

### Level 2: Identity Signing Key

The identity signing key is the actual key used to sign BAP transactions and attestations. It's derived from the member key using a standard invoice.

**Derivation Invoice**: `"1-bap-identity"`

The address of this key becomes your **BAP Identity Address** - your unique identifier on the BAP network.

## Type42 Derivation Implementation

### Step 1: Start with Master Key

```typescript
import { PrivateKey } from '@bsv/sdk'

// Your master key (keep this secret!)
const masterKey = PrivateKey.fromWif('L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6')
```

### Step 2: Derive Member Key

```typescript
// Derive first member key (identity index 0)
const memberKey = masterKey.deriveChild(
  masterKey.toPublicKey(),
  'bap:0'
)

// For additional identities, increment the index
const secondMemberKey = masterKey.deriveChild(
  masterKey.toPublicKey(),
  'bap:1'
)
```

### Step 3: Derive Identity Signing Key

```typescript
// Derive the signing key from member key
const BAP_INVOICE = '1-bap-identity'

const signingKey = memberKey.deriveChild(
  memberKey.toPublicKey(),
  BAP_INVOICE
)

// Get your BAP identity address
const identityAddress = signingKey.toPublicKey().toAddress()

console.log('BAP Identity Address:', identityAddress)
// Example: 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa
```

### Complete Derivation Function

```typescript
import { PrivateKey } from '@bsv/sdk'

interface BAPIdentity {
  memberKey: PrivateKey
  signingKey: PrivateKey
  address: string
  identityIndex: number
}

function deriveIdentitySigningKey(
  masterKey: PrivateKey,
  identityIndex: number = 0
): BAPIdentity {
  // Level 1: Member key
  const memberKey = masterKey.deriveChild(
    masterKey.toPublicKey(),
    `bap:${identityIndex}`
  )

  // Level 2: Signing key
  const signingKey = memberKey.deriveChild(
    memberKey.toPublicKey(),
    '1-bap-identity'
  )

  return {
    memberKey,
    signingKey,
    address: signingKey.toPublicKey().toAddress(),
    identityIndex
  }
}

// Usage
const masterKey = PrivateKey.fromWif('L5EZ...')
const identity = deriveIdentitySigningKey(masterKey, 0)

console.log('Identity Address:', identity.address)
console.log('Signing Key WIF:', identity.signingKey.toWif())
```

## BIP32 Derivation (Legacy)

For compatibility with older BAP implementations:

### BIP32 Paths

```typescript
// Standard BAP BIP32 paths
const SIGNING_PATH_PREFIX = 'm/424150\'/0\'/0\''

// Member paths
const member0 = 'm/424150\'/0\'/0\'/0/0/0'
const member1 = 'm/424150\'/0\'/0\'/0/0/1'
const member2 = 'm/424150\'/0\'/0\'/0/0/2'
```

The number `424150` is the decimal representation of "BAP" in ASCII.

### BIP32 Implementation

```typescript
import { HD, PrivateKey } from '@bsv/sdk'

// Start with xprv
const hdKey = HD.fromString('xprv9s21ZrQH143K...')

// Derive member key via BIP32 path
const memberPath = 'm/424150\'/0\'/0\'/0/0/0'
const memberHD = hdKey.derive(memberPath)
const memberKey = memberHD.privKey

// Identity signing still uses Type42 from member key
const signingKey = memberKey.deriveChild(
  memberHD.pubKey,
  '1-bap-identity'
)

const identityAddress = signingKey.toPublicKey().toAddress()
```

### BIP32 Complete Function

```typescript
import { HD } from '@bsv/sdk'

function deriveIdentityBIP32(
  xprv: string,
  identityIndex: number = 0
): BAPIdentity {
  const hdKey = HD.fromString(xprv)

  // Derive member key via BIP32 path
  const memberPath = `m/424150'/0'/0'/0/0/${identityIndex}`
  const memberHD = hdKey.derive(memberPath)
  const memberKey = memberHD.privKey

  // Signing key uses Type42 derivation
  const signingKey = memberKey.deriveChild(
    memberHD.pubKey,
    '1-bap-identity'
  )

  return {
    memberKey,
    signingKey,
    address: signingKey.toPublicKey().toAddress(),
    identityIndex
  }
}
```

## 🔒 Encryption Key Derivation

BAP also supports deriving encryption keys for secure communications:

### Type42 Encryption Key

```typescript
function deriveEncryptionKey(masterKey: PrivateKey): PrivateKey {
  // Maximum hardened index for encryption path
  const MAX_INT = 2147483647

  // First derive to root path
  const rootKey = masterKey.deriveChild(
    masterKey.toPublicKey(),
    'm/424150\'/0\'/0\''
  )

  // Then derive encryption key at max depth
  const encryptionKey = rootKey.deriveChild(
    rootKey.toPublicKey(),
    `m/424150\'/${MAX_INT}\'/${MAX_INT}\'`
  )

  return encryptionKey
}
```

### Seed-Based Derivation

For deterministic keys from arbitrary strings:

```typescript
import { Hash, Utils } from '@bsv/sdk'

function deriveFromSeed(masterKey: PrivateKey, seed: string): PrivateKey {
  // Hash seed to create deterministic invoice
  const seedHash = Utils.toHex(Hash.sha256(seed, 'utf8'))

  // Derive root key
  const rootKey = masterKey.deriveChild(
    masterKey.toPublicKey(),
    'm/424150\'/0\'/0\''
  )

  // Derive with seed hash
  const seedKey = rootKey.deriveChild(
    rootKey.toPublicKey(),
    seedHash
  )

  // Apply identity signing derivation
  return seedKey.deriveChild(
    seedKey.toPublicKey(),
    '1-bap-identity'
  )
}

// Usage: deterministic identity from app context
const appIdentity = deriveFromSeed(masterKey, 'my-app:user123')
```

## 🧪 Hands-On Exercise

### Exercise 1: Derive Multiple Identities

Create a script that derives 3 different BAP identities from one master key:

```typescript
import { PrivateKey } from '@bsv/sdk'

function deriveMultipleIdentities(masterWif: string, count: number = 3) {
  const masterKey = PrivateKey.fromWif(masterWif)
  const identities = []

  for (let i = 0; i < count; i++) {
    const memberKey = masterKey.deriveChild(
      masterKey.toPublicKey(),
      `bap:${i}`
    )

    const signingKey = memberKey.deriveChild(
      memberKey.toPublicKey(),
      '1-bap-identity'
    )

    identities.push({
      index: i,
      address: signingKey.toPublicKey().toAddress(),
      signingKeyWif: signingKey.toWif(),
      memberKeyWif: memberKey.toWif()
    })
  }

  return identities
}

// Test it
const masterWif = PrivateKey.fromRandom().toWif()
const identities = deriveMultipleIdentities(masterWif, 3)

console.log('Master Key:', masterWif)
console.log('\nDerived Identities:')
identities.forEach(id => {
  console.log(`\nIdentity ${id.index}:`)
  console.log('  Address:', id.address)
  console.log('  Signing Key:', id.signingKeyWif)
})
```

### Exercise 2: Verify Deterministic Derivation

Prove that derivation is deterministic - same master key always produces same identities:

```typescript
import { PrivateKey } from '@bsv/sdk'

function verifyDeterministicDerivation(masterWif: string) {
  const masterKey = PrivateKey.fromWif(masterWif)

  // Derive same identity twice
  const identity1 = deriveIdentitySigningKey(masterKey, 0)
  const identity2 = deriveIdentitySigningKey(masterKey, 0)

  console.log('First derivation:', identity1.address)
  console.log('Second derivation:', identity2.address)
  console.log('Match:', identity1.address === identity2.address ? '✅' : '❌')
  console.log('Keys identical:',
    identity1.signingKey.toWif() === identity2.signingKey.toWif() ? '✅' : '❌'
  )

  return identity1.address === identity2.address
}

// Test
const testMasterKey = PrivateKey.fromRandom().toWif()
verifyDeterministicDerivation(testMasterKey)
```

### Exercise 3: Identity Key Linkage

Derive an identity key from a root address (used for identity discovery):

```typescript
import { Hash, Utils } from '@bsv/sdk'

function deriveIdentityKey(rootAddress: string): string {
  // base58( ripemd160( sha256( rootAddress ) ) )
  const addressHash = Utils.toHex(Hash.sha256(rootAddress, 'utf8'))
  const identityKey = Utils.toBase58(Hash.ripemd160(addressHash, 'hex'))

  return identityKey
}

// Usage
const rootAddress = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
const idKey = deriveIdentityKey(rootAddress)
console.log('Root Address:', rootAddress)
console.log('Identity Key:', idKey)
// This key can be used to query identity records
```

## Best Practices

1. **Never expose master keys**: Only use derived keys for operations
2. **Use Type42 for new implementations**: Better privacy and simpler backups
3. **Backup master keys securely**: Use bitcoin-backup with strong passphrases
4. **Test derivation before mainnet**: Verify addresses match expected values
5. **Document identity indices**: Track which index is used for what purpose
6. **Separate identities by purpose**: Personal, professional, app-specific
7. **Verify deterministic behavior**: Always test that derivation is consistent

## Common Pitfalls

1. **Mixing Type42 and BIP32**: They produce different keys - choose one method
2. **Forgetting identity index**: Track which index each identity uses
3. **Exposing member keys**: Only signing key should be used in transactions
4. **Incorrect invoice strings**: Case-sensitive, exact match required
5. **Path validation errors**: BIP32 paths must follow exact format

## Quiz Questions

Test your understanding:

1. What are the two levels in BAP's key derivation hierarchy?
2. What invoice string is used for identity signing keys?
3. What is the advantage of Type42 over BIP32?
4. How many identities can be derived from one master key?
5. What is the BAP protocol prefix in BIP32 paths?
6. Why should member keys never be exposed?
7. How is deterministic derivation verified?
8. What is the purpose of encryption key derivation?

## Next Steps

In the next lesson, we'll use these derived keys to create actual BAP identities and publish them to the blockchain. You'll learn:
- BAP transaction structure
- Creating ID transactions
- Setting profile attributes
- Using the bap CLI tool

## Additional Resources

- [Type42 Specification](https://github.com/bitcoin-sv/ts-sdk/blob/master/docs/invoices.md)
- [BAP Protocol Spec](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md)
- [@bsv/sdk Documentation](https://docs.bsvblockchain.org/)
- [Key Derivation Examples](https://github.com/BitcoinSchema/bap/tree/master/examples)

---

💡 **Key Takeaway**: BAP's two-level key derivation enables self-sovereign identity with support for multiple personas, secure rotation, and cryptographic proof of ownership. Understanding this foundation is critical for implementing BAP correctly.
