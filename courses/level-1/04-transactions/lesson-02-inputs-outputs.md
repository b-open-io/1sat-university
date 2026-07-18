# Lesson 4.2: Inputs and Outputs

## Overview

Transaction inputs and outputs are where the UTXO model comes to life. Inputs spend existing UTXOs by providing unlocking scripts, while outputs create new UTXOs with locking scripts. Understanding how to construct and manage inputs and outputs is fundamental to building any Bitcoin application.

This lesson covers how to create transaction inputs and outputs, manage change, and implement coin selection strategies using @bsv/sdk.

## Learning Objectives

This lesson covers:
- Creating transaction inputs that reference UTXOs
- Building transaction outputs with proper locking scripts
- scriptPubKey and scriptSig
- Managing change outputs correctly
- Coin selection algorithms
- Calculating input and output values accurately

## Estimated Time: 2-2.5 hours

## Transaction Inputs

### Input Structure

A transaction input consists of:

```
Input:
├── Previous TX Hash (32 bytes) - TXID of transaction containing UTXO
├── Previous Output Index (4 bytes) - Which output in that transaction
├── Script Length (VarInt) - Size of unlocking script
├── Unlocking Script (variable) - scriptSig that satisfies locking script
└── Sequence (4 bytes) - For timelocks and signaling
```

### Creating Inputs with @bsv/sdk

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')
const sourceTransaction = Transaction.fromHex('01000000...')
const tx = new Transaction()

tx.addInput({
  sourceTransaction,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(privateKey),
  sequence: 0xffffffff
})
```

The source transaction is more than a convenience: `fee()` needs the source
output value, and the unlocking template needs the source locking script when
it creates the signature. Keeping the complete source transaction also lets a
wallet retain its Merkle-path evidence.

### UTXO Format

When working with UTXOs, use this standard format:

```typescript
interface SpendableOutput {
  sourceTransaction: Transaction // Full transaction containing the output
  sourceOutputIndex: number      // Output index within that transaction
}
```

### Fetching UTXOs

```typescript
// Fetch UTXOs from WhatsOnChain API
interface UnspentReference {
  tx_hash: string
  tx_pos: number
  value: number
}

async function fetchSpendableOutputs(
  address: string
): Promise<SpendableOutput[]> {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/address/${address}/unspent`
  )
  const refs = (await response.json()) as UnspentReference[]

  return Promise.all(refs.map(async (ref) => {
    const txResponse = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/tx/${ref.tx_hash}/hex`
    )
    const rawTx = await txResponse.text()
    return {
      sourceTransaction: Transaction.fromHex(rawTx),
      sourceOutputIndex: ref.tx_pos
    }
  }))
}

// Use in transaction
const address = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
const spendableOutputs = await fetchSpendableOutputs(address)
const privateKey = PrivateKey.fromWif('L5EYT...')

const tx = new Transaction()
for (const spendable of spendableOutputs) {
  tx.addInput({
    ...spendable,
    unlockingScriptTemplate: new P2PKH().unlock(privateKey)
  })
}
```

### Sequence Numbers

The sequence field (4 bytes) has multiple uses:

- **0xffffffff**: Default, no special meaning (finalizes transaction)
- **< 0xffffffff**: Enables locktime enforcement
- **BIP68**: Relative timelocks (version 2 transactions)

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

const tx = new Transaction()
tx.version = 2 // Required for BIP68
const privateKey = PrivateKey.fromWif('L5EYT...')
const sourceTransaction = Transaction.fromHex('01000000...')

// Add input with relative timelock
tx.addInput({
  sourceTransaction,
  sourceOutputIndex: 0,
  sequence: 10, // Wait 10 blocks after previous TX confirms
  unlockingScriptTemplate: new P2PKH().unlock(privateKey)
})
```

## Transaction Outputs

### Output Structure

A transaction output consists of:

```
Output:
├── Value (8 bytes) - Amount in satoshis
├── Script Length (VarInt) - Size of locking script
└── Locking Script (variable) - scriptPubKey that must be satisfied
```

### Creating Outputs with @bsv/sdk

```typescript
import { Transaction, P2PKH } from '@bsv/sdk'

const tx = new Transaction()

const recipientAddress = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
const amount = 50000 // satoshis

// Method 1: Use the P2PKH convenience method
tx.addP2PKHOutput(recipientAddress, amount)

// Method 2: Add an output with an explicit locking script
const p2pkh = new P2PKH()
tx.addOutput({
  satoshis: amount,
  lockingScript: p2pkh.lock(recipientAddress)
})

// Method 3: Manual output creation
import { LockingScript } from '@bsv/sdk'

tx.addOutput({
  satoshis: amount,
  lockingScript: new LockingScript() // Custom script
})
```

