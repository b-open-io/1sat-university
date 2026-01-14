# Lesson 5.6: BSocial Protocol - Social Media on Bitcoin

## Introduction

BSocial is the social media protocol built on BMAP (Bitcoin Metadata and Attributes Protocol). It enables permanent, censorship-resistant social interactions stored directly on the Bitcoin SV blockchain. Unlike traditional social media platforms, BSocial posts are immutable, globally accessible, and owned by users - not corporations.

In this lesson, you'll learn to create posts, replies, likes, and follows using the BSocial protocol, query social feeds from indexers, and build complete social applications on Bitcoin.

## Learning Objectives

- Understand BSocial protocol structure and components
- Create posts, replies, likes, and reposts on-chain
- Implement following/unfollowing functionality
- Query social feeds from Sigma Identity API
- Build real-time social applications with JungleBus
- Design BSocial client applications

## BSocial Protocol Overview

### What is BSocial?

BSocial is a standardized protocol for social interactions on Bitcoin:

**Key Features**:
- **Permanent**: Posts stored on blockchain forever
- **Censorship-resistant**: No central authority can delete content
- **Portable**: Data owned by users, works across applications
- **Interoperable**: Multiple apps can read/write same data
- **Timestamped**: Immutable proof of when content was created
- **Low-cost**: BSV's scaling makes social media affordable

**Use Cases**:
- Microblogging (Twitter-like)
- Content publishing
- Social graphs (follows/followers)
- Likes and reactions
- Comments and replies
- Private messaging

### BSocial vs Traditional Social Media

