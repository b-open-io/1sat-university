# Lesson 5.1: Understanding OP_RETURN

## What is OP_RETURN?

OP_RETURN is a Bitcoin script opcode that was originally designed to mark transaction outputs as "provably unspendable." However, it has become the primary mechanism for storing arbitrary data on the Bitcoin blockchain. On Bitcoin SV, OP_RETURN has evolved into a powerful tool for embedding metadata, content, and protocol messages directly in transactions.

## Learning Objectives

- What OP_RETURN is and how it works
- The difference between OP_RETURN on BSV vs other chains
- Creating OP_RETURN outputs using @bsv/sdk
- Data storage limits and optimization
- Different OP_RETURN patterns and use cases

## The History of OP_RETURN

### Original Purpose
OP_RETURN was introduced in Bitcoin v0.9.0 (2014) as a way to:
- Mark outputs as unspendable (removing them from UTXO set)
- Store small amounts of data (originally 40 bytes)
- Reduce blockchain bloat from "hacky" data storage methods

### Evolution on BSV
Bitcoin SV removed artificial limits:
- **No size restrictions**: Store megabytes of data
- **Multiple OP_RETURNs**: Multiple data outputs per transaction
- **Low fees**: Cost-effective data storage at scale

```javascript
// BTC: Limited to 80 bytes
// BCH: Limited to 220 bytes
// BSV: No practical limit (tested with GB+)
```

## How OP_RETURN Works

### Script Structure

An OP_RETURN script is simple:

```javascript
// Basic OP_RETURN script
[
  OP_FALSE,      // 0x00 - Also called OP_0
  OP_RETURN,     // 0x6a
  ...data        // Your data chunks
]
```

### Why OP_FALSE?

The `OP_FALSE OP_RETURN` pattern (also called "false return") is important:

```javascript
// Without OP_FALSE - script fails immediately
[OP_RETURN, "data"]  //  Fails, data never pushed

// With OP_FALSE - data gets pushed before failure
[OP_FALSE, OP_RETURN, "data"]  //  Data accessible in script
```

**Technical reason**: When OP_RETURN executes, it immediately marks the script as invalid. OP_FALSE ensures the data chunks get pushed to the stack before the script fails, making them accessible for indexing.

## Creating OP_RETURN Outputs

### Simple Text Data

```typescript
import {
  Script,
  OP,
  Transaction,
  PrivateKey,
  P2PKH,
  SatoshisPerKilobyte
} from '@bsv/sdk'

// Create a simple text OP_RETURN
const createTextData = (message: string) => {
  const script = new Script()
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)
  script.writeBin(Buffer.from(message, 'utf8'))

  return script
}

// Use in a transaction
const privateKey = PrivateKey.fromWif('your-wif')
const p2pkh = new P2PKH()
const tx = new Transaction()

for (const utxo of utxos) {
  const sourceTransaction = Transaction.fromHex(utxo.sourceTransactionHex)
  tx.addInput({
    sourceTransaction,
    sourceOutputIndex: utxo.vout,
    unlockingScriptTemplate: p2pkh.unlock(privateKey)
  })
}

tx.addOutput({
  satoshis: 0,
  lockingScript: createTextData('Hello, BSV!')
})
tx.addP2PKHOutput(privateKey.toAddress()) // change
await tx.fee(new SatoshisPerKilobyte(100))
await tx.sign()
```

### Multiple Data Chunks

BMAP protocols use multiple data chunks for structure:

```typescript
const createMultiChunkData = () => {
  const script = new Script()
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)

  // Protocol identifier
  script.writeBin(Buffer.from('19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut', 'utf8'))

  // Data chunks
  script.writeBin(Buffer.from('{"key":"value"}', 'utf8'))
  script.writeBin(Buffer.from('text/plain', 'utf8'))
  script.writeBin(Buffer.from('utf8', 'utf8'))

  return script
}
```

### Binary Data

Storing images, files, or binary content:

```typescript
import { readFileSync } from 'fs'

const createBinaryData = (filePath: string) => {
  const fileData = readFileSync(filePath)

  const script = new Script()
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)

  // For large files, you may need to chunk the data
  const chunkSize = 100000 // 100KB chunks
  for (let i = 0; i < fileData.length; i += chunkSize) {
    const chunk = fileData.subarray(i, Math.min(i + chunkSize, fileData.length))
    script.writeBin(chunk)
  }

  return script
}
```

## Reading OP_RETURN Data

### Parsing from Transaction

