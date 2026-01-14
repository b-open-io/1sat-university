# Lesson 5.3: Writing Data to Bitcoin

## Introduction

Now that you understand OP_RETURN and BMAP structure, it's time to write data to Bitcoin. This lesson covers practical implementation using @bsv/sdk to create transactions with B://, MAP, AIP, and other protocols. You'll learn to build production-ready data transactions that follow BSV best practices.

## Learning Objectives

- Building complete BMAP transactions using @bsv/sdk
- Implementing B:// protocol for content storage
- Creating MAP metadata with proper key-value pairs
- Adding AIP signatures for content attribution
- Handling large files and binary data efficiently
- Broadcasting data transactions to the network

## Setting Up Your Environment

### Install Dependencies

```bash
bun add @bsv/sdk
```

### Basic Transaction Setup

```typescript
import {
  Transaction,
  PrivateKey,
  P2PKH,
  Script,
  Hash,
  Signature
} from '@bsv/sdk'

// Load your keys
const paymentKey = PrivateKey.fromWif(process.env.PAYMENT_WIF)
const identityKey = PrivateKey.fromWif(process.env.IDENTITY_WIF)

// Get addresses
const paymentAddress = paymentKey.toAddress().toString()
const identityAddress = identityKey.toAddress().toString()
```

## Writing Simple Data

### Text Content with B:// Protocol

```typescript
interface BProtocolData {
  content: string | Buffer
  mediaType: string
  encoding?: 'utf8' | 'base64' | 'gzip' | 'binary'
  filename?: string
}

const createBProtocol = (data: BProtocolData): string[] => {
  const { content, mediaType, encoding = 'utf8', filename } = data

  const chunks = [
    '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut', // B:// prefix
    typeof content === 'string' ? content : content.toString(encoding as BufferEncoding),
    mediaType,
    encoding
  ]

  if (filename) {
    chunks.push(filename)
  }

  return chunks
}

// Example: Store a text note
const textData = createBProtocol({
  content: 'My first on-chain note!',
  mediaType: 'text/plain',
  encoding: 'utf8'
})
```

### Creating the Transaction

```typescript
const writeTextToBlockchain = async (text: string) => {
  // 1. Create B:// data
  const bData = createBProtocol({
    content: text,
    mediaType: 'text/plain',
    encoding: 'utf8'
  })

  // 2. Build script
  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  for (const chunk of bData) {
    script.writeBuffer(Buffer.from(chunk, 'utf8'))
  }

  // 3. Get UTXOs (you need a function to fetch these)
  const utxos = await fetchPaymentUtxos(paymentAddress)

  // 4. Build and sign transaction
  const tx = new Transaction()
    .from(utxos)
    .addOutput({
      satoshis: 0,
      script: script
    })
    .change(paymentAddress)
    .sign(paymentKey)

  // 5. Broadcast
  const txid = await broadcastTransaction(tx)

  console.log('Transaction ID:', txid)
  console.log('View on WhatsOnChain:', `https://whatsonchain.com/tx/${txid}`)

  return txid
}
```

## Adding MAP Metadata

### Creating MAP Protocol Data

```typescript
interface MapData {
  app: string
  type: string
  [key: string]: string
}

const createMapProtocol = (metadata: MapData): string[] => {
  const chunks = [
    '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5', // MAP prefix
    'SET' // SET command
  ]

  // Add key-value pairs
  for (const [key, value] of Object.entries(metadata)) {
    chunks.push(key, value)
  }

  return chunks
}

// Example: Social post metadata
const mapData = createMapProtocol({
  app: '1sat-university',
  type: 'note',
  title: 'Learning BMAP',
  tags: 'education,bsv,blockchain',
  category: 'tutorial',
  timestamp: Date.now().toString()
})
```

### Combining B:// and MAP

```typescript
const writeNoteWithMetadata = async (
  content: string,
  metadata: MapData
) => {
  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  // 1. Add B:// protocol
  const bChunks = createBProtocol({
    content,
    mediaType: 'text/plain',
    encoding: 'utf8'
  })

  for (const chunk of bChunks) {
    script.writeBuffer(Buffer.from(chunk, 'utf8'))
  }

  // 2. Add pipe separator
  script.writeBuffer(Buffer.from('|', 'utf8'))

  // 3. Add MAP protocol
  const mapChunks = createMapProtocol(metadata)

  for (const chunk of mapChunks) {
    script.writeBuffer(Buffer.from(chunk, 'utf8'))
  }

  // 4. Build transaction
  const utxos = await fetchPaymentUtxos(paymentAddress)

  const tx = new Transaction()
    .from(utxos)
    .addOutput({ satoshis: 0, script })
    .change(paymentAddress)
    .sign(paymentKey)

  const txid = await broadcastTransaction(tx)
  return txid
}