| Feature | Traditional | BSocial |
|---------|------------|---------|
| Data ownership | Platform | User |
| Censorship | Platform controls | Censorship-resistant |
| Portability | Locked in | Universal access |
| Permanence | Can be deleted | Immutable |
| Interoperability | Siloed | Open protocol |
| Cost | Free (you're the product) | Micropayments |

## BSocial Transaction Structure

A BSocial post combines three BMAP protocols:

### 1. B:// Protocol (Content)

Stores the actual post content:

```typescript
[
  '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut', // B:// prefix
  'Hello Bitcoin!',                       // Content
  'text/plain',                          // Media type
  'utf8',                                // Encoding
  'post.txt'                             // Filename (optional)
]
```

### 2. MAP Protocol (Metadata)

Provides structured metadata:

```typescript
[
  '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5', // MAP prefix
  'SET',                                 // Command
  'app',      'myapp',                   // Application identifier
  'type',     'post',                    // Action type
  'context',  'tx',                      // Context (tx/channel)
  'timestamp', Date.now().toString()     // Unix timestamp
]
```

### 3. AIP or SIGMA Protocol (Identity)

Signs the content for attribution:

```typescript
// AIP (Author Identity Protocol)
[
  '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva', // AIP prefix
  'BITCOIN_ECDSA',                       // Algorithm
  paymentAddress,                        // Signing address
  signature                              // ECDSA signature
]

// SIGMA (for 1Sat Ordinals compatibility)
[
  '1SigmaAXL5h53A1KpjJZAso9ejv9uYmKN',  // SIGMA prefix
  'BITCOIN_ECDSA',                       // Algorithm
  ordinalAddress,                        // Ordinal address
  signature                              // ECDSA signature
]
```

### Complete BSocial Post Structure

```
OP_FALSE OP_RETURN
  | B:// Content
  | MAP Metadata
  | AIP/SIGMA Signature
```

## Creating BSocial Posts

### Setting Up

```typescript
import {
  Transaction,
  PrivateKey,
  P2PKH,
  Script,
  Hash,
  Signature
} from '@bsv/sdk'

// Load your identity key
const identityKey = PrivateKey.fromWif(process.env.IDENTITY_WIF)
const paymentKey = PrivateKey.fromWif(process.env.PAYMENT_WIF)

const identityAddress = identityKey.toAddress().toString()
const paymentAddress = paymentKey.toAddress().toString()
```

### Simple Text Post

```typescript
interface PostData {
  content: string
  app?: string
  type?: string
}

const createBSocialPost = async (data: PostData, utxos: UTXO[]) => {
  const { content, app = 'bsocial', type = 'post' } = data

  // 1. Build the script with all protocols
  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  // B:// Protocol - Content
  const bPrefix = '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut'
  script.writeBuffer(Buffer.from(bPrefix, 'utf8'))
  script.writeBuffer(Buffer.from(content, 'utf8'))
  script.writeBuffer(Buffer.from('text/plain', 'utf8'))
  script.writeBuffer(Buffer.from('utf8', 'utf8'))

  // MAP Protocol - Metadata
  const mapPrefix = '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'
  script.writeBuffer(Buffer.from(mapPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('SET', 'utf8'))
  script.writeBuffer(Buffer.from('app', 'utf8'))
  script.writeBuffer(Buffer.from(app, 'utf8'))
  script.writeBuffer(Buffer.from('type', 'utf8'))
  script.writeBuffer(Buffer.from(type, 'utf8'))
  script.writeBuffer(Buffer.from('context', 'utf8'))
  script.writeBuffer(Buffer.from('tx', 'utf8'))
  script.writeBuffer(Buffer.from('timestamp', 'utf8'))
  script.writeBuffer(Buffer.from(Date.now().toString(), 'utf8'))

  // 2. Create transaction (before signing for AIP)
  const tx = new Transaction()
  tx.from(utxos)
  tx.to(paymentAddress, 1) // Change output
  tx.addOutput({
    satoshis: 0,
    script: script
  })

  // 3. Sign transaction for AIP signature
  tx.sign(paymentKey)

  // 4. Calculate AIP signature
  const aipSignature = calculateAIPSignature(tx, identityKey)

  // 5. Add AIP protocol to script
  const aipPrefix = '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva'
  script.writeBuffer(Buffer.from(aipPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('BITCOIN_ECDSA', 'utf8'))
  script.writeBuffer(Buffer.from(identityAddress, 'utf8'))
  script.writeBuffer(Buffer.from(aipSignature, 'base64'))

  return tx
}

// Calculate AIP signature
const calculateAIPSignature = (tx: Transaction, privateKey: PrivateKey): string => {
  // Get transaction preimage (excluding signatures)
  const preimage = tx.toHex()

  // Hash the preimage
  const hash = Hash.sha256(Buffer.from(preimage, 'hex'))

  // Sign with identity key
  const signature = privateKey.sign(hash)

  return signature.toCompact().toString('base64')
}
```

### Rich Content Post (Images, Video)

```typescript
interface MediaPostData {
  text: string
  mediaUrl: string
  mediaType: string // 'image/png', 'video/mp4', etc.
  app?: string
}

const createMediaPost = async (data: MediaPostData, utxos: UTXO[]) => {
  const { text, mediaUrl, mediaType, app = 'bsocial' } = data

  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  // B:// Protocol - Text content
  const bPrefix = '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut'
  script.writeBuffer(Buffer.from(bPrefix, 'utf8'))
  script.writeBuffer(Buffer.from(text, 'utf8'))
  script.writeBuffer(Buffer.from('text/plain', 'utf8'))
  script.writeBuffer(Buffer.from('utf8', 'utf8'))

  // MAP Protocol - Metadata with media
  const mapPrefix = '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'
  script.writeBuffer(Buffer.from(mapPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('SET', 'utf8'))
  script.writeBuffer(Buffer.from('app', 'utf8'))
  script.writeBuffer(Buffer.from(app, 'utf8'))
  script.writeBuffer(Buffer.from('type', 'utf8'))
  script.writeBuffer(Buffer.from('post', 'utf8'))
  script.writeBuffer(Buffer.from('url', 'utf8'))
  script.writeBuffer(Buffer.from(mediaUrl, 'utf8'))
  script.writeBuffer(Buffer.from('mediaType', 'utf8'))
  script.writeBuffer(Buffer.from(mediaType, 'utf8'))
  script.writeBuffer(Buffer.from('timestamp', 'utf8'))
  script.writeBuffer(Buffer.from(Date.now().toString(), 'utf8'))

  // Continue with transaction and AIP as before...
  const tx = new Transaction()
    .from(utxos)
    .to(paymentAddress, 1)
    .addOutput({ satoshis: 0, script })
    .sign(paymentKey)

  return tx
}
```

## Creating Replies

Replies reference the parent post's transaction ID:

```typescript
interface ReplyData {
  content: string
  parentTxid: string // Transaction ID of post being replied to
  app?: string
}

const createReply = async (data: ReplyData, utxos: UTXO[]) => {
  const { content, parentTxid, app = 'bsocial' } = data

  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  // B:// Protocol - Reply content
  const bPrefix = '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut'
  script.writeBuffer(Buffer.from(bPrefix, 'utf8'))
  script.writeBuffer(Buffer.from(content, 'utf8'))
  script.writeBuffer(Buffer.from('text/plain', 'utf8'))
  script.writeBuffer(Buffer.from('utf8', 'utf8'))

  // MAP Protocol - Reply metadata
  const mapPrefix = '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'
  script.writeBuffer(Buffer.from(mapPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('SET', 'utf8'))
  script.writeBuffer(Buffer.from('app', 'utf8'))
  script.writeBuffer(Buffer.from(app, 'utf8'))
  script.writeBuffer(Buffer.from('type', 'utf8'))
  script.writeBuffer(Buffer.from('reply', 'utf8'))
  script.writeBuffer(Buffer.from('tx', 'utf8')) // Parent reference key
  script.writeBuffer(Buffer.from(parentTxid, 'utf8')) // Parent txid
  script.writeBuffer(Buffer.from('timestamp', 'utf8'))
  script.writeBuffer(Buffer.from(Date.now().toString(), 'utf8'))

  const tx = new Transaction()
    .from(utxos)
    .to(paymentAddress, 1)
    .addOutput({ satoshis: 0, script })
    .sign(paymentKey)

  const aipSignature = calculateAIPSignature(tx, identityKey)

  // Add AIP
  const aipPrefix = '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva'
  script.writeBuffer(Buffer.from(aipPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('BITCOIN_ECDSA', 'utf8'))
  script.writeBuffer(Buffer.from(identityAddress, 'utf8'))
  script.writeBuffer(Buffer.from(aipSignature, 'base64'))

  return tx
}
```

## Creating Likes

Likes are minimal transactions referencing the liked content:

```typescript
interface LikeData {
  txid: string // Transaction ID being liked
  emoji?: string // Optional: '❤️', '👍', etc.
  app?: string
}

const createLike = async (data: LikeData, utxos: UTXO[]) => {
  const { txid, emoji = '❤️', app = 'bsocial' } = data

  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  // MAP Protocol - Like metadata (no B:// needed for likes)
  const mapPrefix = '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'
  script.writeBuffer(Buffer.from(mapPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('SET', 'utf8'))
  script.writeBuffer(Buffer.from('app', 'utf8'))
  script.writeBuffer(Buffer.from(app, 'utf8'))
  script.writeBuffer(Buffer.from('type', 'utf8'))
  script.writeBuffer(Buffer.from('like', 'utf8'))
  script.writeBuffer(Buffer.from('tx', 'utf8'))
  script.writeBuffer(Buffer.from(txid, 'utf8'))
  script.writeBuffer(Buffer.from('emoji', 'utf8'))
  script.writeBuffer(Buffer.from(emoji, 'utf8'))
  script.writeBuffer(Buffer.from('timestamp', 'utf8'))
  script.writeBuffer(Buffer.from(Date.now().toString(), 'utf8'))

  const tx = new Transaction()
    .from(utxos)
    .to(paymentAddress, 1)
    .addOutput({ satoshis: 0, script })
    .sign(paymentKey)

  const aipSignature = calculateAIPSignature(tx, identityKey)

  // Add AIP
  const aipPrefix = '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva'
  script.writeBuffer(Buffer.from(aipPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('BITCOIN_ECDSA', 'utf8'))
  script.writeBuffer(Buffer.from(identityAddress, 'utf8'))
  script.writeBuffer(Buffer.from(aipSignature, 'base64'))

  return tx
}
```

## Creating Reposts

Reposts share existing content to your timeline:

```typescript
interface RepostData {
  txid: string // Transaction ID being reposted
  comment?: string // Optional comment
  app?: string
}

const createRepost = async (data: RepostData, utxos: UTXO[]) => {
  const { txid, comment, app = 'bsocial' } = data

  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  // B:// Protocol - Optional comment
  if (comment) {
    const bPrefix = '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut'
    script.writeBuffer(Buffer.from(bPrefix, 'utf8'))
    script.writeBuffer(Buffer.from(comment, 'utf8'))
    script.writeBuffer(Buffer.from('text/plain', 'utf8'))
    script.writeBuffer(Buffer.from('utf8', 'utf8'))
  }

  // MAP Protocol - Repost metadata
  const mapPrefix = '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'
  script.writeBuffer(Buffer.from(mapPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('SET', 'utf8'))
  script.writeBuffer(Buffer.from('app', 'utf8'))
  script.writeBuffer(Buffer.from(app, 'utf8'))
  script.writeBuffer(Buffer.from('type', 'utf8'))
  script.writeBuffer(Buffer.from('repost', 'utf8'))
  script.writeBuffer(Buffer.from('tx', 'utf8'))
  script.writeBuffer(Buffer.from(txid, 'utf8'))
  script.writeBuffer(Buffer.from('timestamp', 'utf8'))
  script.writeBuffer(Buffer.from(Date.now().toString(), 'utf8'))

  const tx = new Transaction()
    .from(utxos)
    .to(paymentAddress, 1)
    .addOutput({ satoshis: 0, script })
    .sign(paymentKey)

  const aipSignature = calculateAIPSignature(tx, identityKey)

  // Add AIP
  const aipPrefix = '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva'
  script.writeBuffer(Buffer.from(aipPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('BITCOIN_ECDSA', 'utf8'))
  script.writeBuffer(Buffer.from(identityAddress, 'utf8'))
  script.writeBuffer(Buffer.from(aipSignature, 'base64'))

  return tx
}
```

## Following and Unfollowing

### Follow User

```typescript
interface FollowData {
  followAddress: string // Bitcoin address of user to follow
  app?: string
}

const createFollow = async (data: FollowData, utxos: UTXO[]) => {
  const { followAddress, app = 'bsocial' } = data

  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  // MAP Protocol - Follow metadata
  const mapPrefix = '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'
  script.writeBuffer(Buffer.from(mapPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('SET', 'utf8'))
  script.writeBuffer(Buffer.from('app', 'utf8'))
  script.writeBuffer(Buffer.from(app, 'utf8'))
  script.writeBuffer(Buffer.from('type', 'utf8'))
  script.writeBuffer(Buffer.from('follow', 'utf8'))
  script.writeBuffer(Buffer.from('address', 'utf8'))
  script.writeBuffer(Buffer.from(followAddress, 'utf8'))
  script.writeBuffer(Buffer.from('timestamp', 'utf8'))
  script.writeBuffer(Buffer.from(Date.now().toString(), 'utf8'))

  const tx = new Transaction()
    .from(utxos)
    .to(paymentAddress, 1)
    .addOutput({ satoshis: 0, script })
    .sign(paymentKey)

  const aipSignature = calculateAIPSignature(tx, identityKey)

  // Add AIP
  const aipPrefix = '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva'
  script.writeBuffer(Buffer.from(aipPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('BITCOIN_ECDSA', 'utf8'))
  script.writeBuffer(Buffer.from(identityAddress, 'utf8'))
  script.writeBuffer(Buffer.from(aipSignature, 'base64'))

  return tx
}
```

### Unfollow User

```typescript
const createUnfollow = async (data: FollowData, utxos: UTXO[]) => {
  const { followAddress, app = 'bsocial' } = data

  const script = new Script()
  script.writeOpCode(Script.OpCode.OP_FALSE)
  script.writeOpCode(Script.OpCode.OP_RETURN)

  // MAP Protocol - Unfollow metadata
  const mapPrefix = '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'
  script.writeBuffer(Buffer.from(mapPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('SET', 'utf8'))
  script.writeBuffer(Buffer.from('app', 'utf8'))
  script.writeBuffer(Buffer.from(app, 'utf8'))
  script.writeBuffer(Buffer.from('type', 'utf8'))
  script.writeBuffer(Buffer.from('unfollow', 'utf8'))
  script.writeBuffer(Buffer.from('address', 'utf8'))
  script.writeBuffer(Buffer.from(followAddress, 'utf8'))
  script.writeBuffer(Buffer.from('timestamp', 'utf8'))
  script.writeBuffer(Buffer.from(Date.now().toString(), 'utf8'))

  const tx = new Transaction()
    .from(utxos)
    .to(paymentAddress, 1)
    .addOutput({ satoshis: 0, script })
    .sign(paymentKey)

  const aipSignature = calculateAIPSignature(tx, identityKey)

  // Add AIP
  const aipPrefix = '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva'
  script.writeBuffer(Buffer.from(aipPrefix, 'utf8'))
  script.writeBuffer(Buffer.from('BITCOIN_ECDSA', 'utf8'))
  script.writeBuffer(Buffer.from(identityAddress, 'utf8'))
  script.writeBuffer(Buffer.from(aipSignature, 'base64'))

  return tx
}
```

## Reading BSocial Feeds

### Sigma Identity API

The Sigma Identity API indexes all BSocial activity:

```typescript
const SIGMA_API = 'https://api.sigmaidentity.com/api/v1'

// Search posts by keyword
interface PostSearchParams {
  q: string // Search query
  limit?: number
  offset?: number
}

const searchPosts = async (params: PostSearchParams) => {
  const { q, limit = 20, offset = 0 } = params

  const url = `${SIGMA_API}/post/search?q=${encodeURIComponent(q)}&limit=${limit}&offset=${offset}`

  const response = await fetch(url)
  const data = await response.json()

  if (data.status === 'OK') {
    return data.result
  }

  throw new Error(data.message || 'Failed to search posts')
}

// Get posts from specific address
const getPostsByAddress = async (address: string, limit = 20, offset = 0) => {
  const url = `${SIGMA_API}/post/search?q=${address}&limit=${limit}&offset=${offset}`

  const response = await fetch(url)
  const data = await response.json()

  return data.result
}

// Get profile with posts
const getProfile = async (bapId: string) => {
  const response = await fetch(`${SIGMA_API}/profile/${bapId}`)
  const data = await response.json()

  if (data.status === 'OK') {
    return data.result
  }

  throw new Error('Profile not found')
}
```

### Building a Social Feed

```typescript
interface BSocialPost {
  txid: string
  content: string
  mediaType?: string
  mediaUrl?: string
  author: {
    address: string
    name?: string
    avatar?: string
  }
  timestamp: number
  type: 'post' | 'reply' | 'repost'
  parentTxid?: string
  likes: number
  replies: number
}

const buildUserFeed = async (userAddress: string, limit = 50) => {
  // 1. Get user's posts
  const posts = await getPostsByAddress(userAddress, limit)

  // 2. Transform to common format
  const feed: BSocialPost[] = posts.map((post: any) => ({
    txid: post.tx.h,
    content: post.B?.content || '',
    mediaUrl: post.MAP?.url,
    mediaType: post.MAP?.mediaType,
    author: {
      address: post.AIP?.address || post.SIGMA?.address,
      name: post.author?.name,
      avatar: post.author?.avatar
    },
    timestamp: parseInt(post.MAP?.timestamp || '0'),
    type: post.MAP?.type || 'post',
    parentTxid: post.MAP?.tx,
    likes: post.stats?.likes || 0,
    replies: post.stats?.replies || 0
  }))

  // 3. Sort by timestamp (newest first)
  return feed.sort((a, b) => b.timestamp - a.timestamp)
}
```

### Following Timeline

```typescript
const buildFollowingTimeline = async (userAddress: string, limit = 100) => {
  // 1. Get user's follows
  const followsResponse = await fetch(
    `${SIGMA_API}/follows/${userAddress}`
  )
  const { result: follows } = await followsResponse.json()

  // 2. Get posts from followed users
  const allPosts: BSocialPost[] = []

  for (const follow of follows) {
    const posts = await getPostsByAddress(follow.address, 20)
    allPosts.push(...posts)
  }

  // 3. Sort and limit
  const sorted = allPosts.sort((a, b) => b.timestamp - a.timestamp)
  return sorted.slice(0, limit)
}
```

## Real-Time Updates with JungleBus

JungleBus provides real-time streaming of BSocial transactions:

```typescript
import { JungleBusClient } from '@gorillapool/js-junglebus'

const JUNGLEBUS_URL = 'https://junglebus.gorillapool.io'

const subscribeToSocial = async (callback: (post: any) => void) => {
  const client = new JungleBusClient(JUNGLEBUS_URL, {
    useSSL: true,
    onConnected: () => console.log('Connected to JungleBus'),
    onError: (err) => console.error('JungleBus error:', err)
  })

  // Subscribe to BSocial transactions
  const subscription = {
    id: 'bsocial-feed',
    filters: {
      scripts: [
        '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5' // MAP prefix
      ]
    }
  }

  client.Subscribe(subscription.id, subscription.filters, (tx) => {
    // Parse transaction
    const parsed = parseBSocialTx(tx)
    if (parsed) {
      callback(parsed)
    }
  })
}

// Parse incoming transaction
const parseBSocialTx = (tx: any): BSocialPost | null => {
  try {
    // Extract OP_RETURN data
    const script = tx.vout.find((out: any) =>
      out.scriptPubKey.hex.startsWith('006a') // OP_FALSE OP_RETURN
    )

    if (!script) return null

    // Parse BMAP protocols from script
    const chunks = parseScriptChunks(script.scriptPubKey.hex)

    const bData = extractProtocol(chunks, '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut')
    const mapData = extractProtocol(chunks, '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5')
    const aipData = extractProtocol(chunks, '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva')

    return {
      txid: tx.txid,
      content: bData?.content || '',
      author: {
        address: aipData?.address || ''
      },
      timestamp: parseInt(mapData?.timestamp || '0'),
      type: mapData?.type || 'post',
      parentTxid: mapData?.tx,
      likes: 0,
      replies: 0
    }
  } catch (error) {
    console.error('Failed to parse BSocial tx:', error)
    return null
  }
}
```

## Building a BSocial Client

### Complete Example: Micro-Blogging App

```typescript
import { Transaction, PrivateKey, P2PKH, Script } from '@bsv/sdk'

class BSocialClient {
  private identityKey: PrivateKey
  private paymentKey: PrivateKey
  private apiUrl = 'https://api.sigmaidentity.com/api/v1'

  constructor(identityWif: string, paymentWif: string) {
    this.identityKey = PrivateKey.fromWif(identityWif)
    this.paymentKey = PrivateKey.fromWif(paymentWif)
  }

  // Post creation
  async post(content: string): Promise<string> {
    const utxos = await this.getUTXOs()
    const tx = await createBSocialPost(
      { content, app: 'myblog' },
      utxos
    )

    const txid = await this.broadcast(tx)
    return txid
  }

  // Reply to post
  async reply(parentTxid: string, content: string): Promise<string> {
    const utxos = await this.getUTXOs()
    const tx = await createReply(
      { content, parentTxid, app: 'myblog' },
      utxos
    )

    const txid = await this.broadcast(tx)
    return txid
  }

  // Like post
  async like(txid: string, emoji = '❤️'): Promise<string> {
    const utxos = await this.getUTXOs()
    const tx = await createLike(
      { txid, emoji, app: 'myblog' },
      utxos
    )

    const likeTxid = await this.broadcast(tx)
    return likeTxid
  }

  // Follow user
  async follow(address: string): Promise<string> {
    const utxos = await this.getUTXOs()
    const tx = await createFollow(
      { followAddress: address, app: 'myblog' },
      utxos
    )

    const txid = await this.broadcast(tx)
    return txid
  }

  // Get user feed
  async getFeed(address?: string, limit = 50): Promise<BSocialPost[]> {
    const targetAddress = address || this.identityKey.toAddress().toString()
    return await buildUserFeed(targetAddress, limit)
  }

  // Get timeline (following)
  async getTimeline(limit = 100): Promise<BSocialPost[]> {
    const userAddress = this.identityKey.toAddress().toString()
    return await buildFollowingTimeline(userAddress, limit)
  }

  // Real-time subscription
  async subscribeToUpdates(callback: (post: BSocialPost) => void) {
    await subscribeToSocial(callback)
  }

  // Helper: Get UTXOs
  private async getUTXOs() {
    const address = this.paymentKey.toAddress().toString()
    const response = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/address/${address}/unspent`
    )
    return await response.json()
  }

  // Helper: Broadcast transaction
  private async broadcast(tx: Transaction): Promise<string> {
    const response = await fetch(
      'https://api.whatsonchain.com/v1/bsv/main/tx/raw',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ txhex: tx.toHex() })
      }
    )

    const result = await response.json()
    if (!result.txid && result.error) {
      throw new Error(result.error)
    }

    return result.txid || result
  }
}

