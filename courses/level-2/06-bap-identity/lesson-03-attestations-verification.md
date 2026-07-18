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

The current action matches the BAP template's type-specific fields and then
adds a complete AIP suffix:

```text
OP_FALSE OP_RETURN
  1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT
  "ATTEST"
  <attestation hash>
  <counter>
  "|"
  15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva
  "BITCOIN_ECDSA"
  <current BAP signing address>
  <compact signature>
```

There is no extra cleartext URN or attestee field in this wire layout. Those
values are committed by the hash.

### Attestation Hash

`@1sat/actions` accepts the SHA-256 hash of an application-defined BAP URN. A
useful canonical form is:

```text
urn:bap:id:<subject>:<attribute>:<value>:<nonce>
```

The verifier must receive or reconstruct that same preimage. Hashing a
different concatenation cannot be repaired by the AIP signature.

## Attestation Types (URNs)

### Standard URNs

```typescript
const verifyAlice = 'urn:bap:id:alice-bap-id:verified:true:nonce-1'
const followBob = 'urn:bap:id:bob-bap-id:follow:true:nonce-2'
const courseCredential =
  'urn:bap:id:student-bap-id:course:level-2-complete:nonce-3'
```

### Creating Custom URNs

Define and document one canonical field order for your application. Include a
nonce when two otherwise identical claims must have distinct commitments.

```typescript
// Application-specific URNs
const GAME_ACHIEVEMENT =
  'urn:bap:id:player-bap-id:achievement:level-10:claim-42'
const MEMBERSHIP =
  'urn:bap:id:member-bap-id:membership:verified:2026-07-18'
```

## Creating an Attestation with `@1sat/actions`

```typescript
import { attest, createContext } from '@1sat/actions'
import { Hash, Utils } from '@bsv/sdk'

const ctx = createContext(wallet, { services })
const urn = `urn:bap:id:${subjectBapId}:follow:true:${nonce}`
const attestationHash = Utils.toHex(Hash.sha256(urn, 'utf8'))

const result = await attest.execute(ctx, {
  attestationHash,
  counter: '0',
})

if (result.error) throw new Error(result.error)
console.log('ATTEST transaction:', result.txid)
```

The action refuses to attest until a published identity exists. It resolves the
highest sequence key, builds the BAP fields, applies AIP, funds the output, and
broadcasts it. Do not replace this with a raw `Transaction` builder unless you
also implement the protocol's exact AIP signing rules.

## Verifying Attestations

### Verification Steps

1. Parse the output as BitCom data.
2. Confirm the BAP protocol and `ATTEST` type-specific fields.
3. Decode and verify the AIP suffix over all preceding protocol fields.
4. Hash the disclosed URN preimage and compare it to the committed hash.
5. Resolve the AIP signer through the BAP ID/rotation chain.
6. Apply application rules for counters, expiry, and revocation.

### Attestation Verification Function

```typescript
import { AIP, BitCom } from '@1sat/templates'
import { Hash, Script, Utils } from '@bsv/sdk'

function verifyAipAndCommitment(
  lockingScriptHex: string,
  disclosedUrn: string,
  committedHash: string,
): boolean {
  const decoded = BitCom.decode(Script.fromHex(lockingScriptHex))
  if (!decoded) return false

  const [aip] = AIP.decode(decoded)
  if (!aip?.verify()) return false

  const calculated = Utils.toHex(Hash.sha256(disclosedUrn, 'utf8'))
  return calculated === committedHash
}
```

`AIP.decode` reconstructs the signed bytes, including `OP_RETURN` and the pipe
separator. A raw `PublicKey.verify` over an ad hoc joined string is not
equivalent.

##  Querying Attestations via Sigma Identity API

The following query snippets operate on an **indexer projection**, not raw BAP
fields. They assume the service has verified AIP and has access to the disclosed
URN preimage; an ATTEST output alone contains only its hash and counter. Confirm
the response schema of the indexer you deploy against.

### Get Attestations for an Identity

```typescript
async function getAttestations(identityAddress: string) {
  const response = await fetch(
    `https://api.sigmaidentity.com/v1/profile/${identityAddress}`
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
  `urn:bap:id:${subjectBapId}:follow:`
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
    att.urn.includes(':verified:true:')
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

##  Hands-On Exercises

### Exercise 1: Create Follow Attestations

```typescript
import { attest } from '@1sat/actions'
import { Hash, Utils } from '@bsv/sdk'

async function followIdentity(
  theirBapId: string,
  nonce: string,
) {
  const urn = `urn:bap:id:${theirBapId}:follow:true:${nonce}`
  const attestationHash = Utils.toHex(Hash.sha256(urn, 'utf8'))
  const result = await attest.execute(ctx, { attestationHash, counter: '0' })
  if (result.error) throw new Error(result.error)
  console.log('Follow attestation:', result.txid)
}

await followIdentity('target-bap-id', crypto.randomUUID())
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
      console.log(` ${att.urn} from ${att.attesterAddress}`)
    } else {
      failed++
      console.log(` ${att.urn} from ${att.attesterAddress}`)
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
    'urn:bap:id:'
  ).then(items => items.filter(att => att.attribute === 'follow' && att.value === true))
  const follows2 = await getAttestationsByType(
    identity2,
    'urn:bap:id:'
  ).then(items => items.filter(att => att.attribute === 'follow' && att.value === true))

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

1. **Canonicalize URNs**: Document the exact preimage field order
2. **Define counter semantics**: Decide how your application orders claims
3. **Verify AIP**: Always validate the full AIP proof before trusting
4. **Build trust scores**: Don't rely on single attestations
5. **Design revocation explicitly**: The `attest` action does not infer it
6. **Rate limit attestations**: Prevent spam
7. **Privacy consideration**: Attestations are public forever

## Common Pitfalls

1. **Not verifying signatures**: Always validate cryptographic proofs
2. **Ignoring counters**: Define how the application selects the active claim
3. **Trusting single attestations**: Build reputation systems
4. **Assuming revocation**: A new hash has no meaning without disclosed data and application rules
5. **Hardcoding URNs**: Use constants for maintainability

## Quiz Questions

1. Which BAP fields precede the AIP suffix in an ATTEST output?
2. How is the attestation hash calculated from a disclosed URN?
3. What is a URN and what format does it follow?
4. What semantics must an application define for the counter?
5. What is the difference between direct and transitive trust?
6. Why does revocation require an application rule or a REVOKE-capable path?
7. Why is a raw signature check not equivalent to AIP verification?

## Next Steps

The next lesson covers identity rotation - how to securely migrate keys while maintaining your attestation history and reputation.

You'll learn:
- Rotating with `rotateIdentity`
- Following the `identity-{N}` sequence chain
- Maintaining attestation continuity
- Security considerations

## Additional Resources

- [BAP Attestation Spec](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md#attestations)
- [Web of Trust Concepts](https://en.wikipedia.org/wiki/Web_of_trust)
- [URN Syntax RFC](https://tools.ietf.org/html/rfc8141)
- [Sigma Identity Attestations](https://docs.sigmaidentity.com/attestations)

---

**Key Takeaway**: `attest` publishes a hash and counter under the BAP prefix,
then AIP-signs the complete protocol data with the current identity key. Trust
logic begins only after both AIP and the disclosed hash preimage verify.
