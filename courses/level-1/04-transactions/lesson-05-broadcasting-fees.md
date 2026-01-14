# Lesson 4.5: Broadcasting and Fees

## Overview

After creating and signing a transaction, you need to broadcast it to the BSV network and ensure it gets mined into a block. Understanding fee calculation, broadcast methods, transaction propagation, and confirmation monitoring is required for production applications.

This lesson covers how to calculate optimal fees, broadcast transactions using multiple methods, validate with SPV, and monitor confirmations.

## Learning Objectives

This lesson covers:
- Calculating transaction fees accurately
- Estimating transaction size before broadcasting
- Broadcasting transactions to BSV network
- Monitoring transaction status and confirmations
- SPV validation and merkle proofs
- Handling broadcast errors and retry logic
- Optimizing fees for different use cases

## Estimated Time: 2-2.5 hours

## Transaction Fees

Transaction fees compensate miners for including your transaction in a block. Fees are calculated as:

```
Fee = (Transaction Size in Bytes) × (Fee Rate in satoshis/byte)
```

Or commonly expressed as satoshis per kilobyte:

```
Fee = (Transaction Size in Bytes / 1000) × (Fee Rate in satoshis/KB)
```

### Current BSV Fee Rates

As of 2025, typical BSV fee rates:

- **Standard:** 1 satoshi per byte (100 sats/KB)
- **Low priority:** 0.5 satoshis per byte (50 sats/KB)
- **High priority:** 2-5 satoshis per byte (200-500 sats/KB)

BSV fees are extremely low compared to other blockchains.

### Calculating Transaction Size

```typescript
import { Transaction } from '@bsv/sdk'

function estimateTransactionSize(
  inputCount: number,
  outputCount: number,
  hasChange: boolean = true
): number {
  // Base transaction overhead
  const base = 10 // version (4) + locktime (4) + var_ints (2)

  // Each P2PKH input: ~148 bytes
  const inputSize = 148 * inputCount

  // Each P2PKH output: ~34 bytes
  const outputSize = 34 * (outputCount + (hasChange ? 1 : 0))

  const estimatedSize = base + inputSize + outputSize

  console.log('Estimated transaction size:', estimatedSize, 'bytes')
  return estimatedSize
}

// Example: 2 inputs, 1 output + change
const size = estimateTransactionSize(2, 1, true)
// ~340 bytes
```

### Fee Calculation

```typescript
import { Transaction } from '@bsv/sdk'

function calculateFee(
  transactionSize: number,
  feeRate: number = 50 // satoshis per KB
): number {
  // Convert to satoshis per byte
  const satPerByte = feeRate / 1000

  // Calculate fee
  const fee = Math.ceil(transactionSize * satPerByte)

  console.log(`Fee: ${fee} satoshis (${fee / 100000000} BSV)`)
  return fee
}

// Example: 340 byte transaction at 50 sats/KB
const fee = calculateFee(340, 50)
// ~17 satoshis (0.00000017 BSV)
```

### Actual Size from Transaction

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

async function calculateActualFee() {
  const privateKey = PrivateKey.fromWif('L5EYT...')
  const myAddress = privateKey.toAddress()

  const utxos = await fetchUtxos(myAddress)

  const tx = new Transaction()
    .from(utxos)
    .to('1RecipientAddress...', 50000)
    .change(myAddress)
    .sign(privateKey)

  // Get actual size
  const txBinary = tx.toBinary()
  const actualSize = txBinary.length

  console.log('Actual transaction size:', actualSize, 'bytes')

  // Calculate fee at 50 sats/KB
  const fee = calculateFee(actualSize, 50)

  return { size: actualSize, fee }
}

calculateActualFee()
```

### Fee Estimation Before Signing

```typescript
import { Transaction } from '@bsv/sdk'

