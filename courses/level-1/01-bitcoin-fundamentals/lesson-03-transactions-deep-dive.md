# Lesson 1.3: Transactions Deep Dive

## Introduction

Transactions are the core of Bitcoin. Every action on the blockchain - sending money, storing data, creating tokens, executing smart contracts - happens through transactions.

Understanding transaction structure lets you create any type of Bitcoin application, from simple payments to complex smart contracts.

## Learning Objectives

This lesson covers:
- The complete structure of a Bitcoin transaction
- How inputs and outputs work together
- The role of scripts in locking and unlocking value
- Calculating transaction sizes and fees
- Building complex transactions using @bsv/sdk
- Different transaction types and their use cases

## Transaction Anatomy

### High-Level Structure

```
Transaction
├── Version (4 bytes)
├── Input Count (variable)
├── Inputs []
│   ├── Previous TX ID (32 bytes)
│   ├── Output Index (4 bytes)
│   ├── Unlocking Script (variable)
│   └── Sequence (4 bytes)
├── Output Count (variable)
├── Outputs []
│   ├── Value (8 bytes)
│   └── Locking Script (variable)
└── Locktime (4 bytes)
```

### Visual Example

```
TX: abc123def456...
├── Version: 1
├── Inputs: 2
│   ├── Input 0:
│   │   ├── Previous TX: xyz789...
│   │   ├── Index: 1
│   │   ├── Script: <sig> <pubkey>
│   │   └── Sequence: 0xffffffff
│   └── Input 1:
│       ├── Previous TX: qrs456...
│       ├── Index: 0
│       ├── Script: <sig> <pubkey>
│       └── Sequence: 0xffffffff
├── Outputs: 2
│   ├── Output 0:
│   │   ├── Value: 100000 satoshis
│   │   └── Script: OP_DUP OP_HASH160 <pubkeyhash> OP_EQUALVERIFY OP_CHECKSIG
│   └── Output 1:
│       ├── Value: 50000 satoshis
│       └── Script: OP_DUP OP_HASH160 <pubkeyhash> OP_EQUALVERIFY OP_CHECKSIG
└── Locktime: 0
```

## Transaction Inputs

### What is an Input?

An input references a previous transaction's output (a UTXO) and provides proof that you're allowed to spend it.

```typescript
interface TransactionInput {
  sourceTransaction: Transaction // Complete transaction containing the UTXO
  sourceOutputIndex: number    // Which output of that transaction?
  unlockingScriptTemplate: ScriptTemplateUnlock
  sequence: number             // For relative timelocks (usually 0xffffffff)
}
```

### Creating Inputs with @bsv/sdk

```typescript
import { Transaction, P2PKH, PrivateKey } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6')
const sourceTransaction = Transaction.fromHex('01000000...')

const tx = new Transaction()

// Add an input
tx.addInput({
  sourceTransaction,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(privateKey),
  sequence: 0xffffffff
})
```

### Unlocking Scripts

The unlocking script provides the data needed to satisfy the locking script:

```
Standard P2PKH Unlocking Script:
<signature> <public key>

When combined with locking script:
<signature> <public key> OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG

The script engine validates:
1. Public key hashes to the right value
2. Signature is valid for this transaction
```

### Multiple Inputs

You can have as many inputs as needed:

```typescript
// Spending multiple UTXOs
const utxos = [
  { sourceTransaction: Transaction.fromHex('01000000...'), sourceOutputIndex: 0 },
  { sourceTransaction: Transaction.fromHex('01000000...'), sourceOutputIndex: 1 },
  { sourceTransaction: Transaction.fromHex('01000000...'), sourceOutputIndex: 2 },
]

const tx = new Transaction()

for (const utxo of utxos) {
  tx.addInput({
    sourceTransaction: utxo.sourceTransaction,
    sourceOutputIndex: utxo.sourceOutputIndex,
    unlockingScriptTemplate: new P2PKH().unlock(privateKey)
  })
}

// Total input value: 150,000 satoshis
```

## Transaction Outputs

### What is an Output?

An output creates a new UTXO with a specific value and locking conditions.

```typescript
interface TransactionOutput {
  lockingScript: Script    // Conditions for spending
  satoshis: number        // Amount locked
}
```

