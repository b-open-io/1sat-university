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

## BAP Transaction Structure

### OP_RETURN Protocol Format

BAP uses OP_RETURN to store identity data on-chain. The general format:

```
OP_RETURN
  <protocol_prefix>    // "1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT"
  <action_type>        // "ID", "ALIAS", "ATTEST", etc.
  <identity_key>       // base58(ripemd160(sha256(rootAddress)))
  <data_fields>        // Action-specific data
  <signature>          // AIP/SIGMA signature
```

### Transaction Types

**ID (Identity)**: Register a new identity
```
OP_RETURN
  1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT
  ID
  <identity_key>
  <root_address>
  <signing_address>
  <signature>
```

**ALIAS**: Set attributes (name, description, image)
```
OP_RETURN
  1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT
  ALIAS
  <identity_key>
  <attribute_key>
  <attribute_value>
  <signature>
```

**ATTEST**: Verify another identity
```
OP_RETURN
  1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT
  ATTEST
  <identity_key>
  <attestation_hash>
  <urn>
  <sequence>
  <signature>
```

## Using the bap CLI Tool

### Installation

```bash
npm install -g bap
# or
bun install -g bap
```

### Initialize BAP

```bash
# Create new BAP identity (generates master key)
bap init

# Import existing master key
bap init --import <WIF>

# Import from BIP32 xprv
bap init --import <xprv> --xprv
```

This creates `~/.bap/config.json` with your identity configuration.

### View Your Identities

```bash
# List all identities derived from master key
bap list

# Output:
# Identity 0:
#   Root Address: 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa
#   Signing Address: 1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2
#   Identity Key: AJz8x2BXf3e4K...
```

### Create New Identity (ID Transaction)

```bash
# Register first identity (index 0)
bap id 0

# Register additional identities
bap id 1
bap id 2
```

This creates and broadcasts an ID transaction linking your root address to your signing address.

### Set Profile Attributes

```bash
# Set name
bap alias 0 name "Alice Bitcoin"

# Set description/bio
bap alias 0 description "Bitcoin developer and educator"

# Set avatar image (URL or ORDFS reference)
bap alias 0 image "https://example.com/avatar.jpg"

# Set custom attributes
bap alias 0 website "https://alice.bsv.com"
bap alias 0 paymail "alice@handcash.io"
```

Each alias command creates a separate transaction on-chain.

### Query Your Profile

```bash
# Get full profile for identity
bap profile 0

# Get specific attribute
bap profile 0 name
```

## 🔨 Creating BAP Transactions with @bsv/sdk

### Manual ID Transaction

```typescript
import { Transaction, PrivateKey, P2PKH, Script, OpCode } from '@bsv/sdk'

interface BAPIdentity {
  memberKey: PrivateKey
  signingKey: PrivateKey
  rootAddress: string
  signingAddress: string
  identityKey: string
}

function createIDTransaction(
  identity: BAPIdentity,
  paymentUtxo: any,
  paymentKey: PrivateKey
): Transaction {
  const BAP_PREFIX = '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT'

  // Create signature over identity data
  const dataToSign = [
    BAP_PREFIX,
    'ID',
    identity.identityKey,
    identity.rootAddress,
    identity.signingAddress
  ].join('|')

  const signature = identity.signingKey.sign(
    Hash.sha256(dataToSign, 'utf8')
  )

  // Build OP_RETURN script
  const bapScript = new Script()
    .writeOpCode(OpCode.OP_FALSE)
    .writeOpCode(OpCode.OP_RETURN)
    .writeBin(Buffer.from(BAP_PREFIX, 'utf8'))
    .writeBin(Buffer.from('ID', 'utf8'))
    .writeBin(Buffer.from(identity.identityKey, 'utf8'))
    .writeBin(Buffer.from(identity.rootAddress, 'utf8'))
    .writeBin(Buffer.from(identity.signingAddress, 'utf8'))
    .writeBin(signature)

  // Create transaction
  const tx = new Transaction()
  tx.addInput({
    sourceTransaction: paymentUtxo.tx,
    sourceOutputIndex: paymentUtxo.vout,
    unlockingScriptTemplate: new P2PKH().unlock(paymentKey)
  })

  // Add OP_RETURN output
  tx.addOutput({
    lockingScript: bapScript,
    satoshis: 0
  })

  // Add change output
  const changeScript = new P2PKH().lock(
    paymentKey.toPublicKey().toAddress()
  )
  tx.addOutput({
    lockingScript: changeScript,
    change: true
  })

  // Sign transaction
  await tx.sign()
  await tx.fee()

  return tx
}
```

