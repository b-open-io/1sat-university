# Lesson 6.1: Identity Key Derivation

## Learning Objectives

- How a BRC-100 wallet derives BAP keys
- The `[1, "sigma"]` / `identity-{N}` hierarchy
- Root-key and rotating-signing-key responsibilities
- Deterministic BAP ID computation
- The boundary between Type42/BRC-42 and legacy BIP32 code
- Separate derivation namespaces for encryption

## Introduction

Bitcoin Attestation Protocol (BAP) creates verifiable, portable identities with
on-chain records. In the current 1Sat implementation, the wallet derives and
holds the keys while `@1sat/actions` publishes and tracks those records.

The root key anchors a stable BAP ID, while a sequence of signing keys can
rotate without changing that ID.

## The Derivation Used by `@1sat/actions`

The primary implementation does not ask application code to derive or export
private keys. It asks a BRC-100 wallet for keys under one protocol namespace:

```typescript
const BAP_PROTOCOL_ID = [1, 'sigma'] as const

await wallet.getPublicKey({
  protocolID: BAP_PROTOCOL_ID,
  keyID: 'identity-0',
  counterparty: 'self',
})
```

The wallet is responsible for the underlying Type42/BRC-42 derivation and key
custody. This is the important distinction from older examples that derive a
`PrivateKey` or BIP32 child in application code.

### Root and sequence keys

The current hierarchy is:

```
protocolID [1, "sigma"]
  identity-0  root key; source of the stable BAP ID
  identity-1  current signing key declared by the first ID record
  identity-2  key declared by the sequence 2 rotation
  identity-N  key declared by the sequence N record
```

The rotation chain enforces the handoff:

- sequence 1 is signed by `identity-0` and declares `identity-1`;
- sequence 2 is signed by `identity-1` and declares `identity-2`;
- sequence N is signed by `identity-(N-1)` and declares `identity-N`.

`identity-0` is reserved for publishing the first ID record and anchoring the
identity. General BAP signing resolves the current key from the highest
`seq:<N>` ID output in the wallet's `bap` basket.

## BAP ID Computation

A BAP ID is not the visible address of the current signing key. It is stable
across rotations:

```text
base58(ripemd160(sha256(identity-0.address)))
```

Use the action helpers so your code stays aligned with the wallet:

```typescript
import { computeBapId, createContext, resolveBapId } from '@1sat/actions'

const ctx = createContext(wallet, { services })

// Deterministic: available whenever the wallet can derive identity-0.
const candidateId = await computeBapId(ctx)

// Publication-aware: null until a type:id output exists in the bap basket.
const publishedId = await resolveBapId(ctx)

console.log({ candidateId, publishedId })
```

`computeBapId` does not prove that an identity was published. Use
`resolveBapId` when the application needs that distinction.

## Publishing Establishes the Identity

Derivable keys alone are not an on-chain BAP identity. `publishIdentity`
creates the AIP-signed ID record, places it in the `bap` basket, and tags it
`type:id` and `seq:1`.

```typescript
import { createContext, publishIdentity } from '@1sat/actions'

const ctx = createContext(wallet, { services })
const result = await publishIdentity.execute(ctx, {})

if (result.error) throw new Error(result.error)
console.log('BAP ID:', result.bapId)
console.log('ID transaction:', result.txid)
```

The command-line equivalent is:

```bash
bun add -g @1sat/cli
1sat init
1sat identity create
```

## Type42 and BIP32: Keep the Boundary Clear

Type42/BRC-42 describes counterparty-aware wallet derivation. BIP32 describes
HD paths. They are not interchangeable recipes, and neither is the BAP wire
format. In the current 1Sat stack:

| Concern | Current curriculum path |
|---|---|
| Key custody and derivation | BRC-100 wallet |
| BAP key selection | `[1, "sigma"]`, `identity-{N}` |
| Identity publication | `publishIdentity` or `1sat identity create` |
| Rotation | `rotateIdentity` |
| Legacy imported identities | Handle in a migration tool with its original library |

