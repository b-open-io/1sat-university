# Lesson 5.4: Querying BMAP Data

## Introduction

Writing data to Bitcoin is only half the story. To build useful applications, you need to query, search, and retrieve on-chain data efficiently. This lesson covers indexers, APIs, real-time streaming, and building your own data layer for BMAP applications.

## Learning Objectives

- Querying BMAP transactions from public indexers
- Using WhatsOnChain API for transaction lookups
- Implementing real-time data streaming with JungleBus
- Building custom indexers for specific protocols
- Optimizing queries for performance
- Caching and storing frequently accessed data

## Understanding Indexers

### What is an Indexer?

An indexer is a service that:
1. Monitors the blockchain for new transactions
2. Parses transaction data (OP_RETURN, scripts, etc.)
3. Stores structured data in a queryable database
4. Provides APIs for searching and filtering

### Why Use Indexers?

**Without indexers**, you would need to:
- Download the entire blockchain
- Parse every transaction manually
- Build your own database
- Handle blockchain reorganizations

**With indexers**, you get:
- Fast queries by protocol, address, or metadata
- Real-time updates via subscriptions
- Pre-parsed data in JSON format
- Reduced infrastructure costs

## Public Indexers and APIs

### 1. WhatsOnChain API

WhatsOnChain provides basic transaction and address queries.

**Get Transaction by TXID:**

```typescript
const getTransaction = async (txid: string) => {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/tx/${txid}`
  )

  if (!response.ok) {
    throw new Error('Transaction not found')
  }

  return await response.json()
}

// Usage
const tx = await getTransaction('abc123...')
console.log('Transaction:', tx)
```

**Get Transaction Hex:**

```typescript
const getTransactionHex = async (txid: string): Promise<string> => {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/tx/${txid}/hex`
  )

  return await response.text()
}
```

**Get Address History:**

```typescript
interface TxHistory {
  tx_hash: string
  height: number
  time: number
}

const getAddressHistory = async (address: string): Promise<TxHistory[]> => {
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/address/${address}/history`
  )

  return await response.json()
}

// Usage
const history = await getAddressHistory('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')
console.log('Transaction history:', history)
```

### 2. JungleBus - Real-time Streaming

JungleBus streams blockchain transactions in real-time.

**Installation:**

```bash
bun add @gorillapool/js-junglebus
```

**Subscribe to All Transactions:**

```typescript
import { JungleBusClient } from '@gorillapool/js-junglebus'

const client = new JungleBusClient('https://junglebus.gorillapool.io')

// Subscribe to all transactions
const subscription = await client.Subscribe(
  'subscription-id',
  0, // Start from block 0 (or specify block height)
  async (tx) => {
    console.log('New transaction:', tx.id)

    // Parse OP_RETURN data
    for (const output of tx.vout) {
      if (output.scriptPubKey.hex.startsWith('006a')) {
        console.log('Found OP_RETURN output:', output)
      }
    }
  },
  (error) => {
    console.error('Subscription error:', error)
  }
)
```

**Filter by Protocol Prefix:**

```typescript
const subscribeToBMAP = async () => {
  const client = new JungleBusClient('https://junglebus.gorillapool.io')

  await client.Subscribe(
    'bmap-subscription',
    0,
    async (tx) => {
      // Check for BMAP protocols in outputs
      for (const output of tx.vout) {
        const script = output.scriptPubKey.hex

        // Check for B:// prefix (19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut)
        if (script.includes('19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut')) {
          console.log('Found B:// transaction:', tx.id)
          await processBProtocol(tx)
        }

        // Check for MAP prefix (1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5)
        if (script.includes('1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5')) {
          console.log('Found MAP transaction:', tx.id)
          await processMapProtocol(tx)
        }
      }
    },
    (error) => console.error('Error:', error)
  )
}
```

### 3. Sigma Identity API

For BSocial and identity data, use the Sigma Identity API.

**Search Posts:**

```typescript
const searchPosts = async (query: string, limit = 20, offset = 0) => {
  const response = await fetch(
    `https://api.sigmaidentity.com/api/v1/post/search?q=${encodeURIComponent(query)}&limit=${limit}&offset=${offset}`
  )

  const data = await response.json()

  if (data.status === 'OK') {
    return data.result
  }

  throw new Error(data.message)
}

