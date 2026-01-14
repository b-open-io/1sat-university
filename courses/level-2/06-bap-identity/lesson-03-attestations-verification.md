# Lesson 6.3: Attestations and Verification

## Learning Objectives

- What attestations are and why they matter
- Creating attestation transactions
- Signing attestations for other identities
- Verifying attestation chains
- Different attestation types
- Building trust networks and web of trust systems

## Introduction

Attestations are the heart of BAP's trust model. Unlike centralized systems where a company verifies your identity, BAP uses cryptographic attestations where identities verify each other.

An attestation is essentially a signed statement from one identity about another identity. Common attestations include:
- "I verify this identity belongs to Alice"
- "This person is a trusted developer"
- "I follow this identity"
- "This identity has completed our training"

Attestations create a decentralized web of trust on the blockchain.

## Understanding Attestations

### What is an Attestation?

An attestation is a cryptographically signed statement that:
1. Links two identities (attester and attestee)
2. Includes a URN (Uniform Resource Name) describing the attestation type
3. Has a sequence number for ordering
4. Is permanently recorded on-chain

### Attestation Structure

```
OP_RETURN
  1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT  // BAP prefix
  ATTEST                               // Action type
  <identity_key>                       // Attester's identity key
  <attestation_hash>                   // Hash of attestation data
  <urn>                               // Type of attestation
  <sequence>                          // Sequence number
  <signature>                         // Attester's signature
```

### Attestation Hash

The attestation hash is created from:
```
sha256(identity_key + attestee_identity_key + urn + sequence)
```

This ensures the attestation is tamper-proof and verifiable.

## Attestation Types (URNs)

### Standard URNs

```typescript
// Identity verification
const VERIFY_URN = 'urn:bap:id:verify'

// Social connections
const FOLLOW_URN = 'urn:bap:social:follow'
const UNFOLLOW_URN = 'urn:bap:social:unfollow'
const BLOCK_URN = 'urn:bap:social:block'

// Credentials
const CREDENTIAL_URN = 'urn:bap:credential:*'
const EDUCATION_URN = 'urn:bap:credential:education'
const EMPLOYMENT_URN = 'urn:bap:credential:employment'

// Reputation
const ENDORSE_URN = 'urn:bap:reputation:endorse'
const RATING_URN = 'urn:bap:reputation:rating'

// Custom
const CUSTOM_URN = 'urn:myapp:custom:action'
```

### Creating Custom URNs

Follow the URN format: `urn:namespace:category:action`

```typescript
// Application-specific URNs
const GAME_ACHIEVEMENT = 'urn:mygame:achievement:completed'
const COURSE_COMPLETION = 'urn:1sat-university:course:completed'
const MEMBERSHIP = 'urn:myplatform:membership:verified'
```

## Creating Attestations with bap CLI

### Basic Attestation

```bash
# Attest to another identity
bap attest 0 <attestee_identity_key> <urn>

# Example: Follow someone
bap attest 0 AJz8x2BXf3e4K... urn:bap:social:follow

# Example: Verify identity
bap attest 0 AJz8x2BXf3e4K... urn:bap:id:verify
```

### Attestation with Sequence

```bash
# Sequence numbers allow updating attestations
bap attest 0 <attestee_key> <urn> --sequence 1
bap attest 0 <attestee_key> <urn> --sequence 2  # Updates previous
```

### Query Attestations

```bash
# Get all attestations by an identity
bap attestations 0

# Get attestations for a specific identity
bap attestations 0 --for <attestee_key>
```

## 🔨 Creating Attestations with @bsv/sdk

### Manual Attestation Transaction

