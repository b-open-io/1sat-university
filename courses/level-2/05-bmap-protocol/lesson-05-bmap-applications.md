# Lesson 5.5: Building BMAP Applications

## Introduction

You've learned the theory and mechanics of BMAP. Now it's time to build real applications. This lesson explores production-ready architectures, real-world use cases, best practices, and patterns for building scalable BMAP-powered applications on BSV.

## Learning Objectives

- Designing complete BMAP application architectures
- Real-world BMAP use cases and patterns
- Implementing production-ready data storage strategies
- Handling edge cases and error scenarios
- Optimizing for cost, performance, and user experience
- Building applications that scale with blockchain growth

## Application Architecture Patterns

### Pattern 1: Social Media Platform

**Architecture:**
```
┌─────────────┐
│  Frontend   │ (Next.js, React)
│  (Web/PWA)  │
└──────┬──────┘
       │
       ├──── Read Path ────┐
       │                    │
       │              ┌─────▼─────┐
       │              │  Indexer  │
       │              │  API      │
       │              └─────┬─────┘
       │                    │
       │              ┌─────▼─────┐
       │              │ Database  │
       │              │ (Postgres)│
       │              └───────────┘
       │
       └──── Write Path ───┐
                           │
                     ┌─────▼─────┐
                     │  Wallet   │
                     │  Service  │
                     └─────┬─────┘
                           │
                     ┌─────▼─────┐
                     │    BSV    │
                     │ Blockchain│
                     └───────────┘
```

**Architecture pseudocode (non-runnable):** The omitted helpers must supply source
transactions and input unlocking templates before calling the SDK's `fee()` and
`sign()` methods.

```typescript
// types.ts
interface Post {
  txid: string
  content: string
  title?: string
  tags: string[]
  author: string
  timestamp: number
  likes: number
  replies: number
}

interface SocialApp {
  createPost(content: string, metadata: PostMetadata): Promise<string>
  likePost(txid: string): Promise<string>
  replyToPost(txid: string, content: string): Promise<string>
  followUser(address: string): Promise<string>
  getFeed(limit?: number): Promise<Post[]>
  getUserPosts(address: string): Promise<Post[]>
}

// social-app.ts
import { PrivateKey, Transaction } from '@bsv/sdk'

class BSocialApp implements SocialApp {
  private paymentKey: PrivateKey
  private identityKey: PrivateKey
  private indexerUrl: string

  constructor(
    paymentWif: string,
    identityWif: string,
    indexerUrl = 'https://api.sigmaidentity.com'
  ) {
    this.paymentKey = PrivateKey.fromWif(paymentWif)
    this.identityKey = PrivateKey.fromWif(identityWif)
    this.indexerUrl = indexerUrl
  }

  async createPost(content: string, metadata: PostMetadata): Promise<string> {
    // Build BMAP transaction
    const script = await this.buildBMAPScript({
      content: {
        data: content,
        mediaType: 'text/plain',
        encoding: 'utf8'
      },
      metadata: {
        app: 'bsocial',
        type: 'post',
        title: metadata.title || '',
        tags: metadata.tags.join(','),
        timestamp: Date.now().toString()
      },
      sign: true,
      signingKey: this.identityKey
    })

    // Create and broadcast transaction
    const txid = await this.broadcastBMAPTx(script)

    console.log('Post created:', txid)
    return txid
  }

  async likePost(txid: string): Promise<string> {
    const script = await this.buildBMAPScript({
      metadata: {
        app: 'bsocial',
        type: 'like',
        context: 'tx',
        tx: txid,
        timestamp: Date.now().toString()
      },
      sign: true,
      signingKey: this.identityKey
    })

    return await this.broadcastBMAPTx(script)
  }

  async replyToPost(txid: string, content: string): Promise<string> {
    const script = await this.buildBMAPScript({
      content: {
        data: content,
        mediaType: 'text/plain',
        encoding: 'utf8'
      },
      metadata: {
        app: 'bsocial',
        type: 'post',
        context: 'tx',
        tx: txid,
        timestamp: Date.now().toString()
      },
      sign: true,
      signingKey: this.identityKey
    })

    return await this.broadcastBMAPTx(script)
  }

  async followUser(address: string): Promise<string> {
    const script = await this.buildBMAPScript({
      metadata: {
        app: 'bsocial',
        type: 'follow',
        address: address,
        timestamp: Date.now().toString()
      },
      sign: true,
      signingKey: this.identityKey
    })

    return await this.broadcastBMAPTx(script)
  }

  async getFeed(limit = 20): Promise<Post[]> {
    const response = await fetch(
      `${this.indexerUrl}/api/v1/post/search?q=&limit=${limit}`
    )

    const data = await response.json()

    if (data.status === 'OK') {
      return data.result.map(this.mapToPost)
    }

    return []
  }

  async getUserPosts(address: string): Promise<Post[]> {
    const response = await fetch(
      `${this.indexerUrl}/api/v1/profile/${address}/posts`
    )

    const data = await response.json()

    if (data.status === 'OK') {
      return data.result.map(this.mapToPost)
    }

    return []
  }

  private mapToPost(apiPost: any): Post {
    return {
      txid: apiPost.txid,
      content: apiPost.content,
      title: apiPost.title,
      tags: apiPost.tags ? apiPost.tags.split(',') : [],
      author: apiPost.author,
      timestamp: apiPost.timestamp,
      likes: apiPost.likes || 0,
      replies: apiPost.replies || 0
    }
  }

  // Helper methods (buildBMAPScript, broadcastBMAPTx)
  // ... (implement based on previous lessons)
}
```

