# Lesson 13.3: Caching Strategies

## Why Caching is Special for Blockchain Data

Blockchain data has unique caching characteristics:
- **Immutable transactions**: Once confirmed, transaction data never changes
- **Mutable state**: UTXO sets and balances change with each block
- **Predictable invalidation**: Block confirmations trigger cache updates
- **High read/write ratio**: Reads vastly outnumber writes

These properties enable aggressive caching strategies that dramatically reduce API latency and costs.

## Learning Objectives

After this lesson, you will:
- Design multi-tier cache architectures
- Implement cache invalidation strategies for blockchain data
- Use Redis effectively for API caching
- Configure CDN edge caching
- Implement ETags and conditional requests
- Build cache warming and preloading systems

## Understanding Blockchain Data Mutability

### Immutable Data (Cache Forever)

```typescript
// These never change once written to blockchain
const immutableData = {
  // Confirmed transactions
  transaction: {
    txid: 'abc123...',
    hex: '0100000001...',
    inputs: [...],
    outputs: [...]
  },

  // Block data
  block: {
    hash: 'def456...',
    height: 800000,
    transactions: [...]
  },

  // Inscription content
  inscription: {
    txid: 'ghi789...',
    content: 'base64data...',
    contentType: 'image/png'
  }
}

// Cache indefinitely with very long TTL
const IMMUTABLE_TTL = 60 * 60 * 24 * 365 // 1 year
```

### Mutable Data (Cache with Care)

```typescript
// These change frequently
const mutableData = {
  // Address balance (changes with every tx)
  balance: {
    address: '1abc...',
    confirmed: 100000,
    unconfirmed: 5000
  },

  // UTXO set (changes on spend/receive)
  utxos: [
    { txid: 'xxx', vout: 0, satoshis: 50000 }
  ],

  // Token holdings (changes on transfers)
  tokenBalance: {
    tokenId: 'TOKEN_0',
    amount: 1000
  },

  // Market data (changes constantly)
  price: {
    tokenId: 'TOKEN_0',
    price: 100,
    volume24h: 50000
  }
}

// Short TTL with smart invalidation
const MUTABLE_TTL = 60 // 1 minute max
```

## Multi-Tier Cache Architecture

### Architecture Overview

```
Request Flow:
[Client] -> [CDN Edge] -> [Application Cache] -> [Redis] -> [Database/Blockchain]
                                    |                           |
                               L1 Memory                    L2 Redis
                              (fastest)                    (shared)
```

### Implementation

```typescript
import { Redis } from '@upstash/redis'
import { LRUCache } from 'lru-cache'

// L1: In-memory LRU cache (per-instance, fastest)
const memoryCache = new LRUCache<string, unknown>({
  max: 1000,                    // Max items
  maxSize: 50 * 1024 * 1024,    // 50MB max
  sizeCalculation: (value) => JSON.stringify(value).length,
  ttl: 60 * 1000                // 1 minute default
})

// L2: Redis cache (shared across instances)
const redis = Redis.fromEnv()

// Cache service with multi-tier support
class CacheService {
  // Get from cache with fallback
  async get<T>(
    key: string,
    options: {
      ttl?: number
      l1?: boolean
      l2?: boolean
    } = {}
  ): Promise<T | null> {
    const { l1 = true, l2 = true } = options

    // Try L1 (memory) first
    if (l1) {
      const memResult = memoryCache.get(key) as T | undefined
      if (memResult !== undefined) {
        return memResult
      }
    }

    // Try L2 (Redis)
    if (l2) {
      const redisResult = await redis.get<T>(key)
      if (redisResult !== null) {
        // Backfill L1
        if (l1) {
          memoryCache.set(key, redisResult)
        }
        return redisResult
      }
    }

    return null
  }

  // Set in cache
  async set<T>(
    key: string,
    value: T,
    options: {
      ttl?: number
      l1?: boolean
      l2?: boolean
    } = {}
  ): Promise<void> {
    const { ttl = 60, l1 = true, l2 = true } = options

    // Set in L1
    if (l1) {
      memoryCache.set(key, value, { ttl: ttl * 1000 })
    }

    // Set in L2
    if (l2) {
      await redis.setex(key, ttl, value)
    }
  }

  // Delete from all tiers
  async delete(key: string): Promise<void> {
    memoryCache.delete(key)
    await redis.del(key)
  }

  // Pattern-based deletion
  async deletePattern(pattern: string): Promise<void> {
    // Clear matching keys from L1
    for (const key of memoryCache.keys()) {
      if (this.matchPattern(key, pattern)) {
        memoryCache.delete(key)
      }
    }

    // Clear from L2 (Redis)
    const keys = await redis.keys(pattern)
    if (keys.length > 0) {
      await redis.del(...keys)
    }
  }

  private matchPattern(key: string, pattern: string): boolean {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$')
    return regex.test(key)
  }
}

const cache = new CacheService()
```