// Usage
await writeNoteWithMetadata(
  'BMAP makes on-chain data easy!',
  {
    app: '1sat-university',
    type: 'note',
    title: 'BMAP Tutorial',
    tags: 'bmap,tutorial',
    timestamp: Date.now().toString()
  }
)
```

## Adding AIP Signatures

### Implementing AIP Protocol

```typescript
const createAIPSignature = (
  dataChunks: Buffer[],
  privateKey: PrivateKey
): string[] => {
  // 1. Concatenate all data chunks
  const combined = Buffer.concat(dataChunks)

  // 2. Hash the combined data
  const hash = Hash.sha256(combined)

  // 3. Sign the hash
  const signature = privateKey.sign(hash)

  // 4. Get signing address
  const address = privateKey.toAddress().toString()

  // 5. Return AIP chunks
  return [
    '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva', // AIP prefix
    'BITCOIN_ECDSA',                       // Algorithm
    address,                                // Signing address
    signature.toCompact().toString('base64') // Signature
  ]
}
```

### Complete Signed Transaction

```typescript
const writeSignedContent = async (
  content: string,
  metadata: MapData,
  signingKey: PrivateKey
) => {
  // 1. Prepare data chunks for signing
  const dataChunks: Buffer[] = []

  // B:// chunks
  const bChunks = createBProtocol({
    content,
    mediaType: 'text/plain',
    encoding: 'utf8'
  })

  bChunks.forEach(chunk => {
    dataChunks.push(Buffer.from(chunk, 'utf8'))
  })

  // Pipe separator
  dataChunks.push(Buffer.from('|', 'utf8'))

  // MAP chunks
  const mapChunks = createMapProtocol(metadata)

  mapChunks.forEach(chunk => {
    dataChunks.push(Buffer.from(chunk, 'utf8'))
  })

  // Pipe separator
  dataChunks.push(Buffer.from('|', 'utf8'))

  // 2. Create AIP signature
  const aipChunks = createAIPSignature(dataChunks, signingKey)

  // 3. Build complete script
  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  // Add all chunks
  const allChunks = [
    ...bChunks,
    '|',
    ...mapChunks,
    '|',
    ...aipChunks
  ]

  for (const chunk of allChunks) {
    script.writeBuffer(Buffer.from(chunk, 'utf8'))
  }

  // 4. Build and sign transaction
  const utxos = await fetchPaymentUtxos(paymentAddress)

  const tx = new Transaction()
    .from(utxos)
    .addOutput({ satoshis: 0, script })
    .change(paymentAddress)
    .sign(paymentKey)

  const txid = await broadcastTransaction(tx)
  return txid
}

// Usage
await writeSignedContent(
  'This content is cryptographically signed!',
  {
    app: '1sat-university',
    type: 'post',
    title: 'Signed BMAP Content',
    timestamp: Date.now().toString()
  },
  identityKey // Use separate identity key for signing
)
```

## Handling Binary Data

### Images and Files

```typescript
import { readFileSync } from 'fs'
import { lookup } from 'mime-types'