### Creating Outputs

```typescript
import { P2PKH } from '@bsv/sdk'

const tx = new Transaction()

// Payment output
tx.addOutput({
  lockingScript: new P2PKH().lock('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'),
  satoshis: 100000
})

// Change output
tx.addOutput({
  lockingScript: new P2PKH().lock('1YourChangeAddress...'),
  satoshis: 48500
})
```

### Locking Scripts

The most common locking script is P2PKH (Pay to Public Key Hash):

```
P2PKH Locking Script:
OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG

This says: "To spend this output, you must provide:
1. A public key that hashes to <pubKeyHash>
2. A valid signature from that public key"
```

### OP_RETURN Outputs (Data Storage)

OP_RETURN outputs store data on the blockchain:

```typescript
import { Script, OP, Utils } from '@bsv/sdk'

// Create data output
const dataScript = new Script()
  .writeOpCode(OP.OP_FALSE)
  .writeOpCode(OP.OP_RETURN)
  .writeBin(Utils.toArray('Hello, BSV!', 'utf8'))

tx.addOutput({
  lockingScript: dataScript,
  satoshis: 0  // Data outputs are provably unspendable
})
```

### Multiple Outputs

Transactions can have many outputs:

```typescript
// Batch payment transaction
const recipients = [
  { address: '1Alice...', amount: 10000 },
  { address: '1Bob...', amount: 20000 },
  { address: '1Charlie...', amount: 30000 },
]

for (const recipient of recipients) {
  tx.addOutput({
    lockingScript: new P2PKH().lock(recipient.address),
    satoshis: recipient.amount
  })
}

// Add change output
tx.addOutput({
  lockingScript: new P2PKH().lock(myAddress),
  satoshis: calculateChange(inputs, outputs)
})
```

## Scripts: The Heart of Bitcoin

### What are Scripts?

Scripts are small programs that define spending conditions. Bitcoin uses a stack-based scripting language.

### Stack-Based Execution

```
Script: 2 3 OP_ADD 5 OP_EQUAL

Execution:
1. Push 2 → Stack: [2]
2. Push 3 → Stack: [2, 3]
3. OP_ADD → Pop 2 values, add, push result → Stack: [5]
4. Push 5 → Stack: [5, 5]
5. OP_EQUAL → Pop 2 values, compare → Stack: [true]

Result: true (transaction is valid)
```

### Common Opcodes

```typescript
import { OP } from '@bsv/sdk'

// Stack manipulation
OP.OP_DUP        // Duplicate top item
OP.OP_DROP       // Remove top item
OP.OP_SWAP       // Swap top two items

// Arithmetic
OP.OP_ADD        // Add top two items
OP.OP_SUB        // Subtract
OP.OP_MUL        // Multiply

// Crypto
OP.OP_HASH160    // Hash with SHA-256 then RIPEMD-160
OP.OP_CHECKSIG   // Verify signature

// Flow control
OP.OP_IF         // Conditional execution
OP.OP_ELSE       // Else branch
OP.OP_ENDIF      // End if

// Data
OP.OP_RETURN     // Mark output as provably unspendable
```

### Building Custom Scripts

```typescript
import { Script, OP, Utils } from '@bsv/sdk'

// Simple addition puzzle
const puzzleScript = new Script()
  .writeOpCode(OP.OP_ADD)
  .writeBn(5)
  .writeOpCode(OP.OP_EQUAL)

// To unlock: provide two numbers that add to 5
const unlockScript = new Script()
  .writeBn(2)
  .writeBn(3)

// Combined: 2 3 OP_ADD 5 OP_EQUAL → true
```

### P2PKH Script Breakdown

