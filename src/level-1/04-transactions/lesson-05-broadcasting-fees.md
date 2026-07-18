# Lesson 4.5: Broadcasting and Fees

## Overview

A transaction is ready to broadcast only after its inputs, outputs, change,
fees, and signatures are complete. `@bsv/sdk` models fee rates in satoshis per
kilobyte and exposes broadcaster implementations such as `ARC`.

This lesson covers fee calculation, broadcast result handling, and the
difference between submitting a transaction and verifying that it was mined.

## Learning Objectives

This lesson covers:

- Expressing fee rates in satoshis per kilobyte
- Computing change and fees with `Transaction.fee()`
- Serializing signed transactions
- Broadcasting through the SDK's `ARC` implementation
- Handling success and failure result types
- Separating broadcast acceptance from SPV verification

## Estimated Time: 2 hours

## Fee Units

Fee policies are commonly quoted in **satoshis per kilobyte**:

```text
fee = ceil(transaction bytes × satoshis per kilobyte / 1000)
```

For example, a 340-byte transaction at 50 satoshis per kilobyte costs 17
satoshis:

```typescript
function calculateFee(sizeBytes: number, satoshisPerKilobyte: number): number {
  return Math.ceil((sizeBytes * satoshisPerKilobyte) / 1000)
}

console.log(calculateFee(340, 50)) // 17
```

Do not confuse satoshis per kilobyte with satoshis per byte. The network's
accepted fee policy can change, so production applications should obtain the
rate from their broadcaster, wallet, or miner rather than hard-code a claim
about the current market rate.

## The SDK Fee Model

`Transaction.fee()` accepts a fee model. `SatoshisPerKilobyte` estimates the
signed size by asking each input's unlocking template for its length, computes
the fee, and distributes the remainder to outputs marked `change: true`.

```typescript
import {
  P2PKH,
  PrivateKey,
  SatoshisPerKilobyte,
  Transaction
} from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')
const sourceTransaction = Transaction.fromHex('01000000...')
const tx = new Transaction()

tx.addInput({
  sourceTransaction,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(privateKey)
})
tx.addP2PKHOutput('1RecipientAddress...', 50000)
tx.addOutput({
  lockingScript: new P2PKH().lock(privateKey.toAddress()),
  change: true
})

await tx.fee(new SatoshisPerKilobyte(50))
await tx.sign()

console.log('Fee:', tx.getFee(), 'satoshis')
console.log('Size:', tx.toBinary().length, 'bytes')
```

The order matters. If a change output still has no computed amount,
`Transaction.sign()` throws rather than signing an incomplete transaction.

### A Fixed Fee

Passing a number to `fee()` selects that exact fee in satoshis:

```typescript
await tx.fee(25)
```

Use a fixed fee only when the application has already checked the transaction
size and the broadcaster's policy.

## Inspecting the Final Transaction

After signing, inspect the actual fee and serialized size:

```typescript
const transactionHex = tx.toHex()
const transactionBytes = tx.toBinary()

console.log('Raw transaction:', transactionHex)
console.log('Bytes:', transactionBytes.length)
console.log('Fee:', tx.getFee())
```

`toHex()` and `toBinary()` represent the same raw transaction. Use those
formats when storing or transmitting a transaction.

## Broadcasting with ARC

`ARC` implements the SDK's broadcaster interface. Supply an ARC base URL and,
if the service requires it, an API key or configuration object.

```typescript
import {
  ARC,
  isBroadcastFailure,
  Transaction
} from '@bsv/sdk'

async function broadcastWithArc(
  tx: Transaction,
  arcBaseUrl: string,
  apiKey?: string
): Promise<string> {
  const broadcaster = new ARC(arcBaseUrl, { apiKey })
  const result = await tx.broadcast(broadcaster)

  if (isBroadcastFailure(result)) {
    throw new Error(`${result.code}: ${result.description}`)
  }

  console.log('Broadcast status:', result.status)
  console.log('Broadcast message:', result.message)
  console.log('TXID:', result.txid)
  return result.txid
}
```

The normalized SDK result is a tagged union:

- Success: `{ status: 'success', txid, message, competingTxs? }`
- Failure: `{ status: 'error', code, description, txid?, more? }`

The provider-specific `txStatus` field is not part of the normalized
`BroadcastResponse` returned by `Transaction.broadcast()`.

