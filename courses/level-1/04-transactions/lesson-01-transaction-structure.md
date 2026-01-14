# Lesson 4.1: Transaction Structure

## Overview

Bitcoin transactions are the fundamental building blocks of the BSV blockchain. Every action on Bitcoin - sending value, storing data, executing smart contracts - happens through transactions. Understanding their structure is required for all Bitcoin development.

This lesson covers the complete anatomy of a Bitcoin transaction and how to work with transactions using @bsv/sdk.

## Learning Objectives

This lesson covers:
- All components of a Bitcoin transaction
- How transaction version and locktime work
- Transaction ID calculation
- Parsing and serializing transactions
- Creating basic transactions with @bsv/sdk
- Validating transaction structure

## Estimated Time: 1.5-2 hours

## Transaction Components

A Bitcoin transaction consists of four main components:

```
Transaction:
├── Version (4 bytes)
├── Input Count (variable)
├── Inputs (variable)
│   ├── Previous TX Hash (32 bytes)
│   ├── Previous Output Index (4 bytes)
│   ├── Script Length (variable)
│   ├── Unlocking Script (variable)
│   └── Sequence (4 bytes)
├── Output Count (variable)
├── Outputs (variable)
│   ├── Value in Satoshis (8 bytes)
│   ├── Script Length (variable)
│   └── Locking Script (variable)
└── Locktime (4 bytes)
```

### 1. Version Field

The version field (4 bytes) indicates which ruleset to use for validation.

**Current BSV version:** `1` or `2`
- Version 1: Original Bitcoin protocol
- Version 2: Added support for relative locktimes (BIP68)

```typescript
import { Transaction } from '@bsv/sdk'

const tx = new Transaction()
console.log(tx.version) // Default: 1
```

### 2. Input Count

A variable-length integer (VarInt) indicating how many inputs follow.

- 1-252: Encoded as single byte
- 253-65535: Prefix 0xfd, followed by 2 bytes
- 65536-4294967295: Prefix 0xfe, followed by 4 bytes
- 4294967296+: Prefix 0xff, followed by 8 bytes

### 3. Inputs Array

Each input references a previous transaction output (UTXO) and provides an unlocking script.

**Input Structure:**
- **Previous TX Hash** (32 bytes): TXID of the transaction containing the UTXO
- **Output Index** (4 bytes): Which output in that transaction
- **Script Length** (VarInt): Size of unlocking script
- **Unlocking Script** (variable): Script that unlocks the UTXO
- **Sequence** (4 bytes): Used for timelocks and RBF

### 4. Output Count

Another VarInt indicating how many outputs follow.

### 5. Outputs Array

Each output creates a new UTXO with a specific value and locking condition.

**Output Structure:**
- **Value** (8 bytes): Amount in satoshis (1 BSV = 100,000,000 sats)
- **Script Length** (VarInt): Size of locking script
- **Locking Script** (variable): Script that must be satisfied to spend

### 6. Locktime

The locktime field (4 bytes) defines when a transaction can be mined:

- **0**: Transaction valid immediately
- **< 500,000,000**: Block height (valid after this block)
- **≥ 500,000,000**: Unix timestamp (valid after this time)

Note: Locktime only enforced if at least one input has sequence < 0xffffffff.

## Code Examples

### Creating a Basic Transaction

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

// Create a new transaction
const tx = new Transaction()

// Transaction starts empty
console.log('Version:', tx.version)
console.log('Inputs:', tx.inputs.length)
console.log('Outputs:', tx.outputs.length)
console.log('Locktime:', tx.lockTime)
```

### Working with Transaction IDs

The transaction ID (TXID) is the double SHA256 hash of the serialized transaction, displayed in reverse byte order.

```typescript
import { Transaction } from '@bsv/sdk'

// Parse an existing transaction
const rawTx = '0100000001...' // hex string
const tx = Transaction.fromHex(rawTx)

// Get transaction ID
const txid = tx.id('hex')
console.log('TXID:', txid)

