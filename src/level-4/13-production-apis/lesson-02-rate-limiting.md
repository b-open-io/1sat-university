# Lesson 13.2: Rate Limiting and DDoS Protection

## Why Rate Limiting Matters for BSV APIs

BSV APIs face unique challenges:
- **Financial Operations**: Each API call might trigger real transactions
- **Resource Costs**: Blockchain lookups and broadcasts consume resources
- **Abuse Vectors**: Free APIs attract bots and scrapers
- **Fair Access**: Heavy users shouldn't impact everyone else

Rate limiting protects your infrastructure and ensures fair access for all users.

## Learning Objectives

After this lesson, you will:
- Understand rate limiting algorithms and their tradeoffs
- Implement Redis-based distributed rate limiting
- Design tiered rate limits for different user classes
- Build DDoS mitigation strategies
- Detect and block abusive patterns
- Handle rate limit responses gracefully

## Rate Limiting Algorithms

### Token Bucket Algorithm

The token bucket is ideal for allowing bursts while enforcing average rates:

```typescript
// Token bucket concept
interface TokenBucket {
  tokens: number        // Current tokens available
  capacity: number      // Maximum tokens
  refillRate: number    // Tokens added per second
  lastRefill: number    // Timestamp of last refill
}

class TokenBucketLimiter {
  private buckets = new Map<string, TokenBucket>()

  constructor(
    private capacity: number,
    private refillRate: number
  ) {}

  async consume(key: string, tokens: number = 1): Promise<boolean> {
    const now = Date.now()
    let bucket = this.buckets.get(key)

    if (!bucket) {
      bucket = {
        tokens: this.capacity,
        capacity: this.capacity,
        refillRate: this.refillRate,
        lastRefill: now
      }
      this.buckets.set(key, bucket)
    }

    // Calculate tokens to add since last refill
    const elapsed = (now - bucket.lastRefill) / 1000
    const tokensToAdd = elapsed * this.refillRate
    bucket.tokens = Math.min(bucket.capacity, bucket.tokens + tokensToAdd)
    bucket.lastRefill = now

    // Check if we have enough tokens
    if (bucket.tokens >= tokens) {
      bucket.tokens -= tokens
      return true
    }

    return false
  }

  getRemaining(key: string): number {
    const bucket = this.buckets.get(key)
    return bucket ? Math.floor(bucket.tokens) : this.capacity
  }
}

// Usage: 100 requests per minute with burst of 20
const limiter = new TokenBucketLimiter(20, 100 / 60)

if (await limiter.consume(userId)) {
  // Process request
} else {
  // Rate limited
}
```

### Sliding Window Algorithm

More accurate than fixed windows, prevents boundary exploits:

```typescript
import { Redis } from '@upstash/redis'

class SlidingWindowLimiter {
  constructor(
    private redis: Redis,
    private windowMs: number,
    private maxRequests: number
  ) {}

  async isAllowed(key: string): Promise<{
    allowed: boolean
    remaining: number
    resetAt: number
  }> {
    const now = Date.now()
    const windowStart = now - this.windowMs
    const redisKey = `ratelimit:${key}`

    // Use Redis sorted set for sliding window
    const pipeline = this.redis.pipeline()

    // Remove expired entries
    pipeline.zremrangebyscore(redisKey, 0, windowStart)

    // Count requests in current window
    pipeline.zcard(redisKey)

    // Add current request with timestamp as score
    pipeline.zadd(redisKey, { score: now, member: `${now}:${Math.random()}` })

    // Set TTL on the key
    pipeline.expire(redisKey, Math.ceil(this.windowMs / 1000))

    const results = await pipeline.exec()
    const count = results[1] as number

    const allowed = count < this.maxRequests
    const remaining = Math.max(0, this.maxRequests - count - 1)
    const resetAt = now + this.windowMs

    return { allowed, remaining, resetAt }
  }
}
```

### Fixed Window Counter

Simple but has boundary issues:

```typescript
class FixedWindowLimiter {
  constructor(
    private redis: Redis,
    private windowMs: number,
    private maxRequests: number
  ) {}

  async isAllowed(key: string): Promise<boolean> {
    const window = Math.floor(Date.now() / this.windowMs)
    const redisKey = `ratelimit:${key}:${window}`

    const count = await this.redis.incr(redisKey)

    if (count === 1) {
      // Set expiry on first request in window
      await this.redis.expire(redisKey, Math.ceil(this.windowMs / 1000))
    }

    return count <= this.maxRequests
  }
}
```