### Pattern 2: File Storage Platform

**Use Case:** Decentralized, permanent file storage

```typescript
interface FileMetadata {
  filename: string
  size: number
  hash: string
  mimeType: string
  tags?: string[]
}

class BFileStorage {
  async uploadFile(
    filePath: string,
    metadata?: Partial<FileMetadata>
  ): Promise<string> {
    const fileData = readFileSync(filePath)
    const filename = filePath.split('/').pop() || 'unknown'
    const mimeType = lookup(filePath) || 'application/octet-stream'

    // Calculate file hash
    const hash = Hash.sha256(fileData).toString('hex')

    // Check if file already exists
    const existing = await this.findByHash(hash)
    if (existing) {
      console.log('File already exists:', existing)
      return existing
    }

    // Create B:// protocol
    const bChunks = [
      '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut',
      fileData.toString('base64'),
      mimeType,
      'base64',
      filename
    ]

    // Add MAP metadata
    const mapMetadata = {
      app: 'b-storage',
      type: 'file',
      filename,
      size: fileData.length.toString(),
      hash: `sha256:${hash}`,
      timestamp: Date.now().toString(),
      tags: metadata?.tags?.join(',') || ''
    }

    const script = await this.buildBMAPScript({
      bChunks,
      metadata: mapMetadata,
      sign: true
    })

    const txid = await this.broadcastBMAPTx(script)

    console.log('File uploaded to blockchain!')
    console.log('TXID:', txid)
    console.log('Size:', fileData.length, 'bytes')
    console.log('Hash:', hash)
    console.log('Access URL:', `https://b.map.sv/${txid}`)

    return txid
  }

  async downloadFile(txid: string): Promise<Buffer> {
    const bmapData = await parseBMAPFromTxid(txid)

    if (!bmapData[0]?.B) {
      throw new Error('No file data found in transaction')
    }

    const { content, encoding } = bmapData[0].B

    if (encoding === 'base64') {
      return Buffer.from(content.toString('utf8'), 'base64')
    } else if (encoding === 'gzip') {
      return gunzipSync(content)
    }

    return content
  }

  async findByHash(hash: string): Promise<string | null> {
    // Query indexer for file by hash
    const response = await fetch(
      `${this.indexerUrl}/search?hash=sha256:${hash}`
    )

    const data = await response.json()

    if (data.results?.length > 0) {
      return data.results[0].txid
    }

    return null
  }
}
```

### Pattern 3: Content Marketplace

**Architecture:** NFTs with BMAP metadata

```typescript
interface ContentListing {
  txid: string
  title: string
  description: string
  price: number // satoshis
  creator: string
  contentTxid: string // Reference to B:// content
  tags: string[]
}