```typescript
// Locking Script (scriptPubKey)
const lockingScript = new Script()
  .writeOpCode(OP.OP_DUP)         // Duplicate public key
  .writeOpCode(OP.OP_HASH160)     // Hash it
  .writeBin(pubKeyHash)            // Compare to this hash
  .writeOpCode(OP.OP_EQUALVERIFY) // Verify match
  .writeOpCode(OP.OP_CHECKSIG)    // Check signature

// Unlocking Script (scriptSig)
const unlockingScript = new Script()
  .writeBin(signature)
  .writeBin(publicKey)

// Execution:
// 1. <sig> <pubkey> OP_DUP OP_HASH160 <pkh> OP_EQUALVERIFY OP_CHECKSIG
// 2. <sig> <pubkey> <pubkey> OP_HASH160 <pkh> OP_EQUALVERIFY OP_CHECKSIG
// 3. <sig> <pubkey> <pubkey-hash> <pkh> OP_EQUALVERIFY OP_CHECKSIG
// 4. <sig> <pubkey> OP_CHECKSIG (if hashes matched)
// 5. true (if signature valid)
```

## Transaction Fees

### Fee Calculation

```typescript
function calculateFee(tx: Transaction, satoshisPerKB: number = 50): number {
  const sizeInBytes = tx.toHex().length / 2
  const sizeInKB = sizeInBytes / 1000
  return Math.ceil(sizeInKB * satoshisPerKB)
}

// Typical sizes:
// - 1 input, 2 outputs: ~225 bytes
// - 2 inputs, 2 outputs: ~375 bytes
// - Per input: ~148 bytes
// - Per output: ~34 bytes
```

### Fee Estimation

```typescript
function estimateTransactionSize(numInputs: number, numOutputs: number): number {
  const baseSize = 10  // Version + locktime + counts
  const inputSize = numInputs * 148
  const outputSize = numOutputs * 34
  return baseSize + inputSize + outputSize
}

function estimateFee(numInputs: number, numOutputs: number): number {
  const size = estimateTransactionSize(numInputs, numOutputs)
  const feeRate = 50  // satoshis per KB
  return Math.ceil((size / 1000) * feeRate)
}

// Example
const fee = estimateFee(2, 2)
console.log(`Estimated fee: ${fee} satoshis`)
// Output: Estimated fee: 19 satoshis (for ~375 byte tx)
```

### Fee Best Practices

```typescript
import { SatoshisPerKilobyte } from '@bsv/sdk'

class TransactionBuilder {
  async build(utxos: Utxo[], recipient: string, amount: number): Promise<Transaction> {
    const tx = new Transaction()

    // Add inputs
    for (const utxo of utxos) {
      tx.addInput({
        sourceTransaction: utxo.sourceTransaction,
        sourceOutputIndex: utxo.sourceOutputIndex,
        unlockingScriptTemplate: new P2PKH().unlock(this.privateKey)
      })
    }

    // Add recipient output
    tx.addOutput({
      lockingScript: new P2PKH().lock(recipient),
      satoshis: amount
    })

    tx.addOutput({
      lockingScript: new P2PKH().lock(this.changeAddress),
      change: true
    })
    await tx.fee(new SatoshisPerKilobyte(50))
    await tx.sign()
    return tx
  }
}
```

## Complete Transaction Example

Let's build a complete transaction from scratch:

```typescript
import { P2PKH, PrivateKey, SatoshisPerKilobyte, Transaction } from '@bsv/sdk'

async function createPaymentTransaction(
  privateKey: PrivateKey,
  utxos: Utxo[],
  recipientAddress: string,
  amountSatoshis: number
): Promise<string> {

  // 1. Validate inputs
  if (utxos.length === 0) {
    throw new Error('No UTXOs available')
  }

  // 2. Create transaction
  const tx = new Transaction()

  // 3. Add all inputs
  for (const utxo of utxos) {
    tx.addInput({
      sourceTransaction: utxo.sourceTransaction,
      sourceOutputIndex: utxo.sourceOutputIndex,
      unlockingScriptTemplate: new P2PKH().unlock(privateKey),
      sequence: 0xffffffff
    })
  }

  // 4. Add recipient output
  tx.addOutput({
    lockingScript: new P2PKH().lock(recipientAddress),
    satoshis: amountSatoshis
  })

  // 5. Add change, calculate its amount, then sign
  tx.addOutput({
    lockingScript: new P2PKH().lock(privateKey.toAddress()),
    change: true
  })
  await tx.fee(new SatoshisPerKilobyte(50))
  await tx.sign()

  // 6. Return hex for broadcasting
  return tx.toHex()
}

// Usage
const privateKey = PrivateKey.fromWif('your-private-key-wif')
const utxos = [
  {
    sourceTransaction: Transaction.fromHex('01000000...'),
    sourceOutputIndex: 0
  }
]

const txHex = await createPaymentTransaction(
  privateKey,
  utxos,
  '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
  50000
)

console.log('Ready to broadcast:', txHex)
```

