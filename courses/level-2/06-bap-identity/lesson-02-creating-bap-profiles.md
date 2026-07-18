# Lesson 6.2: Creating BAP Profiles

## Learning Objectives

- BAP transaction structure and formats
- Creating identity (ID) transactions
- Setting profile attributes (name, image, description)
- Using the bap CLI tool
- Publishing identities to the blockchain
- Profile discovery and indexing

## Introduction

Now that you understand key derivation, it's time to create actual BAP identities on the blockchain. A BAP identity consists of:

1. **Identity Transaction (ID)**: Registers your identity address on-chain
2. **Attribute Transactions**: Set profile information (name, avatar, bio, etc.)
3. **Attestation Transactions**: Verify and connect with other identities

This lesson focuses on creating and publishing your BAP profile.

## BAP Records and Their AIP Proof

BAP uses the BitCom prefix `1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT`.
The action-specific fields come first. An AIP suffix proves who authored those
fields:

```text
OP_FALSE OP_RETURN
  <BAP prefix> <type> <type-specific fields>
  "|" <AIP prefix> <algorithm> <signer address> <compact signature>
```

The AIP prefix is `15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva`. A bare signature
push is not an AIP proof, and SIGMA is a different protocol.

The records built by `@1sat/actions` are:

```text
ID:     <BAP prefix> "ID"     <bapId> <declared signing address> <AIP suffix>
ALIAS:  <BAP prefix> "ALIAS"  <bapId> <profile JSON>              <AIP suffix>
ATTEST: <BAP prefix> "ATTEST" <attestation hash> <counter>        <AIP suffix>
```

For sequence 1, `identity-0` signs the ID record that declares
`identity-1`. Profile and attestation records use the current signing key.

## Use the 1Sat CLI

```bash
bun add -g @1sat/cli
1sat init
1sat identity create
1sat identity info
1sat identity update-profile --profile '{"@type":"Person","name":"Alice Bitcoin","description":"Bitcoin developer"}'
```

`1sat identity create` calls `publishIdentity`; it does not merely generate a
local key. The result is an on-chain, AIP-signed BAP ID record.

## Publish with `@1sat/actions`

```typescript
import {
  createContext,
  getProfile,
  publishIdentity,
  updateProfile,
} from '@1sat/actions'

const ctx = createContext(wallet, { services })

const identity = await publishIdentity.execute(ctx, {})
if (identity.error) throw new Error(identity.error)

console.log('BAP ID:', identity.bapId)
console.log('ID transaction:', identity.txid)
```

The action derives `identity-0`, computes the BAP ID, creates the sequence 1
record, AIP-signs it, and asks the wallet to fund and broadcast it. The output
is tracked in the `bap` basket with `type:id`, `bapId:<id>`, and `seq:1` tags.

## Publish or Update a Profile

Profiles use one Schema.org-style JSON object rather than one transaction per
field:

```typescript
const updated = await updateProfile.execute(ctx, {
  profile: {
    '@type': 'Person',
    name: 'Alice Bitcoin',
    description: 'Bitcoin developer and educator',
    image: '1sat://<txid>.0',
    url: 'https://alice.example',
  },
})

if (updated.error) throw new Error(updated.error)
console.log('ALIAS transaction:', updated.txid)
```

If no ID exists, `updateProfile` can publish the sequence 1 ID and ALIAS in a
single transaction. The ID is AIP-signed by `identity-0`; the ALIAS is signed by
the newly declared `identity-1`. If an ID already exists, only the ALIAS is
updated with the current sequence key.

Read the wallet's latest tracked profile with:

```typescript
const current = await getProfile.execute(ctx, {})
if (current.error) throw new Error(current.error)
console.log(current.bapId, current.profile)
```

This is also how the Yours Wallet identity hook uses the action package:
`computeBapId`, `resolveBapId`, `updateProfile`, and `getProfile` are imported
directly from `@1sat/actions`.

## Why the High-Level Action Is the Primary Path

Manually assembling BAP outputs requires exact AIP message reconstruction,
correct wallet key selection, tracked baskets, funding, and broadcast. Omitting
the trailing separator from the signed bytes or appending a raw signature makes
a record that standard AIP validators will reject. Use `publishIdentity` and
`updateProfile` unless you are implementing the protocol library itself.

## Profile Discovery and Indexing

### How BAP Indexers Work

1. **Transaction Monitoring**: Indexers scan all blockchain transactions
2. **Protocol Detection**: Filter for BAP protocol prefix
3. **Signature Verification**: Validate signatures on all BAP transactions
4. **Data Extraction**: Parse identity keys and attributes
5. **Database Storage**: Store structured profile data
6. **API Exposure**: Provide query endpoints

### Querying Profiles via Sigma Identity API

```typescript
// Get profile by BAP identity address
async function getProfile(identityAddress: string) {
  const response = await fetch(
    `https://api.sigmaidentity.com/v1/profile/${identityAddress}`
  )
  const data = await response.json()
  return data.result
}

// Search for identities
async function searchIdentities(query: string) {
  const response = await fetch(
    `https://api.sigmaidentity.com/v1/identity/search?q=${query}&limit=20`
  )
  const data = await response.json()
  return data.result
}