## Retrying Safely

Broadcast transport failures do not authorize changing a signed transaction.
A retry should submit the same raw transaction and retain the same TXID.

```typescript
async function broadcastWithRetry(
  tx: Transaction,
  arcBaseUrls: string[]
): Promise<string> {
  const failures: string[] = []

  for (const url of arcBaseUrls) {
    const result = await tx.broadcast(new ARC(url))
    if (result.status === 'success') return result.txid
    failures.push(`${url}: ${result.code} ${result.description}`)
  }

  throw new Error(`Broadcast failed: ${failures.join('; ')}`)
}
```

An error may also mean the transaction is invalid, conflicts with another
transaction, or was already accepted. Preserve the structured response for
diagnostics instead of reducing every failure to “try again.”

## Broadcast Is Not Confirmation

A successful broadcast response means a service accepted or recognized the
transaction. It does not by itself prove that a miner included the transaction
in a block.

SPV verification uses:

- The transaction and its source transactions
- A Merkle path anchoring the transaction to a block
- A chain tracker that validates the relevant block header

When a transaction contains that evidence, the SDK can verify it:

```typescript
const valid = await tx.verify()
console.log('SPV verification result:', valid)
```

During local construction, script-only verification is also available:

```typescript
const scriptsValid = await tx.verify('scripts only')
```

Script-only verification executes the transaction scripts but deliberately
does not validate block headers.

## Complete Construction Flow

This helper demonstrates the complete local sequence. It accepts the source
transaction rather than hiding UTXO data behind an incomplete `{ txid, vout }`
object.

```typescript
import {
  ARC,
  P2PKH,
  PrivateKey,
  SatoshisPerKilobyte,
  Transaction
} from '@bsv/sdk'

async function payAndBroadcast(
  sourceTransaction: Transaction,
  sourceOutputIndex: number,
  privateKey: PrivateKey,
  recipientAddress: string,
  satoshis: number,
  arcBaseUrl: string
): Promise<string> {
  const tx = new Transaction()
  tx.addInput({
    sourceTransaction,
    sourceOutputIndex,
    unlockingScriptTemplate: new P2PKH().unlock(privateKey)
  })
  tx.addP2PKHOutput(recipientAddress, satoshis)
  tx.addOutput({
    lockingScript: new P2PKH().lock(privateKey.toAddress()),
    change: true
  })

  await tx.fee(new SatoshisPerKilobyte(50))
  await tx.sign()

  if (!(await tx.verify('scripts only'))) {
    throw new Error('Transaction scripts failed verification')
  }

  const result = await tx.broadcast(new ARC(arcBaseUrl))
  if (result.status === 'error') {
    throw new Error(`${result.code}: ${result.description}`)
  }
  return result.txid
}
```

Before using this with real funds, check the network, source output, recipient,
amount, fee policy, and ARC endpoint independently.

## Hands-On Exercise

Using a known source transaction on testnet:

1. Parse it with `Transaction.fromHex()`.
2. Add its spendable output with a `P2PKH` unlocking template.
3. Add payment and change outputs.
4. Apply `SatoshisPerKilobyte` using a rate supplied by your broadcaster.
5. Sign and run script-only verification.
6. Print the actual byte length and `getFee()` value.
7. Inspect the structured broadcast result before deciding whether to retry.

## Knowledge Check

1. **What unit does `SatoshisPerKilobyte` accept?**
   - Satoshis per 1,000 bytes.
2. **What must happen before `sign()` when a change output is present?**
   - `fee()` must calculate the change amount.
3. **How do you inspect the final fee?**
   - Call `tx.getFee()` after fee calculation.
4. **What does a successful broadcast prove?**
   - That the broadcaster accepted or recognized the submission, not that it
     is mined.
5. **What field distinguishes broadcast success from failure?**
   - `status`, with `'success'` or `'error'`.
6. **What does `verify('scripts only')` omit?**
   - Merkle-path and block-header validation.

## Summary

- Treat fee rates as satoshis per kilobyte.
- Use `SatoshisPerKilobyte` with `fee()` to compute change.
- Sign only after every output amount is known.
- Handle the SDK's normalized broadcast success and failure shapes.
- Keep broadcast acceptance separate from SPV confirmation.

Continue to [Level 1 Transaction Project →](./quiz-transactions.md)
