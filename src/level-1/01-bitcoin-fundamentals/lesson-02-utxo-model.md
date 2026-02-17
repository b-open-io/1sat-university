# Lesson 1.2: The UTXO Model

## Introduction

The UTXO (Unspent Transaction Output) model is one of Bitcoin's key innovations. Unlike account-based systems (like bank accounts or Ethereum), Bitcoin tracks value through discrete units called UTXOs.

## Learning Objectives

This lesson covers:
- What UTXOs are and how they represent value
- Differences between UTXO and account-based models
- How UTXOs enable parallel processing and scaling
- Querying and manipulating UTXOs using @bsv/sdk
- Coin selection strategies

## What is a UTXO?

### The Basic Concept

Think of UTXOs like physical bills in your wallet:
- You don't have "$50" in your wallet - you have specific bills (a $20, two $10s, and a $10)
- When you spend $15, you give a $20 bill and receive $5 in change
- Each bill is distinct and can be traced back to when it was created

A UTXO works the same way:
```
UTXO = Unspent Transaction Output
- It represents a specific amount of satoshis
- It has a unique identifier (txid + output index)
- It belongs to someone (locked with a script)
- It can only be spent once
```

### UTXO Anatomy

Every UTXO contains:
1. **Value** - Amount of satoshis (1 BSV = 100,000,000 satoshis)
2. **Locking Script** - Conditions for spending (usually "prove you own this key")
3. **Transaction ID** - The transaction that created it
4. **Output Index** - Position in that transaction's outputs (vout)

```typescript
interface Utxo {
  txid: string        // Transaction ID that created this UTXO
  vout: number        // Output index (0, 1, 2, etc.)
  satoshis: number    // Amount in satoshis
  script: string      // Locking script (usually P2PKH)
}
```

## UTXO vs Account Model

### Account Model (Ethereum, Bank Accounts)

```
Account: Alice
Balance: 100 BSV

Transaction: Alice sends 10 BSV to Bob
Result:
  - Alice balance: 90 BSV
  - Bob balance: 10 BSV
```

**Characteristics:**
- Global state - all balances must be updated
- Sequential - transactions must be processed in order
- Simple to understand - like a bank account

### UTXO Model (Bitcoin)

```
Alice's UTXOs:
  - UTXO1: 60 BSV
  - UTXO2: 40 BSV

Transaction: Alice sends 10 BSV to Bob
Input: UTXO2 (40 BSV)
Outputs:
  - Bob: 10 BSV (new UTXO)
  - Alice (change): 29.999 BSV (new UTXO, minus fee)

Result:
  - UTXO2 is now "spent" (destroyed)
  - Two new UTXOs created
```

**Characteristics:**
- Local state - only referenced UTXOs matter
- Parallel - independent transactions can process simultaneously
- Stateless - each transaction is self-contained

## Why UTXOs Enable Scaling

### 1. Parallel Processing

```typescript
// These transactions can be validated in parallel
Transaction A: Spends UTXO #1 → Creates UTXO #100
Transaction B: Spends UTXO #2 → Creates UTXO #101
Transaction C: Spends UTXO #3 → Creates UTXO #102

// No conflicts! Each uses different inputs
```

Account model:
```typescript
// These must be sequential if from same account
Transaction A: Alice sends 10 (balance: 90)
Transaction B: Alice sends 20 (balance: 70)
Transaction C: Alice sends 30 (balance: 40)

// Must process in order to know balances
```

### 2. Stateless Validation

Validators only need:
- The referenced UTXOs
- The transaction itself

They don't need:
- Full account state
- Historical balances
- Global state database

### 3. Pruning Capability

Once a UTXO is spent:
- It can be removed from the UTXO set
- Only unspent outputs need to be kept
- Historical spent UTXOs can be archived

## Working with UTXOs in @bsv/sdk

### Setting Up

```typescript
import { PrivateKey, Transaction, P2PKH } from '@bsv/sdk'

// Create a key pair
const privateKey = PrivateKey.fromRandom()
const publicKey = privateKey.toPublicKey()
const address = publicKey.toAddress()

console.log('Address:', address)
```

### Fetching UTXOs