## Advanced Transaction Types

### 1. Data Transaction (OP_RETURN)

```typescript
import { P2PKH, Script, OP, SatoshisPerKilobyte, Utils } from '@bsv/sdk'

async function createDataTransaction(
  privateKey: PrivateKey,
  utxos: Utxo[],
  data: string
): Promise<Transaction> {
  const tx = new Transaction()

  // Add input
  tx.addInput({
    sourceTransaction: utxos[0].sourceTransaction,
    sourceOutputIndex: utxos[0].sourceOutputIndex,
    unlockingScriptTemplate: new P2PKH().unlock(privateKey)
  })

  // Add data output
  const dataScript = new Script()
    .writeOpCode(OP.OP_FALSE)
    .writeOpCode(OP.OP_RETURN)
    .writeBin(Utils.toArray(data, 'utf8'))

  tx.addOutput({
    lockingScript: dataScript,
    satoshis: 0
  })

  tx.addOutput({
    lockingScript: new P2PKH().lock(privateKey.toAddress()),
    change: true
  })
  await tx.fee(new SatoshisPerKilobyte(50))
  await tx.sign()
  return tx
}
```

### 2. Multi-Output Payment (Batch)

```typescript
import { P2PKH, SatoshisPerKilobyte, Transaction } from '@bsv/sdk'

interface Payment {
  address: string
  satoshis: number
}

async function createBatchPayment(
  privateKey: PrivateKey,
  utxos: Utxo[],
  payments: Payment[]
): Promise<Transaction> {
  const tx = new Transaction()

  // Add inputs
  for (const utxo of utxos) {
    tx.addInput({
      sourceTransaction: utxo.sourceTransaction,
      sourceOutputIndex: utxo.sourceOutputIndex,
      unlockingScriptTemplate: new P2PKH().unlock(privateKey)
    })
  }

  // Add payment outputs
  for (const payment of payments) {
    tx.addOutput({
      lockingScript: new P2PKH().lock(payment.address),
      satoshis: payment.satoshis
    })
  }

  tx.addOutput({
    lockingScript: new P2PKH().lock(privateKey.toAddress()),
    change: true
  })
  await tx.fee(new SatoshisPerKilobyte(50))
  await tx.sign()
  return tx
}
```

### 3. Time-Locked Transaction

```typescript
async function createTimeLocked(
  privateKey: PrivateKey,
  utxo: Utxo,
  recipientAddress: string,
  amount: number,
  lockUntilBlock: number
): Promise<Transaction> {
  const tx = new Transaction()

  // Add input with custom sequence
  tx.addInput({
    sourceTransaction: utxo.sourceTransaction,
    sourceOutputIndex: utxo.sourceOutputIndex,
    unlockingScriptTemplate: new P2PKH().unlock(privateKey),
    sequence: 0xfffffffe // Enable locktime
  })

  // Add output
  tx.addOutput({
    lockingScript: new P2PKH().lock(recipientAddress),
    satoshis: amount
  })

  // Set locktime
  tx.lockTime = lockUntilBlock

  await tx.sign()
  return tx
}
```

## Transaction Validation

### What Nodes Check

When you broadcast a transaction, nodes validate:

1. **Inputs exist and are unspent**
2. **Scripts execute successfully**
3. **Input total ≥ Output total** (fee is difference)
4. **No double-spends**
5. **Transaction size is reasonable**
6. **Locktime/sequence rules followed**

### Common Errors

```typescript
// Error: Insufficient inputs
Input total: 50,000 satoshis
Output total: 75,000 satoshis
 Transaction rejected

// Error: Script failure
Unlocking script doesn't satisfy locking script
 Transaction rejected

// Error: Double spend
Input references UTXO already spent in blockchain
 Transaction rejected

// Error: Dust output
Output of 100 satoshis (below 546 threshold)
  May be rejected or not relayed
```