const uploadFile = async (filePath: string) => {
  // 1. Read file
  const fileData = readFileSync(filePath)
  const filename = filePath.split('/').pop()

  // 2. Detect MIME type
  const mediaType = lookup(filePath) || 'application/octet-stream'

  // 3. Create B:// protocol
  const bChunks = createBProtocol({
    content: fileData,
    mediaType,
    encoding: 'base64',
    filename
  })

  // 4. Add metadata
  const mapChunks = createMapProtocol({
    app: 'file-storage',
    type: 'file',
    filename: filename || 'unknown',
    size: fileData.length.toString(),
    timestamp: Date.now().toString()
  })

  // 5. Build script
  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  for (const chunk of bChunks) {
    script.writeBuffer(Buffer.from(chunk, 'utf8'))
  }

  script.writeBuffer(Buffer.from('|', 'utf8'))

  for (const chunk of mapChunks) {
    script.writeBuffer(Buffer.from(chunk, 'utf8'))
  }

  // 6. Build transaction
  const utxos = await fetchPaymentUtxos(paymentAddress)

  const tx = new Transaction()
    .from(utxos)
    .addOutput({ satoshis: 0, script })
    .change(paymentAddress)
    .sign(paymentKey)

  const txid = await broadcastTransaction(tx)

  console.log('File uploaded!')
  console.log('TXID:', txid)
  console.log('Size:', fileData.length, 'bytes')
  console.log('Cost:', calculateCost(fileData.length))

  return txid
}

const calculateCost = (bytes: number, feeRate = 0.5): string => {
  const sats = Math.ceil((bytes / 1000) * feeRate)
  const bsv = sats / 100000000
  const usd = bsv * 50 // Assuming $50/BSV
  return `${sats} sats (~$${usd.toFixed(4)})`
}
```

### Compressed Data

```typescript
import { gzipSync, gunzipSync } from 'zlib'

const uploadCompressed = async (text: string) => {
  // 1. Compress data
  const original = Buffer.from(text, 'utf8')
  const compressed = gzipSync(original)

  console.log('Original size:', original.length, 'bytes')
  console.log('Compressed size:', compressed.length, 'bytes')
  console.log('Savings:', ((1 - compressed.length / original.length) * 100).toFixed(1) + '%')

  // 2. Create B:// with gzip encoding
  const bChunks = createBProtocol({
    content: compressed,
    mediaType: 'text/plain',
    encoding: 'gzip'
  })

  // 3. Build transaction (same as before)
  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  for (const chunk of bChunks) {
    const buffer = chunk === bChunks[0] || chunk === bChunks[2] || chunk === bChunks[3]
      ? Buffer.from(chunk, 'utf8')
      : compressed // Use compressed buffer for content

    script.writeBuffer(buffer)
  }

  const utxos = await fetchPaymentUtxos(paymentAddress)

  const tx = new Transaction()
    .from(utxos)
    .addOutput({ satoshis: 0, script })
    .change(paymentAddress)
    .sign(paymentKey)

  return await broadcastTransaction(tx)
}
```

## BSocial Integration

### Creating Social Posts

```typescript
interface SocialPost {
  content: string
  title?: string
  tags?: string[]
  replyTo?: string // TXID of parent post
}

const createBSocialPost = async (post: SocialPost) => {
  const metadata: MapData = {
    app: 'bsocial',
    type: 'post',
    timestamp: Date.now().toString()
  }

  if (post.title) metadata.title = post.title
  if (post.tags) metadata.tags = post.tags.join(',')
  if (post.replyTo) {
    metadata.context = 'tx'
    metadata.tx = post.replyTo
  }

  return await writeSignedContent(post.content, metadata, identityKey)
}

// Create a post
await createBSocialPost({
  content: 'Building on Bitcoin SV is amazing!',
  title: 'My BSV Journey',
  tags: ['bsv', 'development', 'blockchain']
})