### Manual ALIAS Transaction

```typescript
import { Hash } from '@bsv/sdk'

function createALIASTransaction(
  identity: BAPIdentity,
  attributeKey: string,
  attributeValue: string,
  paymentUtxo: any,
  paymentKey: PrivateKey
): Transaction {
  const BAP_PREFIX = '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT'

  // Sign the attribute data
  const dataToSign = [
    BAP_PREFIX,
    'ALIAS',
    identity.identityKey,
    attributeKey,
    attributeValue
  ].join('|')

  const signature = identity.signingKey.sign(
    Hash.sha256(dataToSign, 'utf8')
  )

  // Build OP_RETURN
  const bapScript = new Script()
    .writeOpCode(OpCode.OP_FALSE)
    .writeOpCode(OpCode.OP_RETURN)
    .writeBin(Buffer.from(BAP_PREFIX, 'utf8'))
    .writeBin(Buffer.from('ALIAS', 'utf8'))
    .writeBin(Buffer.from(identity.identityKey, 'utf8'))
    .writeBin(Buffer.from(attributeKey, 'utf8'))
    .writeBin(Buffer.from(attributeValue, 'utf8'))
    .writeBin(signature)

  // Build transaction (same pattern as ID)
  const tx = new Transaction()
  // ... add inputs/outputs as above
  return tx
}

// Usage
const identity = deriveIdentitySigningKey(masterKey, 0)
const tx = createALIASTransaction(
  identity,
  'name',
  'Alice Bitcoin',
  paymentUtxo,
  paymentKey
)

await tx.broadcast()
```

## 🌐 Complete Profile Creation Script

```typescript
import { PrivateKey, Transaction } from '@bsv/sdk'
import { fetchPayUtxos } from 'js-1sat-ord'

interface ProfileData {
  name: string
  description?: string
  image?: string
  website?: string
  paymail?: string
}

async function createBAPProfile(
  masterKey: PrivateKey,
  identityIndex: number,
  profile: ProfileData,
  paymentKey: PrivateKey
) {
  // Derive identity
  const identity = deriveIdentitySigningKey(masterKey, identityIndex)

  console.log('Creating BAP Profile:')
  console.log('Identity Address:', identity.address)

  // Get payment UTXOs
  const paymentAddress = paymentKey.toPublicKey().toAddress()
  const utxos = await fetchPayUtxos(paymentAddress)

  if (utxos.length === 0) {
    throw new Error('No payment UTXOs available')
  }

  // 1. Create ID transaction
  console.log('\n1. Creating ID transaction...')
  const idTx = createIDTransaction(identity, utxos[0], paymentKey)
  const idResult = await idTx.broadcast()
  console.log('ID TX:', idResult.txid)

  // 2. Create ALIAS transactions for each attribute
  const attributes = [
    { key: 'name', value: profile.name },
    { key: 'description', value: profile.description },
    { key: 'image', value: profile.image },
    { key: 'website', value: profile.website },
    { key: 'paymail', value: profile.paymail }
  ].filter(attr => attr.value) // Only set defined attributes

  for (const attr of attributes) {
    console.log(`\n2. Setting ${attr.key}: ${attr.value}`)

    // Fetch fresh UTXO for each transaction
    const freshUtxos = await fetchPayUtxos(paymentAddress)
    const aliasTx = createALIASTransaction(
      identity,
      attr.key,
      attr.value,
      freshUtxos[0],
      paymentKey
    )

    const aliasResult = await aliasTx.broadcast()
    console.log(`${attr.key} TX:`, aliasResult.txid)

    // Wait a bit to ensure transactions confirm
    await new Promise(resolve => setTimeout(resolve, 1000))
  }

  console.log('\n✅ Profile created successfully!')
  console.log('Identity Key:', identity.identityKey)
  console.log('View at: https://api.sigmaidentity.com/api/v1/profile/' + identity.address)
}

// Usage
const masterKey = PrivateKey.fromWif('L5EZ...')
const paymentKey = PrivateKey.fromWif('L3AB...')

await createBAPProfile(
  masterKey,
  0,
  {
    name: 'Alice Bitcoin',
    description: 'Bitcoin developer and educator',
    image: 'https://example.com/avatar.jpg',
    website: 'https://alice.bsv.com',
    paymail: 'alice@handcash.io'
  },
  paymentKey
)
```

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
    `https://api.sigmaidentity.com/api/v1/profile/${identityAddress}`
  )
  const data = await response.json()
  return data.result
}