```typescript
import { Transaction, PrivateKey, Script, OpCode, Hash, Utils } from '@bsv/sdk'

interface AttestationData {
  attesterIdentityKey: string
  attesteeIdentityKey: string
  urn: string
  sequence: number
}

function createAttestationHash(data: AttestationData): Buffer {
  const toHash = [
    data.attesterIdentityKey,
    data.attesteeIdentityKey,
    data.urn,
    data.sequence.toString()
  ].join('')

  return Hash.sha256(toHash, 'utf8')
}

function createAttestationTransaction(
  attesterIdentity: BAPIdentity,
  attesteeIdentityKey: string,
  urn: string,
  sequence: number,
  paymentUtxo: any,
  paymentKey: PrivateKey
): Transaction {
  const BAP_PREFIX = '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT'

  // Create attestation hash
  const attestationHash = createAttestationHash({
    attesterIdentityKey: attesterIdentity.identityKey,
    attesteeIdentityKey,
    urn,
    sequence
  })

  // Sign the attestation data
  const dataToSign = [
    BAP_PREFIX,
    'ATTEST',
    attesterIdentity.identityKey,
    Utils.toHex(attestationHash),
    urn,
    sequence.toString()
  ].join('|')

  const signature = attesterIdentity.signingKey.sign(
    Hash.sha256(dataToSign, 'utf8')
  )

  // Build OP_RETURN script
  const bapScript = new Script()
    .writeOpCode(OpCode.OP_FALSE)
    .writeOpCode(OpCode.OP_RETURN)
    .writeBin(Buffer.from(BAP_PREFIX, 'utf8'))
    .writeBin(Buffer.from('ATTEST', 'utf8'))
    .writeBin(Buffer.from(attesterIdentity.identityKey, 'utf8'))
    .writeBin(attestationHash)
    .writeBin(Buffer.from(urn, 'utf8'))
    .writeBin(Buffer.from(sequence.toString(), 'utf8'))
    .writeBin(signature)

  // Build transaction
  const tx = new Transaction()
  tx.addInput({
    sourceTransaction: paymentUtxo.tx,
    sourceOutputIndex: paymentUtxo.vout,
    unlockingScriptTemplate: new P2PKH().unlock(paymentKey)
  })

  tx.addOutput({
    lockingScript: bapScript,
    satoshis: 0
  })

  // Change output
  const changeScript = new P2PKH().lock(
    paymentKey.toPublicKey().toAddress()
  )
  tx.addOutput({
    lockingScript: changeScript,
    change: true
  })

  return tx
}

// Usage
const attesterIdentity = deriveIdentitySigningKey(masterKey, 0)
const attesteeKey = 'AJz8x2BXf3e4K...' // Other identity's key

const tx = createAttestationTransaction(
  attesterIdentity,
  attesteeKey,
  'urn:bap:social:follow',
  1,
  paymentUtxo,
  paymentKey
)

await tx.sign()
await tx.fee()
const result = await tx.broadcast()
console.log('Attestation TX:', result.txid)
```

## Verifying Attestations

### Verification Steps

1. **Parse attestation transaction** from blockchain
2. **Extract signature** and data fields
3. **Reconstruct attestation hash** from data
4. **Verify signature** against attester's signing key
5. **Check attestation validity** (not revoked, sequence correct)

### Attestation Verification Function

```typescript
interface ParsedAttestation {
  attesterIdentityKey: string
  attesteeIdentityKey: string
  attestationHash: Buffer
  urn: string
  sequence: number
  signature: Buffer
  txid: string
  timestamp: number
}

async function verifyAttestation(
  attestation: ParsedAttestation,
  attesterSigningAddress: string
): Promise<boolean> {
  const BAP_PREFIX = '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT'

  // 1. Verify attestation hash
  const computedHash = createAttestationHash({
    attesterIdentityKey: attestation.attesterIdentityKey,
    attesteeIdentityKey: attestation.attesteeIdentityKey,
    urn: attestation.urn,
    sequence: attestation.sequence
  })

  if (!computedHash.equals(attestation.attestationHash)) {
    console.log('❌ Attestation hash mismatch')
    return false
  }

  // 2. Verify signature
  const dataToSign = [
    BAP_PREFIX,
    'ATTEST',
    attestation.attesterIdentityKey,
    Utils.toHex(attestation.attestationHash),
    attestation.urn,
    attestation.sequence.toString()
  ].join('|')

  const messageHash = Hash.sha256(dataToSign, 'utf8')
  const publicKey = PublicKey.fromString(/* derive from attesterSigningAddress */)

  const isValid = publicKey.verify(messageHash, attestation.signature)

  if (!isValid) {
    console.log('❌ Invalid signature')
    return false
  }

  console.log('✅ Attestation verified')
  return true
}
```