// Usage
const client = new BSocialClient(
  process.env.IDENTITY_WIF!,
  process.env.PAYMENT_WIF!
)

// Post to blockchain
const txid = await client.post('Hello BSocial!')
console.log('Posted:', txid)

// Reply to post
await client.reply(txid, 'First reply!')

// Like the post
await client.like(txid, '👍')

// Get your feed
const feed = await client.getFeed()
console.log('Your posts:', feed)

// Subscribe to real-time updates
client.subscribeToUpdates((post) => {
  console.log('New post:', post)
})
```

## Best Practices

### 1. Efficient Data Storage

```typescript
// Bad: Storing large media on-chain
const badPost = {
  content: largeImageBuffer, // Expensive!
  mediaType: 'image/png'
}

// Good: Reference external media
const goodPost = {
  content: 'Check out this image!',
  mediaUrl: 'https://ordfs.network/abc123', // ORDFS or IPFS
  mediaType: 'image/png'
}
```

### 2. Proper Identity Management

```typescript
// Use separate keys for identity and payments
const identityKey = PrivateKey.fromWif(process.env.IDENTITY_WIF)
const paymentKey = PrivateKey.fromWif(process.env.PAYMENT_WIF)

// NEVER expose identity key in client-side code
// Use server-side signing for identity operations
```

### 3. Fee Optimization

```typescript
// Batch operations when possible
const batchPosts = async (posts: string[]) => {
  const tx = new Transaction()

  for (const content of posts) {
    const script = buildBSocialScript(content)
    tx.addOutput({ satoshis: 0, script })
  }

  // Single transaction for multiple posts
  return tx
}
```

### 4. Error Handling

```typescript
const safePost = async (content: string): Promise<string | null> => {
  try {
    const txid = await client.post(content)
    return txid
  } catch (error) {
    if (error.message.includes('insufficient funds')) {
      console.error('Need more BSV for transaction')
    } else if (error.message.includes('dust')) {
      console.error('Transaction output too small')
    } else {
      console.error('Post failed:', error)
    }
    return null
  }
}
```

## Hands-On Exercises

### Exercise 1: Simple Post Creator

Create a CLI tool that posts text to BSocial:

```typescript
// post.ts
import { BSocialClient } from './client'