// Search for identities
async function searchIdentities(query: string) {
  const response = await fetch(
    `https://api.sigmaidentity.com/api/v1/identity/search?q=${query}&limit=20`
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
    `https://api.sigmaidentity.com/api/v1/autofill?q=${query}`
  )
  const data = await response.json()
  return data.result
}

// Returns both identities and posts matching query
const matches = await autocompleteSearch('ali')
```

## 🧪 Hands-On Exercise

### Exercise 1: Create Your First BAP Identity

```bash
# Install bap CLI
bun install -g bap

# Initialize with new master key
bap init

# Create identity
bap id 0

# Set profile attributes
bap alias 0 name "Your Name"
bap alias 0 description "Your bio here"
bap alias 0 image "https://your-avatar-url.com/image.jpg"

# View your profile
bap profile 0
```

### Exercise 2: Profile Creation Script

Create a Node.js script that automates profile creation:

```typescript
// create-profile.ts
import { PrivateKey } from '@bsv/sdk'
import { fetchPayUtxos } from 'js-1sat-ord'

async function main() {
  const args = process.argv.slice(2)

  if (args.length < 2) {
    console.log('Usage: bun create-profile.ts <master-wif> <name>')
    process.exit(1)
  }

  const [masterWif, name] = args
  const masterKey = PrivateKey.fromWif(masterWif)
  const paymentKey = PrivateKey.fromRandom() // In production, use funded key

  console.log('Creating BAP profile for:', name)

  await createBAPProfile(
    masterKey,
    0,
    { name },
    paymentKey
  )
}

main().catch(console.error)
```

Run it:
```bash
bun create-profile.ts L5EZ... "Alice Bitcoin"
```

### Exercise 3: Verify Profile on Sigma Identity

```typescript
// verify-profile.ts
async function verifyProfile(identityAddress: string) {
  const url = `https://api.sigmaidentity.com/api/v1/profile/${identityAddress}`
  const response = await fetch(url)
  const data = await response.json()

  if (data.status === 'OK') {
    console.log('✅ Profile found!')
    console.log('Name:', data.result.name)
    console.log('Description:', data.result.description)
    console.log('Created:', new Date(data.result.createdAt * 1000))
  } else {
    console.log('❌ Profile not found')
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
   ```bash
   bap alias 0 image "https://example.com/avatar.jpg"
   ```

2. **ORDFS References**: Decentralized, on-chain storage
   ```bash
   # First inscribe image as ordinal
   # Then reference by txid_vout
   bap alias 0 image "ordfs://abc123...def456_0"
   ```

3. **IPFS**: Decentralized, off-chain
   ```bash
   bap alias 0 image "ipfs://QmX..."
   ```

## Best Practices

1. **Start minimal**: Name and description first, add more later
2. **Use ORDFS for images**: On-chain storage prevents link rot
3. **Verify before broadcasting**: Double-check attribute values
4. **Set attributes separately**: Each attribute is a transaction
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

1. What are the three main BAP transaction types?
2. What is the BAP protocol prefix address?
3. How do you set multiple attributes for one identity?
4. What is the difference between root address and signing address?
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
- [bap CLI Documentation](https://github.com/BitcoinSchema/bap)
- [Sigma Identity API](https://api.sigmaidentity.com/)
- [BSocial Platform](https://bsocial.sigmaidentity.com/)

---

💡 **Key Takeaway**: BAP profiles are permanent, public, and portable. Once created, your identity can be used across all BAP-compatible applications without needing separate accounts.