class ContentMarketplace {
  async createListing(
    contentTxid: string,
    listing: Omit<ContentListing, 'txid' | 'contentTxid'>
  ): Promise<string> {
    // Create MAP metadata for listing
    const metadata = {
      app: 'content-marketplace',
      type: 'listing',
      title: listing.title,
      description: listing.description,
      price: listing.price.toString(),
      content: contentTxid,
      tags: listing.tags.join(','),
      timestamp: Date.now().toString()
    }

    const script = await this.buildBMAPScript({
      metadata,
      sign: true,
      signingKey: this.identityKey
    })

    const txid = await this.broadcastBMAPTx(script)

    console.log('Listing created:', txid)
    return txid
  }

  async purchaseListing(listingTxid: string): Promise<string> {
    // 1. Fetch listing details
    const listing = await this.getListing(listingTxid)

    // 2. Create purchase transaction
    // - Pay seller the listing price
    // - Record purchase in BMAP
    const tx = await this.createFundedTransaction()
    tx.addP2PKHOutput(listing.creator, listing.price)
    tx.addOutput({
      satoshis: 0,
      lockingScript: await this.buildPurchaseScript(listingTxid)
    })
    tx.addP2PKHOutput(this.paymentAddress) // change
    await tx.fee()
    await tx.sign()

    const txid = await this.broadcastTransaction(tx)

    console.log('Purchase complete:', txid)
    return txid
  }

  private async buildPurchaseScript(listingTxid: string) {
    const metadata = {
      app: 'content-marketplace',
      type: 'purchase',
      listing: listingTxid,
      timestamp: Date.now().toString()
    }

    return await this.buildBMAPScript({
      metadata,
      sign: true,
      signingKey: this.identityKey
    })
  }

  async getListings(filters?: {
    tags?: string[]
    maxPrice?: number
    creator?: string
  }): Promise<ContentListing[]> {
    // Query indexer with filters
    let query = `app:content-marketplace AND type:listing`

    if (filters?.tags) {
      query += ` AND tags:(${filters.tags.join(' OR ')})`
    }

    if (filters?.creator) {
      query += ` AND creator:${filters.creator}`
    }

    const response = await fetch(
      `${this.indexerUrl}/search?q=${encodeURIComponent(query)}`
    )

    const data = await response.json()
    return data.results || []
  }
}
```

## Real-World Use Cases

### 1. On-Chain Documentation

**Use Case:** Permanent, immutable documentation

```typescript
class DocumentationSystem {
  async publishDocs(
    content: string,
    metadata: {
      title: string
      version: string
      category: string
      previousVersion?: string
    }
  ): Promise<string> {
    const mapData = {
      app: 'docs-system',
      type: 'documentation',
      title: metadata.title,
      version: metadata.version,
      category: metadata.category,
      prev: metadata.previousVersion || '',
      timestamp: Date.now().toString()
    }

    // Use markdown content
    const bData = {
      content,
      mediaType: 'text/markdown',
      encoding: 'utf8' as const
    }

    const script = await this.buildBMAPScript({
      content: bData,
      metadata: mapData,
      sign: true
    })

    return await this.broadcastBMAPTx(script)
  }

  async getDocVersion(version: string): Promise<string | null> {
    const response = await fetch(
      `${this.indexerUrl}/search?version=${version}`
    )

    const data = await response.json()

    if (data.results?.length > 0) {
      const txid = data.results[0].txid
      const bmapData = await parseBMAPFromTxid(txid)
      return bmapData[0]?.B?.content.toString('utf8') || null
    }

    return null
  }

  async getVersionHistory(category: string): Promise<Array<{
    version: string
    txid: string
    timestamp: number
  }>> {
    const response = await fetch(
      `${this.indexerUrl}/search?category=${category}`
    )

    const data = await response.json()

    return data.results.map((r: any) => ({
      version: r.version,
      txid: r.txid,
      timestamp: r.timestamp
    }))
  }
}
```

### 2. Supply Chain Tracking

**Use Case:** Product provenance and tracking

```typescript
interface SupplyChainEvent {
  productId: string
  eventType: 'manufactured' | 'shipped' | 'received' | 'verified'
  location: string
  operator: string
  metadata?: Record<string, string>
}