const main = async () => {
  const content = process.argv[2]

  if (!content) {
    console.error('Usage: bun post.ts "Your message"')
    process.exit(1)
  }

  const client = new BSocialClient(
    process.env.IDENTITY_WIF!,
    process.env.PAYMENT_WIF!
  )

  console.log('Posting to blockchain...')
  const txid = await client.post(content)
  console.log('Posted! TX:', txid)
  console.log('View: https://whatsonchain.com/tx/' + txid)
}

main()
```

### Exercise 2: Feed Reader

Build a feed reader that displays posts:

```typescript
// feed.ts
const displayFeed = async (address: string) => {
  const client = new BSocialClient(
    process.env.IDENTITY_WIF!,
    process.env.PAYMENT_WIF!
  )

  const feed = await client.getFeed(address)

  console.log(`\n📱 Feed for ${address}\n`)

  for (const post of feed) {
    console.log('─'.repeat(50))
    console.log(`👤 ${post.author.name || post.author.address}`)
    console.log(`📝 ${post.content}`)
    console.log(`🕒 ${new Date(post.timestamp).toLocaleString()}`)
    console.log(`❤️  ${post.likes} | 💬 ${post.replies}`)
    console.log(`🔗 ${post.txid}`)
  }
}
```

### Exercise 3: Social Dashboard

Create a web app showing real-time social activity:

```typescript
// app.tsx
import { useEffect, useState } from 'react'

