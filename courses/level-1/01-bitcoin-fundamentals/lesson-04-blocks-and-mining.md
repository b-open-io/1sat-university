# Lesson 1.4: Blocks and Mining

## Introduction

Blocks are the foundation that gives Bitcoin its name - the blockchain. Understanding how transactions are grouped into blocks, how miners compete to create them, and how the network reaches consensus is foundational for Bitcoin development.

## Learning Objectives

This lesson covers:
- Block structure and the blockchain data structure
- How Proof of Work secures the network
- The economics of mining
- Block propagation and orphan blocks
- Querying block data using APIs
- Merkle trees and their efficiency benefits

## Block Structure

### High-Level View

```
Block
├── Block Header (80 bytes)
│   ├── Version (4 bytes)
│   ├── Previous Block Hash (32 bytes)
│   ├── Merkle Root (32 bytes)
│   ├── Timestamp (4 bytes)
│   ├── Difficulty Target (4 bytes)
│   └── Nonce (4 bytes)
└── Transactions (variable)
    ├── Transaction Count
    └── Transactions []
```

### The Block Header

The header is the most important part - it's what miners hash:

```typescript
interface BlockHeader {
  version: number           // Protocol version
  prevBlockHash: string     // Links to previous block
  merkleRoot: string        // Root of transaction merkle tree
  timestamp: number         // Unix timestamp
  bits: number             // Difficulty target (compact form)
  nonce: number            // Proof of work nonce
}
```

### Visualizing the Blockchain

```
Block 1           Block 2           Block 3
┌──────────┐     ┌──────────┐     ┌──────────┐
│ Header   │     │ Header   │     │ Header   │
│ ├─ v: 1  │     │ ├─ v: 1  │     │ ├─ v: 1  │
│ ├─ prev  │────>│ ├─ prev  │────>│ ├─ prev  │
│ ├─ mroot │     │ ├─ mroot │     │ ├─ mroot │
│ ├─ time  │     │ ├─ time  │     │ ├─ time  │
│ ├─ bits  │     │ ├─ bits  │     │ ├─ bits  │
│ └─ nonce │     │ └─ nonce │     │ └─ nonce │
├──────────┤     ├──────────┤     ├──────────┤
│ TX 1     │     │ TX 1     │     │ TX 1     │
│ TX 2     │     │ TX 2     │     │ TX 2     │
│ ...      │     │ TX 3     │     │ TX 3     │
└──────────┘     └──────────┘     └──────────┘

Hash: abc123   Hash: def456    Hash: ghi789
```

Each block contains:
1. **Block header** - Metadata and proof of work
2. **Transaction list** - All transactions in this block

The `prevBlockHash` field creates the "chain" - each block points to its parent.

## Proof of Work

### What is Proof of Work?

Proof of Work (PoW) is a computational puzzle that miners must solve to create a valid block.

**The Challenge**: Find a nonce such that when you hash the block header, the result is below a target value.

```typescript
// Simplified mining algorithm
function mineBlock(header: BlockHeader, target: bigint): number {
  let nonce = 0

  while (true) {
    header.nonce = nonce
    const hash = sha256d(serializeHeader(header))
    const hashNumber = BigInt('0x' + hash)

    if (hashNumber < target) {
      console.log(`Found valid block! Nonce: ${nonce}`)
      return nonce
    }

    nonce++

    if (nonce % 1000000 === 0) {
      console.log(`Tried ${nonce} hashes...`)
    }
  }
}
```

### Understanding Difficulty

The difficulty determines how hard it is to find a valid block hash.

```
Easy Target (high number):
Target: 0x0000FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF
Many hashes will be below this

Hard Target (low number):
Target: 0x00000000000000001234567890ABCDEF00000000000000000000000000000000
Very few hashes will be below this
```

### Visual Example

```
Attempt 1:
Header: { version: 1, prev: abc..., merkle: def..., time: 1234567890, bits: 0x1d00ffff, nonce: 0 }
Hash: 0x0001234567... ❌ Too high (> target)

Attempt 2:
Header: { ..., nonce: 1 }
Hash: 0x0000567890... ❌ Too high

...

Attempt 1,234,567:
Header: { ..., nonce: 1234567 }
Hash: 0x0000000abc... ✅ Below target! Valid block!
```

### Double SHA-256

Bitcoin uses double SHA-256 hashing:

```typescript
import { Hash } from '@bsv/sdk'

function sha256d(data: Buffer): string {
  // First hash
  const hash1 = Hash.sha256(data)
  // Second hash
  const hash2 = Hash.sha256(hash1)
  return hash2.toString('hex')
}
```

## Merkle Trees

### What is a Merkle Tree?

A Merkle tree is a hash-based data structure that allows efficient verification of transaction inclusion.

```
                    Merkle Root
                         │
            ┌────────────┴────────────┐
         Hash AB                   Hash CD
            │                         │
       ┌────┴────┐               ┌────┴────┐
    Hash A    Hash B          Hash C    Hash D
       │         │               │         │
      TX A      TX B            TX C      TX D
```

### Building a Merkle Tree

```typescript
import { Hash } from '@bsv/sdk'

function buildMerkleTree(txids: string[]): string {
  if (txids.length === 0) throw new Error('No transactions')
  if (txids.length === 1) return txids[0]

  let level = txids

  while (level.length > 1) {
    const nextLevel: string[] = []

    // Process pairs
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i]
      const right = i + 1 < level.length ? level[i + 1] : left // Duplicate if odd

      const combined = Buffer.from(left + right, 'hex')
      const hash = sha256d(combined)
      nextLevel.push(hash)
    }

    level = nextLevel
  }

  return level[0] // Merkle root
}

// Example
const transactions = [
  'abc123...', // TX A
  'def456...', // TX B
  'ghi789...', // TX C
  'jkl012...'  // TX D
]

const merkleRoot = buildMerkleTree(transactions)
console.log('Merkle Root:', merkleRoot)
```

### Why Merkle Trees?

**Efficiency**: You can prove a transaction is in a block without downloading all transactions.

```
To prove TX A is in the block:
1. Provide TX A
2. Provide Hash B
3. Provide Hash CD
4. Verify: Hash(Hash(Hash A + Hash B) + Hash CD) == Merkle Root

Only need: TX A + 2 hashes (instead of all 4 transactions)
```

This is called a **Merkle Proof** or **SPV Proof**.

```typescript
interface MerkleProof {
  txid: string           // Transaction being proven
  index: number          // Position in block
  nodes: string[]        // Sibling hashes needed
  flags: number[]        // Which side each node is on
}

function verifyMerkleProof(
  proof: MerkleProof,
  merkleRoot: string
): boolean {
  let hash = proof.txid

  for (let i = 0; i < proof.nodes.length; i++) {
    const sibling = proof.nodes[i]
    const isRight = proof.flags[i]

    const combined = isRight
      ? Buffer.from(hash + sibling, 'hex')
      : Buffer.from(sibling + hash, 'hex')

    hash = sha256d(combined)
  }

  return hash === merkleRoot
}
```

## The Mining Process

### Step by Step

```typescript
// 1. Collect transactions from mempool
const mempool = getUnconfirmedTransactions()

// 2. Select transactions (prioritize by fee)
const selectedTxs = selectTransactions(mempool, maxBlockSize)

// 3. Create coinbase transaction (miner reward)
const coinbase = createCoinbaseTransaction(
  minerAddress,
  blockReward + totalFees
)

// 4. Build merkle tree
const allTxs = [coinbase, ...selectedTxs]
const merkleRoot = buildMerkleTree(allTxs.map(tx => tx.txid))

// 5. Create block header
const header: BlockHeader = {
  version: 1,
  prevBlockHash: getLatestBlockHash(),
  merkleRoot: merkleRoot,
  timestamp: Math.floor(Date.now() / 1000),
  bits: getCurrentDifficulty(),
  nonce: 0
}

// 6. Mine (find valid nonce)
const validNonce = mineBlock(header, getDifficultyTarget(header.bits))

// 7. Broadcast block
broadcastBlock({
  header: { ...header, nonce: validNonce },
  transactions: allTxs
})
```

### Coinbase Transaction

The first transaction in every block is special - the **coinbase transaction**:

```typescript
interface CoinbaseTransaction {
  inputs: [{
    prevTxid: '0x00...00',  // No previous UTXO (special case)
    prevVout: 0xffffffff,    // Special marker
    script: arbitraryData    // Arbitrary data (block height, miner message)
  }],
  outputs: [{
    address: minerAddress,
    satoshis: blockReward + fees  // Block reward + transaction fees
  }]
}
```

