# Lesson 4.4: Signing Transactions

## Overview

Transaction signatures prove that a spender can satisfy an input's locking
script. In `@bsv/sdk`, the private key is attached to an input through an
unlocking-script template. Calling `Transaction.sign()` then asks every input
template to produce its unlocking script.

This division is important: one transaction can spend outputs controlled by
different keys or even by different script templates.

## Learning Objectives

This lesson covers:

- Attaching a `P2PKH` unlocking template to an input
- Computing fees before signing
- Selecting output and input signature scope
- Signing inputs controlled by different keys
- Verifying scripts with the SDK
- Constructing multisignature locking scripts

## Estimated Time: 2 hours

## The Signing Flow

For a normal P2PKH payment, use this order:

1. Load the complete source transaction.
2. Add the input with its source output index and unlocking template.
3. Add payment and change outputs.
4. Run `await tx.fee()` to calculate fees and populate change.
5. Run `await tx.sign()` with no arguments.

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')
const sourceTransaction = Transaction.fromHex('01000000...')
const recipientAddress = '1RecipientAddress...'
const changeAddress = privateKey.toAddress()

const tx = new Transaction()
tx.addInput({
  sourceTransaction,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(privateKey)
})
tx.addP2PKHOutput(recipientAddress, 50000)
tx.addOutput({
  lockingScript: new P2PKH().lock(changeAddress),
  change: true
})

await tx.fee()
await tx.sign()

console.log('TXID:', tx.id('hex'))
console.log('Unlocking script:', tx.inputs[0].unlockingScript?.toHex())
```

`fee()` needs each source output's satoshi value. `P2PKH.unlock()` also needs
the source locking script and value when it creates the signature preimage.
Providing `sourceTransaction` supplies both and preserves the data needed for
SPV validation.

## Signature Scope

Bitcoin signature flags decide which outputs and inputs a signature commits
to. The SDK exposes the raw constants on `TransactionSignature`, but P2PKH
applications normally select the scope through `P2PKH.unlock()`:

```typescript
new P2PKH().unlock(
  privateKey,
  'all', // 'all', 'none', or 'single'
  false  // anyoneCanPay
)
```

The template always adds `SIGHASH_FORKID` for BSV. There is no top-level
`SigHash` export in `@bsv/sdk`.

### ALL

`'all'` is the default. It commits to all outputs. With
`anyoneCanPay: false`, it also commits to all inputs.

```typescript
unlockingScriptTemplate: new P2PKH().unlock(privateKey)
```

Use this for ordinary payments whose inputs and outputs are final.

### NONE

`'none'` commits to no outputs. Other participants can replace or add outputs
after the signature is created.

```typescript
unlockingScriptTemplate: new P2PKH().unlock(privateKey, 'none')
```

This is intentionally permissive and is unsuitable for a normal payment.

### SINGLE

`'single'` commits an input to the output at the same index.

```typescript
unlockingScriptTemplate: new P2PKH().unlock(privateKey, 'single')
```

Make sure the corresponding output exists before signing.

### ANYONECANPAY

Passing `true` as the third argument commits only the current input instead of
all inputs. It combines with any output scope:

```typescript
// Current input plus every output
new P2PKH().unlock(privateKey, 'all', true)

// Current input plus the output at the same index
new P2PKH().unlock(privateKey, 'single', true)
```

These scopes support collaborative transactions, but they change what another
participant may modify. Treat scope selection as part of the application's
security model.

| P2PKH arguments | Inputs committed | Outputs committed |
|---|---:|---:|
| `'all', false` | All | All |
| `'none', false` | All | None |
| `'single', false` | All | Same index |
| `'all', true` | Current input | All |
| `'none', true` | Current input | None |
| `'single', true` | Current input | Same index |

## Multiple Inputs

Attach a template to every input. A single call to `sign()` signs all inputs
that have templates.

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

interface SpendableOutput {
  sourceTransaction: Transaction
  sourceOutputIndex: number
}

async function createPayment(
  spendableOutputs: SpendableOutput[],
  privateKey: PrivateKey,
  recipientAddress: string
): Promise<Transaction> {
  const tx = new Transaction()

  for (const spendable of spendableOutputs) {
    tx.addInput({
      ...spendable,
      unlockingScriptTemplate: new P2PKH().unlock(privateKey)
    })
  }

  tx.addP2PKHOutput(recipientAddress, 50000)
  tx.addOutput({
    lockingScript: new P2PKH().lock(privateKey.toAddress()),
    change: true
  })

  await tx.fee()
  await tx.sign()
  return tx
}
```