```typescript
const parseOpReturn = (tx: Transaction) => {
  const dataOutputs = tx.outputs.filter(output => {
    const script = output.lockingScript
    if (!script) return false

    // Check for OP_FALSE OP_RETURN pattern
    const chunks = script.chunks
    return chunks.length >= 2 &&
           chunks[0].op === OP.OP_FALSE &&
           chunks[1].op === OP.OP_RETURN
  })

  return dataOutputs.map(output => {
    const chunks = output.lockingScript.chunks.slice(2) // Skip OP_FALSE and OP_RETURN

    return chunks.map(chunk => {
      if (chunk.data) {
        const buffer = Buffer.from(chunk.data)
        return {
          hex: buffer.toString('hex'),
          utf8: buffer.toString('utf8'),
          buffer
        }
      }
      return null
    }).filter(Boolean)
  })
}

// Usage
const data = parseOpReturn(transaction)
console.log('OP_RETURN data:', data)
```

### Extracting Specific Protocols

```typescript
const extractBMAPData = (tx: Transaction) => {
  const opReturns = parseOpReturn(tx)

  for (const chunks of opReturns) {
    // Check for BMAP protocols by prefix
    const prefix = chunks[0]?.utf8

    if (prefix === '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut') {
      // B:// protocol
      return {
        protocol: 'B',
        content: chunks[1]?.buffer,
        mediaType: chunks[2]?.utf8,
        encoding: chunks[3]?.utf8
      }
    }

    if (prefix === '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5') {
      // MAP protocol
      return {
        protocol: 'MAP',
        data: parseMapData(chunks.slice(1))
      }
    }
  }

  return null
}

const parseMapData = (chunks: any[]) => {
  const map: Record<string, string> = {}

  // MAP uses key-value pairs
  for (let i = 0; i < chunks.length; i += 2) {
    const key = chunks[i]?.utf8
    const value = chunks[i + 1]?.utf8
    if (key && value) {
      map[key] = value
    }
  }

  return map
}
```

## OP_RETURN Patterns

### Pattern 1: Single Protocol

Simple data storage with one protocol:

```
OP_FALSE OP_RETURN
  <protocol-prefix>
  <data-chunk-1>
  <data-chunk-2>
  ...
```

### Pattern 2: Multiple Protocols (BMAP)

Combining protocols in one output:

```
OP_FALSE OP_RETURN
  <B-prefix> <content> <type> <encoding>
  <MAP-prefix> <key1> <val1> <key2> <val2>
  <AIP-prefix> <algorithm> <address> <signature>
```

### Pattern 3: Multiple Outputs

Different protocols in separate outputs:

```
Transaction:
  Output 0: Payment/change
  Output 1: OP_RETURN with B:// data
  Output 2: OP_RETURN with MAP metadata
  Output 3: OP_RETURN with AIP signature
```

## Data Size and Optimization

### Cost Calculation

```typescript
const calculateDataCost = (dataSize: number, feeRate = 0.5) => {
  // BSV fees are typically in satoshis per kilobyte
  const sizeInKB = dataSize / 1000
  const cost = sizeInKB * feeRate

  return {
    bytes: dataSize,
    kilobytes: sizeInKB,
    satoshis: Math.ceil(cost),
    bsv: cost / 100000000,
    usd: (cost / 100000000) * 50 // Assuming $50/BSV
  }
}

// Example: 1MB image
const cost = calculateDataCost(1024 * 1024)
console.log('Cost to store 1MB:', cost)
// Output: ~$0.26 (much cheaper than IPFS hosting!)
```

### Optimization Strategies

1. **Compression**: Use gzip or similar before storage
2. **References**: Store large files once, reference multiple times
3. **Chunking**: Split very large files across transactions
4. **Encoding**: Use efficient encodings (binary vs base64)

```typescript
import { gzipSync } from 'zlib'

const compressAndStore = (data: string) => {
  const compressed = gzipSync(Buffer.from(data, 'utf8'))

  const script = new Script()
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)
  script.writeBin(Buffer.from('gzip', 'utf8')) // Encoding indicator
  script.writeBin(compressed)

  console.log('Original size:', data.length)
  console.log('Compressed size:', compressed.length)
  console.log('Savings:', ((1 - compressed.length / data.length) * 100).toFixed(1) + '%')

  return script
}
```

## Security and Validation

### Validating OP_RETURN Data

```typescript
const validateOpReturn = (script: Script): boolean => {
  const chunks = script.chunks

  // Must start with OP_FALSE OP_RETURN
  if (chunks.length < 2) return false
  if (chunks[0].op !== OP.OP_FALSE) return false
  if (chunks[1].op !== OP.OP_RETURN) return false

  // Check for reasonable data size (example: max 10MB per chunk)
  const MAX_CHUNK_SIZE = 10 * 1024 * 1024
  for (let i = 2; i < chunks.length; i++) {
    if (chunks[i].data && chunks[i].data.length > MAX_CHUNK_SIZE) {
      return false
    }
  }

  return true
}
```

### Content Validation