function estimateFeeForTransaction(
  utxos: UTXO[],
  outputs: { address: string; amount: number }[],
  feeRate: number = 50
): number {
  // Estimate size
  const inputCount = utxos.length
  const outputCount = outputs.length
  const hasChange = true

  const estimatedSize = estimateTransactionSize(inputCount, outputCount, hasChange)

  // Calculate fee
  const fee = calculateFee(estimatedSize, feeRate)

  return fee
}

// Example
const utxos = [
  { txid: 'abc', vout: 0, satoshis: 100000, script: '' }
]
const outputs = [
  { address: '1Recipient...', amount: 50000 }
]

const estimatedFee = estimateFeeForTransaction(utxos, outputs, 50)
console.log('Estimated fee:', estimatedFee, 'satoshis')
```

## Broadcasting Transactions

### Method 1: WhatsOnChain API

```typescript
import { Transaction } from '@bsv/sdk'

async function broadcastWithWhatsOnChain(tx: Transaction): Promise<string> {
  const txHex = tx.toHex()

  const response = await fetch(
    'https://api.whatsonchain.com/v1/bsv/main/tx/raw',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ txhex: txHex })
    }
  )

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Broadcast failed: ${error}`)
  }

  const txid = await response.text()
  console.log('Transaction broadcast:', txid)

  return txid.replace(/"/g, '') // Remove quotes
}

// Usage
const tx = new Transaction() // ... create and sign
const txid = await broadcastWithWhatsOnChain(tx)
```

### Method 2: @bsv/sdk Broadcast

```typescript
import { Transaction, ARC } from '@bsv/sdk'

async function broadcastWithSDK(tx: Transaction): Promise<string> {
  // Use ARC (mAPI v2) broadcaster
  const arcUrl = 'https://arc.taal.com'
  const broadcaster = new ARC(arcUrl, {
    apiKey: 'your-api-key' // Optional, for higher limits
  })

  const result = await tx.broadcast(broadcaster)

  console.log('Broadcast result:', result)
  console.log('TXID:', result.txid)
  console.log('Status:', result.txStatus)

  return result.txid
}

// Usage
const tx = new Transaction() // ... create and sign
const txid = await broadcastWithSDK(tx)
```

### Method 3: Direct to Mining Pool

```typescript
async function broadcastToTaal(tx: Transaction): Promise<string> {
  const txHex = tx.toHex()

  const response = await fetch(
    'https://mapi.taal.com/mapi/tx',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        rawtx: txHex,
        callbackUrl: '', // Optional webhook
        merkleProof: true // Request merkle proof
      })
    }
  )

  const result = await response.json()

  if (result.returnResult === 'failure') {
    throw new Error(`Broadcast failed: ${result.resultDescription}`)
  }

  console.log('Transaction broadcast to TAAL')
  console.log('TXID:', result.txid)

  return result.txid
}

// Usage
const tx = new Transaction() // ... create and sign
const txid = await broadcastToTaal(tx)
```

### Error Handling

```typescript
async function safeBroadcast(tx: Transaction): Promise<string> {
  try {
    // Try primary method
    const txid = await broadcastWithWhatsOnChain(tx)
    return txid
  } catch (error) {
    console.error('WhatsOnChain broadcast failed:', error)

    try {
      // Fallback to TAAL
      const txid = await broadcastToTaal(tx)
      return txid
    } catch (error2) {
      console.error('TAAL broadcast failed:', error2)
      throw new Error('All broadcast methods failed')
    }
  }
}

// Usage with retry
const tx = new Transaction() // ... create and sign
const txid = await safeBroadcast(tx)
```

## Monitoring Confirmations

### Check Transaction Status