**Block Reward Schedule**:
```
Blocks 0 - 210,000:     50 BSV
Blocks 210,001 - 420,000: 25 BSV
Blocks 420,001 - 630,000: 12.5 BSV
Blocks 630,001 - 840,000: 6.25 BSV
Blocks 840,001+:          3.125 BSV
...
Eventually: 0 BSV (after ~2140 AD)
```

### Mining Economics

```typescript
interface MiningEconomics {
  // Revenue
  blockReward: number      // Currently 6.25 BSV per block
  transactionFees: number  // Sum of all tx fees in block

  // Costs
  electricityCost: number  // kWh * rate
  hardwareCost: number     // Amortized ASIC cost
  coolingCost: number      // Data center cooling
  operationalCost: number  // Staff, maintenance, etc.

  // Profitability
  profit: number // (blockReward + fees) - costs
}

function isProfitableToMine(economics: MiningEconomics): boolean {
  const revenue = economics.blockReward + economics.transactionFees
  const costs = economics.electricityCost
    + economics.hardwareCost
    + economics.coolingCost
    + economics.operationalCost

  return revenue > costs
}
```

## Block Propagation

### Network Propagation

When a miner finds a block:

```
Step 1: Miner finds block
  └─> Hash block header
      └─> Verify hash < target ✓

Step 2: Broadcast to peers
  └─> Send block to connected nodes

Step 3: Peers validate
  └─> Check proof of work
  └─> Validate all transactions
  └─> Check merkle root
  └─> Verify previous block hash

Step 4: Peers relay
  └─> Forward to their peers
      └─> Exponential propagation

Result: Network consensus
```

### Block Validation

```typescript
function validateBlock(block: Block): boolean {
  // 1. Check proof of work
  const headerHash = sha256d(serializeHeader(block.header))
  const target = decodeDifficulty(block.header.bits)
  if (BigInt('0x' + headerHash) >= target) {
    return false // Invalid PoW
  }

  // 2. Check previous block exists
  if (!blockExists(block.header.prevBlockHash)) {
    return false // Orphan block
  }

  // 3. Verify merkle root
  const calculatedRoot = buildMerkleTree(
    block.transactions.map(tx => tx.txid)
  )
  if (calculatedRoot !== block.header.merkleRoot) {
    return false // Merkle root mismatch
  }

  // 4. Validate all transactions
  for (const tx of block.transactions) {
    if (!validateTransaction(tx)) {
      return false // Invalid transaction
    }
  }

  // 5. Check coinbase
  if (!validateCoinbase(block.transactions[0], block.height)) {
    return false // Invalid coinbase
  }

  return true // Block is valid
}
```

### Orphan Blocks

Sometimes two miners find blocks at nearly the same time:

```
     Block 100
         │
    ┌────┴────┐
Block 101a  Block 101b
    │           │
Block 102a      X  (orphaned)
    │
 (main chain)
```

**What happens:**
1. Both blocks are valid
2. Network splits temporarily
3. Next block (102a) builds on 101a
4. Chain with most work wins
5. Block 101b becomes an "orphan"
6. Transactions in 101b go back to mempool

```typescript
interface ChainTip {
  hash: string
  height: number
  work: bigint  // Cumulative proof of work
}

function selectBestChain(tips: ChainTip[]): ChainTip {
  // Select chain with most accumulated work
  return tips.reduce((best, current) =>
    current.work > best.work ? current : best
  )
}
```

## Working with Blocks via API

### Fetching Block Data

```typescript
// Using WhatsOnChain API
async function getBlockByHeight(height: number) {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/block/height/${height}`
  )
  return await response.json()
}