// Reply to a post
await createBSocialPost({
  content: 'Great post! Totally agree.',
  replyTo: 'abc123...' // TXID of original post
})
```

### Like Action

```typescript
const likeBSocialPost = async (postTxid: string) => {
  const metadata: MapData = {
    app: 'bsocial',
    type: 'like',
    context: 'tx',
    tx: postTxid,
    timestamp: Date.now().toString()
  }

  // Like doesn't need content, just metadata
  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  const mapChunks = createMapProtocol(metadata)

  for (const chunk of mapChunks) {
    script.writeBuffer(Buffer.from(chunk, 'utf8'))
  }

  // Add signature
  const dataChunks = mapChunks.map(c => Buffer.from(c, 'utf8'))
  dataChunks.push(Buffer.from('|', 'utf8'))

  const aipChunks = createAIPSignature(dataChunks, identityKey)

  script.writeBuffer(Buffer.from('|', 'utf8'))

  for (const chunk of aipChunks) {
    script.writeBuffer(Buffer.from(chunk, 'utf8'))
  }

  const utxos = await fetchPaymentUtxos(paymentAddress)

  const tx = new Transaction()
    .from(utxos)
    .addOutput({ satoshis: 0, script })
    .change(paymentAddress)
    .sign(paymentKey)

  return await broadcastTransaction(tx)
}
```

## Helper Utilities

### UTXO Fetcher

```typescript
import type { UTXO } from '@bsv/sdk'

const fetchPaymentUtxos = async (address: string): Promise<UTXO[]> => {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/address/${address}/unspent`
  )

  const utxos = await response.json()

  return utxos.map((utxo: any) => ({
    txid: utxo.tx_hash,
    vout: utxo.tx_pos,
    satoshis: utxo.value,
    script: new P2PKH().lock(address).toHex()
  }))
}
```

### Transaction Broadcaster

```typescript
const broadcastTransaction = async (tx: Transaction): Promise<string> => {
  const rawTx = tx.toHex()

  const response = await fetch(
    'https://api.whatsonchain.com/v1/bsv/main/tx/raw',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txhex: rawTx })
    }
  )

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Broadcast failed: ${error}`)
  }

  const txid = await response.text()
  return txid.replace(/"/g, '')
}
```

### BMAP Transaction Builder (Complete)

```typescript
interface BmapOptions {
  content?: {
    data: string | Buffer
    mediaType: string
    encoding?: 'utf8' | 'base64' | 'gzip'
    filename?: string
  }
  metadata: MapData
  sign?: boolean
  signingKey?: PrivateKey
}

class BmapBuilder {
  private script: Script

  constructor() {
    this.script = new Script()
    this.script.writeOpCode(Script.OpCode.OP_FALSE)
    this.script.writeOpCode(Script.OpCode.OP_RETURN)
  }

  addBProtocol(options: BmapOptions['content']) {
    if (!options) return this

    const chunks = createBProtocol(options)
    chunks.forEach(chunk => {
      this.script.writeBuffer(Buffer.from(chunk, 'utf8'))
    })

    return this
  }

  addSeparator() {
    this.script.writeBuffer(Buffer.from('|', 'utf8'))
    return this
  }

  addMapProtocol(metadata: MapData) {
    const chunks = createMapProtocol(metadata)
    chunks.forEach(chunk => {
      this.script.writeBuffer(Buffer.from(chunk, 'utf8'))
    })

    return this
  }

  addAIPSignature(dataChunks: Buffer[], privateKey: PrivateKey) {
    const chunks = createAIPSignature(dataChunks, privateKey)
    chunks.forEach(chunk => {
      this.script.writeBuffer(Buffer.from(chunk, 'utf8'))
    })

    return this
  }

  build() {
    return this.script
  }

  static async createTransaction(options: BmapOptions) {
    const builder = new BmapBuilder()
    const dataChunks: Buffer[] = []

    // Add B:// if provided
    if (options.content) {
      builder.addBProtocol(options.content)
      const bChunks = createBProtocol(options.content)
      bChunks.forEach(c => dataChunks.push(Buffer.from(c, 'utf8')))
      builder.addSeparator()
      dataChunks.push(Buffer.from('|', 'utf8'))
    }

    // Add MAP
    builder.addMapProtocol(options.metadata)
    const mapChunks = createMapProtocol(options.metadata)
    mapChunks.forEach(c => dataChunks.push(Buffer.from(c, 'utf8')))

    // Add AIP if requested
    if (options.sign && options.signingKey) {
      builder.addSeparator()
      dataChunks.push(Buffer.from('|', 'utf8'))
      builder.addAIPSignature(dataChunks, options.signingKey)
    }

    return builder.build()
  }
}