### Cache-Aside Pattern

```typescript
// Standard cache-aside pattern
async function getTransaction(txid: string) {
  const cacheKey = `tx:${txid}`

  // Try cache first
  const cached = await cache.get<Transaction>(cacheKey)
  if (cached) {
    return cached
  }

  // Fetch from source
  const tx = await fetchFromBlockchain(txid)

  // Store in cache (immutable, long TTL)
  await cache.set(cacheKey, tx, {
    ttl: 60 * 60 * 24 * 30, // 30 days for confirmed tx
    l1: true,
    l2: true
  })

  return tx
}

// With cache wrapper function
async function cached<T>(
  key: string,
  fetchFn: () => Promise<T>,
  options: { ttl?: number; stale?: boolean } = {}
): Promise<T> {
  const { ttl = 60, stale = false } = options

  // Try cache
  const cachedValue = await cache.get<T>(key)
  if (cachedValue !== null) {
    // Optional: refresh in background for stale-while-revalidate
    if (stale) {
      refreshInBackground(key, fetchFn, ttl)
    }
    return cachedValue
  }

  // Fetch and cache
  const value = await fetchFn()
  await cache.set(key, value, { ttl })

  return value
}

// Background refresh for stale-while-revalidate
async function refreshInBackground<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number
) {
  // Non-blocking refresh
  setTimeout(async () => {
    try {
      const value = await fetchFn()
      await cache.set(key, value, { ttl })
    } catch (error) {
      console.error(`Background refresh failed for ${key}:`, error)
    }
  }, 0)
}
```

## Cache Invalidation Strategies

### Time-Based Invalidation

```typescript
// Different TTLs for different data types
const cacheTTLs = {
  // Immutable blockchain data
  transaction: 60 * 60 * 24 * 365,    // 1 year
  block: 60 * 60 * 24 * 365,          // 1 year
  inscription: 60 * 60 * 24 * 365,    // 1 year

  // Semi-stable data
  tokenMetadata: 60 * 60 * 24,        // 1 day
  collectionInfo: 60 * 60,            // 1 hour

  // Frequently changing
  balance: 30,                         // 30 seconds
  utxos: 30,                          // 30 seconds
  price: 10,                          // 10 seconds
  orderBook: 5,                       // 5 seconds

  // Real-time
  mempool: 0                          // No cache
}

function getCacheTTL(dataType: keyof typeof cacheTTLs): number {
  return cacheTTLs[dataType] || 60
}
```

### Event-Based Invalidation