class SupplyChainTracker {
  async recordEvent(event: SupplyChainEvent): Promise<string> {
    const mapData = {
      app: 'supply-chain',
      type: 'event',
      product: event.productId,
      event: event.eventType,
      location: event.location,
      operator: event.operator,
      timestamp: Date.now().toString(),
      ...event.metadata
    }

    const script = await this.buildBMAPScript({
      metadata: mapData,
      sign: true,
      signingKey: this.operatorKey
    })

    const txid = await this.broadcastBMAPTx(script)

    console.log(`Event recorded: ${event.eventType} for ${event.productId}`)
    return txid
  }

  async getProductHistory(productId: string): Promise<SupplyChainEvent[]> {
    const response = await fetch(
      `${this.indexerUrl}/search?product=${productId}`
    )

    const data = await response.json()

    return data.results.map((r: any) => ({
      productId: r.product,
      eventType: r.event,
      location: r.location,
      operator: r.operator,
      metadata: r,
      timestamp: r.timestamp
    }))
  }

  async verifyAuthenticity(productId: string, expectedOperator: string): Promise<boolean> {
    const history = await this.getProductHistory(productId)

    // Check if all events are signed by authorized operators
    for (const event of history) {
      const bmapData = await parseBMAPFromTxid(event.txid)
      const aip = bmapData[0]?.AIP

      if (!aip || aip.address !== expectedOperator) {
        return false
      }
    }

    return true
  }
}
```

### 3. Data Marketplace

**Use Case:** Sell access to on-chain data

```typescript
class DataMarketplace {
  async publishDataset(
    data: any,
    metadata: {
      title: string
      description: string
      price: number
      license: string
    }
  ): Promise<string> {
    // Encrypt data
    const encrypted = await this.encryptData(JSON.stringify(data))

    // Store encrypted data on-chain
    const bData = {
      content: encrypted,
      mediaType: 'application/encrypted',
      encoding: 'base64' as const
    }

    const mapData = {
      app: 'data-marketplace',
      type: 'dataset',
      title: metadata.title,
      description: metadata.description,
      price: metadata.price.toString(),
      license: metadata.license,
      timestamp: Date.now().toString()
    }

    const script = await this.buildBMAPScript({
      content: bData,
      metadata: mapData,
      sign: true
    })

    const txid = await this.broadcastBMAPTx(script)

    console.log('Dataset published:', txid)
    return txid
  }

  async purchaseDataset(datasetTxid: string): Promise<any> {
    // 1. Pay for dataset
    const dataset = await this.getDataset(datasetTxid)

    const tx = await this.createFundedTransaction()
    tx.addP2PKHOutput(dataset.creator, dataset.price)
    tx.addOutput({
      satoshis: 0,
      lockingScript: await this.buildPurchaseProof(datasetTxid)
    })
    tx.addP2PKHOutput(this.paymentAddress) // change
    await tx.fee()
    await tx.sign()

    await this.broadcastTransaction(tx)

    // 2. Request decryption key from seller
    const decryptionKey = await this.requestDecryptionKey(datasetTxid)

    // 3. Decrypt and return data
    const bmapData = await parseBMAPFromTxid(datasetTxid)
    const encrypted = bmapData[0]?.B?.content

    const decrypted = await this.decryptData(encrypted, decryptionKey)

    return JSON.parse(decrypted)
  }
}
```

## Best Practices

### 1. Cost Optimization

```typescript
class CostOptimizer {
  // Use compression for large text
  async optimizeText(text: string): Promise<{ content: Buffer; encoding: string }> {
    const original = Buffer.from(text, 'utf8')
    const compressed = gzipSync(original)

    const savings = ((1 - compressed.length / original.length) * 100).toFixed(1)

    console.log(`Original: ${original.length} bytes`)
    console.log(`Compressed: ${compressed.length} bytes`)
    console.log(`Savings: ${savings}%`)

    if (compressed.length < original.length * 0.8) {
      return { content: compressed, encoding: 'gzip' }
    }

    return { content: original, encoding: 'utf8' }
  }