## 🌐 Querying Attestations via Sigma Identity API

### Get Attestations for an Identity

```typescript
async function getAttestations(identityAddress: string) {
  const response = await fetch(
    `https://api.sigmaidentity.com/api/v1/profile/${identityAddress}`
  )
  const data = await response.json()

  return data.result.attestations || []
}

// Usage
const attestations = await getAttestations('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')
console.log('Total attestations:', attestations.length)

attestations.forEach(att => {
  console.log(`${att.urn} from ${att.attesterAddress} at block ${att.block}`)
})
```

### Filter Attestations by Type

```typescript
async function getAttestationsByType(
  identityAddress: string,
  urnFilter: string
) {
  const attestations = await getAttestations(identityAddress)

  return attestations.filter(att =>
    att.urn.startsWith(urnFilter)
  )
}

// Get all follow attestations
const follows = await getAttestationsByType(
  '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
  'urn:bap:social:follow'
)

console.log('Followers:', follows.length)
```

## Building Trust Networks

### Trust Score Calculation

```typescript
interface TrustScore {
  directAttestations: number
  transitiveAttestations: number
  trustedAttesters: number
  totalScore: number
}

async function calculateTrustScore(
  identityAddress: string,
  trustedIdentities: string[]
): Promise<TrustScore> {
  const attestations = await getAttestations(identityAddress)

  // Direct attestations from trusted identities
  const directAttestations = attestations.filter(att =>
    trustedIdentities.includes(att.attesterAddress) &&
    att.urn === 'urn:bap:id:verify'
  ).length

  // Transitive attestations (attesters also trusted by others)
  const attesters = new Set(attestations.map(a => a.attesterAddress))
  let transitiveCount = 0

  for (const attester of attesters) {
    const attesterAttestations = await getAttestations(attester)
    const trustedByOthers = attesterAttestations.filter(att =>
      trustedIdentities.includes(att.attesterAddress)
    ).length

    if (trustedByOthers > 0) {
      transitiveCount++
    }
  }

  const totalScore = (directAttestations * 10) + (transitiveCount * 5)

  return {
    directAttestations,
    transitiveAttestations: transitiveCount,
    trustedAttesters: attesters.size,
    totalScore
  }
}

// Usage
const myTrustedCircle = [
  '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
  '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
]

const score = await calculateTrustScore(
  '1NewIdentityToVerify...',
  myTrustedCircle
)

console.log('Trust Score:', score.totalScore)
console.log('Direct:', score.directAttestations)
console.log('Transitive:', score.transitiveAttestations)
```

### Web of Trust Visualization

```typescript
interface TrustGraph {
  nodes: Array<{ id: string; name: string }>
  edges: Array<{ from: string; to: string; urn: string }>
}

async function buildTrustGraph(
  startIdentity: string,
  maxDepth: number = 2
): Promise<TrustGraph> {
  const graph: TrustGraph = { nodes: [], edges: [] }
  const visited = new Set<string>()
  const queue: Array<{ address: string; depth: number }> = [
    { address: startIdentity, depth: 0 }
  ]

  while (queue.length > 0) {
    const { address, depth } = queue.shift()!

    if (visited.has(address) || depth > maxDepth) continue
    visited.add(address)

    // Get profile
    const profile = await getProfile(address)
    graph.nodes.push({ id: address, name: profile.name || 'Unknown' })

    // Get attestations
    const attestations = await getAttestations(address)

    for (const att of attestations) {
      graph.edges.push({
        from: att.attesterAddress,
        to: address,
        urn: att.urn
      })

      // Queue attesters for traversal
      if (depth < maxDepth) {
        queue.push({ address: att.attesterAddress, depth: depth + 1 })
      }
    }
  }

  return graph
}

// Build trust network 2 levels deep
const graph = await buildTrustGraph('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', 2)
console.log('Network size:', graph.nodes.length, 'identities')
console.log('Connections:', graph.edges.length, 'attestations')
```

## 🧪 Hands-On Exercises

### Exercise 1: Create Follow Attestations

```typescript
// follow.ts - Follow another BAP identity
import { PrivateKey } from '@bsv/sdk'
import { fetchPayUtxos } from 'js-1sat-ord'