```typescript
import {
  JungleBusClient,
  type JungleBusSubscription,
  type Transaction as JungleBusTransaction
} from '@gorillapool/js-junglebus'
import { Transaction } from '@bsv/sdk'

// Subscribe to blockchain events for cache invalidation
class CacheInvalidator {
  private redis: Redis
  private jungleBus = new JungleBusClient('junglebus.gorillapool.io', {
    protocol: 'protobuf',
    useSSL: true
  })
  private subscription: JungleBusSubscription | null = null

  constructor(redis: Redis) {
    this.redis = redis
  }

  async start() {
    const subscriptionId = process.env.JUNGLEBUS_SUBSCRIPTION_ID
    if (!subscriptionId) throw new Error('JUNGLEBUS_SUBSCRIPTION_ID is required')

    const tip = await fetch(
      'https://junglebus.gorillapool.io/v1/block_header/tip'
    ).then((response) => response.json() as Promise<{ height: number }>)

    this.subscription = await this.jungleBus.Subscribe(
      subscriptionId,
      tip.height,
      (event) => void this.handleTransaction(event),
      undefined,
      (error) => console.error('JungleBus error:', error)
    )
  }

  private async handleTransaction(event: JungleBusTransaction) {
    const tx = Transaction.fromHex(event.transaction)
    console.log(`Transaction ${event.id} mined at ${event.block_height}`)

    for (const output of tx.outputs) {
      const address = output.lockingScript.toAddress()
      if (address) await this.invalidateAddressCache(address)
    }

    // Invalidate mempool cache
    await this.redis.del('mempool:*')

    // Update block height cache
    await this.redis.set('chain:height', event.block_height)
  }

  private async invalidateAddressCache(address: string) {
    // Delete all cache keys for this address
    await cache.deletePattern(`balance:${address}`)
    await cache.deletePattern(`utxos:${address}*`)
    await cache.deletePattern(`tokens:${address}*`)
    await cache.deletePattern(`history:${address}*`)
  }

  stop() {
    this.subscription?.UnSubscribe()
    this.subscription = null
  }
}
```

### Write-Through Invalidation

```typescript
// Invalidate on write operations
async function broadcastTransaction(hex: string): Promise<BroadcastResult> {
  const tx = Transaction.fromHex(hex)

  // Broadcast first
  const result = await broadcaster.broadcast(hex)

  // Invalidate affected caches immediately
  await invalidateTransactionCaches(tx)

  return result
}

async function invalidateTransactionCaches(tx: Transaction) {
  const affectedAddresses = new Set<string>()

  // Collect all affected addresses
  for (const input of tx.inputs) {
    const prevOutput = await getPreviousOutput(input)
    if (prevOutput?.address) {
      affectedAddresses.add(prevOutput.address)
    }
  }

  for (const output of tx.outputs) {
    const address = output.script?.toAddress()
    if (address) {
      affectedAddresses.add(address)
    }
  }

  // Invalidate all at once
  await Promise.all(
    Array.from(affectedAddresses).map(addr =>
      cache.deletePattern(`*:${addr}:*`)
    )
  )
}
```

## ETags and Conditional Requests

### Implementing ETags

```typescript
import { createHash } from 'crypto'

// Generate ETag from data
function generateETag(data: unknown): string {
  const hash = createHash('sha256')
    .update(JSON.stringify(data))
    .digest('hex')
    .slice(0, 16)
  return `"${hash}"`
}

// ETag middleware
async function etagMiddleware(c: Context, next: Next) {
  await next()

  // Only for successful GET responses
  if (c.req.method !== 'GET' || c.res.status !== 200) {
    return
  }

  try {
    const body = await c.res.clone().json()
    const etag = generateETag(body)

    // Check If-None-Match header
    const ifNoneMatch = c.req.header('If-None-Match')
    if (ifNoneMatch === etag) {
      return c.body(null, 304)
    }

    // Set ETag header
    c.header('ETag', etag)
  } catch {
    // Response not JSON, skip
  }
}

// Usage in routes
app.get('/api/v1/transactions/:txid', async (c) => {
  const txid = c.req.param('txid')

  // Check for cached ETag
  const cachedETag = await cache.get<string>(`etag:tx:${txid}`)
  const ifNoneMatch = c.req.header('If-None-Match')

  if (cachedETag && ifNoneMatch === cachedETag) {
    return c.body(null, 304)
  }

  const tx = await getTransaction(txid)
  const etag = generateETag(tx)

  // Cache the ETag
  await cache.set(`etag:tx:${txid}`, etag, { ttl: 86400 })

  c.header('ETag', etag)
  c.header('Cache-Control', 'public, max-age=31536000') // Immutable tx

  return c.json({ data: tx })
})
```