```typescript
import { fetchPayUtxos } from 'js-1sat-ord'

// Fetch all UTXOs for an address
const address = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
const utxos = await fetchPayUtxos(address)

console.log(`Found ${utxos.length} UTXOs`)
utxos.forEach((utxo, i) => {
  console.log(`UTXO ${i}:`)
  console.log(`  TXID: ${utxo.txid}`)
  console.log(`  VOUT: ${utxo.vout}`)
  console.log(`  Satoshis: ${utxo.satoshis}`)
  console.log(`  BSV: ${utxo.satoshis / 100000000}`)
})
```

### Understanding UTXO Scripts

The most common script is P2PKH (Pay to Public Key Hash):

```typescript
import { Script, P2PKH } from '@bsv/sdk'

// Create a P2PKH locking script
const lockingScript = new P2PKH().lock(address)

console.log('Locking Script (ASM):')
console.log(lockingScript.toASM())
// OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG

console.log('Locking Script (Hex):')
console.log(lockingScript.toHex())
```

This script says: "To spend this UTXO, you must provide a signature from the private key that corresponds to this address."

### Creating a Transaction with UTXOs

```typescript
import { Transaction, P2PKH, PrivateKey } from '@bsv/sdk'

// Your private key
const privateKey = PrivateKey.fromWif('L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6')

// UTXOs you want to spend
const utxos = [
  {
    txid: 'abc123...',
    vout: 0,
    satoshis: 100000,
    script: '76a914...' // P2PKH script in hex
  }
]

// Create transaction
const tx = new Transaction()

// Add inputs (UTXOs being spent)
for (const utxo of utxos) {
  tx.addInput({
    sourceTXID: utxo.txid,
    sourceOutputIndex: utxo.vout,
    unlockingScriptTemplate: new P2PKH().unlock(privateKey),
    sequence: 0xffffffff
  })
}

// Add outputs (new UTXOs being created)
tx.addOutput({
  lockingScript: new P2PKH().lock('1ReceivingAddress...'),
  satoshis: 50000 // Send 50,000 satoshis
})

// Change output (remainder back to you)
tx.addOutput({
  lockingScript: new P2PKH().lock('1YourChangeAddress...'),
  satoshis: 49500 // Original 100,000 - 50,000 - 500 (fee)
})

// Sign the transaction
await tx.sign()

console.log('Transaction ready:', tx.toHex())
```

## Coin Selection Strategies

When you have multiple UTXOs, you need to choose which ones to spend. This is called "coin selection."

### 1. Largest First

```typescript
function selectLargestFirst(utxos: Utxo[], targetAmount: number): Utxo[] {
  const sorted = [...utxos].sort((a, b) => b.satoshis - a.satoshis)
  const selected: Utxo[] = []
  let total = 0

  for (const utxo of sorted) {
    selected.push(utxo)
    total += utxo.satoshis
    if (total >= targetAmount) break
  }

  return selected
}
```

**Pros**: Minimizes number of inputs (smaller transaction size)
**Cons**: Creates lots of small "dust" UTXOs

### 2. Smallest First (Accumulative)

```typescript
function selectSmallestFirst(utxos: Utxo[], targetAmount: number): Utxo[] {
  const sorted = [...utxos].sort((a, b) => a.satoshis - b.satoshis)
  const selected: Utxo[] = []
  let total = 0

  for (const utxo of sorted) {
    selected.push(utxo)
    total += utxo.satoshis
    if (total >= targetAmount) break
  }

  return selected
}
```

**Pros**: Consolidates small UTXOs, keeps UTXO set clean
**Cons**: May use many inputs (larger transaction size)

### 3. Exact Match

```typescript
function selectExactMatch(utxos: Utxo[], targetAmount: number): Utxo[] {
  // Try to find a single UTXO that matches
  const exact = utxos.find(u => u.satoshis === targetAmount)
  if (exact) return [exact]

  // Otherwise, fall back to another strategy
  return selectLargestFirst(utxos, targetAmount)
}
```

**Pros**: No change needed (perfect)
**Cons**: Rarely works in practice

### 4. Branch and Bound

```typescript
function selectOptimal(utxos: Utxo[], targetAmount: number): Utxo[] {
  // This is a simplified version
  // Real implementations use dynamic programming

  let bestSelection: Utxo[] = []
  let bestWaste = Infinity

  // Try all combinations (brute force for small sets)
  function trySelection(index: number, current: Utxo[], total: number) {
    if (total >= targetAmount) {
      const waste = total - targetAmount
      if (waste < bestWaste) {
        bestWaste = waste
        bestSelection = [...current]
      }
      return
    }

    if (index >= utxos.length) return

    // Include this UTXO
    trySelection(index + 1, [...current, utxos[index]], total + utxos[index].satoshis)

    // Exclude this UTXO
    trySelection(index + 1, current, total)
  }

  trySelection(0, [], 0)
  return bestSelection
}
```