## Production Rate Limiting with Upstash

### Upstash Ratelimit SDK

```typescript
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

// Initialize Redis from environment
const redis = Redis.fromEnv()

// Create rate limiters for different use cases
const rateLimiters = {
  // Standard API rate limit: 100 requests per 10 seconds
  api: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(100, '10 s'),
    analytics: true,
    prefix: 'ratelimit:api'
  }),

  // Broadcast endpoint: 10 per minute (costs real money)
  broadcast: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, '1 m'),
    analytics: true,
    prefix: 'ratelimit:broadcast'
  }),

  // Authentication: 5 attempts per minute
  auth: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, '1 m'),
    analytics: true,
    prefix: 'ratelimit:auth'
  }),

  // Search/expensive queries: 20 per minute
  search: new Ratelimit({
    redis,
    limiter: Ratelimit.tokenBucket(20, '1 m', 5),
    analytics: true,
    prefix: 'ratelimit:search'
  })
}

// Rate limit middleware factory
function createRateLimitMiddleware(
  limiterType: keyof typeof rateLimiters,
  getIdentifier: (c: Context) => string
) {
  return async (c: Context, next: Next) => {
    const identifier = getIdentifier(c)
    const limiter = rateLimiters[limiterType]

    const { success, limit, remaining, reset } = await limiter.limit(identifier)

    // Set rate limit headers
    c.header('X-RateLimit-Limit', limit.toString())
    c.header('X-RateLimit-Remaining', remaining.toString())
    c.header('X-RateLimit-Reset', reset.toString())

    if (!success) {
      c.header('Retry-After', Math.ceil((reset - Date.now()) / 1000).toString())

      return c.json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please try again later.',
          retryAfter: Math.ceil((reset - Date.now()) / 1000)
        }
      }, 429)
    }

    await next()
  }
}
```

### Applying Rate Limits

```typescript
import { Hono } from 'hono'

const app = new Hono()

// Get identifier from request
const getIpIdentifier = (c: Context) => {
  return c.req.header('CF-Connecting-IP') ||
         c.req.header('X-Forwarded-For')?.split(',')[0] ||
         'unknown'
}

const getUserIdentifier = (c: Context) => {
  // Prefer authenticated user ID, fall back to IP
  const userId = c.get('userId')
  if (userId) return `user:${userId}`
  return `ip:${getIpIdentifier(c)}`
}

// Apply different rate limits per endpoint
app.get('/api/v1/transactions/:txid',
  createRateLimitMiddleware('api', getUserIdentifier),
  getTransaction
)

app.post('/api/v1/transactions',
  createRateLimitMiddleware('broadcast', getUserIdentifier),
  broadcastTransaction
)

app.get('/api/v1/search',
  createRateLimitMiddleware('search', getUserIdentifier),
  searchTokens
)

app.post('/api/v1/auth/challenge',
  createRateLimitMiddleware('auth', getIpIdentifier),
  createAuthChallenge
)
```

## Tiered Rate Limiting

### User Tiers Based on Authentication