## Hands-On Exercises

### Exercise 1: Transaction Inspector

Create a function that parses and displays transaction details:

```typescript
function inspectTransaction(txHex: string) {
  const tx = Transaction.fromHex(txHex)

  console.log('Transaction Analysis:')
  console.log('---')
  console.log(`Version: ${tx.version}`)
  console.log(`Inputs: ${tx.inputs.length}`)

  tx.inputs.forEach((input, i) => {
    console.log(`  Input ${i}:`)
    console.log(`    Previous TX: ${input.sourceTXID}`)
    console.log(`    Output Index: ${input.sourceOutputIndex}`)
  })

  console.log(`Outputs: ${tx.outputs.length}`)
  tx.outputs.forEach((output, i) => {
    console.log(`  Output ${i}:`)
    console.log(`    Value: ${output.satoshis} satoshis`)
    console.log(`    Script: ${output.lockingScript.toASM()}`)
  })

  console.log(`Locktime: ${tx.lockTime}`)
  console.log(`Size: ${txHex.length / 2} bytes`)
}
```

### Exercise 2: Fee Calculator

Build a fee calculator that recommends optimal fees:

```typescript
function recommendFee(
  numInputs: number,
  numOutputs: number,
  priority: 'low' | 'medium' | 'high'
): number {
  const size = estimateTransactionSize(numInputs, numOutputs)

  const feeRates = {
    low: 10,      // sat/KB
    medium: 50,   // sat/KB
    high: 100     // sat/KB
  }

  const rate = feeRates[priority]
  return Math.ceil((size / 1000) * rate)
}

// Test it
console.log('Low priority:', recommendFee(2, 2, 'low'))
console.log('Medium priority:', recommendFee(2, 2, 'medium'))
console.log('High priority:', recommendFee(2, 2, 'high'))
```

### Exercise 3: Build a Multi-Signature Transaction

Create a 2-of-2 multisig transaction:

```typescript
import { Script, OP, Utils } from '@bsv/sdk'

function createMultisigLockingScript(
  pubKey1: string,
  pubKey2: string
): Script {
  return new Script()
    .writeBn(2)  // Require 2 signatures
    .writeBin(Utils.toArray(pubKey1, 'hex'))
    .writeBin(Utils.toArray(pubKey2, 'hex'))
    .writeBn(2)  // Out of 2 keys
    .writeOpCode(OP.OP_CHECKMULTISIG)
}

// Implement the complete multisig transaction builder
```

## Key Takeaways

1. **Transactions transform UTXOs** - Consuming inputs, creating outputs
2. **Scripts define spending conditions** - Flexible programming model
3. **Fees incentivize miners** - Difference between inputs and outputs
4. **Size matters** - More inputs/outputs = higher fees
5. **Validation is deterministic** - Same rules for everyone
6. **Transaction format is standard** - Interoperable across all BSV software

## Check Your Understanding

1. What are the three main components of a transaction?
2. How is the transaction fee calculated?
3. What is the purpose of the unlocking script?
4. Why do we need change outputs?
5. What is the dust threshold and why does it exist?
6. How does OP_RETURN work and what is it used for?

## What's Next?

Now that you understand transaction structure, the next lesson covers how transactions are organized into blocks, the blockchain data structure, and the mining process.

[→ Continue to Lesson 1.4: Blocks and Mining](./lesson-04-blocks-and-mining.md)

---

## Additional Resources

- [BSV Wiki: Transactions](https://wiki.bitcoinsv.io/index.php/Transactions)
- [Bitcoin Script Reference](https://wiki.bitcoinsv.io/index.php/Script)
- [@bsv/sdk Transaction Documentation](https://docs.bsvblockchain.org/)
- [Learn Me a Bitcoin: Transactions](https://learnmeabitcoin.com/technical/transaction)

## Community Discussion

Discuss this lesson: [1Sat University Discord - #bitcoin-fundamentals](https://discord.gg/1satuniversity)

Common questions:
- "Can I have a transaction with no outputs?"
- "What happens if my unlocking script fails?"
- "How do I debug script execution?"
