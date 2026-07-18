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

### 3. AIP Protocol (Identity)

The maintained `@1sat/actions` social-post action signs the preceding B:// and MAP
fields with AIP:

```typescript
// AIP (Author Identity Protocol)
[
  '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva', // AIP prefix
  'BITCOIN_ECDSA',                       // Algorithm
  identityAddress,                       // Signing address
  compactSignature                       // Compact signature bytes
]
```

SIGMA is a separate transaction-bound authorship protocol. Its identifier is the
literal string `SIGMA`, and its usual wire fields are
`SIGMA BSM <address> <compact-signature> <vin>`. The `BSM` field names the
signature algorithm inside SIGMA; it does not make SIGMA the same as Bitcoin
Signed Message.

### Complete BSocial Post Structure

```
OP_FALSE OP_RETURN
  | B:// Content
  | MAP Metadata
  | AIP Signature
```

## Creating BSocial Posts

### Setting Up

Install the action package and connect a BRC-100-compatible wallet. The resulting
`ctx` is a `OneSatContext`; it supplies the wallet used for identity signing,
funding, and broadcast.

```bash
bun add @1sat/actions
```

```typescript
import { createSocialPost, type OneSatContext } from '@1sat/actions'

declare const ctx: OneSatContext
```

### Simple Text Post

```typescript
const result = await createSocialPost.execute(ctx, {
  app: '1sat-university',
  content: 'Learning BSocial on BSV',
  contentType: 'text/plain',
  tags: ['bsv', 'education']
})

if (result.error) throw new Error(result.error)
console.log(result.txid)
```

The action builds B:// + MAP, applies an AIP signature with the current BAP identity,
creates the funded wallet action, and broadcasts it.

### Rich Content Post (Images, Video)

The current social action accepts `text/plain` or `text/markdown`. Put a media URL
in Markdown when you want a post to refer to media:

```bash
1sat social post \
  --content "![course diagram](https://example.com/diagram.png)" \
  --content-type text/markdown \
  --app 1sat-university
```

## Creating Replies

Replies reference the parent post's transaction ID:

```typescript
import {
  BSocial,
  BSocialActionType,
  BSocialContext,
  PrivateKeySigner
} from '@1sat/templates'

const replyScript = await BSocial.createPost({
  app: 'bsocial',
  type: BSocialActionType.POST,
  content: 'Great post!',
  context: BSocialContext.TX,
  contextValue: parentTxid,
  mediaType: 'text/plain',
  encoding: 'utf-8'
}, undefined, new PrivateKeySigner(identityKey))
```

This creates the protocol script. Funding and broadcast should go through a wallet
action; do not bolt a bsv.js-style fluent transaction builder onto it.

## Creating Likes

Likes are minimal transactions referencing the liked content:

```typescript
const likeScript = await BSocial.createLike({
  app: 'bsocial',
  type: BSocialActionType.LIKE,
  txid: likedTxid
}, new PrivateKeySigner(identityKey))
```

## Creating Reposts

The current `@1sat/templates` action enum does not define a `repost` action. Do not
invent a wire type and assume indexers will recognize it. A quoting application can
publish a normal post with `context: BSocialContext.TX` and the referenced transaction
ID, after confirming that convention with its consumers.

## Following and Unfollowing

### Follow User

```typescript
const followScript = await BSocial.createFollow({
  app: 'bsocial',
  type: BSocialActionType.FOLLOW,
  bapId: followedBapId
}, new PrivateKeySigner(identityKey))
```

### Unfollow User

The current template exports the `UNFOLLOW` enum value but no matching helper that
serializes the followed BAP ID. Treat unfollow construction as unsupported until the
template API supplies that wire path; do not hand-roll a different `address` field.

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
import {
  createSocialPost,
  type OneSatContext
} from '@1sat/actions'

class BSocialClient {
  constructor(private readonly ctx: OneSatContext) {}

  async post(content: string): Promise<string> {
    const result = await createSocialPost.execute(this.ctx, {
      app: 'myblog',
      content,
      contentType: 'text/plain'
    })
    if (result.error) throw new Error(result.error)
    if (!result.txid) throw new Error('No transaction ID returned')
    return result.txid
  }

  // Get user feed
  async getFeed(address: string, limit = 50): Promise<BSocialPost[]> {
    return buildUserFeed(address, limit)
  }

  // Real-time subscription
  async subscribeToUpdates(callback: (post: BSocialPost) => void) {
    await subscribeToSocial(callback)
  }

}

// Usage
declare const ctx: OneSatContext
const client = new BSocialClient(ctx)

// Post to blockchain
const txid = await client.post('Hello BSocial!')
console.log('Posted:', txid)

// Get your feed
const feed = await client.getFeed(authorAddress)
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
// Publish through the action so each post gets the correct AIP signature,
// wallet funding, and broadcast lifecycle.
const results = []
for (const content of posts) {
  results.push(await createSocialPost.execute(ctx, {
    app: 'myblog',
    content,
    contentType: 'text/plain'
  }))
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

  console.log(`\n Feed for ${address}\n`)

  for (const post of feed) {
    console.log('─'.repeat(50))
    console.log(` ${post.author.name || post.author.address}`)
    console.log(` ${post.content}`)
    console.log(` ${new Date(post.timestamp).toLocaleString()}`)
    console.log(`  ${post.likes} |  ${post.replies}`)
    console.log(` ${post.txid}`)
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
            <button> {post.likes}</button>
            <button> {post.replies}</button>
            <button> Repost</button>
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
   - b) B://, MAP, AIP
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
   - d) SIGMA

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

7. **What does AIP provide in a social post?**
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

- BSocial protocol structure (B://, MAP, AIP)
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