```typescript
async function checkTransactionStatus(txid: string): Promise<any> {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/tx/hash/${txid}`
  )

  if (!response.ok) {
    if (response.status === 404) {
      return { status: 'not_found', confirmations: 0 }
    }
    throw new Error('Failed to check transaction status')
  }

  const tx = await response.json()

  console.log('Transaction status:')
  console.log('  TXID:', tx.hash)
  console.log('  Confirmations:', tx.confirmations || 0)
  console.log('  Block height:', tx.blockheight || 'unconfirmed')
  console.log('  Block hash:', tx.blockhash || 'pending')
  console.log('  Time:', tx.time || 'pending')

  return {
    status: tx.confirmations > 0 ? 'confirmed' : 'unconfirmed',
    confirmations: tx.confirmations || 0,
    blockHeight: tx.blockheight,
    blockHash: tx.blockhash,
    time: tx.time
  }
}

// Usage
const status = await checkTransactionStatus(txid)
```

### Wait for Confirmations

```typescript
async function waitForConfirmations(
  txid: string,
  requiredConfirmations: number = 1,
  pollInterval: number = 5000 // 5 seconds
): Promise<void> {
  console.log(`Waiting for ${requiredConfirmations} confirmation(s)...`)

  while (true) {
    const status = await checkTransactionStatus(txid)

    if (status.confirmations >= requiredConfirmations) {
      console.log(`Transaction confirmed with ${status.confirmations} confirmation(s)`)
      console.log('Block height:', status.blockHeight)
      return
    }

    console.log(`Current confirmations: ${status.confirmations}`)
    await new Promise(resolve => setTimeout(resolve, pollInterval))
  }
}

// Usage
await waitForConfirmations(txid, 6) // Wait for 6 confirmations
```

### Transaction History

```typescript
async function getTransactionHistory(address: string): Promise<any[]> {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/address/${address}/history`
  )

  const history = await response.json()

  console.log(`Found ${history.length} transactions for ${address}`)

  history.forEach((tx: any, i: number) => {
    console.log(`${i + 1}. ${tx.tx_hash}`)
    console.log(`   Height: ${tx.height}`)
  })

  return history
}

// Usage
const history = await getTransactionHistory('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')
```

## SPV and Merkle Proofs

Simplified Payment Verification (SPV) allows lightweight verification without downloading the full blockchain.

### Understanding Merkle Proofs

A merkle proof shows that a transaction is included in a block without providing all transactions.

```
Block Header
├── Previous Block Hash
├── Merkle Root ← Proves transaction inclusion
├── Timestamp
├── Difficulty
└── Nonce

Merkle Tree:
       Root
      /    \
    H12    H34
   /  \   /  \
  H1  H2 H3  H4
  |   |  |   |
 Tx1 Tx2 Tx3 Tx4
```

### Fetch Merkle Proof

```typescript
async function getMerkleProof(txid: string): Promise<any> {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/tx/${txid}/proof`
  )

  if (!response.ok) {
    throw new Error('Failed to fetch merkle proof')
  }

  const proof = await response.json()

  console.log('Merkle proof for', txid)
  console.log('Block hash:', proof.blockHash)
  console.log('Merkle root:', proof.merkleRoot)
  console.log('Proof nodes:', proof.nodes.length)

  return proof
}

// Usage
const proof = await getMerkleProof(txid)
```

### Verify Merkle Proof

```typescript
import { Hash } from '@bsv/sdk'

function verifyMerkleProof(
  txid: string,
  merkleProof: any,
  merkleRoot: string
): boolean {
  let hash = Buffer.from(txid, 'hex').reverse()

  // Climb the merkle tree
  for (const node of merkleProof.nodes) {
    const nodeHash = Buffer.from(node.hash, 'hex').reverse()

    if (node.position === 'left') {
      hash = Hash.sha256(Hash.sha256(Buffer.concat([nodeHash, hash])))
    } else {
      hash = Hash.sha256(Hash.sha256(Buffer.concat([hash, nodeHash])))
    }
  }

  const calculatedRoot = hash.reverse().toString('hex')
  const isValid = calculatedRoot === merkleRoot

  console.log('Calculated root:', calculatedRoot)
  console.log('Expected root:', merkleRoot)
  console.log('Proof valid:', isValid)

  return isValid
}