**Pros**: Minimizes transaction size AND change
**Cons**: Computationally expensive for many UTXOs

## Practical Example: Building a Transaction

Let's build a complete transaction from scratch:

```typescript
import { Transaction, PrivateKey, P2PKH } from '@bsv/sdk'

async function sendBSV(
  privateKey: PrivateKey,
  utxos: Utxo[],
  recipientAddress: string,
  amountSatoshis: number
) {
  // 1. Calculate total needed (amount + estimated fee)
  const feePerKb = 50 // 50 satoshis per kilobyte
  const estimatedSize = 180 + (utxos.length * 148) + (2 * 34) // Rough estimate
  const estimatedFee = Math.ceil((estimatedSize / 1000) * feePerKb)
  const totalNeeded = amountSatoshis + estimatedFee

  // 2. Select UTXOs
  const selected = selectLargestFirst(utxos, totalNeeded)
  const totalInput = selected.reduce((sum, u) => sum + u.satoshis, 0)

  if (totalInput < totalNeeded) {
    throw new Error('Insufficient funds')
  }

  // 3. Calculate change
  const change = totalInput - amountSatoshis - estimatedFee

  // 4. Build transaction
  const tx = new Transaction()

  // Add inputs
  for (const utxo of selected) {
    tx.addInput({
      sourceTXID: utxo.txid,
      sourceOutputIndex: utxo.vout,
      unlockingScriptTemplate: new P2PKH().unlock(privateKey),
      sequence: 0xffffffff
    })
  }

  // Add recipient output
  tx.addOutput({
    lockingScript: new P2PKH().lock(recipientAddress),
    satoshis: amountSatoshis
  })

  // Add change output (if significant)
  if (change > 546) { // 546 is dust threshold
    const changeAddress = privateKey.toPublicKey().toAddress()
    tx.addOutput({
      lockingScript: new P2PKH().lock(changeAddress),
      satoshis: change
    })
  }

  // 5. Sign transaction
  await tx.sign()

  // 6. Return hex for broadcasting
  return tx.toHex()
}

// Usage example
const myKey = PrivateKey.fromWif('L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6')
const myUtxos = await fetchPayUtxos(myKey.toPublicKey().toAddress())

const txHex = await sendBSV(
  myKey,
  myUtxos,
  '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
  100000 // 0.001 BSV
)

console.log('Transaction ready to broadcast:', txHex)
```

## UTXO Set Management

### Tracking Your UTXOs

```typescript
class UTXOManager {
  private utxos: Map<string, Utxo> = new Map()

  // Add a UTXO
  addUTXO(utxo: Utxo) {
    const key = `${utxo.txid}:${utxo.vout}`
    this.utxos.set(key, utxo)
  }

  // Remove (mark as spent)
  removeUTXO(txid: string, vout: number) {
    const key = `${txid}:${vout}`
    this.utxos.delete(key)
  }

  // Get all unspent
  getUnspent(): Utxo[] {
    return Array.from(this.utxos.values())
  }

  // Get total balance
  getBalance(): number {
    return this.getUnspent().reduce((sum, u) => sum + u.satoshis, 0)
  }

  // Find UTXOs for spending
  selectForPayment(amount: number): Utxo[] {
    return selectLargestFirst(this.getUnspent(), amount)
  }
}
```

### Handling Dust

"Dust" refers to UTXOs too small to be worth spending:

```typescript
const DUST_THRESHOLD = 546 // satoshis

function isDust(satoshis: number): boolean {
  return satoshis < DUST_THRESHOLD
}

function filterDust(utxos: Utxo[]): Utxo[] {
  return utxos.filter(u => !isDust(u.satoshis))
}

// When creating change output
if (change > DUST_THRESHOLD) {
  // Create change output
} else {
  // Add to fee instead (don't create dust)
}
```

## Hands-On Exercise

### Exercise 1: UTXO Analysis

Create a function that analyzes a set of UTXOs:

```typescript
interface UTXOAnalysis {
  count: number
  totalSatoshis: number
  totalBSV: number
  averageSize: number
  largestUTXO: number
  smallestUTXO: number
  dustCount: number
}

function analyzeUTXOs(utxos: Utxo[]): UTXOAnalysis {
  // Your implementation here
  // Calculate all the statistics

  return {
    count: utxos.length,
    totalSatoshis: 0, // TODO
    totalBSV: 0, // TODO
    averageSize: 0, // TODO
    largestUTXO: 0, // TODO
    smallestUTXO: 0, // TODO
    dustCount: 0 // TODO
  }
}
```

### Exercise 2: Coin Selection Comparison

Compare different coin selection strategies:

```typescript
const testUTXOs: Utxo[] = [
  { txid: '...', vout: 0, satoshis: 100000, script: '...' },
  { txid: '...', vout: 1, satoshis: 50000, script: '...' },
  { txid: '...', vout: 2, satoshis: 25000, script: '...' },
  { txid: '...', vout: 3, satoshis: 10000, script: '...' },
  { txid: '...', vout: 4, satoshis: 5000, script: '...' },
]

const target = 75000

console.log('Largest First:', selectLargestFirst(testUTXOs, target))
console.log('Smallest First:', selectSmallestFirst(testUTXOs, target))

// Which strategy used fewer UTXOs?
// Which created less change?
```

### Exercise 3: Build a Simple Wallet

Create a basic wallet that:
1. Generates a new private key
2. Fetches UTXOs for that address
3. Displays the balance
4. Prepares a transaction to send BSV

```typescript
import { PrivateKey, Transaction, P2PKH } from '@bsv/sdk'
import { fetchPayUtxos } from 'js-1sat-ord'

class SimpleWallet {
  private privateKey: PrivateKey

  constructor(wif?: string) {
    this.privateKey = wif
      ? PrivateKey.fromWif(wif)
      : PrivateKey.fromRandom()
  }

  getAddress(): string {
    return this.privateKey.toPublicKey().toAddress()
  }

  async getUTXOs(): Promise<Utxo[]> {
    return await fetchPayUtxos(this.getAddress())
  }

  async getBalance(): Promise<number> {
    const utxos = await this.getUTXOs()
    return utxos.reduce((sum, u) => sum + u.satoshis, 0)
  }

  async send(toAddress: string, satoshis: number): Promise<string> {
    // Implement transaction building here
    // Use the sendBSV function from earlier as reference
    throw new Error('Not implemented')
  }
}

// Test your wallet
const wallet = new SimpleWallet()
console.log('Address:', wallet.getAddress())
console.log('Balance:', await wallet.getBalance())
```

## Key Takeaways

1. **UTXOs are like digital bills** - Discrete units of value, not account balances
2. **Each UTXO can only be spent once** - Creating new UTXOs in the process
3. **UTXOs enable parallel processing** - Different UTXOs can be processed simultaneously
4. **Stateless validation** - Only need referenced UTXOs, not global state
5. **Coin selection matters** - Different strategies optimize for different goals
6. **Watch out for dust** - Small UTXOs can be uneconomical to spend

## Check Your Understanding

1. What are the four key pieces of information in a UTXO?
2. Why can Bitcoin process transactions in parallel while account-based systems cannot?
3. What is "coin selection" and why does it matter?
4. What is the dust threshold and why do we care about it?
5. When you spend a UTXO, what happens to it?

## What's Next?

Now that you understand how UTXOs represent value in Bitcoin, the next lesson covers transaction structure in detail, including inputs, outputs, and the scripts that lock and unlock them.

[→ Continue to Lesson 1.3: Transactions Deep Dive](./lesson-03-transactions-deep-dive.md)

---

## Additional Resources

- [BSV Wiki: UTXO](https://wiki.bitcoinsv.io/index.php/UTXO)
- [@bsv/sdk Documentation](https://docs.bsvblockchain.org/)
- [Bitcoin Script: UTXO Set](https://learnmeabitcoin.com/technical/utxo-set)
- [Coin Selection Algorithms](https://bitcoin.stackexchange.com/questions/1077/what-is-the-coin-selection-algorithm)

## Community Discussion

Discuss this lesson: [1Sat University Discord - #bitcoin-fundamentals](https://discord.gg/1satuniversity)

Common questions:
- "Why not just use account balances like a normal database?"
- "How do I consolidate many small UTXOs?"
- "What happens if I don't include a change output?"