// Example usage
const block = await getBlockByHeight(800000)
console.log('Block Hash:', block.hash)
console.log('Transactions:', block.tx.length)
console.log('Size:', block.size, 'bytes')
console.log('Timestamp:', new Date(block.time * 1000))
```

### Getting Block Header

```typescript
async function getBlockHeader(hash: string) {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/block/${hash}/header`
  )
  const data = await response.json()

  return {
    version: data.version,
    prevBlockHash: data.previousblockhash,
    merkleRoot: data.merkleroot,
    timestamp: data.time,
    bits: data.bits,
    nonce: data.nonce,
    height: data.height
  }
}
```

### Getting Latest Block

```typescript
async function getLatestBlock() {
  const response = await fetch(
    'https://api.whatsonchain.com/v1/bsv/main/block/headers'
  )
  const headers = await response.json()
  return headers[0] // Most recent block
}

// Usage
const latest = await getLatestBlock()
console.log('Latest Block Height:', latest.height)
console.log('Latest Block Hash:', latest.hash)
```

## Difficulty Adjustment

### Why Adjust Difficulty?

Bitcoin targets a 10-minute average block time. As more miners join (or leave), difficulty adjusts to maintain this target.

```
More miners → Blocks found faster → Difficulty increases
Fewer miners → Blocks found slower → Difficulty decreases
```

### Adjustment Algorithm

```typescript
function calculateNewDifficulty(
  lastBlock: BlockHeader,
  firstBlock: BlockHeader,
  targetTimespan: number = 1209600 // 2 weeks in seconds
): number {
  const actualTimespan = lastBlock.timestamp - firstBlock.timestamp
  const currentDifficulty = lastBlock.bits

  // Limit adjustment to 4x in either direction
  const adjustedTimespan = Math.max(
    targetTimespan / 4,
    Math.min(actualTimespan, targetTimespan * 4)
  )

  const newTarget = (currentDifficulty * adjustedTimespan) / targetTimespan

  return newTarget
}

// BSV adjusts every 2016 blocks (roughly 2 weeks)
```

### Reading Difficulty

```typescript
async function getCurrentDifficulty() {
  const response = await fetch(
    'https://api.whatsonchain.com/v1/bsv/main/chain/info'
  )
  const info = await response.json()

  return {
    difficulty: info.difficulty,
    hashrate: info.hashrate, // Network hash rate
    blockHeight: info.blocks
  }
}

// Example output
// {
//   difficulty: 112628548513,
//   hashrate: 123456789012345, // hashes per second
//   blockHeight: 800500
// }
```

## Hands-On Exercises

### Exercise 1: Block Explorer

Create a simple block inspector:

```typescript
async function exploreBlock(heightOrHash: string | number) {
  const endpoint = typeof heightOrHash === 'number'
    ? `https://api.whatsonchain.com/v1/bsv/main/block/height/${heightOrHash}`
    : `https://api.whatsonchain.com/v1/bsv/main/block/hash/${heightOrHash}`

  const response = await fetch(endpoint)
  const block = await response.json()

  console.log('=== BLOCK ANALYSIS ===')
  console.log(`Height: ${block.height}`)
  console.log(`Hash: ${block.hash}`)
  console.log(`Previous: ${block.previousblockhash}`)
  console.log(`Merkle Root: ${block.merkleroot}`)
  console.log(`Time: ${new Date(block.time * 1000).toISOString()}`)
  console.log(`Nonce: ${block.nonce}`)
  console.log(`Transactions: ${block.tx.length}`)
  console.log(`Size: ${(block.size / 1024).toFixed(2)} KB`)
  console.log(`Difficulty: ${block.difficulty}`)

  // Calculate fees
  const coinbase = block.tx[0]
  const blockReward = 6.25 * 100000000 // in satoshis
  const totalFees = coinbase.vout[0].value - blockReward

  console.log(`Total Fees: ${(totalFees / 100000000).toFixed(8)} BSV`)
  console.log(`Avg Fee: ${(totalFees / block.tx.length).toFixed(0)} sats/tx`)
}

// Try it
await exploreBlock(800000)
```

### Exercise 2: Mining Simulator

Build a simple proof-of-work simulator:

```typescript
import { Hash } from '@bsv/sdk'

function simulateMining(difficulty: number) {
  console.log('Starting mining simulation...')
  console.log(`Difficulty: ${difficulty} leading zeros required`)

  const header = {
    version: 1,
    prevBlock: 'abc123...',
    merkleRoot: 'def456...',
    timestamp: Math.floor(Date.now() / 1000),
    nonce: 0
  }

  const target = '0'.repeat(difficulty)
  let attempts = 0
  const startTime = Date.now()

  while (true) {
    const headerStr = JSON.stringify({ ...header, nonce: attempts })
    const hash = Hash.sha256(Buffer.from(headerStr)).toString('hex')

    if (hash.startsWith(target)) {
      const endTime = Date.now()
      const elapsed = (endTime - startTime) / 1000

      console.log(`✅ Block mined!`)
      console.log(`Nonce: ${attempts}`)
      console.log(`Hash: ${hash}`)
      console.log(`Attempts: ${attempts.toLocaleString()}`)
      console.log(`Time: ${elapsed.toFixed(2)}s`)
      console.log(`Hash rate: ${(attempts / elapsed).toFixed(0)} H/s`)
      break
    }

    attempts++

    if (attempts % 100000 === 0) {
      console.log(`Tried ${attempts.toLocaleString()} hashes...`)
    }
  }
}

