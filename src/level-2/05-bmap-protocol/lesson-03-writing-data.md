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
bun add @bsv/sdk @1sat/templates @1sat/actions
```

### Basic Transaction Setup

```typescript
import {
  Transaction,
  PrivateKey,
  P2PKH,
  Script,
  OP,
  LockingScript,
  SatoshisPerKilobyte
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
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)

  for (const chunk of bData) {
    script.writeBin(Buffer.from(chunk, 'utf8'))
  }

  // 3. Get UTXOs (you need a function to fetch these)
  const utxos = await fetchPaymentUtxos(paymentAddress)

  // 4. Build and sign transaction
  const tx = await buildAndSignDataTransaction(utxos, script, paymentKey)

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
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)

  // 1. Add B:// protocol
  const bChunks = createBProtocol({
    content,
    mediaType: 'text/plain',
    encoding: 'utf8'
  })

  for (const chunk of bChunks) {
    script.writeBin(Buffer.from(chunk, 'utf8'))
  }

  // 2. Add pipe separator
  script.writeBin(Buffer.from('|', 'utf8'))

  // 3. Add MAP protocol
  const mapChunks = createMapProtocol(metadata)

  for (const chunk of mapChunks) {
    script.writeBin(Buffer.from(chunk, 'utf8'))
  }

  // 4. Build transaction
  const utxos = await fetchPaymentUtxos(paymentAddress)

  const tx = await buildAndSignDataTransaction(utxos, script, paymentKey)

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
import { AIP, AIP_PREFIX, PrivateKeySigner } from '@1sat/templates'

const createAIPSignature = async (
  dataChunks: readonly Uint8Array[],
  privateKey: PrivateKey
): Promise<AIP> => {
  const message = dataChunks.flatMap(chunk => Array.from(chunk))
  return AIP.sign(message, new PrivateKeySigner(privateKey))
}

const aip = await createAIPSignature(dataChunks, identityKey)
const wireFields = [
  AIP_PREFIX,
  aip.data.algorithm,
  aip.data.address,
  aip.data.signature,
  ...(aip.data.fieldIndexes ?? []).map(String)
]
```

### Complete Signed Transaction

```typescript
import { createSocialPost, type OneSatContext } from '@1sat/actions'

declare const ctx: OneSatContext

const result = await createSocialPost.execute(ctx, {
  app: '1sat-university',
  content: 'This content is cryptographically signed!',
  contentType: 'text/plain',
  tags: ['bmap', 'signed']
})

if (result.error) throw new Error(result.error)
console.log(result.txid)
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
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)

  for (const chunk of bChunks) {
    script.writeBin(Buffer.from(chunk, 'utf8'))
  }

  script.writeBin(Buffer.from('|', 'utf8'))

  for (const chunk of mapChunks) {
    script.writeBin(Buffer.from(chunk, 'utf8'))
  }

  // 6. Build transaction
  const utxos = await fetchPaymentUtxos(paymentAddress)

  const tx = await buildAndSignDataTransaction(utxos, script, paymentKey)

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
  script.writeOpCode(OP.OP_FALSE)
  script.writeOpCode(OP.OP_RETURN)

  for (const chunk of bChunks) {
    const buffer = chunk === bChunks[0] || chunk === bChunks[2] || chunk === bChunks[3]
      ? Buffer.from(chunk, 'utf8')
      : compressed // Use compressed buffer for content

    script.writeBin(buffer)
  }

  const utxos = await fetchPaymentUtxos(paymentAddress)

  const tx = await buildAndSignDataTransaction(utxos, script, paymentKey)

  return await broadcastTransaction(tx)
}
```

## BSocial Integration

### Creating Social Posts

```typescript
const post = await createSocialPost.execute(ctx, {
  app: '1sat-university',
  content: 'Building on Bitcoin SV is amazing!',
  contentType: 'text/plain',
  tags: ['bsv', 'development', 'blockchain']
})

if (post.error) throw new Error(post.error)
```

### Like Action

```typescript
import {
  BSocial,
  BSocialActionType,
  PrivateKeySigner
} from '@1sat/templates'

const likeScript = await BSocial.createLike({
  app: 'bsocial',
  type: BSocialActionType.LIKE,
  txid: postTxid
}, new PrivateKeySigner(identityKey))
```

`likeScript` still needs wallet funding and broadcast. The current action package
publishes posts directly; it does not yet expose a like action.

## Helper Utilities

### UTXO Fetcher

```typescript
interface SpendableUtxo {
  sourceTransaction: Transaction
  sourceOutputIndex: number
  satoshis: number
}

const fetchPaymentUtxos = async (address: string): Promise<SpendableUtxo[]> => {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/address/${address}/unspent`
  )

  const utxos = await response.json()

  return Promise.all(utxos.map(async (utxo: any) => {
    const hexResponse = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/tx/${utxo.tx_hash}/hex`
    )
    if (!hexResponse.ok) throw new Error('Failed to fetch source transaction')

    return {
      sourceTransaction: Transaction.fromHex(await hexResponse.text()),
      sourceOutputIndex: utxo.tx_pos,
      satoshis: utxo.value
    }
  }))
}

const buildAndSignDataTransaction = async (
  utxos: SpendableUtxo[],
  lockingScript: LockingScript,
  privateKey: PrivateKey
): Promise<Transaction> => {
  const tx = new Transaction()
  const p2pkh = new P2PKH()

  for (const utxo of utxos) {
    tx.addInput({
      sourceTransaction: utxo.sourceTransaction,
      sourceOutputIndex: utxo.sourceOutputIndex,
      unlockingScriptTemplate: p2pkh.unlock(privateKey)
    })
  }

  tx.addOutput({ satoshis: 0, lockingScript })
  tx.addP2PKHOutput(privateKey.toAddress()) // change
  await tx.fee(new SatoshisPerKilobyte(100))
  await tx.sign()
  return tx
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
import {
  BSocial,
  BSocialActionType,
  PrivateKeySigner
} from '@1sat/templates'

const script = await BSocial.createPost({
  app: 'bsocial',
  type: BSocialActionType.POST,
  content: 'Hello, BMAP!',
  mediaType: 'text/plain',
  encoding: 'utf-8'
}, ['bmap'], new PrivateKeySigner(identityKey))
```

## Error Handling

### Robust Transaction Building

```typescript
const safeBuildTransaction = async (
  content: string,
  metadata: MapData
): Promise<string> => {
  try {
    if (!content || content.length === 0) {
      throw new Error('Content cannot be empty')
    }

    if (!metadata.app || !metadata.type) {
      throw new Error('Metadata must include app and type')
    }

    const result = await createSocialPost.execute(ctx, {
      app: metadata.app,
      content,
      contentType: 'text/plain'
    })

    if (result.error) throw new Error(result.error)
    if (!result.txid) throw new Error('No transaction ID returned')
    return result.txid

  } catch (error) {
    console.error(
      'Transaction failed:',
      error instanceof Error ? error.message : error
    )
    throw error
  }
}
```

## Hands-On Exercise

### Build a Note-Taking CLI

Use the maintained CLI as the note-writing command:

```bash
1sat social post \
  --content "My first on-chain note" \
  --app bmap-notes \
  --tags test,bmap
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

 **Pro Tip**: Always test with small amounts first. Start with simple text, then move to larger files once you're confident in your implementation.