```typescript
enum UserTier {
  ANONYMOUS = 'anonymous',
  FREE = 'free',
  PRO = 'pro',
  ENTERPRISE = 'enterprise'
}

interface TierLimits {
  requestsPerMinute: number
  broadcastsPerHour: number
  searchesPerMinute: number
  burstMultiplier: number
}

const tierLimits: Record<UserTier, TierLimits> = {
  [UserTier.ANONYMOUS]: {
    requestsPerMinute: 30,
    broadcastsPerHour: 5,
    searchesPerMinute: 5,
    burstMultiplier: 1
  },
  [UserTier.FREE]: {
    requestsPerMinute: 100,
    broadcastsPerHour: 50,
    searchesPerMinute: 20,
    burstMultiplier: 2
  },
  [UserTier.PRO]: {
    requestsPerMinute: 500,
    broadcastsPerHour: 500,
    searchesPerMinute: 100,
    burstMultiplier: 5
  },
  [UserTier.ENTERPRISE]: {
    requestsPerMinute: 5000,
    broadcastsPerHour: 5000,
    searchesPerMinute: 1000,
    burstMultiplier: 10
  }
}

// Dynamic rate limiter based on user tier
class TieredRateLimiter {
  private redis: Redis

  constructor(redis: Redis) {
    this.redis = redis
  }

  async checkLimit(
    userId: string,
    tier: UserTier,
    limitType: keyof TierLimits
  ): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
    const limits = tierLimits[tier]
    const limit = limits[limitType] as number

    // Determine window based on limit type
    const windowMs = limitType.includes('Hour') ? 3600000 : 60000

    const limiter = new Ratelimit({
      redis: this.redis,
      limiter: Ratelimit.slidingWindow(limit, `${windowMs} ms`),
      prefix: `ratelimit:${limitType}`
    })

    const { success, remaining, reset } = await limiter.limit(userId)

    return {
      allowed: success,
      remaining,
      resetAt: reset
    }
  }
}

// Middleware with tier awareness
async function tieredRateLimitMiddleware(c: Context, next: Next) {
  const userId = c.get('userId') || getIpIdentifier(c)
  const tier = c.get('userTier') || UserTier.ANONYMOUS

  const limiter = new TieredRateLimiter(redis)
  const result = await limiter.checkLimit(userId, tier, 'requestsPerMinute')

  c.header('X-RateLimit-Limit', tierLimits[tier].requestsPerMinute.toString())
  c.header('X-RateLimit-Remaining', result.remaining.toString())
  c.header('X-RateLimit-Reset', result.resetAt.toString())
  c.header('X-RateLimit-Tier', tier)

  if (!result.allowed) {
    // Suggest upgrade for anonymous/free users
    const upgradeHint = tier === UserTier.ANONYMOUS || tier === UserTier.FREE
      ? { upgradeUrl: 'https://api.example.com/pricing' }
      : undefined

    return c.json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Rate limit exceeded for your tier',
        tier,
        retryAfter: Math.ceil((result.resetAt - Date.now()) / 1000),
        ...upgradeHint
      }
    }, 429)
  }

  await next()
}
```

## Cost-Based Rate Limiting

BSV APIs have varying costs per operation. Rate limit by cost, not just count:

```typescript
// Operation costs (arbitrary units)
const operationCosts = {
  // Read operations
  getTransaction: 1,
  getUtxos: 2,
  getBalance: 1,
  search: 5,

  // Write operations
  broadcast: 10,
  createOrder: 5,

  // Heavy operations
  fullSync: 50,
  exportHistory: 20
}

class CostBasedRateLimiter {
  constructor(
    private redis: Redis,
    private maxCostPerMinute: number
  ) {}

  async consumeCost(
    identifier: string,
    operation: keyof typeof operationCosts
  ): Promise<{ allowed: boolean; costRemaining: number }> {
    const cost = operationCosts[operation]
    const key = `cost:${identifier}`
    const now = Date.now()
    const windowStart = now - 60000 // 1 minute window

    // Get current cost usage in window
    const currentCost = await this.redis.get<number>(key) || 0

    if (currentCost + cost > this.maxCostPerMinute) {
      return {
        allowed: false,
        costRemaining: Math.max(0, this.maxCostPerMinute - currentCost)
      }
    }

    // Add cost to current window
    await this.redis.incrby(key, cost)
    await this.redis.expire(key, 60)

    return {
      allowed: true,
      costRemaining: this.maxCostPerMinute - currentCost - cost
    }
  }
}

// Middleware factory for cost-based limiting
function costLimitMiddleware(operation: keyof typeof operationCosts) {
  const limiter = new CostBasedRateLimiter(redis, 100) // 100 cost units per minute

  return async (c: Context, next: Next) => {
    const identifier = getUserIdentifier(c)
    const { allowed, costRemaining } = await limiter.consumeCost(identifier, operation)

    c.header('X-Cost-Remaining', costRemaining.toString())
    c.header('X-Cost-Operation', operationCosts[operation].toString())

    if (!allowed) {
      return c.json({
        error: {
          code: 'COST_LIMIT_EXCEEDED',
          message: 'API cost limit exceeded. Try lighter operations or wait.',
          costRemaining,
          operationCost: operationCosts[operation]
        }
      }, 429)
    }

    await next()
  }
}

// Apply to routes
app.get('/api/v1/search', costLimitMiddleware('search'), searchHandler)
app.post('/api/v1/transactions', costLimitMiddleware('broadcast'), broadcastHandler)
app.get('/api/v1/export', costLimitMiddleware('exportHistory'), exportHandler)
```

## DDoS Protection Strategies