```typescript
const validateContent = (contentType: string, data: Buffer): boolean => {
  // Verify content matches declared type
  const magicNumbers: Record<string, Buffer> = {
    'image/png': Buffer.from([0x89, 0x50, 0x4E, 0x47]),
    'image/jpeg': Buffer.from([0xFF, 0xD8, 0xFF]),
    'image/gif': Buffer.from([0x47, 0x49, 0x46]),
    'application/pdf': Buffer.from([0x25, 0x50, 0x44, 0x46])
  }

  const magic = magicNumbers[contentType]
  if (magic) {
    return data.subarray(0, magic.length).equals(magic)
  }

  return true // Unknown types pass by default
}
```

## Common Use Cases

### 1. Timestamping Documents

```typescript
const timestampDocument = async (documentHash: string) => {
  const script = new Script()
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)
  script.writeBin(Buffer.from('TIMESTAMP', 'utf8'))
  script.writeBin(Buffer.from(documentHash, 'hex'))
  script.writeBin(Buffer.from(new Date().toISOString(), 'utf8'))

  // Transaction timestamp is in the block header
  return script
}
```

### 2. Public Announcements

```typescript
const createAnnouncement = (message: string, category: string) => {
  const script = new Script()
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)
  script.writeBin(Buffer.from('ANNOUNCE', 'utf8'))
  script.writeBin(Buffer.from(category, 'utf8'))
  script.writeBin(Buffer.from(message, 'utf8'))

  return script
}
```

### 3. Supply Chain Tracking

```typescript
const trackProduct = (productId: string, location: string, status: string) => {
  const script = new Script()
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)
  script.writeBin(Buffer.from('SUPPLY_CHAIN', 'utf8'))
  script.writeBin(Buffer.from(productId, 'utf8'))
  script.writeBin(Buffer.from(location, 'utf8'))
  script.writeBin(Buffer.from(status, 'utf8'))
  script.writeBin(Buffer.from(Date.now().toString(), 'utf8'))

  return script
}
```

## Hands-On Exercise

### Create Your First OP_RETURN Transaction

```typescript
import {
  Transaction,
  PrivateKey,
  P2PKH,
  Script,
  OP,
  SatoshisPerKilobyte
} from '@bsv/sdk'

// 1. Create the OP_RETURN script
const message = 'Hello from 1Sat University!'

const dataScript = new Script()
dataScript.writeOpCode(OP.OP_FALSE)
dataScript.writeOpCode(OP.OP_RETURN)
dataScript.writeBin(Buffer.from(message, 'utf8'))

// 2. Build transaction
const privateKey = PrivateKey.fromWif('your-wif-here')
const address = privateKey.toAddress().toString()
const p2pkh = new P2PKH()
const sourceTransaction = Transaction.fromHex(sourceTransactionHex)

const tx = new Transaction()
tx.addInput({
  sourceTransaction,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: p2pkh.unlock(privateKey)
})
tx.addOutput({ satoshis: 0, lockingScript: dataScript })
tx.addP2PKHOutput(address) // change
await tx.fee(new SatoshisPerKilobyte(100))
await tx.sign()

console.log('Transaction hex:', tx.toHex())
console.log('Transaction ID:', tx.id('hex'))

// 3. Broadcast
// const result = await tx.broadcast()
```

### Challenge Tasks

1. **Read OP_RETURN**: Parse an existing transaction with OP_RETURN data
2. **Multi-chunk**: Create an OP_RETURN with 5 data chunks
3. **Binary data**: Store a small image file on-chain
4. **Compression**: Compare compressed vs uncompressed storage costs

## Key Takeaways

1. **OP_RETURN is BSV's data storage mechanism** - unlimited size on BSV
2. **OP_FALSE OP_RETURN pattern** - ensures data is indexed properly
3. **Multiple protocols can coexist** - BMAP uses this extensively
4. **Cost-effective at scale** - BSV's fees make data storage practical
5. **Immutable and timestamped** - data is permanent once confirmed

## Check Your Understanding

1. What does OP_RETURN do to a transaction output?
2. Why do we use OP_FALSE before OP_RETURN?
3. What's the difference between OP_RETURN limits on BTC vs BSV?
4. How many OP_RETURN outputs can a BSV transaction have?
5. How do you calculate the cost of storing data on-chain?

## What's Next?

In the next lesson, we'll explore the BMAP (Bitcoin Metadata and Attributes Protocol) structure, which uses OP_RETURN to create standardized, multi-protocol data transactions.

[→ Continue to Lesson 5.2: BMAP Protocol Structure](./lesson-02-bmap-structure.md)

---

## Additional Resources

- [Bitcoin Wiki: OP_RETURN](https://wiki.bitcoinsv.io/index.php/OP_RETURN)
- [Script Opcodes Reference](https://wiki.bitcoinsv.io/index.php/Opcodes_used_in_Bitcoin_Script)
- [@bsv/sdk Script Documentation](https://docs.bsvblockchain.org/)
- [BMAP Specification](https://bmap.app/)

---

The largest single OP_RETURN ever recorded on BSV was over 350MB in a single transaction.