### Locking Scripts (scriptPubKey)

The locking script defines conditions that must be met to spend the output.

**P2PKH (Pay to Public Key Hash):**

```typescript
import { P2PKH, PrivateKey } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')
const address = privateKey.toAddress()

// Create P2PKH locking script
const p2pkh = new P2PKH()
const lockingScript = p2pkh.lock(address)

console.log('Script:', lockingScript.toHex())
// Output: OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG
```

**OP_RETURN (Data Storage):**

```typescript
import { Script, OP, Utils } from '@bsv/sdk'

// Create OP_RETURN output
const data = Utils.toArray('Hello, BSV!', 'utf8')

const dataScript = new Script()
  .writeOpCode(OP.OP_FALSE)
  .writeOpCode(OP.OP_RETURN)
  .writeBin(data)

tx.addOutput({
  satoshis: 0, // OP_RETURN outputs can be 0
  lockingScript: dataScript
})
```

### Value Limits

Output values must be:
- Minimum: 1 satoshi (except OP_RETURN can be 0)
- Maximum: 2,100,000,000,000,000 satoshis (21M BSV)

```typescript
import { Transaction } from '@bsv/sdk'

const tx = new Transaction()

// Valid outputs
tx.addP2PKHOutput('1A1zP1...', 1) // 1 satoshi minimum
tx.addP2PKHOutput('1A1zP1...', 100000000) // 1 BSV
tx.addP2PKHOutput('1A1zP1...', 2100000000000000) // Maximum supply

// Invalid output (will throw error)
// Application policy may reject uneconomically small P2PKH outputs.
```

## Change Outputs

When inputs exceed outputs, the difference becomes the transaction fee. To avoid losing funds, create a change output.

### Change Management with `fee()`

```typescript
import { P2PKH, PrivateKey, SatoshisPerKilobyte, Transaction } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')
const changeAddress = privateKey.toAddress()

const sourceTransaction = Transaction.fromHex('01000000...')
const tx = new Transaction()

tx.addInput({
  sourceTransaction,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(privateKey)
})
tx.addP2PKHOutput('1RecipientAddress', 40000)
tx.addOutput({
  lockingScript: new P2PKH().lock(changeAddress),
  change: true
})

await tx.fee(new SatoshisPerKilobyte(50))
await tx.sign()

// Transaction will calculate:
// Inputs: 100,000 satoshis
// Outputs: 40,000 (recipient) + 59,900 (change, approx)
// Fee: ~100 satoshis
```

### Manual Change Calculation

```typescript
import { Transaction } from '@bsv/sdk'

function calculateChange(
  inputTotal: number,
  outputTotal: number,
  feeRate: number,
  txSize: number
): number {
  const fee = Math.ceil((txSize / 1000) * feeRate)
  const change = inputTotal - outputTotal - fee

  if (change < 0) {
    throw new Error('Insufficient funds')
  }

  return change
}

// Example
const inputTotal = 100000
const outputTotal = 40000
const feeRate = 50 // satoshis per kilobyte
const estimatedSize = 250 // bytes

const changeAmount = calculateChange(
  inputTotal,
  outputTotal,
  feeRate,
  estimatedSize
)

console.log('Change:', changeAmount, 'satoshis')
```

## Coin Selection

Coin selection determines which UTXOs to use as inputs. Different strategies optimize for different goals.

### Strategy 1: Largest First

Minimize number of inputs by using largest UTXOs first.

```typescript
function selectCoinsLargestFirst(
  utxos: Array<SpendableOutput & { satoshis: number }>,
  targetAmount: number
): Array<SpendableOutput & { satoshis: number }> {
  // Sort by value descending
  const sorted = [...utxos].sort((a, b) => b.satoshis - a.satoshis)

  const selected: Array<SpendableOutput & { satoshis: number }> = []
  let total = 0

  for (const utxo of sorted) {
    selected.push(utxo)
    total += utxo.satoshis

    if (total >= targetAmount) {
      break
    }
  }

  if (total < targetAmount) {
    throw new Error('Insufficient funds')
  }

  return selected
}

// Usage
const utxos = spendableOutputs.map((spendable) => ({
  ...spendable,
  satoshis: spendable.sourceTransaction.outputs[
    spendable.sourceOutputIndex
  ].satoshis ?? 0
}))
const target = 100000 // Need 100,000 satoshis
const selected = selectCoinsLargestFirst(utxos, target)

console.log(`Selected ${selected.length} UTXOs`)
console.log(`Total value: ${selected.reduce((sum, u) => sum + u.satoshis, 0)}`)
```