Do not invent a BIP32 path and assume it matches a wallet's BAP ID. If a legacy
`bsv-bap` identity must be migrated, first resolve its actual published records
and keys, then design an explicit migration. The standalone `bsv-bap` package is
an optional legacy path, not the primary API taught here.

## Encryption Is a Separate Wallet Protocol

BAP keys identify and sign BAP records. Application encryption should use a
separate protocol and key ID so it cannot collide with identity signing keys.

```typescript
const encrypted = await wallet.encrypt({
  protocolID: [2, 'course private messages'],
  keyID: 'message-42',
  counterparty: recipientIdentityKey,
  plaintext: Array.from(new TextEncoder().encode('hello')),
})
```

This is still wallet-managed Type42/BRC-42 derivation, but it is not a BAP ID
record and does not use an `identity-{N}` key.

## Hands-On Exercises

### Exercise 1: Inspect the root and first signing public keys

```typescript
const protocolID = [1, 'sigma'] as const

for (const keyID of ['identity-0', 'identity-1']) {
  const { publicKey } = await wallet.getPublicKey({
    protocolID,
    keyID,
    counterparty: 'self',
  })
  console.log(keyID, publicKey)
}
```

Notice that no private key leaves the wallet.

### Exercise 2: Compare computed and published state

```typescript
const before = {
  computed: await computeBapId(ctx),
  published: await resolveBapId(ctx),
}

const result = await publishIdentity.execute(ctx, {})
if (result.error) throw new Error(result.error)

const after = await resolveBapId(ctx)
console.log({ before, after })
```

The computed ID is deterministic before publication; the resolved ID becomes
non-null only after the wallet tracks the on-chain ID output.

### Exercise 3: Confirm a rotation preserves the BAP ID

```typescript
import { rotateIdentity } from '@1sat/actions'

const before = await computeBapId(ctx)
const rotated = await rotateIdentity.execute(ctx, {})
if (rotated.error) throw new Error(rotated.error)
const after = await computeBapId(ctx)

console.log({ sameBapId: before === after, txid: rotated.txid })
```

## Best Practices

1. Keep BAP private keys inside the BRC-100 wallet.
2. Use exactly `[1, "sigma"]` and `identity-{N}` for this implementation.
3. Distinguish a computable BAP ID from a published BAP identity.
4. Publish before general BAP signing; `identity-0` is not the fallback signer.
5. Give encryption and application signing their own protocol namespaces.

## Common Pitfalls

1. Treating a plain wallet address as an already-published BAP identity.
2. Reusing `identity-0` for normal messages after sequence 1 exists.
3. Copying legacy BIP32 or invoice strings into a BRC-100 wallet integration.
4. Exporting WIFs when the wallet signing interface is sufficient.
5. Assuming the current signing address is the stable BAP ID.

## Quiz Questions

Test your understanding:

1. Which protocol ID and key ID identify the BAP root key?
2. Which key signs sequence 1, and which key does that record declare?
3. Why does `computeBapId` not prove publication?
4. What stays stable when `rotateIdentity` advances the sequence?
5. Why should application code avoid reproducing the wallet's derivation?
6. Why should encryption use a separate protocol namespace?

## Next Steps

In the next lesson, we'll use the wallet-backed actions to publish BAP identities. You'll learn:
- BAP transaction structure
- Publishing ID records with `publishIdentity`
- Setting profile attributes
- Using the `1sat identity` CLI

## Additional Resources

- [Type42 Specification](https://github.com/bitcoin-sv/ts-sdk/blob/master/docs/invoices.md)
- [BAP Protocol Spec](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md)
- [@bsv/sdk Documentation](https://docs.bsvblockchain.org/)
- [Key Derivation Examples](https://github.com/BitcoinSchema/bap/tree/master/examples)

---

**Key Takeaway**: In the current 1Sat implementation, the BRC-100 wallet owns
derivation and custody. BAP uses `[1, "sigma"]` keys named `identity-{N}` to
anchor a stable ID and rotate signing authority safely.