### Layer 1: Edge Protection (Cloudflare/Vercel)

```typescript
// vercel.json - Edge config
{
  "headers": [
    {
      "source": "/api/(.*)",
      "headers": [
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        }
      ]
    }
  ],
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "/api/:path*",
      "has": [
        {
          "type": "header",
          "key": "CF-Connecting-IP"
        }
      ]
    }
  ]
}
```

### Layer 2: Application-Level Protection

```typescript
// IP reputation and abuse detection
class AbuseDetector {
  private redis: Redis
  private suspiciousPatterns = [
    /sql.*inject/i,
    /script.*>/i,
    /<.*on\w+=/i,
    /\.\.\/\.\.\//
  ]

  constructor(redis: Redis) {
    this.redis = redis
  }

  async checkRequest(c: Context): Promise<{
    blocked: boolean
    reason?: string
    score: number
  }> {
    const ip = getIpIdentifier(c)
    const userAgent = c.req.header('User-Agent') || ''
    const path = c.req.path
    const body = await c.req.text().catch(() => '')

    let score = 0
    const reasons: string[] = []

    // Check IP reputation
    const ipScore = await this.getIpReputation(ip)
    score += ipScore
    if (ipScore > 50) reasons.push('Bad IP reputation')

    // Check for missing or suspicious user agent
    if (!userAgent || userAgent.length < 10) {
      score += 20
      reasons.push('Missing/short user agent')
    }

    // Check for known bad user agents
    if (/curl|wget|python|bot|spider|crawler/i.test(userAgent)) {
      score += 10
      reasons.push('Automated client detected')
    }

    // Check for injection attempts
    const fullRequest = `${path}${body}`
    for (const pattern of this.suspiciousPatterns) {
      if (pattern.test(fullRequest)) {
        score += 50
        reasons.push('Suspicious pattern detected')
        break
      }
    }

    // Check request frequency anomalies
    const recentRequests = await this.getRecentRequestCount(ip)
    if (recentRequests > 100) {
      score += Math.min(50, recentRequests - 100)
      reasons.push('High request frequency')
    }

    // Block if score exceeds threshold
    const blocked = score >= 100

    if (blocked) {
      await this.recordBlock(ip, reasons)
    }

    return {
      blocked,
      reason: reasons.join(', '),
      score
    }
  }

  private async getIpReputation(ip: string): Promise<number> {
    // Check local block list
    const isBlocked = await this.redis.sismember('blocked_ips', ip)
    if (isBlocked) return 100

    // Check recent abuse score
    const abuseScore = await this.redis.get<number>(`abuse:${ip}`) || 0
    return abuseScore
  }

  private async getRecentRequestCount(ip: string): Promise<number> {
    const key = `requests:${ip}:${Math.floor(Date.now() / 60000)}`
    return await this.redis.get<number>(key) || 0
  }

  private async recordBlock(ip: string, reasons: string[]) {
    await this.redis.lpush(`blocks:${ip}`, JSON.stringify({
      timestamp: Date.now(),
      reasons
    }))
    await this.redis.expire(`blocks:${ip}`, 86400) // 24 hours
  }

  async incrementAbuseScore(ip: string, amount: number) {
    const key = `abuse:${ip}`
    await this.redis.incrby(key, amount)
    await this.redis.expire(key, 3600) // 1 hour decay
  }
}

// Abuse detection middleware
const abuseDetector = new AbuseDetector(redis)

app.use('*', async (c, next) => {
  const result = await abuseDetector.checkRequest(c)

  if (result.blocked) {
    return c.json({
      error: {
        code: 'BLOCKED',
        message: 'Request blocked due to suspicious activity'
      }
    }, 403)
  }

  // Add abuse score header for monitoring
  c.header('X-Abuse-Score', result.score.toString())

  await next()
})
```

### Layer 3: Graceful Degradation