### Cache-Control Headers

```typescript
// Cache-Control header configuration
const cacheControlPresets = {
  // Immutable blockchain data
  immutable: 'public, max-age=31536000, immutable',

  // Semi-stable data
  stable: 'public, max-age=3600, stale-while-revalidate=86400',

  // Frequently changing
  dynamic: 'public, max-age=30, stale-while-revalidate=60',

  // User-specific data
  private: 'private, max-age=60, must-revalidate',

  // Real-time data
  noCache: 'no-store, no-cache, must-revalidate'
}

// Middleware to set Cache-Control based on route
function cacheControl(preset: keyof typeof cacheControlPresets) {
  return async (c: Context, next: Next) => {
    await next()

    if (c.res.status === 200) {
      c.header('Cache-Control', cacheControlPresets[preset])
    }
  }
}

// Apply to routes
app.get('/api/v1/transactions/:txid',
  cacheControl('immutable'),
  getTransaction
)

app.get('/api/v1/addresses/:address/balance',
  cacheControl('dynamic'),
  getBalance
)

app.get('/api/v1/me/settings',
  cacheControl('private'),
  getSettings
)
```

## Edge Caching with Vercel

### Vercel Edge Config

```typescript
// Configure edge caching in Vercel
// vercel.json
{
  "headers": [
    {
      "source": "/api/v1/transactions/:txid",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, s-maxage=31536000, immutable"
        }
      ]
    },
    {
      "source": "/api/v1/tokens",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, s-maxage=60, stale-while-revalidate=300"
        }
      ]
    },
    {
      "source": "/api/v1/addresses/:address/balance",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, s-maxage=10, stale-while-revalidate=30"
        }
      ]
    }
  ]
}
```

### Edge Function with Caching

```typescript
// api/transactions/[txid].ts - Vercel Edge Function
export const runtime = 'edge'

export default async function handler(request: Request) {
  const url = new URL(request.url)
  const txid = url.pathname.split('/').pop()

  // Check cache first
  const cacheKey = `tx:${txid}`
  const cached = await kv.get(cacheKey)

  if (cached) {
    return new Response(JSON.stringify({ data: cached }), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=31536000, immutable',
        'X-Cache': 'HIT'
      }
    })
  }

  // Fetch from origin
  const tx = await fetchTransaction(txid)

  // Store in edge cache
  await kv.set(cacheKey, tx)

  return new Response(JSON.stringify({ data: tx }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, s-maxage=31536000, immutable',
      'X-Cache': 'MISS'
    }
  })
}
```

## Cache Warming and Preloading

### Proactive Cache Warming