// Usage
const posts = await searchPosts('bitcoin')
console.log('Found posts:', posts)
```

**Get Profile:**

```typescript
const getProfile = async (bapId: string) => {
  const response = await fetch(
    `https://api.sigmaidentity.com/api/v1/profile/${bapId}`
  )

  const data = await response.json()

  if (data.status === 'OK') {
    return data.result
  }

  throw new Error('Profile not found')
}
```

**Real-time Subscription:**

```typescript
const subscribeToBSocial = () => {
  const eventSource = new EventSource(
    'https://api.sigmaidentity.com/api/v1/subscribe/tm_bsocial'
  )

  eventSource.onmessage = (event) => {
    const data = JSON.parse(event.data)
    console.log('New BSocial activity:', data)

    // Handle different activity types
    if (data.type === 'post') {
      console.log('New post:', data.content)
    } else if (data.type === 'like') {
      console.log('Like on:', data.tx)
    }
  }

  eventSource.onerror = (error) => {
    console.error('EventSource error:', error)
  }

  return eventSource
}

// Usage
const subscription = subscribeToBSocial()

// Later: cleanup
// subscription.close()
```

**Autocomplete Search:**

```typescript
const autocomplete = async (query: string) => {
  const response = await fetch(
    `https://api.sigmaidentity.com/api/v1/autofill?q=${encodeURIComponent(query)}`
  )

  const data = await response.json()

  if (data.status === 'OK') {
    return {
      identities: data.result.identities || [],
      posts: data.result.posts || []
    }
  }

  return { identities: [], posts: [] }
}
```

## Parsing Raw Transaction Data

### Decoding OP_RETURN from Hex

```typescript
import { Transaction, Script } from '@bsv/sdk'

const parseOpReturnFromHex = (txHex: string) => {
  const tx = Transaction.fromHex(txHex)
  const results = []

  for (const output of tx.outputs) {
    const script = output.script

    if (!script) continue

    const chunks = script.chunks

    // Check for OP_FALSE OP_RETURN
    if (chunks.length < 2) continue
    if (chunks[0].opCodeNum !== Script.OpCode.OP_FALSE) continue
    if (chunks[1].opCodeNum !== Script.OpCode.OP_RETURN) continue

    // Parse data chunks
    const dataChunks = chunks.slice(2).map(chunk => {
      if (!chunk.buf) return null

      return {
        hex: chunk.buf.toString('hex'),
        utf8: chunk.buf.toString('utf8'),
        buffer: chunk.buf
      }
    }).filter(Boolean)

    results.push(dataChunks)
  }

  return results
}

// Usage
const txHex = await getTransactionHex('txid')
const opReturnData = parseOpReturnFromHex(txHex)
console.log('OP_RETURN data:', opReturnData)
```

### Parsing BMAP Protocols

```typescript
interface ParsedBMAP {
  B?: {
    content: Buffer
    mediaType: string
    encoding?: string
    filename?: string
  }
  MAP?: Record<string, string>
  AIP?: {
    algorithm: string
    address: string
    signature: string
  }
}