// Transaction ID is deterministic
const txid2 = tx.id('hex')
console.log('Same?', txid === txid2) // true
```

### Transaction Serialization

```typescript
import { Transaction } from '@bsv/sdk'

const tx = new Transaction()

// Serialize to hex
const hexString = tx.toHex()
console.log('Hex:', hexString)

// Serialize to binary
const binary = tx.toBinary()
console.log('Bytes:', binary.length)

// Serialize to base64
const base64 = tx.toBase64()
console.log('Base64:', base64)
```

### Parsing Transactions

```typescript
import { Transaction } from '@bsv/sdk'

// From hex string
const tx1 = Transaction.fromHex('0100000001...')

// From binary
const tx2 = Transaction.fromBinary(new Uint8Array([0x01, 0x00, ...]))

// From base64
const tx3 = Transaction.fromBase64('AQAAAAE...')

// All produce the same transaction structure
console.log('Inputs:', tx1.inputs.length)
console.log('Outputs:', tx1.outputs.length)
```

### Transaction Version and Locktime

```typescript
import { Transaction } from '@bsv/sdk'

const tx = new Transaction()

// Set version (usually 1 or 2)
tx.version = 2

// Set locktime
tx.lockTime = 0 // Valid immediately
// tx.lockTime = 800000 // Valid after block 800,000
// tx.lockTime = 1735689600 // Valid after Jan 1, 2025

console.log('Version:', tx.version)
console.log('Locktime:', tx.lockTime)
```

### Inspecting Transaction Components

```typescript
import { Transaction } from '@bsv/sdk'

// Parse a real transaction
const txHex = '0100000001a6b97044a2e8b3f...' // full hex
const tx = Transaction.fromHex(txHex)

// Inspect components
console.log('Transaction ID:', tx.id('hex'))
console.log('Version:', tx.version)
console.log('Number of inputs:', tx.inputs.length)
console.log('Number of outputs:', tx.outputs.length)
console.log('Locktime:', tx.lockTime)

// Inspect each input
tx.inputs.forEach((input, i) => {
  console.log(`Input ${i}:`)
  console.log('  Previous TXID:', input.sourceTXID)
  console.log('  Output Index:', input.sourceOutputIndex)
  console.log('  Sequence:', input.sequence)
})

// Inspect each output
tx.outputs.forEach((output, i) => {
  console.log(`Output ${i}:`)
  console.log('  Satoshis:', output.satoshis)
  console.log('  Script length:', output.lockingScript.toBinary().length)
})
```

## Hands-On Exercise

### Exercise 1: Parse a Transaction

Create a script that downloads and analyzes a real BSV transaction.

```typescript
import { Transaction } from '@bsv/sdk'

// Example transaction from mainnet
const txid = 'c1b4e695098210a31fe02abffe9005cffc051bbe86ff33e173155bcbdc5821e3'