```typescript
// Cache warmer for popular data
class CacheWarmer {
  private redis: Redis
  private cache: CacheService

  constructor(redis: Redis, cache: CacheService) {
    this.redis = redis
    this.cache = cache
  }

  // Warm cache on startup
  async warmOnStartup() {
    console.log('Warming cache...')

    await Promise.all([
      this.warmPopularTokens(),
      this.warmRecentBlocks(),
      this.warmTopCollections()
    ])

    console.log('Cache warming complete')
  }

  // Warm popular tokens
  private async warmPopularTokens() {
    const popularTokens = await this.getPopularTokenIds()

    for (const tokenId of popularTokens) {
      const token = await fetchToken(tokenId)
      await this.cache.set(`token:${tokenId}`, token, {
        ttl: 3600 // 1 hour
      })
    }
  }

  // Warm recent blocks
  private async warmRecentBlocks() {
    const currentHeight = await getCurrentBlockHeight()

    // Cache last 10 blocks
    for (let i = 0; i < 10; i++) {
      const height = currentHeight - i
      const block = await fetchBlock(height)
      await this.cache.set(`block:${height}`, block, {
        ttl: 86400 * 365 // 1 year
      })
    }
  }

  // Warm top collections
  private async warmTopCollections() {
    const topCollections = await getTopCollections(50)

    for (const collection of topCollections) {
      await this.cache.set(`collection:${collection.id}`, collection, {
        ttl: 3600
      })
    }
  }

  // Get popular token IDs from analytics
  private async getPopularTokenIds(): Promise<string[]> {
    // Use Redis sorted set of popular tokens
    const popular = await this.redis.zrevrange<string[]>(
      'popular:tokens',
      0,
      99
    )
    return popular || []
  }
}

// Run cache warming
const warmer = new CacheWarmer(redis, cache)
await warmer.warmOnStartup()
```

### Scheduled Cache Refresh

```typescript
// Cron job for cache maintenance
// api/cron/cache-refresh.ts
export const runtime = 'edge'
export const dynamic = 'force-dynamic'

export async function GET() {
  const start = Date.now()

  // Refresh time-sensitive caches
  await Promise.all([
    refreshPriceCache(),
    refreshLeaderboards(),
    refreshTrendingTokens()
  ])

  const duration = Date.now() - start

  return Response.json({
    success: true,
    refreshed: ['prices', 'leaderboards', 'trending'],
    duration
  })
}

async function refreshPriceCache() {
  const tokens = await getActiveTokens()

  for (const token of tokens) {
    const price = await fetchCurrentPrice(token.id)
    await cache.set(`price:${token.id}`, price, { ttl: 60 })
  }
}

async function refreshTrendingTokens() {
  const trending = await calculateTrendingTokens()
  await cache.set('trending:tokens', trending, { ttl: 300 })
}
```

## Cache Metrics and Monitoring

```typescript
// Cache performance tracking
class CacheMetrics {
  private redis: Redis

  constructor(redis: Redis) {
    this.redis = redis
  }

  async recordHit(key: string) {
    const today = new Date().toISOString().split('T')[0]
    await this.redis.hincrby(`cache:hits:${today}`, this.getCacheType(key), 1)
  }

  async recordMiss(key: string) {
    const today = new Date().toISOString().split('T')[0]
    await this.redis.hincrby(`cache:misses:${today}`, this.getCacheType(key), 1)
  }

  async getStats(date: string): Promise<CacheStats> {
    const hits = await this.redis.hgetall<Record<string, number>>(`cache:hits:${date}`) || {}
    const misses = await this.redis.hgetall<Record<string, number>>(`cache:misses:${date}`) || {}

    const totalHits = Object.values(hits).reduce((a, b) => a + b, 0)
    const totalMisses = Object.values(misses).reduce((a, b) => a + b, 0)

    return {
      date,
      totalHits,
      totalMisses,
      hitRate: totalHits / (totalHits + totalMisses),
      byType: Object.keys({ ...hits, ...misses }).map(type => ({
        type,
        hits: hits[type] || 0,
        misses: misses[type] || 0,
        hitRate: (hits[type] || 0) / ((hits[type] || 0) + (misses[type] || 0))
      }))
    }
  }

  private getCacheType(key: string): string {
    return key.split(':')[0] || 'unknown'
  }
}

// Instrumented cache wrapper
class InstrumentedCache extends CacheService {
  private metrics: CacheMetrics

  constructor(metrics: CacheMetrics) {
    super()
    this.metrics = metrics
  }

  async get<T>(key: string, options = {}): Promise<T | null> {
    const result = await super.get<T>(key, options)

    if (result !== null) {
      await this.metrics.recordHit(key)
    } else {
      await this.metrics.recordMiss(key)
    }

    return result
  }
}
```

