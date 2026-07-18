# Lesson 6.4: Identity Rotation

## Learning Objectives

- Why identity rotation is necessary
- Rotating with `rotateIdentity`
- Following the `identity-{N}` sequence chain
- Linking outgoing and incoming signing keys cryptographically
- Maintaining attestation continuity
- Security considerations for key rotation

## Introduction

Identity rotation advances signing authority while maintaining the same BAP ID,
reputation, and attestations. This is critical for:

- **Key compromise recovery**: If your keys are stolen or exposed
- **Cryptographic upgrades**: Advancing to a fresh wallet-derived signing key
- **Security maintenance**: Regular key rotation as a best practice
- **Migration paths**: Moving from legacy systems to modern implementations

Unlike centralized systems where you can reset a password, blockchain identities are cryptographically bound to keys. Rotation solves this by creating a verifiable link from old to new identity.

## Why Identity Rotation Matters

### Key Compromise Scenarios

1. **Device loss**: Lost phone or laptop with keys
2. **Malware exposure**: Keys stolen by malicious software
3. **Social engineering**: Tricked into revealing keys
4. **Quantum threats**: Future cryptographic vulnerabilities
5. **Best practices**: Proactive security maintenance

### Without Rotation

If keys are compromised without rotation capability:
-  Lose all reputation and attestations
-  Must create new identity from scratch
-  No proof connecting old and new identity
-  Followers and connections lost
-  Historical content attribution broken

### With Rotation

Rotation enables secure recovery:
-  Maintain reputation and attestation history
-  Cryptographic proof linking identities
-  Followers automatically migrate
-  Old identity marked as rotated
-  Content attribution preserved

## Rotation Transaction Structure

Rotation publishes another ID record for the **same BAP ID**. It does not add
an old-address marker or create a new identity:

```text
<BAP prefix> "ID" <same bapId> <next signing address> <AIP suffix>
```

If the current sequence is N, `rotateIdentity` derives `identity-(N+1)`, signs
the record with `identity-N`, and tags the new output `seq:N+1`. That AIP proof
is the cryptographic handoff.

## Rotate with `@1sat/actions`

```typescript
import {
  computeBapId,
  createContext,
  rotateIdentity,
} from '@1sat/actions'

const ctx = createContext(wallet, { services })
const before = await computeBapId(ctx)

const result = await rotateIdentity.execute(ctx, {})
if (result.error) throw new Error(result.error)

const after = await computeBapId(ctx)
console.log({ txid: result.txid, stableBapId: before === after })
```

The action finds the highest `seq:` tag in the wallet's `bap` basket, resolves
the current key from the output's custom instructions, publishes the next
AIP-signed ID record, and relinquishes stale tracked ID outputs.

## What Rotation Does and Does Not Recover

Normal rotation advances signing authority inside one wallet identity. It is
useful for planned key hygiene and for moving away from a key that is still
available. It does not magically recover an identity when the wallet can no
longer sign with the current key. If an attacker has the current key, they can
also attempt a competing rotation; applications and indexers need an explicit
conflict policy.

### Legacy BIP32 migration

Do not treat a guessed BIP32 path as the predecessor of `[1, "sigma"]` keys.
A legacy identity may have different published keys, derivation rules, and
state. Migration therefore requires a dedicated tool that:

1. resolves the real legacy BAP ID and current signing record;
2. proves control using the legacy implementation;
3. publishes a standards-valid transition recognized by the target indexers;
4. imports or maps custody into the new wallet without printing private keys.

That is outside the `rotateIdentity` action's contract. `bsv-bap` can be used
when maintaining an existing standalone identity, but it is not the primary
path for new 1Sat applications.

## Verifying Rotation Transactions

A verifier should decode the sequence of BAP ID records, verify each AIP proof,
and enforce these invariants:

- every record commits to the same BAP ID;
- sequence numbers increase monotonically;
- sequence 1 is signed by `identity-0` and declares `identity-1`;
- sequence N is signed by the address declared at sequence N-1;
- the highest valid sequence declares the current signer.

Do not verify an ad hoc joined string with a public key recovered from an
address. AIP signs the serialized OP_RETURN fields plus the protocol separator;
use an AIP-aware decoder.

### Query Rotation History