```typescript
// Circuit breaker for downstream services
class CircuitBreaker {
  private state: 'closed' | 'open' | 'half-open' = 'closed'
  private failures = 0
  private lastFailure = 0
  private successCount = 0

  constructor(
    private threshold: number = 5,
    private resetTimeout: number = 30000
  ) {}

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      // Check if reset timeout has passed
      if (Date.now() - this.lastFailure > this.resetTimeout) {
        this.state = 'half-open'
      } else {
        throw new Error('Circuit breaker is open')
      }
    }

    try {
      const result = await fn()

      if (this.state === 'half-open') {
        this.successCount++
        if (this.successCount >= 3) {
          this.state = 'closed'
          this.failures = 0
          this.successCount = 0
        }
      }

      return result
    } catch (error) {
      this.failures++
      this.lastFailure = Date.now()

      if (this.failures >= this.threshold) {
        this.state = 'open'
      }

      throw error
    }
  }

  getState() {
    return this.state
  }
}

// Load shedding under pressure
class LoadShedder {
  private redis: Redis
  private maxLoad = 1000 // requests per second

  constructor(redis: Redis) {
    this.redis = redis
  }

  async shouldShed(): Promise<boolean> {
    const key = `load:${Math.floor(Date.now() / 1000)}`
    const current = await this.redis.incr(key)
    await this.redis.expire(key, 2)

    // Start shedding at 80% capacity
    if (current > this.maxLoad * 0.8) {
      // Shed proportionally to overload
      const shedProbability = (current - this.maxLoad * 0.8) / (this.maxLoad * 0.2)
      return Math.random() < shedProbability
    }

    return false
  }

  async getCurrentLoad(): Promise<number> {
    const key = `load:${Math.floor(Date.now() / 1000)}`
    return await this.redis.get<number>(key) || 0
  }
}

// Load shedding middleware
const loadShedder = new LoadShedder(redis)

app.use('/api/*', async (c, next) => {
  if (await loadShedder.shouldShed()) {
    c.header('Retry-After', '5')
    return c.json({
      error: {
        code: 'SERVICE_OVERLOADED',
        message: 'Server is experiencing high load. Please retry shortly.',
        retryAfter: 5
      }
    }, 503)
  }

  await next()
})
```

## IP Reputation System

```typescript
interface IPReputation {
  score: number           // 0-100, higher = more suspicious
  requests: number        // Total requests
  blocked: number         // Times blocked
  lastSeen: number        // Last request timestamp
  tags: string[]          // Behavioral tags
}

class IPReputationSystem {
  constructor(private redis: Redis) {}

  async getReputation(ip: string): Promise<IPReputation> {
    const key = `ip:${ip}`
    const data = await this.redis.hgetall<IPReputation>(key)

    return data || {
      score: 0,
      requests: 0,
      blocked: 0,
      lastSeen: 0,
      tags: []
    }
  }

  async recordRequest(ip: string, suspicious: boolean = false) {
    const key = `ip:${ip}`

    await this.redis.hincrby(key, 'requests', 1)
    await this.redis.hset(key, 'lastSeen', Date.now())

    if (suspicious) {
      await this.redis.hincrby(key, 'score', 5)
    } else {
      // Slowly decay score for good behavior
      const currentScore = await this.redis.hget<number>(key, 'score') || 0
      if (currentScore > 0) {
        await this.redis.hset(key, 'score', Math.max(0, currentScore - 1))
      }
    }

    await this.redis.expire(key, 86400 * 7) // 7 days
  }

  async addTag(ip: string, tag: string) {
    const key = `ip:${ip}:tags`
    await this.redis.sadd(key, tag)
    await this.redis.expire(key, 86400 * 7)
  }

  async blockIP(ip: string, duration: number = 3600) {
    await this.redis.setex(`blocked:${ip}`, duration, '1')
    await this.redis.hincrby(`ip:${ip}`, 'blocked', 1)
    await this.redis.hincrby(`ip:${ip}`, 'score', 50)
  }

  async isBlocked(ip: string): Promise<boolean> {
    return await this.redis.exists(`blocked:${ip}`) === 1
  }
}
```

## Rate Limit Headers Best Practices

```typescript
// Standard rate limit headers
function setRateLimitHeaders(
  c: Context,
  options: {
    limit: number
    remaining: number
    reset: number
    policy?: string
  }
) {
  // Standard headers
  c.header('X-RateLimit-Limit', options.limit.toString())
  c.header('X-RateLimit-Remaining', options.remaining.toString())
  c.header('X-RateLimit-Reset', options.reset.toString())

  // Draft IETF standard headers
  c.header('RateLimit-Limit', options.limit.toString())
  c.header('RateLimit-Remaining', options.remaining.toString())
  c.header('RateLimit-Reset', Math.ceil((options.reset - Date.now()) / 1000).toString())

  // Optional policy header
  if (options.policy) {
    c.header('RateLimit-Policy', options.policy)
  }
}

// Example usage
app.use('/api/*', async (c, next) => {
  const identifier = getUserIdentifier(c)
  const { success, limit, remaining, reset } = await rateLimiter.limit(identifier)

  setRateLimitHeaders(c, {
    limit,
    remaining,
    reset,
    policy: '100;w=60' // 100 requests per 60 seconds
  })

  if (!success) {
    c.header('Retry-After', Math.ceil((reset - Date.now()) / 1000).toString())
    return c.json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests',
        retryAfter: Math.ceil((reset - Date.now()) / 1000)
      }
    }, 429)
  }

  await next()
})
```