## Complete Caching Example

```typescript
import { Hono } from 'hono'
import { Redis } from '@upstash/redis'
import { LRUCache } from 'lru-cache'

const app = new Hono()
const redis = Redis.fromEnv()

// Initialize cache layers
const memoryCache = new LRUCache<string, unknown>({
  max: 500,
  ttl: 60 * 1000
})

const cache = new CacheService()

// Transaction endpoint with full caching
app.get('/api/v1/transactions/:txid', async (c) => {
  const txid = c.req.param('txid')
  const cacheKey = `tx:${txid}`

  // Check ETag for conditional request
  const ifNoneMatch = c.req.header('If-None-Match')
  const cachedETag = await cache.get<string>(`etag:${cacheKey}`)

  if (ifNoneMatch && ifNoneMatch === cachedETag) {
    return c.body(null, 304)
  }

  // Try cache
  let tx = await cache.get<Transaction>(cacheKey)

  if (!tx) {
    // Fetch from source
    tx = await fetchTransaction(txid)

    // Cache with long TTL (immutable)
    await cache.set(cacheKey, tx, { ttl: 86400 * 365 })
  }

  // Generate and cache ETag
  const etag = generateETag(tx)
  await cache.set(`etag:${cacheKey}`, etag, { ttl: 86400 })

  // Set cache headers
  c.header('ETag', etag)
  c.header('Cache-Control', 'public, max-age=31536000, immutable')
  c.header('X-Cache', tx ? 'HIT' : 'MISS')

  return c.json({ data: tx })
})

// Balance endpoint with short TTL
app.get('/api/v1/addresses/:address/balance', async (c) => {
  const address = c.req.param('address')
  const cacheKey = `balance:${address}`

  // Short-lived cache for mutable data
  const balance = await cached(
    cacheKey,
    () => fetchBalance(address),
    { ttl: 30, stale: true }
  )

  c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60')

  return c.json({ data: balance })
})

export default app
```

## Hands-On Exercise

### Exercise 1: Implement Multi-Tier Cache

Build a caching system with:
- L1: In-memory LRU (100 items, 1 minute TTL)
- L2: Redis (1 hour TTL)
- Automatic backfill from L2 to L1

### Exercise 2: Cache Invalidation System

Create an invalidation system that:
- Subscribes to JungleBus block events
- Invalidates affected address caches
- Logs invalidation stats

### Exercise 3: ETag Implementation

Implement ETags for:
- Transaction endpoints
- Token metadata endpoints
- Handle If-None-Match headers correctly

## Key Takeaways

1. **Blockchain immutability enables aggressive caching** for confirmed data
2. **Multi-tier caching** balances speed and shared state
3. **Event-based invalidation** is more efficient than TTL alone
4. **ETags save bandwidth** for unchanged resources
5. **Edge caching** reduces origin load and global latency
6. **Cache warming** improves cold start performance

## Check Your Understanding

1. Why can transaction data be cached indefinitely?
2. What's the difference between L1 and L2 cache?
3. When should you use stale-while-revalidate?
4. How do ETags reduce bandwidth usage?
5. What triggers cache invalidation for address balances?
6. How does edge caching differ from application caching?

## What's Next

The next lesson covers webhook systems for delivering blockchain events to external systems reliably.

[Continue to Lesson 13.4: Webhook Systems](./lesson-04-webhooks.md)

---

## Additional Resources

- [HTTP Caching (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching)
- [Vercel Edge Caching](https://vercel.com/docs/edge-network/caching)
- [Redis Caching Patterns](https://redis.io/docs/manual/patterns/)
- [LRU Cache Implementation](https://www.npmjs.com/package/lru-cache)
- [Stale-While-Revalidate Explained](https://web.dev/stale-while-revalidate/)

---

**Tip**: Start with conservative TTLs and increase them as you understand data access patterns. Monitor cache hit rates to identify optimization opportunities.