## Different Keys for Different Inputs

The template belongs to the input, so each input can use its own key:

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

const key1 = PrivateKey.fromWif('L5EYT...')
const key2 = PrivateKey.fromWif('K9ABC...')
const source1 = Transaction.fromHex('01000000...')
const source2 = Transaction.fromHex('01000000...')

const tx = new Transaction()
tx.addInput({
  sourceTransaction: source1,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(key1)
})
tx.addInput({
  sourceTransaction: source2,
  sourceOutputIndex: 1,
  unlockingScriptTemplate: new P2PKH().unlock(key2)
})
tx.addP2PKHOutput('1RecipientAddress...', 90000)
tx.addOutput({
  lockingScript: new P2PKH().lock(key1.toAddress()),
  change: true
})

await tx.fee()
await tx.sign()
```

Do not call `sign(key1)` and `sign(key2)`. `Transaction.sign()` takes no key;
it uses the templates already attached to the inputs.

## Multisignature Locking Scripts

`@bsv/sdk` does not export a `P2MS` template. A multisignature application can
build and test its own script template. This example constructs only the
locking script; producing the matching unlocking script is a separate custom
template implementation.

```typescript
import { OP, PrivateKey, Script } from '@bsv/sdk'

const keys = [
  PrivateKey.fromRandom(),
  PrivateKey.fromRandom(),
  PrivateKey.fromRandom()
]

const lockingScript = new Script()
  .writeOpCode(OP.OP_2)
  .writeBin(keys[0].toPublicKey().toDER())
  .writeBin(keys[1].toPublicKey().toDER())
  .writeBin(keys[2].toPublicKey().toDER())
  .writeOpCode(OP.OP_3)
  .writeOpCode(OP.OP_CHECKMULTISIG)

console.log('2-of-3 locking script:', lockingScript.toHex())
```

The matching unlocking script supplies two valid signatures. Bitcoin's
historical `OP_CHECKMULTISIG` behavior also consumes an extra stack element,
so multisig unlocking scripts conventionally begin with `OP_0`.

## Verification

Checking that an unlocking script is non-empty does not prove its signature is
valid. Use the transaction verifier to execute the scripts:

```typescript
const scriptsAreValid = await tx.verify('scripts only')
console.log('Scripts valid:', scriptsAreValid)
```

`'scripts only'` verifies the transaction scripts without validating Merkle
paths and block headers. For full SPV verification, provide anchored source
transactions and use a chain tracker instead.

## Hands-On Exercise

Build a transaction that spends two source outputs controlled by two different
keys:

1. Parse both complete source transactions with `Transaction.fromHex()`.
2. Add one input for each source output.
3. Attach the correct `P2PKH().unlock(key)` template to each input.
4. Add one payment output and one `change: true` output.
5. Run `fee()`, then `sign()`.
6. Confirm `await tx.verify('scripts only')` returns `true`.

Do not broadcast exercise transactions until the source transactions,
addresses, amounts, and network have been checked independently.

## Knowledge Check

1. **Where does the private key go when signing with `@bsv/sdk`?**
   - In the input's unlocking-script template.
2. **Why must `fee()` run before `sign()`?**
   - It computes output values for change, and signatures commit to outputs.
3. **What arguments does `Transaction.sign()` accept?**
   - None.
4. **What does the default P2PKH scope commit to?**
   - All inputs and all outputs, with `SIGHASH_FORKID`.
5. **How do different inputs use different keys?**
   - Attach a different unlocking template to each input.
6. **Does a non-empty unlocking script prove validity?**
   - No. Execute the scripts with `verify()`.

## Summary

- Inputs carry their own unlocking-script templates.
- `P2PKH.unlock()` selects the key and signature scope.
- Change is calculated with `fee()` before signing.
- `Transaction.sign()` takes no private-key argument.
- `TransactionSignature` contains raw SIGHASH constants; there is no `SigHash`
  export.
- Multisignature scripts require a custom locking and unlocking template.

Continue to [Lesson 4.5: Broadcasting and Fees →](./lesson-05-broadcasting-fees.md)