// Usage
const isValid = verifyMerkleProof(txid, proof, proof.merkleRoot)
```

## Hands-On Exercise

### Exercise 1: Complete Transaction Flow

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

async function completeTransactionFlow() {
  console.log('=== Complete Transaction Flow ===\n')

  // 1. Setup
  const privateKey = PrivateKey.fromWif('your-wif-here')
  const myAddress = privateKey.toAddress()
  const recipientAddress = '1RecipientAddress...'

  // 2. Fetch UTXOs
  console.log('1. Fetching UTXOs...')
  const utxos = await fetchUtxos(myAddress)
  console.log(`   Found ${utxos.length} UTXOs\n`)

  // 3. Create transaction
  console.log('2. Creating transaction...')
  const tx = new Transaction()
    .from(utxos)
    .to(recipientAddress, 10000)
    .change(myAddress)

  // 4. Calculate fee
  console.log('3. Calculating fee...')
  const estimatedSize = estimateTransactionSize(utxos.length, 1, true)
  const fee = calculateFee(estimatedSize, 50)
  console.log(`   Estimated fee: ${fee} satoshis\n`)

  // 5. Sign transaction
  console.log('4. Signing transaction...')
  tx.sign(privateKey)
  const txid = tx.id('hex')
  console.log(`   TXID: ${txid}\n`)

  // 6. Verify size and fee
  const actualSize = tx.toBinary().length
  console.log(`5. Transaction size: ${actualSize} bytes`)
  console.log(`   (Estimated: ${estimatedSize} bytes)\n`)

  // 7. Broadcast
  console.log('6. Broadcasting transaction...')
  const broadcastTxid = await safeBroadcast(tx)
  console.log(`   Broadcast successful: ${broadcastTxid}\n`)

  // 8. Monitor confirmations
  console.log('7. Monitoring confirmations...')
  await waitForConfirmations(broadcastTxid, 1)

  console.log('\n=== Transaction Complete ===')
}

completeTransactionFlow()
```

### Exercise 2: Fee Optimization

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

async function optimizeFees() {
  const privateKey = PrivateKey.fromWif('your-wif-here')
  const myAddress = privateKey.toAddress()

  const utxos = await fetchUtxos(myAddress)

  // Test different fee rates
  const feeRates = [25, 50, 100, 200]

  console.log('=== Fee Rate Comparison ===\n')

  for (const rate of feeRates) {
    const tx = new Transaction()
      .from(utxos)
      .to('1RecipientAddress...', 10000)
      .change(myAddress)
      .sign(privateKey)

    const size = tx.toBinary().length
    const fee = calculateFee(size, rate)

    console.log(`Fee rate: ${rate} sats/KB`)
    console.log(`  Size: ${size} bytes`)
    console.log(`  Fee: ${fee} satoshis (${(fee / 100000000).toFixed(8)} BSV)`)
    console.log(`  Cost: ~$${((fee / 100000000) * 50).toFixed(6)} USD\n`)
  }
}

optimizeFees()
```

### Exercise 3: Batch Transactions

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

async function batchTransactions() {
  const privateKey = PrivateKey.fromWif('your-wif-here')
  const myAddress = privateKey.toAddress()

  // Recipients
  const recipients = [
    { address: '1Recipient1...', amount: 10000 },
    { address: '1Recipient2...', amount: 20000 },
    { address: '1Recipient3...', amount: 30000 }
  ]

  const utxos = await fetchUtxos(myAddress)

  // Create single transaction with multiple outputs
  const tx = new Transaction()
    .from(utxos)

  // Add all recipients
  recipients.forEach(recipient => {
    tx.to(recipient.address, recipient.amount)
  })

  tx.change(myAddress)
    .sign(privateKey)

  // Calculate costs
  const size = tx.toBinary().length
  const fee = calculateFee(size, 50)
  const totalSent = recipients.reduce((sum, r) => sum + r.amount, 0)

  console.log('=== Batch Transaction ===')
  console.log('Recipients:', recipients.length)
  console.log('Total sent:', totalSent, 'satoshis')
  console.log('Transaction size:', size, 'bytes')
  console.log('Fee:', fee, 'satoshis')
  console.log('Cost per recipient:', Math.ceil(fee / recipients.length), 'satoshis')

  // Broadcast
  const txid = await safeBroadcast(tx)
  console.log('TXID:', txid)
}

batchTransactions()
```