const parseBMAPFromTxid = async (txid: string): Promise<ParsedBMAP[]> => {
  // 1. Fetch transaction hex
  const txHex = await getTransactionHex(txid)

  // 2. Parse to Transaction object
  const tx = Transaction.fromHex(txHex)

  const results: ParsedBMAP[] = []

  // 3. Find OP_RETURN outputs
  for (const output of tx.outputs) {
    const script = output.script
    if (!script) continue

    const chunks = script.chunks

    if (chunks.length < 2) continue
    if (chunks[0].opCodeNum !== Script.OpCode.OP_FALSE) continue
    if (chunks[1].opCodeNum !== Script.OpCode.OP_RETURN) continue

    // 4. Split by pipe separators
    const dataChunks = chunks.slice(2)
    const protocols: Buffer[][] = []
    let current: Buffer[] = []

    for (const chunk of dataChunks) {
      if (chunk.buf && chunk.buf.toString('utf8') === '|') {
        if (current.length > 0) {
          protocols.push(current)
          current = []
        }
      } else if (chunk.buf) {
        current.push(chunk.buf)
      }
    }
    if (current.length > 0) {
      protocols.push(current)
    }

    // 5. Parse each protocol
    const bmapData: ParsedBMAP = {}

    for (const protocol of protocols) {
      const prefix = protocol[0]?.toString('utf8')

      // B:// Protocol
      if (prefix === '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut') {
        bmapData.B = {
          content: protocol[1],
          mediaType: protocol[2]?.toString('utf8') || '',
          encoding: protocol[3]?.toString('utf8'),
          filename: protocol[4]?.toString('utf8')
        }
      }

      // MAP Protocol
      if (prefix === '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5') {
        bmapData.MAP = {}
        for (let i = 2; i < protocol.length; i += 2) {
          const key = protocol[i]?.toString('utf8')
          const value = protocol[i + 1]?.toString('utf8')
          if (key && value) {
            bmapData.MAP[key] = value
          }
        }
      }

      // AIP Protocol
      if (prefix === '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva') {
        bmapData.AIP = {
          algorithm: protocol[1]?.toString('utf8') || '',
          address: protocol[2]?.toString('utf8') || '',
          signature: protocol[3]?.toString('base64') || ''
        }
      }
    }

    results.push(bmapData)
  }

  return results
}

// Usage
const bmapData = await parseBMAPFromTxid('abc123...')
console.log('BMAP data:', bmapData)

if (bmapData[0]?.B) {
  console.log('Content:', bmapData[0].B.content.toString('utf8'))
}

if (bmapData[0]?.MAP) {
  console.log('Metadata:', bmapData[0].MAP)
}
```

## Building a Custom Indexer

### Basic Indexer Architecture

```typescript
import { JungleBusClient } from '@gorillapool/js-junglebus'
import { createClient } from '@libsql/client'

interface IndexedPost {
  txid: string
  content: string
  title?: string
  tags?: string
  timestamp: number
  author?: string
  block_height: number
}

class BmapIndexer {
  private db
  private junglebus: JungleBusClient

  constructor(dbUrl: string) {
    // Initialize database
    this.db = createClient({
      url: dbUrl
    })

    this.junglebus = new JungleBusClient('https://junglebus.gorillapool.io')

    this.initDatabase()
  }

  private async initDatabase() {
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS posts (
        txid TEXT PRIMARY KEY,
        content TEXT NOT NULL,
        title TEXT,
        tags TEXT,
        timestamp INTEGER,
        author TEXT,
        block_height INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)

    await this.db.execute(`
      CREATE INDEX IF NOT EXISTS idx_timestamp ON posts(timestamp)
    `)

    await this.db.execute(`
      CREATE INDEX IF NOT EXISTS idx_author ON posts(author)
    `)

    await this.db.execute(`
      CREATE INDEX IF NOT EXISTS idx_tags ON posts(tags)
    `)
  }

  async start(fromBlock = 0) {
    console.log('Starting indexer from block:', fromBlock)

    await this.junglebus.Subscribe(
      'bmap-indexer',
      fromBlock,
      async (tx) => {
        await this.processTx(tx)
      },
      (error) => {
        console.error('JungleBus error:', error)
      }
    )
  }