// Usage
const profile = await getProfile('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')
console.log('Name:', profile.name)
console.log('Description:', profile.description)
console.log('Attestations:', profile.attestations.length)

const results = await searchIdentities('alice')
console.log('Found identities:', results.length)
```

### Autocomplete Search

```typescript
async function autocompleteSearch(query: string) {
  const response = await fetch(
    `https://api.sigmaidentity.com/v1/autofill?q=${query}`
  )
  const data = await response.json()
  return data.result
}

// Returns both identities and posts matching query
const matches = await autocompleteSearch('ali')
```

##  Hands-On Exercise

### Exercise 1: Create Your First BAP Identity

```bash
bun add -g @1sat/cli
1sat init
1sat identity create
1sat identity update-profile --profile '{"@type":"Person","name":"Your Name","description":"Your bio here","image":"https://your-avatar-url.com/image.jpg"}'
```

### Exercise 2: Profile Creation Script

In an application that already has a BRC-100 `wallet` and 1Sat `services`, use:

```typescript
import { createContext, updateProfile } from '@1sat/actions'

const ctx = createContext(wallet, { services })
const result = await updateProfile.execute(ctx, {
  profile: {
    '@type': 'Person',
    name: 'Alice Bitcoin',
    description: 'Bitcoin developer and educator',
  },
})

if (result.error) throw new Error(result.error)
console.log(result.bapId, result.txid)
```

### Exercise 3: Verify Profile on Sigma Identity

```typescript
// verify-profile.ts
async function verifyProfile(identityAddress: string) {
  const url = `https://api.sigmaidentity.com/v1/profile/${identityAddress}`
  const response = await fetch(url)
  const data = await response.json()

  if (data.status === 'OK') {
    console.log(' Profile found!')
    console.log('Name:', data.result.name)
    console.log('Description:', data.result.description)
    console.log('Created:', new Date(data.result.createdAt * 1000))
  } else {
    console.log(' Profile not found')
  }
}

// Test with your identity address
await verifyProfile('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')
```

## Profile Attributes Reference

### Standard Attributes

```typescript
interface BAPProfile {
  // Core identity
  name: string              // Display name
  description?: string      // Bio/about text
  image?: string           // Avatar URL or ORDFS reference

  // Contact
  paymail?: string         // PayMail address
  website?: string         // Personal website
  email?: string           // Email (not recommended on-chain)

  // Social
  twitter?: string         // Twitter handle
  github?: string          // GitHub username
  discord?: string         // Discord username

  // Professional
  company?: string         // Company name
  title?: string          // Job title
  location?: string       // Geographic location

  // Custom
  [key: string]: any      // Any custom attributes
}
```

### Image Storage Options

1. **HTTPS URLs**: Simple, but centralized
   ```json
   { "image": "https://example.com/avatar.jpg" }
   ```

2. **ORDFS References**: Decentralized, on-chain storage
   ```json
   { "image": "1sat://<txid>.0" }
   ```

3. **IPFS**: Decentralized, off-chain
   ```json
   { "image": "ipfs://QmX..." }
   ```

## Best Practices

1. **Start minimal**: Name and description first, add more later
2. **Use ORDFS for images**: On-chain storage prevents link rot
3. **Verify before broadcasting**: Double-check attribute values
4. **Publish one coherent profile object**: ALIAS stores the JSON profile
5. **Monitor for confirmation**: Wait for indexers to process
6. **Update selectively**: Only change attributes when needed
7. **Privacy awareness**: All data is permanently public

## Common Issues

**Profile not appearing in indexers**:
- Wait 5-10 minutes for indexing
- Verify transaction confirmed on-chain
- Check signature is valid

**Wrong attribute values**:
- Create new ALIAS transaction with correct value
- Latest value takes precedence

**High transaction costs**:
- Batch attribute setting if possible
- Use lower fee rates for non-urgent updates

## Quiz Questions

1. What are the main BAP record types?
2. What is the BAP protocol prefix address?
3. How does `updateProfile` encode multiple profile fields?
4. What roles do `identity-0` and the current signing key have?
5. How long does it typically take for profiles to appear in indexers?
6. Can you delete or edit BAP attributes?
7. What are the recommended image storage options?

## Next Steps

Now that you can create BAP profiles, the next lesson covers attestations - how to verify other identities and build trust networks.

You'll learn:
- Creating attestation transactions
- Verifying attestation chains
- Building reputation systems
- Trust score calculation

## Additional Resources

- [BAP Protocol Specification](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md)
- [@1sat/cli](https://www.npmjs.com/package/@1sat/cli)
- [@1sat/actions](https://www.npmjs.com/package/@1sat/actions)
- [Sigma Identity API](https://api.sigmaidentity.com/)
- [BSocial Platform](https://bsocial.sigmaidentity.com/)

---

**Key Takeaway**: `publishIdentity` creates the real on-chain, AIP-signed BAP
ID record. `updateProfile` publishes the ALIAS JSON with the wallet's current
BAP signing key.