  // Deduplicate files by hash
  async deduplicateFile(filePath: string): Promise<string> {
    const fileData = readFileSync(filePath)
    const hash = Hash.sha256(fileData).toString('hex')

    // Check if already stored
    const existing = await this.findByHash(hash)

    if (existing) {
      console.log('File already on-chain, referencing:', existing)
      return existing
    }

    // Upload new file
    return await this.uploadFile(filePath)
  }

  // Batch small transactions
  async batchPosts(posts: Array<{ content: string; metadata: any }>): Promise<string> {
    // Create single transaction with multiple OP_RETURN outputs
    const tx = await this.createFundedTransaction()

    for (const post of posts) {
      const script = await this.buildBMAPScript({
        content: { data: post.content, mediaType: 'text/plain', encoding: 'utf8' },
        metadata: post.metadata,
        sign: true
      })

      tx.addOutput({ satoshis: 0, lockingScript: script })
    }

    tx.addP2PKHOutput(this.paymentAddress) // change
    await tx.fee()
    await tx.sign()

    return await this.broadcastTransaction(tx)
  }
}
```

### 2. Error Handling

```typescript
class RobustBMAPClient {
  async safeWrite(
    content: string,
    metadata: any,
    retries = 3
  ): Promise<string> {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        // Validate inputs
        this.validateInputs(content, metadata)

        // Build and broadcast
        const txid = await this.writeContent(content, metadata)

        // Verify transaction was accepted
        await this.verifyTransaction(txid)

        return txid

      } catch (error) {
        console.error(`Attempt ${attempt} failed:`, error.message)

        if (attempt === retries) {
          throw new Error(`Failed after ${retries} attempts: ${error.message}`)
        }

        // Wait before retry
        await this.delay(1000 * attempt)
      }
    }

    throw new Error('Unexpected error')
  }

  private validateInputs(content: string, metadata: any) {
    if (!content || content.length === 0) {
      throw new Error('Content cannot be empty')
    }

    if (!metadata.app || !metadata.type) {
      throw new Error('Metadata must include app and type')
    }

    if (content.length > 10 * 1024 * 1024) {
      throw new Error('Content too large (max 10MB)')
    }
  }

  private async verifyTransaction(txid: string) {
    // Wait a bit for propagation
    await this.delay(2000)

    // Check if transaction exists
    try {
      await getTransaction(txid)
    } catch (error) {
      throw new Error('Transaction not found on network')
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}
```

### 3. Security Considerations

```typescript
class SecureBMAPApp {
  // Validate content before storing
  async validateContent(content: string, contentType: string): Promise<boolean> {
    // Check for malicious content
    const forbidden = ['<script', 'javascript:', 'onerror=']

    for (const pattern of forbidden) {
      if (content.toLowerCase().includes(pattern)) {
        throw new Error('Potentially malicious content detected')
      }
    }

    // Verify content matches type
    if (contentType === 'application/json') {
      try {
        JSON.parse(content)
      } catch {
        throw new Error('Invalid JSON content')
      }
    }

    return true
  }

  // Rate limiting for spam prevention
  private lastPost: number = 0
  private minInterval: number = 10000 // 10 seconds

  async createPostWithRateLimit(content: string, metadata: any): Promise<string> {
    const now = Date.now()

    if (now - this.lastPost < this.minInterval) {
      throw new Error('Rate limit exceeded. Please wait.')
    }

    this.lastPost = now

    return await this.createPost(content, metadata)
  }

  // Verify signatures on read
  async verifyPostAuthorship(txid: string): Promise<boolean> {
    const bmapData = await parseBMAPFromTxid(txid)
    const aip = bmapData[0]?.AIP

    if (!aip) {
      return false
    }

    // Verify signature (simplified)
    // In production, implement full AIP verification
    return true
  }
}
```

## Performance Optimization

### Caching Strategy

```typescript
class CachedBMAPApp {
  private cache = new Map<string, { data: any; expiry: number }>()

  async getPost(txid: string, cacheTTL = 300000): Promise<Post> {
    // Check cache
    const cached = this.cache.get(txid)

    if (cached && Date.now() < cached.expiry) {
      return cached.data
    }

    // Fetch from chain
    const post = await this.fetchPost(txid)

    // Store in cache
    this.cache.set(txid, {
      data: post,
      expiry: Date.now() + cacheTTL
    })

    return post
  }

  clearExpiredCache() {
    const now = Date.now()

    for (const [txid, entry] of this.cache.entries()) {
      if (now > entry.expiry) {
        this.cache.delete(txid)
      }
    }
  }
}
```

## Testing

### Unit Tests

```typescript
import { describe, it, expect } from 'bun:test'

describe('BSocialApp', () => {
  it('should create a post', async () => {
    const app = new BSocialApp(paymentWif, identityWif)

    const txid = await app.createPost('Test post', {
      title: 'Test',
      tags: ['test']
    })

    expect(txid).toMatch(/^[a-f0-9]{64}$/)
  })

  it('should validate metadata', () => {
    const app = new BSocialApp(paymentWif, identityWif)

    expect(() => {
      app.validateMetadata({ app: 'test' }) // missing type
    }).toThrow('Metadata must include app and type')
  })

  it('should compress large content', async () => {
    const optimizer = new CostOptimizer()
    const largeText = 'Hello World! '.repeat(1000)

    const { content, encoding } = await optimizer.optimizeText(largeText)

    expect(encoding).toBe('gzip')
    expect(content.length).toBeLessThan(Buffer.from(largeText).length)
  })
})
```

## Hands-On Exercise

### Build a Mini BSocial Clone

Create a complete social app with:
- User posts
- Replies
- Likes
- User profiles
- Real-time feed

```typescript
// See complete implementation in workshop files
```

### Challenge Tasks

1. **Add media support**: Upload images with posts
2. **Implement threading**: Nested comment system
3. **User profiles**: Display user activity
4. **Search**: Full-text search across posts
5. **Analytics**: Track trends and popular content

## Key Takeaways

1. **Architecture matters** - separate read and write paths
2. **Use existing indexers** before building custom ones
3. **Optimize for cost** - compress, deduplicate, batch
4. **Handle errors gracefully** - validate, retry, verify
5. **Cache aggressively** - blockchain queries are slow
6. **Security first** - validate content, verify signatures

## Check Your Understanding

1. What are the two main paths in a BMAP application architecture?
2. How can you optimize costs when storing large text content?
3. Why should you use a separate identity key from your payment key?
4. What's the benefit of batching multiple posts in one transaction?
5. How do you verify the authenticity of a BMAP post?

## Module Complete

You now understand:
- OP_RETURN and data storage on Bitcoin
- BMAP protocol structure and composition
- Writing data with B, MAP, and AIP protocols
- Querying data from indexers and APIs
- Building real-world BMAP applications

You're ready to build production applications that leverage Bitcoin's permanent data storage.

## What's Next?

Continue to **Module 6: Bitcoin Attestation Protocol (BAP)** to learn about identity, attestations, and social graphs on Bitcoin.

[→ Continue to Module 6: BAP Identity](../06-bap-identity/README.md)

---

## Additional Resources

### Production Examples
- [BSocial](https://bsocial.app/) - Social network on BSV
- [Twetch](https://twetch.com/) - Microblogging platform
- [BitPaste](https://bitpaste.app/) - Pastebin alternative
- [WeatherSV](https://weathersv.app/) - Weather data archive

### Development Tools
- [BMAP.js](https://github.com/rohenaz/bmap) - BMAP transaction builder
- [Planaria](https://planaria.network/) - Indexer framework
- [JungleBus](https://junglebus.gorillapool.io/) - Real-time streaming
- [Sigma Identity](https://sigmaidentity.com/) - Identity infrastructure

### Community
- [Discord: #bmap](https://discord.gg/bitcoinsv)
- [GitHub: BSV](https://github.com/bitcoin-sv)
- [BitcoinSchema.org](https://bitcoinschema.org/)

---

 **Pro Tip**: The best way to learn BMAP is to build something you're passionate about. Start small, iterate quickly, and don't be afraid to experiment with new protocol compositions!

 **Final Project Idea**: Build a decentralized blog platform where posts, comments, and user profiles all live on-chain. Add features like RSS feeds, search, and analytics. Deploy it and share with the community!