```typescript
async function getTrackedIdRecords() {
  return wallet.listOutputs({
    basket: 'bap',
    tags: ['type:id'],
    includeTags: true,
    includeCustomInstructions: true,
    limit: 100,
  })
}

const { outputs } = await getTrackedIdRecords()
const sequences = outputs
  .flatMap(output => output.tags ?? [])
  .filter(tag => tag.startsWith('seq:'))
  .sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)))

console.log(sequences)
```

##  Security Considerations

### Rotation Best Practices

1. **Back up the wallet before rotation** using the wallet's supported encrypted
   backup flow. Do not export and print derived BAP WIFs.

2. **Record the current BAP ID and sequence** before broadcasting so monitoring
   can assert that only the signing address changed.

3. **Verify the new AIP-signed ID record** with an AIP-aware indexer or decoder.

4. **Communicate rotation** with an updated profile if users need a notice:
```typescript
await updateProfile.execute(ctx, {
  profile: {
    '@type': 'Person',
    name: 'Alice',
    notice: `Signing key rotated on ${new Date().toISOString()}`,
  },
})
```

### Avoiding Common Mistakes

1. **DON'T broadcast before backup**: Confirm the wallet recovery path first
2. **DON'T call rotation a new identity**: The BAP ID must remain stable
3. **DON'T rotate an unpublished identity**: Call `publishIdentity` first
4. **DON'T forget to update applications**: Update all services using old identity
5. **DON'T lose old keys immediately**: Keep temporarily for verification

##  Hands-On Exercise

### Exercise 1: Emergency Rotation Script

Create a guarded rotation command around the wallet action:

```typescript
import { computeBapId, rotateIdentity } from '@1sat/actions'

async function rotateAndCheck() {
  const bapId = await computeBapId(ctx)
  const result = await rotateIdentity.execute(ctx, {})
  if (result.error) throw new Error(result.error)

  const after = await computeBapId(ctx)
  if (after !== bapId) throw new Error('BAP ID changed unexpectedly')
  return result
}

console.log(await rotateAndCheck())
```

### Exercise 2: Rotation Checker

Check if an identity has been rotated:

```typescript
async function checkIfRotated() {
  const { outputs } = await getTrackedIdRecords()
  const sequences = outputs.flatMap(output =>
    (output.tags ?? [])
      .filter(tag => tag.startsWith('seq:'))
      .map(tag => Number(tag.slice(4)))
  )
  const highestSequence = Math.max(0, ...sequences)
  return {
    published: highestSequence > 0,
    rotated: highestSequence > 1,
    highestSequence,
  }
}

console.log(await checkIfRotated())
```

## Rotation Checklist

Before rotating identity:
- [ ] Confirm the wallet has a tested encrypted recovery path
- [ ] Record the current BAP ID and highest sequence
- [ ] Confirm the identity is already published
- [ ] Confirm the wallet can fund the action

During rotation:
- [ ] Call `rotateIdentity` once
- [ ] Check the action returned no error and produced a txid
- [ ] Wait for confirmation (1+ blocks)
- [ ] Verify the ID record's AIP proof and next sequence

After rotation:
- [ ] Confirm `computeBapId` returns the original BAP ID
- [ ] Confirm the wallet resolves the new current signing key
- [ ] Publish an ALIAS notice only if users need one
- [ ] Monitor for conflicting sequence records

## Quiz Questions

1. Which fields stay stable and which change during rotation?
2. Why must the next ID record be AIP-signed with the outgoing key?
3. What happens to attestations after rotation?
4. Which `identity-{N}` key signs and which key is declared at sequence N?
5. What are the risks of rotating without proper backup?
6. How do applications detect rotated identities?
7. Why is there no separate rotation-marker field in this action's ID record?

## Next Steps

In the next lesson, we'll explore building social graphs with BAP - using attestations to create networks of connections, followers, and trust relationships.

You'll learn:
- Follow/unfollow patterns
- Mutual connections
- Social graph queries
- Privacy considerations

## Additional Resources

- [BAP Rotation Spec](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md#identity-rotation)
- [Key Rotation Best Practices](https://en.wikipedia.org/wiki/Key_rotation)
- [bitcoin-backup Documentation](https://github.com/bitcoin-sv/ts-sdk/tree/master/packages/bitcoin-backup)

---

**Key Takeaway:** Identity rotation is important for long-term security. Plan for rotation from the start by using proper backup practices and understanding the migration process.