export default function SocialDashboard() {
  const [posts, setPosts] = useState<BSocialPost[]>([])

  useEffect(() => {
    const client = new BSocialClient(
      process.env.IDENTITY_WIF!,
      process.env.PAYMENT_WIF!
    )

    // Load initial feed
    client.getTimeline(50).then(setPosts)

    // Subscribe to updates
    client.subscribeToUpdates((newPost) => {
      setPosts(prev => [newPost, ...prev])
    })
  }, [])

  return (
    <div className="max-w-2xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">BSocial Timeline</h1>

      {posts.map(post => (
        <div key={post.txid} className="border p-4 mb-4 rounded">
          <div className="flex items-center gap-2 mb-2">
            <img
              src={post.author.avatar || '/default-avatar.png'}
              className="w-10 h-10 rounded-full"
            />
            <span className="font-medium">
              {post.author.name || post.author.address}
            </span>
          </div>

          <p className="mb-2">{post.content}</p>

          <div className="text-sm text-gray-500">
            {new Date(post.timestamp).toLocaleString()}
          </div>

          <div className="flex gap-4 mt-2">
            <button>❤️ {post.likes}</button>
            <button>💬 {post.replies}</button>
            <button>🔁 Repost</button>
          </div>
        </div>
      ))}
    </div>
  )
}
```

## Quiz

Test your BSocial knowledge:

1. **What three protocols make up a BSocial post?**
   - a) B://, MAP, HTTP
   - b) B://, MAP, AIP/SIGMA
   - c) MAP, AIP, P2PKH
   - d) B://, AIP, HTTPS

2. **What does the MAP protocol provide in BSocial?**
   - a) Content storage
   - b) Identity signatures
   - c) Structured metadata
   - d) Transaction fees

3. **How are replies linked to parent posts?**
   - a) Using parent's address
   - b) Using parent's transaction ID in MAP
   - c) Using parent's timestamp
   - d) Using parent's block height

4. **What is the B:// protocol prefix address?**
   - a) 1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5
   - b) 19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut
   - c) 15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva
   - d) 1SigmaAXL5h53A1KpjJZAso9ejv9uYmKN

5. **Which API provides indexed BSocial data?**
   - a) WhatsOnChain
   - b) Sigma Identity API
   - c) Bitcoin.com
   - d) Blockchain.info

6. **What provides real-time BSocial updates?**
   - a) HTTP polling
   - b) WebSockets
   - c) JungleBus streaming
   - d) Long polling

7. **What does AIP/SIGMA provide?**
   - a) Content encryption
   - b) Author attribution via signature
   - c) Fee calculation
   - d) Media storage

8. **Best practice for large images in BSocial?**
   - a) Store entire image on-chain
   - b) Store image in B:// protocol
   - c) Reference external URL (ORDFS/IPFS)
   - d) Don't include images

9. **What identifies a like transaction?**
   - a) MAP type='like' with referenced txid
   - b) B:// content='like'
   - c) AIP signature type
   - d) Special transaction format

10. **Why use separate identity and payment keys?**
    - a) Security and privacy
    - b) Faster transactions
    - c) Lower fees
    - d) Required by protocol

**Answers:** 1-b, 2-c, 3-b, 4-b, 5-b, 6-c, 7-b, 8-c, 9-a, 10-a

## Summary

In this lesson, you learned:

- BSocial protocol structure (B://, MAP, AIP/SIGMA)
- Creating posts, replies, likes, and reposts
- Following/unfollowing users
- Reading feeds from Sigma Identity API
- Real-time updates with JungleBus
- Building complete BSocial applications

BSocial represents the future of social media - permanent, censorship-resistant, and user-owned. Unlike traditional platforms, your data lives on the blockchain forever, accessible to any application that supports the protocol.

## Next Steps

- **Practice**: Create your own BSocial posts on mainnet
- **Build**: Develop a custom social client
- **Explore**: Study existing BSocial apps (Twetch, Bit.sv)
- **Advanced**: Learn BAP identity protocol for enhanced profiles
- **Continue**: Move to Module 6 - Bitcoin Attestation Protocol

## Additional Resources

- [BSocial GitHub](https://github.com/rohenaz/bsocial)
- [BMAP Specification](https://bmap.app/)
- [Sigma Identity API Docs](https://api.sigmaidentity.com/)
- [JungleBus Documentation](https://junglebus.gorillapool.io/)
- [BitcoinSchema.org](https://bitcoinschema.org/)

---

**Remember**: Every BSocial post costs a small amount of BSV (typically a few cents). The blockchain is permanent - think before you post!

**Key Insight**: BSocial isn't just "another social network" - it's a protocol. Anyone can build applications that read and write BSocial data, creating a truly interoperable social ecosystem.