### Strategy 2: Smallest First

Consolidate dust by using smallest UTXOs first.

```typescript
function selectCoinsSmallestFirst(
  utxos: Array<SpendableOutput & { satoshis: number }>,
  targetAmount: number
): Array<SpendableOutput & { satoshis: number }> {
  // Sort by value ascending
  const sorted = [...utxos].sort((a, b) => a.satoshis - b.satoshis)

  const selected: Array<SpendableOutput & { satoshis: number }> = []
  let total = 0

  for (const utxo of sorted) {
    selected.push(utxo)
    total += utxo.satoshis

    if (total >= targetAmount) {
      break
    }
  }

  if (total < targetAmount) {
    throw new Error('Insufficient funds')
  }

  return selected
}
```

### Strategy 3: Branch and Bound

Optimal solution that minimizes change (used by Bitcoin Core).

```typescript
function selectCoinsBranchAndBound(
  utxos: Array<SpendableOutput & { satoshis: number }>,
  targetAmount: number,
  feeRate: number
): Array<SpendableOutput & { satoshis: number }> {
  // Simplified implementation
  // Real implementation uses branch and bound algorithm

  // Try to find exact match first
  for (const utxo of utxos) {
    if (utxo.satoshis === targetAmount) {
      return [utxo]
    }
  }

  // Fall back to largest first
  return selectCoinsLargestFirst(utxos, targetAmount)
}
```

## Hands-On Exercise

### Exercise 1: Build a Payment Transaction

Create a complete transaction with inputs, outputs, and change.

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

async function createPayment() {
  // Setup
  const privateKey = PrivateKey.fromWif('L5EYT...')
  const myAddress = privateKey.toAddress()
  const recipientAddress = '1RecipientAddress...'

  // Fetch UTXOs
  const spendableOutputs = await fetchSpendableOutputs(myAddress)

  // Create transaction
  const tx = new Transaction()
  for (const spendable of spendableOutputs) {
    tx.addInput({
      ...spendable,
      unlockingScriptTemplate: new P2PKH().unlock(privateKey)
    })
  }
  tx.addP2PKHOutput(recipientAddress, 50000)
  tx.addOutput({
    lockingScript: new P2PKH().lock(myAddress),
    change: true
  })
  await tx.fee()
  await tx.sign()

  console.log('Transaction created:')
  console.log('Inputs:', tx.inputs.length)
  console.log('Outputs:', tx.outputs.length)

  // Calculate totals
  const inputTotal = spendableOutputs.reduce((sum, spendable) => {
    return sum + (spendable.sourceTransaction.outputs[
      spendable.sourceOutputIndex
    ].satoshis ?? 0)
  }, 0)
  const outputTotal = tx.outputs.reduce((sum, o) => sum + (o.satoshis || 0), 0)

  console.log('Input total:', inputTotal)
  console.log('Output total:', outputTotal)
  console.log('Fee:', inputTotal - outputTotal)

  return tx
}

createPayment()
```

### Exercise 2: Multi-Output Transaction

Send to multiple recipients in one transaction.

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

async function createMultiPayment() {
  const privateKey = PrivateKey.fromWif('L5EYT...')
  const myAddress = privateKey.toAddress()

  const spendableOutputs = await fetchSpendableOutputs(myAddress)

  const tx = new Transaction()
  for (const spendable of spendableOutputs) {
    tx.addInput({
      ...spendable,
      unlockingScriptTemplate: new P2PKH().unlock(privateKey)
    })
  }
  tx.addP2PKHOutput('1FirstRecipient...', 20000)
  tx.addP2PKHOutput('1SecondRecipient...', 30000)
  tx.addP2PKHOutput('1ThirdRecipient...', 40000)
  tx.addOutput({
    lockingScript: new P2PKH().lock(myAddress),
    change: true
  })
  await tx.fee()
  await tx.sign()

  console.log('Multi-payment transaction:')
  console.log('Outputs:', tx.outputs.length) // 4 (3 payments + change)

  return tx
}

createMultiPayment()
```

### Exercise 3: Data Transaction with OP_RETURN

Store data on-chain with a payment.