### Exercise 4: Confirmation Monitor

```typescript
async function monitorMultipleTransactions(txids: string[]) {
  console.log(`Monitoring ${txids.length} transactions...\n`)

  const results: any[] = []

  while (results.length < txids.length) {
    for (const txid of txids) {
      // Skip already confirmed
      if (results.find(r => r.txid === txid)) {
        continue
      }

      const status = await checkTransactionStatus(txid)

      if (status.confirmations > 0) {
        console.log(`✓ ${txid} confirmed (block ${status.blockHeight})`)
        results.push({ txid, ...status })
      } else {
        console.log(`⧗ ${txid} pending...`)
      }
    }

    if (results.length < txids.length) {
      await new Promise(resolve => setTimeout(resolve, 5000))
    }
  }

  console.log('\n=== All Transactions Confirmed ===')
  return results
}

// Usage
const txids = [
  'txid1...',
  'txid2...',
  'txid3...'
]
await monitorMultipleTransactions(txids)
```

## Knowledge Check

Test your understanding:

1. **How are transaction fees calculated?**
   - Transaction size (bytes) × fee rate (sats/byte)

2. **What is a typical BSV fee rate?**
   - 50-100 satoshis per kilobyte (very low)

3. **How many bytes is a typical P2PKH input?**
   - ~148 bytes

4. **How many bytes is a typical P2PKH output?**
   - ~34 bytes

5. **What happens if you don't include enough fee?**
   - Transaction may not be mined or take longer

6. **What is SPV?**
   - Simplified Payment Verification - lightweight validation

7. **What does a merkle proof demonstrate?**
   - That a transaction is included in a block

8. **How many confirmations are typically required?**
   - 1-6 depending on risk tolerance

9. **What is the merkle root?**
   - Hash of all transactions in a block

10. **Can you broadcast to multiple endpoints?**
    - Yes, for redundancy and faster propagation

## Summary

This lesson covered:
- Transaction fees = size × rate (satoshis per byte)
- BSV has extremely low fees (50-100 sats/KB typical)
- Broadcasting can be done via WhatsOnChain, ARC, or mining pools
- Monitor confirmations by polling transaction status
- SPV uses merkle proofs for lightweight verification
- Batch transactions to reduce per-payment costs

## Next Steps

Module 4: Transaction Mastery is complete.

You now understand:
- Complete transaction structure
- Creating inputs and outputs
- Bitcoin Script and opcodes
- Transaction signing with SIGHASH types
- Fee calculation and broadcasting

Continue to:
- [Workshop: P2P Transaction Builder](./workshop-transaction-builder.md)
- [Quiz: Transaction Mastery](./quiz-transactions.md)
- [Project: Advanced Transaction Builder](./project-transaction-builder.md)

After completing this module, you will be ready for:
- **Level 1 Assessment** - Build a complete wallet application
- **Module 5: Data on Bitcoin (BMAP)** - Store data in transactions
- **Module 6: Identity (BAP)** - Create identity transactions

## Additional Resources

- [Transaction Broadcasting](https://wiki.bitcoinsv.io/index.php/Transaction_broadcasting)
- [SPV](https://wiki.bitcoinsv.io/index.php/Simplified_Payment_Verification)
- [Merkle Trees](https://wiki.bitcoinsv.io/index.php/Merkle_tree)
- [WhatsOnChain API](https://developers.whatsonchain.com/)
- [ARC Documentation](https://github.com/bitcoin-sv/arc)