// Usage
const script = await BmapBuilder.createTransaction({
  content: {
    data: 'Hello, BMAP!',
    mediaType: 'text/plain',
    encoding: 'utf8'
  },
  metadata: {
    app: '1sat-university',
    type: 'note',
    title: 'Test Note',
    timestamp: Date.now().toString()
  },
  sign: true,
  signingKey: identityKey
})
```

## Error Handling

### Robust Transaction Building

```typescript
const safeBuildTransaction = async (
  content: string,
  metadata: MapData
): Promise<string> => {
  try {
    // Validate inputs
    if (!content || content.length === 0) {
      throw new Error('Content cannot be empty')
    }

    if (!metadata.app || !metadata.type) {
      throw new Error('Metadata must include app and type')
    }

    // Fetch UTXOs
    const utxos = await fetchPaymentUtxos(paymentAddress)

    if (utxos.length === 0) {
      throw new Error('No UTXOs available. Fund your wallet first.')
    }

    // Calculate total available
    const totalSats = utxos.reduce((sum, utxo) => sum + utxo.satoshis, 0)
    console.log('Available balance:', totalSats, 'satoshis')

    // Build script
    const script = await BmapBuilder.createTransaction({
      content: {
        data: content,
        mediaType: 'text/plain',
        encoding: 'utf8'
      },
      metadata,
      sign: true,
      signingKey: identityKey
    })

    // Build transaction
    const tx = new Transaction()
      .from(utxos)
      .addOutput({ satoshis: 0, script })
      .change(paymentAddress)
      .sign(paymentKey)

    console.log('Transaction size:', tx.toHex().length / 2, 'bytes')

    // Broadcast
    const txid = await broadcastTransaction(tx)

    console.log('Success! TXID:', txid)
    return txid

  } catch (error) {
    console.error('Transaction failed:', error.message)
    throw error
  }
}
```

## Hands-On Exercise

### Build a Note-Taking CLI

Create a command-line tool for on-chain notes:

```typescript
import { Command } from 'commander'

const program = new Command()

program
  .name('bmap-notes')
  .description('On-chain note-taking with BMAP')
  .version('1.0.0')

program
  .command('write')
  .description('Write a note to the blockchain')
  .argument('<content>', 'Note content')
  .option('-t, --title <title>', 'Note title')
  .option('--tags <tags>', 'Comma-separated tags')
  .action(async (content, options) => {
    const txid = await writeSignedContent(content, {
      app: 'bmap-notes',
      type: 'note',
      title: options.title || 'Untitled',
      tags: options.tags || '',
      timestamp: Date.now().toString()
    }, identityKey)

    console.log('Note saved to blockchain!')
    console.log('TXID:', txid)
  })

program.parse()
```

Usage:
```bash
bun run notes.ts write "My first on-chain note" --title "Hello BMAP" --tags "test,bmap"
```

### Challenge Tasks

1. **File uploader**: Build a CLI to upload any file to Bitcoin
2. **Social feed**: Create posts, replies, and likes
3. **Metadata validator**: Verify BMAP transaction structure
4. **Cost estimator**: Calculate upload costs before broadcasting

## Key Takeaways

1. **B:// stores content**, MAP stores metadata, AIP provides signatures
2. **Pipe separators** divide protocols in one output
3. **Signatures must be last** - they sign all previous data
4. **Compression saves costs** for large text content
5. **Separate keys** for payments and identity

## Check Your Understanding

1. What's the correct order for B, MAP, and AIP protocols?
2. How do you calculate the cost of storing data on-chain?
3. Why should you use a separate identity key for AIP signatures?
4. What encoding should you use for binary image data?
5. How do you create a reply in BSocial?

## What's Next?

In the next lesson, we'll learn how to query and retrieve BMAP data using indexers and APIs.

[→ Continue to Lesson 5.4: Querying BMAP Data](./lesson-04-querying-data.md)

---

## Additional Resources

- [@bsv/sdk Documentation](https://docs.bsvblockchain.org/)
- [WhatsOnChain API](https://developers.whatsonchain.com/)
- [BMAP Examples](https://github.com/rohenaz/bmap)
- [BSocial Protocol](https://bsocial.app/)

---

💡 **Pro Tip**: Always test with small amounts first. Start with simple text, then move to larger files once you're confident in your implementation.