## Complete Rate Limiting Example

```typescript
import { Hono } from 'hono'
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

const app = new Hono()
const redis = Redis.fromEnv()

// Create rate limiters
const globalLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(1000, '1 m'),
  prefix: 'global'
})

const ipLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(100, '1 m'),
  prefix: 'ip'
})

const userLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(500, '1 m'),
  prefix: 'user'
})

// Multi-layer rate limiting middleware
app.use('/api/*', async (c, next) => {
  const ip = getIpIdentifier(c)
  const userId = c.get('userId')

  // Layer 1: Global rate limit (protects infrastructure)
  const globalResult = await globalLimiter.limit('global')
  if (!globalResult.success) {
    return c.json({
      error: { code: 'GLOBAL_RATE_LIMIT', message: 'Service is at capacity' }
    }, 503)
  }

  // Layer 2: IP rate limit (prevents anonymous abuse)
  const ipResult = await ipLimiter.limit(ip)
  if (!ipResult.success) {
    setRateLimitHeaders(c, ipResult)
    return c.json({
      error: { code: 'RATE_LIMITED', message: 'Too many requests from this IP' }
    }, 429)
  }

  // Layer 3: User rate limit (for authenticated users)
  if (userId) {
    const userResult = await userLimiter.limit(userId)
    setRateLimitHeaders(c, userResult)

    if (!userResult.success) {
      return c.json({
        error: { code: 'RATE_LIMITED', message: 'User rate limit exceeded' }
      }, 429)
    }
  } else {
    setRateLimitHeaders(c, ipResult)
  }

  await next()
})

export default app
```

## Hands-On Exercise

### Exercise 1: Implement Tiered Rate Limiting

Build a rate limiting system with these tiers:
- Anonymous: 30 requests/minute
- Free: 100 requests/minute
- Pro: 500 requests/minute
- Enterprise: No limit (still track usage)

### Exercise 2: Build Abuse Detection

Create an abuse detector that:
- Tracks request patterns per IP
- Detects sudden traffic spikes
- Identifies scraping behavior
- Auto-blocks repeat offenders

### Exercise 3: Cost-Based Limiter

Implement cost-based limiting where:
- GET endpoints cost 1 unit
- POST endpoints cost 5 units
- Broadcast costs 20 units
- Each user has 100 units per minute

## Key Takeaways

1. **Choose the right algorithm**: Token bucket for bursts, sliding window for accuracy
2. **Use Redis for distribution**: Essential for multi-instance deployments
3. **Layer your defenses**: Edge, application, and graceful degradation
4. **Tier by value**: Give paying customers more capacity
5. **Monitor and adapt**: Rate limits should evolve with usage patterns
6. **Be transparent**: Clear headers and error messages help developers

## Check Your Understanding

1. What's the difference between token bucket and sliding window algorithms?
2. Why is Redis essential for production rate limiting?
3. How does cost-based limiting differ from request counting?
4. What HTTP status code indicates rate limiting?
5. What headers should rate-limited responses include?
6. How do you implement graceful degradation under load?

## What's Next

The next lesson covers caching strategies to reduce the load on your API and improve response times for blockchain data.

[Continue to Lesson 13.3: Caching Strategies](./lesson-03-caching.md)

---

## Additional Resources

- [Upstash Ratelimit Documentation](https://github.com/upstash/ratelimit)
- [Cloudflare Rate Limiting](https://developers.cloudflare.com/waf/rate-limiting-rules/)
- [IETF Rate Limit Headers Draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/)
- [Token Bucket Algorithm Explained](https://en.wikipedia.org/wiki/Token_bucket)

---

**Tip**: Start with conservative rate limits and increase them based on actual usage patterns. It's easier to relax limits than to tighten them after users are used to higher quotas.