```typescript
import { P2PKH, PrivateKey, Script, OP, Transaction, Utils } from '@bsv/sdk'

async function createDataTransaction() {
  const privateKey = PrivateKey.fromWif('L5EYT...')
  const myAddress = privateKey.toAddress()

  const spendableOutputs = await fetchSpendableOutputs(myAddress)

  // Create OP_RETURN script
  const data = Utils.toArray('Hello, blockchain!', 'utf8')
  const dataScript = new Script()
    .writeOpCode(OP.OP_FALSE)
    .writeOpCode(OP.OP_RETURN)
    .writeBin(data)

  const tx = new Transaction()
  for (const spendable of spendableOutputs) {
    tx.addInput({
      ...spendable,
      unlockingScriptTemplate: new P2PKH().unlock(privateKey)
    })
  }
  tx.addOutput({ satoshis: 0, lockingScript: dataScript })
  tx.addOutput({
    lockingScript: new P2PKH().lock(myAddress),
    change: true
  })
  await tx.fee()
  await tx.sign()

  console.log('Data transaction created')
  console.log('Data bytes:', data)

  return tx
}

createDataTransaction()
```

### Exercise 4: Implement Coin Selection

Build a coin selection function with multiple strategies.

```typescript
type CoinSelectionStrategy = 'largest' | 'smallest' | 'random'

function selectCoins(
  utxos: Array<{ txid: string, vout: number, satoshis: number }>,
  targetAmount: number,
  strategy: CoinSelectionStrategy = 'largest'
): Array<{ txid: string, vout: number, satoshis: number }> {
  let sorted: Array<{ txid: string, vout: number, satoshis: number }>

  switch (strategy) {
    case 'largest':
      sorted = [...utxos].sort((a, b) => b.satoshis - a.satoshis)
      break
    case 'smallest':
      sorted = [...utxos].sort((a, b) => a.satoshis - b.satoshis)
      break
    case 'random':
      sorted = [...utxos].sort(() => Math.random() - 0.5)
      break
  }

  const selected: Array<{ txid: string, vout: number, satoshis: number }> = []
  let total = 0

  for (const utxo of sorted) {
    selected.push(utxo)
    total += utxo.satoshis

    if (total >= targetAmount) {
      break
    }
  }

  if (total < targetAmount) {
    throw new Error(`Insufficient funds: need ${targetAmount}, have ${total}`)
  }

  return selected
}

// Test different strategies
const utxos = [
  { txid: 'a', vout: 0, satoshis: 10000, script: '' },
  { txid: 'b', vout: 0, satoshis: 50000, script: '' },
  { txid: 'c', vout: 0, satoshis: 25000, script: '' },
  { txid: 'd', vout: 0, satoshis: 5000, script: '' }
]

const target = 60000

console.log('Largest first:', selectCoins(utxos, target, 'largest').length, 'UTXOs')
console.log('Smallest first:', selectCoins(utxos, target, 'smallest').length, 'UTXOs')
```

## Knowledge Check

Test your understanding:

1. **What are the three main components of a transaction input?**
   - Previous TXID, output index, unlocking script (+ sequence)

2. **What are the two main components of a transaction output?**
   - Value in satoshis, locking script

3. **What is the minimum value for a P2PKH output?**
   - 1 satoshi

4. **Can OP_RETURN outputs have 0 value?**
   - Yes

5. **What happens if inputs exceed outputs and there's no change output?**
   - The difference becomes the transaction fee

6. **What does the sequence field enable?**
   - Locktime enforcement and relative timelocks (BIP68)

7. **What is coin selection?**
   - The process of choosing which UTXOs to use as inputs

8. **Why use largest-first coin selection?**
   - Minimizes number of inputs, reducing transaction size

9. **Why use smallest-first coin selection?**
   - Consolidates dust, cleans up small UTXOs

10. **What is scriptPubKey?**
    - The locking script in an output

## Summary

This lesson covered:
- Transaction inputs reference previous UTXOs with unlocking scripts
- Transaction outputs create new UTXOs with locking scripts and values
- Change outputs return excess value to avoid losing funds
- Coin selection strategies optimize UTXO usage
- @bsv/sdk uses `addInput()` and `addOutput()`; change outputs use `change: true`
- `fee()` computes change before the parameterless `sign()` call
- OP_RETURN outputs enable data storage on-chain

## Next Steps

In the next lesson:
- How Bitcoin Script works as a stack-based language
- Common opcodes and their functions
- How to write and validate custom scripts
- P2PKH script breakdown and execution

Continue to [Lesson 4.3: Bitcoin Script →](./lesson-03-bitcoin-script.md)

## Additional Resources

- [Transaction Inputs and Outputs](https://wiki.bitcoinsv.io/index.php/Transaction)
- [UTXO Model](https://wiki.bitcoinsv.io/index.php/UTXO)
- [Coin Selection Algorithms](https://murch.one/posts/coin-selection/)
- [@bsv/sdk P2PKH](https://github.com/bitcoin-sv/ts-sdk)