async function analyzeTransaction(txid: string) {
  // Fetch transaction from WhatsOnChain
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/tx/${txid}/hex`
  )
  const txHex = await response.text()

  // Parse transaction
  const tx = Transaction.fromHex(txHex)

  // Analyze structure
  console.log('=== Transaction Analysis ===')
  console.log('TXID:', tx.id('hex'))
  console.log('Version:', tx.version)
  console.log('Locktime:', tx.lockTime)
  console.log('Inputs:', tx.inputs.length)
  console.log('Outputs:', tx.outputs.length)

  // Calculate total input value (requires fetching previous TXs)
  // Calculate total output value
  let totalOutput = 0
  tx.outputs.forEach(output => {
    totalOutput += output.satoshis || 0
  })

  console.log('Total Output:', totalOutput, 'satoshis')
  console.log('Total Output:', totalOutput / 100000000, 'BSV')

  // Show transaction size
  const txSize = tx.toBinary().length
  console.log('Transaction Size:', txSize, 'bytes')

  return tx
}

// Run the analysis
analyzeTransaction(txid)
```

### Exercise 2: Create Transaction Structure

Build a transaction structure (without valid inputs/outputs yet).

```typescript
import { Transaction } from '@bsv/sdk'

function createTransactionStructure() {
  const tx = new Transaction()

  // Set version 1 (standard)
  tx.version = 1

  // Set locktime to 0 (valid immediately)
  tx.lockTime = 0

  // Note: We'll add inputs and outputs in the next lesson

  console.log('Created transaction structure:')
  console.log('Version:', tx.version)
  console.log('Locktime:', tx.lockTime)
  console.log('Inputs:', tx.inputs.length)
  console.log('Outputs:', tx.outputs.length)

  // Serialize (will be invalid until we add inputs/outputs)
  const hex = tx.toHex()
  console.log('Serialized hex:', hex)

  return tx
}

createTransactionStructure()
```

### Exercise 3: Transaction ID Calculation

Understand how transaction IDs are calculated.

```typescript
import { Transaction, Hash } from '@bsv/sdk'

function demonstrateTxidCalculation() {
  // Create a simple transaction
  const tx = new Transaction()
  tx.version = 1
  tx.lockTime = 0

  // Get serialized transaction
  const txBinary = tx.toBinary()

  // Calculate TXID manually (double SHA256, reversed)
  const hash1 = Hash.sha256(txBinary)
  const hash2 = Hash.sha256(hash1)

  // Reverse bytes for display (Bitcoin convention)
  const reversedHash = new Uint8Array(hash2).reverse()

  // Convert to hex
  const manualTxid = Array.from(reversedHash)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')

  // Compare with SDK method
  const sdkTxid = tx.id('hex')

  console.log('Manual TXID:', manualTxid)
  console.log('SDK TXID:', sdkTxid)
  console.log('Match?', manualTxid === sdkTxid)
}

demonstrateTxidCalculation()
```

## Knowledge Check

Test your understanding:

1. **What are the four main components of a Bitcoin transaction?**
   - Version, inputs, outputs, locktime

2. **How is a transaction ID calculated?**
   - Double SHA256 hash of serialized transaction, reversed byte order

3. **What does the version field indicate?**
   - Which validation ruleset to use

4. **When is locktime enforced?**
   - Only when at least one input has sequence < 0xffffffff

5. **What is a VarInt and why is it used?**
   - Variable-length integer encoding for efficient space usage

6. **How many satoshis are in 1 BSV?**
   - 100,000,000 satoshis

7. **What information does a transaction input contain?**
   - Previous TXID, output index, unlocking script, sequence

8. **What information does a transaction output contain?**
   - Value in satoshis, locking script

9. **Can a transaction have zero inputs?**
   - Only coinbase transactions (mining rewards)

10. **Can a transaction have zero outputs?**
    - No, every transaction must have at least one output

## Summary

This lesson covered:
- Bitcoin transactions have four main components: version, inputs, outputs, and locktime
- Transaction IDs are calculated via double SHA256 of serialized transaction
- Inputs reference previous UTXOs and provide unlocking scripts
- Outputs create new UTXOs with locking scripts and values
- @bsv/sdk provides Transaction class for parsing and creating transactions
- Transaction structure is deterministic and can be serialized in multiple formats

## Next Steps

In the next lesson:
- Create transaction inputs that reference UTXOs
- Build transaction outputs with locking scripts
- Manage change outputs
- Implement coin selection algorithms

Continue to [Lesson 4.2: Inputs and Outputs →](./lesson-02-inputs-outputs.md)

## Additional Resources

- [Bitcoin Transaction Format](https://wiki.bitcoinsv.io/index.php/Bitcoin_Transactions)
- [Transaction Serialization](https://wiki.bitcoinsv.io/index.php/Transaction_Serialization)
- [@bsv/sdk Transaction Class](https://github.com/bitcoin-sv/ts-sdk/blob/master/src/transaction/Transaction.ts)
- [VarInt Encoding](https://wiki.bitcoinsv.io/index.php/VarInt)