// Try different difficulties
simulateMining(4) // Easy
// simulateMining(5) // Medium
// simulateMining(6) // Hard
```

### Exercise 3: Chain Analyzer

Analyze a range of blocks:

```typescript
async function analyzeChain(startHeight: number, endHeight: number) {
  const blocks = []

  for (let height = startHeight; height <= endHeight; height++) {
    const block = await getBlockByHeight(height)
    blocks.push(block)
  }

  const analysis = {
    totalTransactions: 0,
    totalSize: 0,
    averageBlockTime: 0,
    largestBlock: { height: 0, size: 0 },
    smallestBlock: { height: 0, size: Infinity }
  }

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]
    analysis.totalTransactions += block.tx.length
    analysis.totalSize += block.size

    if (block.size > analysis.largestBlock.size) {
      analysis.largestBlock = { height: block.height, size: block.size }
    }

    if (block.size < analysis.smallestBlock.size) {
      analysis.smallestBlock = { height: block.height, size: block.size }
    }

    if (i > 0) {
      const timeDiff = block.time - blocks[i - 1].time
      analysis.averageBlockTime += timeDiff
    }
  }

  analysis.averageBlockTime /= (blocks.length - 1)

  console.log('=== CHAIN ANALYSIS ===')
  console.log(`Blocks: ${blocks.length}`)
  console.log(`Total TXs: ${analysis.totalTransactions}`)
  console.log(`Avg TXs/Block: ${(analysis.totalTransactions / blocks.length).toFixed(0)}`)
  console.log(`Total Size: ${(analysis.totalSize / 1024 / 1024).toFixed(2)} MB`)
  console.log(`Avg Block Size: ${(analysis.totalSize / blocks.length / 1024).toFixed(2)} KB`)
  console.log(`Avg Block Time: ${(analysis.averageBlockTime / 60).toFixed(1)} minutes`)
  console.log(`Largest Block: #${analysis.largestBlock.height} (${(analysis.largestBlock.size / 1024 / 1024).toFixed(2)} MB)`)
  console.log(`Smallest Block: #${analysis.smallestBlock.height} (${(analysis.smallestBlock.size / 1024).toFixed(2)} KB)`)
}

// Analyze recent blocks
await analyzeChain(800000, 800100)
```

## Key Takeaways

1. **Blocks package transactions** - Efficient batch processing
2. **Proof of Work secures the network** - Computational cost prevents attacks
3. **Merkle trees enable SPV** - Light clients can verify transactions
4. **Mining is economics** - Miners follow profit incentives
5. **Difficulty adjusts automatically** - Maintains ~10 minute block time
6. **Longest chain wins** - Most accumulated work is the truth

## Check Your Understanding

1. What are the six fields in a block header?
2. How does Proof of Work prevent double spending?
3. What is a merkle tree and why is it useful?
4. What happens to transactions in an orphaned block?
5. How often does difficulty adjust?
6. What is the purpose of the coinbase transaction?

## What's Next?

Now that you understand blocks and mining, the next lesson covers why BSV can scale to handle global transaction volumes and the technical innovations that enable this.

[→ Continue to Lesson 1.5: Why BSV Scales](./lesson-05-why-bsv-scales.md)

---

## Additional Resources

- [BSV Wiki: Blocks](https://wiki.bitcoinsv.io/index.php/Block)
- [BSV Wiki: Mining](https://wiki.bitcoinsv.io/index.php/Mining)
- [Bitcoin Mining Explained](https://www.youtube.com/watch?v=GmOzih6I1zs)
- [Merkle Trees Visualized](https://www.youtube.com/watch?v=qHMLy5JjbjQ)

## Community Discussion

Discuss this lesson: [1Sat University Discord - #bitcoin-fundamentals](https://discord.gg/1satuniversity)

Common questions:
- "Can I mine BSV with my laptop?"
- "What happens if two miners find a block at the exact same time?"
- "Why does Bitcoin use double SHA-256 instead of single?"