  private async processTx(tx: any) {
    try {
      // Parse transaction for BMAP data
      const txHex = tx.transaction || tx.hex
      if (!txHex) return

      const bmapData = await this.parseBMAP(txHex)

      for (const data of bmapData) {
        // Only index posts
        if (data.MAP?.type === 'post' && data.B) {
          await this.indexPost({
            txid: tx.id,
            content: data.B.content.toString('utf8'),
            title: data.MAP.title,
            tags: data.MAP.tags,
            timestamp: data.MAP.timestamp ? parseInt(data.MAP.timestamp) : Date.now(),
            author: data.AIP?.address,
            block_height: tx.block_height || 0
          })

          console.log('Indexed post:', tx.id)
        }
      }
    } catch (error) {
      console.error('Error processing tx:', tx.id, error)
    }
  }

  private async indexPost(post: IndexedPost) {
    await this.db.execute({
      sql: `
        INSERT OR REPLACE INTO posts
        (txid, content, title, tags, timestamp, author, block_height)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
        post.txid,
        post.content,
        post.title || null,
        post.tags || null,
        post.timestamp,
        post.author || null,
        post.block_height
      ]
    })
  }

  async searchPosts(query: string, limit = 20): Promise<IndexedPost[]> {
    const result = await this.db.execute({
      sql: `
        SELECT * FROM posts
        WHERE content LIKE ? OR title LIKE ? OR tags LIKE ?
        ORDER BY timestamp DESC
        LIMIT ?
      `,
      args: [`%${query}%`, `%${query}%`, `%${query}%`, limit]
    })

    return result.rows as IndexedPost[]
  }

  async getPostsByAuthor(author: string, limit = 20): Promise<IndexedPost[]> {
    const result = await this.db.execute({
      sql: `
        SELECT * FROM posts
        WHERE author = ?
        ORDER BY timestamp DESC
        LIMIT ?
      `,
      args: [author, limit]
    })

    return result.rows as IndexedPost[]
  }

  async getPostsByTag(tag: string, limit = 20): Promise<IndexedPost[]> {
    const result = await this.db.execute({
      sql: `
        SELECT * FROM posts
        WHERE tags LIKE ?
        ORDER BY timestamp DESC
        LIMIT ?
      `,
      args: [`%${tag}%`, limit]
    })

    return result.rows as IndexedPost[]
  }

  private async parseBMAP(txHex: string): Promise<ParsedBMAP[]> {
    // Reuse parsing logic from earlier
    return parseOpReturnFromHex(txHex)
  }
}

// Usage
const indexer = new BmapIndexer('file:bmap.db')
await indexer.start(850000) // Start from recent block

// Query the indexer
const posts = await indexer.searchPosts('bitcoin')
console.log('Found posts:', posts)
```

## Optimizing Queries

### Caching Strategies

```typescript
class CachedBMAPClient {
  private cache = new Map<string, { data: any; timestamp: number }>()
  private cacheTTL = 5 * 60 * 1000 // 5 minutes

  async getTransaction(txid: string, useCache = true): Promise<ParsedBMAP[]> {
    // Check cache
    if (useCache) {
      const cached = this.cache.get(txid)
      if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
        console.log('Cache hit for:', txid)
        return cached.data
      }
    }

    // Fetch and parse
    const data = await parseBMAPFromTxid(txid)

    // Store in cache
    this.cache.set(txid, {
      data,
      timestamp: Date.now()
    })

    return data
  }

  clearCache() {
    this.cache.clear()
  }

  clearOldEntries() {
    const now = Date.now()
    for (const [txid, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.cacheTTL) {
        this.cache.delete(txid)
      }
    }
  }
}
```

### Batch Queries

```typescript
const batchFetchTransactions = async (txids: string[]): Promise<Map<string, ParsedBMAP[]>> => {
  const results = new Map<string, ParsedBMAP[]>()

  // Fetch in parallel
  const promises = txids.map(async (txid) => {
    try {
      const data = await parseBMAPFromTxid(txid)
      results.set(txid, data)
    } catch (error) {
      console.error('Failed to fetch:', txid, error)
    }
  })

  await Promise.all(promises)

  return results
}

// Usage
const txids = ['abc123...', 'def456...', 'ghi789...']
const batchResults = await batchFetchTransactions(txids)

for (const [txid, data] of batchResults) {
  console.log('Transaction:', txid, 'Data:', data)
}
```

## Building a Query API

### REST API with Hono

```typescript
import { Hono } from 'hono'
import { cors } from 'hono/cors'

const app = new Hono()

app.use('/*', cors())

// Get transaction by TXID
app.get('/tx/:txid', async (c) => {
  const txid = c.req.param('txid')

  try {
    const data = await parseBMAPFromTxid(txid)
    return c.json({ success: true, data })
  } catch (error) {
    return c.json({ success: false, error: error.message }, 404)
  }
})

// Search posts
app.get('/search', async (c) => {
  const query = c.req.query('q')
  const limit = parseInt(c.req.query('limit') || '20')

  if (!query) {
    return c.json({ success: false, error: 'Query required' }, 400)
  }

  const posts = await indexer.searchPosts(query, limit)
  return c.json({ success: true, data: posts })
})

// Get posts by author
app.get('/author/:address', async (c) => {
  const address = c.req.param('address')
  const limit = parseInt(c.req.query('limit') || '20')

  const posts = await indexer.getPostsByAuthor(address, limit)
  return c.json({ success: true, data: posts })
})

// Get posts by tag
app.get('/tag/:tag', async (c) => {
  const tag = c.req.param('tag')
  const limit = parseInt(c.req.query('limit') || '20')

  const posts = await indexer.getPostsByTag(tag, limit)
  return c.json({ success: true, data: posts })
})

export default app
```

## Hands-On Exercise

### Build a BMAP Explorer

Create a web app to explore BMAP transactions:

```typescript
// Frontend query example
const fetchPost = async (txid: string) => {
  const response = await fetch(`https://your-api.com/tx/${txid}`)
  const result = await response.json()

  if (result.success) {
    const bmap = result.data[0]

    return {
      content: bmap.B?.content.toString('utf8'),
      metadata: bmap.MAP,
      author: bmap.AIP?.address,
      txid
    }
  }

  throw new Error('Transaction not found')
}

const searchPosts = async (query: string) => {
  const response = await fetch(
    `https://your-api.com/search?q=${encodeURIComponent(query)}`
  )

  const result = await response.json()

  return result.data
}
```

### Challenge Tasks

1. **Live feed**: Build a real-time post feed using JungleBus
2. **Full-text search**: Implement advanced search with ranking
3. **Analytics**: Track post trends, popular tags, active users
4. **Pagination**: Add efficient pagination for large result sets

## Key Takeaways

1. **Indexers parse and store blockchain data** for fast queries
2. **JungleBus enables real-time streaming** of new transactions
3. **WhatsOnChain provides basic queries** for any transaction
4. **Sigma Identity API** is best for BSocial data
5. **Custom indexers** give full control over data structure

## Check Your Understanding

1. What's the difference between an indexer and querying raw blockchain data?
2. How do you subscribe to real-time transactions with JungleBus?
3. What API would you use to search BSocial posts?
4. Why is caching important for query performance?
5. How do you parse BMAP protocols from transaction hex?

## What's Next?

In the final lesson, we'll explore real-world BMAP applications and best practices for building production systems.

[→ Continue to Lesson 5.5: Building BMAP Applications](./lesson-05-bmap-applications.md)

---

## Additional Resources

- [JungleBus Documentation](https://junglebus.gorillapool.io/)
- [WhatsOnChain API Docs](https://developers.whatsonchain.com/)
- [Sigma Identity API](https://api.sigmaidentity.com/)
- [Planaria Framework](https://planaria.network/)

---

💡 **Pro Tip**: Start with public indexers, then build custom ones only when you need specific features or control. Don't reinvent the wheel unnecessarily!