async function followIdentity(
  myMasterKey: PrivateKey,
  myIdentityIndex: number,
  theirIdentityKey: string,
  paymentKey: PrivateKey
) {
  const myIdentity = deriveIdentitySigningKey(myMasterKey, myIdentityIndex)

  console.log('Following identity:', theirIdentityKey)

  const paymentUtxos = await fetchPayUtxos(
    paymentKey.toPublicKey().toAddress()
  )

  const tx = createAttestationTransaction(
    myIdentity,
    theirIdentityKey,
    'urn:bap:social:follow',
    1,
    paymentUtxos[0],
    paymentKey
  )

  await tx.sign()
  await tx.fee()
  const result = await tx.broadcast()

  console.log('✅ Follow attestation created:', result.txid)
}

// Usage
await followIdentity(
  masterKey,
  0,
  'AJz8x2BXf3e4K...',
  paymentKey
)
```

### Exercise 2: Verify All Attestations

```typescript
// verify-attestations.ts
async function verifyAllAttestations(identityAddress: string) {
  console.log('Verifying attestations for:', identityAddress)

  const attestations = await getAttestations(identityAddress)
  console.log('Total attestations:', attestations.length)

  let verified = 0
  let failed = 0

  for (const att of attestations) {
    const isValid = await verifyAttestation(att, att.attesterAddress)

    if (isValid) {
      verified++
      console.log(`✅ ${att.urn} from ${att.attesterAddress}`)
    } else {
      failed++
      console.log(`❌ ${att.urn} from ${att.attesterAddress}`)
    }
  }

  console.log(`\nResults: ${verified} verified, ${failed} failed`)
}

await verifyAllAttestations('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')
```

### Exercise 3: Mutual Connections Finder

```typescript
// mutual-connections.ts
async function findMutualConnections(
  identity1: string,
  identity2: string
): Promise<string[]> {
  const follows1 = await getAttestationsByType(
    identity1,
    'urn:bap:social:follow'
  )
  const follows2 = await getAttestationsByType(
    identity2,
    'urn:bap:social:follow'
  )

  const set1 = new Set(follows1.map(a => a.attesteeIdentityKey))
  const set2 = new Set(follows2.map(a => a.attesteeIdentityKey))

  const mutual = [...set1].filter(id => set2.has(id))

  return mutual
}

// Usage
const mutual = await findMutualConnections(
  '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2',
  '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
)

console.log('Mutual connections:', mutual.length)
```

## Best Practices

1. **Use standard URNs**: Follow conventions for interoperability
2. **Increment sequences**: For updating attestations
3. **Verify signatures**: Always validate attestations before trusting
4. **Build trust scores**: Don't rely on single attestations
5. **Handle revocations**: Support unfollow/revoke URNs
6. **Rate limit attestations**: Prevent spam
7. **Privacy consideration**: Attestations are public forever

## Common Pitfalls

1. **Not verifying signatures**: Always validate cryptographic proofs
2. **Ignoring sequences**: Latest sequence should take precedence
3. **Trusting single attestations**: Build reputation systems
4. **Missing revocations**: Check for unfollow/revoke attestations
5. **Hardcoding URNs**: Use constants for maintainability

## Quiz Questions

1. What are the five fields in an attestation transaction?
2. How is the attestation hash calculated?
3. What is a URN and what format does it follow?
4. How do you update an existing attestation?
5. What is the difference between direct and transitive trust?
6. How can you revoke an attestation?
7. Why are sequence numbers important?

## Next Steps

The next lesson covers identity rotation - how to securely migrate keys while maintaining your attestation history and reputation.

You'll learn:
- Creating rotation transactions
- Migrating from BIP32 to Type42
- Maintaining attestation continuity
- Security considerations

## Additional Resources

- [BAP Attestation Spec](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md#attestations)
- [Web of Trust Concepts](https://en.wikipedia.org/wiki/Web_of_trust)
- [URN Syntax RFC](https://tools.ietf.org/html/rfc8141)
- [Sigma Identity Attestations](https://docs.sigmaidentity.com/attestations)

---

💡 **Key Takeaway**: Attestations transform BAP from simple identity into a rich social and reputation layer. The web of trust model enables decentralized verification without central authorities.
