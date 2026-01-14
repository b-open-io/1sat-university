# Lesson 8.5: Security Best Practices

## Learning Objectives

- Rate limiting to prevent abuse
- CORS configuration for Bitcoin authentication
- Security headers to protect against common attacks
- Replay attack detection and prevention
- Audit logging and monitoring
- Common authentication vulnerabilities

## Prerequisites
- Completed Lessons 8.1-8.4
- Understanding of HTTP security concepts
- Basic knowledge of common web attacks

---

## Rate Limiting

Prevent brute force attacks and API abuse by limiting request frequency.

### Token Bucket Algorithm

```typescript
interface RateLimitBucket {
  tokens: number
  lastRefill: Date
}

class RateLimiter {
  private buckets = new Map<string, RateLimitBucket>()
  private maxTokens: number
  private refillRate: number // tokens per second

  constructor(maxTokens: number, refillRate: number) {
    this.maxTokens = maxTokens
    this.refillRate = refillRate
  }

  async checkLimit(key: string): Promise<boolean> {
    const now = new Date()
    let bucket = this.buckets.get(key)

    if (!bucket) {
      bucket = {
        tokens: this.maxTokens - 1,
        lastRefill: now
      }
      this.buckets.set(key, bucket)
      return true
    }

    // Calculate tokens to add based on time elapsed
    const secondsElapsed = (now.getTime() - bucket.lastRefill.getTime()) / 1000
    const tokensToAdd = Math.floor(secondsElapsed * this.refillRate)

    bucket.tokens = Math.min(this.maxTokens, bucket.tokens + tokensToAdd)
    bucket.lastRefill = now

    if (bucket.tokens > 0) {
      bucket.tokens -= 1
      return true
    }

    return false
  }
}

// Usage
const authLimiter = new RateLimiter(10, 1) // 10 requests, refill 1/sec

app.post('/api/auth/login', async (c) => {
  const ip = c.req.header('X-Forwarded-For') || 'unknown'

  // Check rate limit
  const allowed = await authLimiter.checkLimit(ip)

  if (!allowed) {
    return c.json({
      error: 'Rate limit exceeded. Try again later.'
    }, 429)
  }

  // Continue with authentication
  // ...
})
```

### Redis-Based Rate Limiting

For distributed systems, use Redis:

```typescript
import Redis from 'ioredis'

const redis = new Redis()

async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<boolean> {
  const current = await redis.incr(key)

  if (current === 1) {
    // First request in window
    await redis.expire(key, windowSeconds)
  }

  return current <= maxRequests
}

// Middleware
app.use('/api/*', async (c, next) => {
  const ip = c.req.header('X-Forwarded-For') || 'unknown'
  const key = `ratelimit:${ip}:${c.req.path}`

  const allowed = await checkRateLimit(key, 100, 60) // 100 req/min

  if (!allowed) {
    return c.json({ error: 'Rate limit exceeded' }, 429)
  }

  await next()
})
```

### Adaptive Rate Limiting

Adjust limits based on user behavior:

```typescript
class AdaptiveRateLimiter {
  async getLimit(pubkey: string): Promise<number> {
    // Check user reputation
    const user = await db.users.findOne({ pubkey })

    if (!user) {
      return 10 // New users: 10 req/min
    }

    if (user.verified) {
      return 1000 // Verified users: 1000 req/min
    }

    if (user.suspicious) {
      return 1 // Suspicious users: 1 req/min
    }

    return 100 // Normal users: 100 req/min
  }

  async checkLimit(pubkey: string): Promise<boolean> {
    const limit = await this.getLimit(pubkey)
    const key = `ratelimit:${pubkey}`

    return checkRateLimit(key, limit, 60)
  }
}
```

---

## CORS Configuration

Properly configure Cross-Origin Resource Sharing for Bitcoin auth.

### Basic CORS Setup

```typescript
import { cors } from 'hono/cors'

app.use('/api/*', cors({
  origin: ['https://app.example.com', 'https://admin.example.com'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowHeaders: ['Content-Type', 'X-Auth-Token', 'Authorization'],
  exposeHeaders: ['X-Request-ID'],
  credentials: true,
  maxAge: 86400 // 24 hours
}))
```

### Dynamic CORS Validation

```typescript
app.use('/api/*', cors({
  origin: (origin) => {
    // Check if origin is in whitelist
    const allowedOrigins = [
      'https://app.example.com',
      'https://admin.example.com'
    ]

    if (allowedOrigins.includes(origin)) {
      return origin
    }

    // Check if it's a valid subdomain
    if (origin.endsWith('.example.com')) {
      return origin
    }

    // Development mode
    if (process.env.NODE_ENV === 'development' && origin === 'http://localhost:3000') {
      return origin
    }

    return null // Reject
  },
  credentials: true
}))
```

### CORS Preflight Handling

```typescript
// Handle OPTIONS requests
app.options('*', (c) => {
  return c.text('', 204)
})

// Strict CORS for auth endpoints
app.use('/api/auth/*', cors({
  origin: 'https://app.example.com', // Single trusted origin
  credentials: true,
  allowMethods: ['POST'],
  allowHeaders: ['Content-Type', 'X-Auth-Token'],
  maxAge: 600 // 10 minutes
}))
```

---

## Security Headers

Apply headers to protect against various attacks.

### Content Security Policy (CSP)

```typescript
import { secureHeaders } from 'hono/secure-headers'

app.use('*', secureHeaders({
  contentSecurityPolicy: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'"],
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:', 'https:'],
    connectSrc: ["'self'", 'https://api.example.com'],
    fontSrc: ["'self'"],
    objectSrc: ["'none'"],
    upgradeInsecureRequests: []
  },
  strictTransportSecurity: 'max-age=31536000; includeSubDomains',
  xFrameOptions: 'DENY',
  xContentTypeOptions: 'nosniff',
  referrerPolicy: 'strict-origin-when-cross-origin',
  permissionsPolicy: {
    camera: [],
    microphone: [],
    geolocation: []
  }
}))
```

### Custom Security Headers

```typescript
app.use('*', async (c, next) => {
  await next()

  // HSTS
  c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload')

  // Prevent clickjacking
  c.header('X-Frame-Options', 'DENY')

  // Disable MIME sniffing
  c.header('X-Content-Type-Options', 'nosniff')

  // XSS protection
  c.header('X-XSS-Protection', '1; mode=block')

  // Referrer policy
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin')

  // Permissions policy
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')

  // Custom header for request tracking
  c.header('X-Request-ID', crypto.randomUUID())
})
```

---

## Replay Attack Prevention

Prevent attackers from reusing valid signatures.

### Timestamp Validation

```typescript
function validateTimestamp(timestamp: string, windowMinutes: number): boolean {
  const requestTime = new Date(timestamp).getTime()
  const now = Date.now()
  const windowMs = windowMinutes * 60 * 1000

  // Check if timestamp is within window
  if (Math.abs(now - requestTime) > windowMs) {
    return false
  }

  // Prevent future timestamps
  if (requestTime > now + 60000) { // 1 minute tolerance
    return false
  }

  return true
}

app.use('/api/*', async (c, next) => {
  const authToken = c.req.header('X-Auth-Token')

  if (authToken) {
    const { timestamp } = parseAuthToken(authToken)

    if (!validateTimestamp(timestamp, 5)) {
      return c.json({ error: 'Request expired or invalid timestamp' }, 401)
    }
  }

  await next()
})
```

### Nonce-Based Protection

```typescript
interface UsedNonce {
  nonce: string
  expiresAt: Date
}

async function checkNonce(nonce: string): Promise<boolean> {
  // Check if nonce was already used
  const used = await db.usedNonces.findOne({ nonce })

  if (used) {
    return false // Already used
  }

  // Store nonce
  await db.usedNonces.insert({
    nonce,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000) // 15 minutes
  })

  // Cleanup expired nonces periodically
  await db.usedNonces.deleteMany({
    expiresAt: { $lt: new Date() }
  })

  return true
}

app.post('/api/auth/login', async (c) => {
  const { nonce } = await c.req.json()

  if (!nonce) {
    return c.json({ error: 'Missing nonce' }, 400)
  }

  const nonceValid = await checkNonce(nonce)

  if (!nonceValid) {
    return c.json({ error: 'Nonce already used or invalid' }, 401)
  }

  // Continue authentication
  // ...
})
```

---

## Input Validation

Validate all inputs to prevent injection attacks.

### Request Validation

```typescript
import { z } from 'zod'

// Define schemas
const LoginSchema = z.object({
  deviceName: z.string().min(1).max(100),
  deviceType: z.enum(['mobile', 'desktop', 'hardware', 'web'])
})

const TransferSchema = z.object({
  address: z.string().regex(/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/),
  satoshis: z.number().int().positive().max(21_000_000 * 100_000_000)
})

// Validation middleware
function validate<T>(schema: z.ZodSchema<T>) {
  return async (c: Context, next: Next) => {
    try {
      const body = await c.req.json()
      const validated = schema.parse(body)

      c.set('validatedBody', validated)
      await next()
    } catch (error) {
      if (error instanceof z.ZodError) {
        return c.json({
          error: 'Validation failed',
          details: error.errors
        }, 400)
      }

      throw error
    }
  }
}

// Usage
app.post('/api/auth/login', validate(LoginSchema), async (c) => {
  const body = c.get('validatedBody')
  // body is typed and validated
})

app.post('/api/transfer', validate(TransferSchema), async (c) => {
  const { address, satoshis } = c.get('validatedBody')
  // ...
})
```

### Sanitization

```typescript
function sanitizeString(input: string): string {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove HTML chars
    .slice(0, 1000) // Limit length
}

function sanitizeAddress(address: string): string {
  // Only allow valid Bitcoin address characters
  return address.replace(/[^13a-km-zA-HJ-NP-Z1-9]/g, '')
}
```

---

## Audit Logging

Track authentication events for security monitoring.

### Comprehensive Logging

```typescript
interface AuditLog {
  timestamp: Date
  eventType: 'login' | 'logout' | 'token_refresh' | 'device_register' | 'device_revoke' | 'failed_auth'
  pubkey?: string
  deviceId?: string
  ipAddress: string
  userAgent: string
  success: boolean
  errorMessage?: string
  metadata?: any
}

async function logAuthEvent(log: AuditLog): Promise<void> {
  await db.auditLogs.insert(log)

  // Also send to external logging service
  if (process.env.NODE_ENV === 'production') {
    await sendToLogService(log)
  }
}

// Usage in authentication
app.post('/api/auth/login', async (c) => {
  const ip = c.req.header('X-Forwarded-For') || 'unknown'
  const userAgent = c.req.header('User-Agent') || 'unknown'

  try {
    const authToken = c.req.header('X-Auth-Token')
    const isValid = verifyAuthToken(authToken, {
      requestPath: '/api/auth/login',
      timestamp: new Date().toISOString()
    }, 5)

    if (!isValid) {
      await logAuthEvent({
        timestamp: new Date(),
        eventType: 'failed_auth',
        ipAddress: ip,
        userAgent,
        success: false,
        errorMessage: 'Invalid signature'
      })

      return c.json({ error: 'Invalid signature' }, 401)
    }

    const { pubkey } = parseAuthToken(authToken)

    await logAuthEvent({
      timestamp: new Date(),
      eventType: 'login',
      pubkey,
      ipAddress: ip,
      userAgent,
      success: true
    })

    // Generate tokens...
  } catch (error) {
    await logAuthEvent({
      timestamp: new Date(),
      eventType: 'failed_auth',
      ipAddress: ip,
      userAgent,
      success: false,
      errorMessage: error.message
    })

    throw error
  }
})
```

### Monitoring and Alerts

```typescript
async function detectSuspiciousActivity(pubkey: string): Promise<void> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)

  // Check for multiple failed logins
  const failedLogins = await db.auditLogs.countDocuments({
    pubkey,
    eventType: 'failed_auth',
    timestamp: { $gte: oneHourAgo }
  })

  if (failedLogins > 5) {
    // Alert administrator
    await sendAlert({
      type: 'suspicious_activity',
      pubkey,
      message: `${failedLogins} failed login attempts in the last hour`
    })

    // Temporarily lock account
    await db.users.updateOne(
      { pubkey },
      { $set: { locked: true, lockedAt: new Date() } }
    )
  }

  // Check for logins from multiple IPs
  const recentLogins = await db.auditLogs.find({
    pubkey,
    eventType: 'login',
    success: true,
    timestamp: { $gte: oneHourAgo }
  })

  const uniqueIPs = new Set(recentLogins.map(log => log.ipAddress))

  if (uniqueIPs.size > 3) {
    await sendAlert({
      type: 'unusual_activity',
      pubkey,
      message: `Logins from ${uniqueIPs.size} different IPs in the last hour`
    })
  }
}
```

---

## Common Vulnerabilities and Mitigations

### 1. Timing Attacks

Prevent timing attacks in signature verification:

```typescript
import { timingSafeEqual } from 'crypto'

function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false
  }

  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)

  return timingSafeEqual(bufA, bufB)
}
```

### 2. Session Fixation

Regenerate session IDs after authentication:

```typescript
app.post('/api/auth/login', async (c) => {
  // ... authentication ...

  // Delete old session
  const oldSessionId = c.req.cookie('sessionId')
  if (oldSessionId) {
    await db.sessions.deleteOne({ sessionId: oldSessionId })
  }

  // Generate new session
  const newSessionId = crypto.randomUUID()

  c.cookie('sessionId', newSessionId, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict'
  })

  // ...
})
```

### 3. Token Leakage

Prevent token exposure in logs:

```typescript
function sanitizeForLogging(data: any): any {
  const sanitized = { ...data }

  // Remove sensitive fields
  const sensitiveFields = [
    'X-Auth-Token',
    'Authorization',
    'refreshToken',
    'accessToken',
    'wif',
    'privateKey'
  ]

  for (const field of sensitiveFields) {
    if (field in sanitized) {
      sanitized[field] = '[REDACTED]'
    }
  }

  return sanitized
}

// Logging middleware
app.use('*', async (c, next) => {
  const start = Date.now()

  await next()

  const duration = Date.now() - start

  console.log({
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    duration,
    headers: sanitizeForLogging(c.req.headers)
  })
})
```

### 4. CSRF Protection

For cookie-based authentication:

```typescript
function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

app.post('/api/auth/login', async (c) => {
  // ... authentication ...

  // Generate CSRF token
  const csrfToken = generateCsrfToken()

  await db.csrfTokens.insert({
    token: csrfToken,
    pubkey,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
  })

  c.cookie('csrfToken', csrfToken, {
    httpOnly: false, // Readable by JavaScript
    secure: true,
    sameSite: 'strict'
  })

  // ...
})

// CSRF validation middleware
app.use('/api/*', async (c, next) => {
  if (['POST', 'PUT', 'DELETE'].includes(c.req.method)) {
    const csrfToken = c.req.header('X-CSRF-Token')
    const cookieToken = c.req.cookie('csrfToken')

    if (!csrfToken || csrfToken !== cookieToken) {
      return c.json({ error: 'CSRF token validation failed' }, 403)
    }
  }

  await next()
})
```

---

## Production Checklist

### Essential Security Measures

```typescript
// ✅ Security Checklist

const productionSecurityChecklist = {
  transport: {
    https: true,
    hsts: true,
    certificateValid: true
  },
  authentication: {
    rateLimiting: true,
    timestampValidation: true,
    nonceChecking: true,
    deviceConfirmation: true
  },
  headers: {
    csp: true,
    xFrameOptions: true,
    xContentTypeOptions: true,
    strictTransportSecurity: true
  },
  cors: {
    originWhitelist: true,
    credentialsHandling: true,
    methodsRestricted: true
  },
  logging: {
    auditLogging: true,
    errorTracking: true,
    alerting: true,
    sensitiveDataRedaction: true
  },
  tokens: {
    shortLivedAccessTokens: true,
    secureRefreshTokens: true,
    tokenRotation: true,
    revocationSupport: true
  },
  validation: {
    inputValidation: true,
    outputEncoding: true,
    sqlInjectionPrevention: true,
    xssPrevention: true
  }
}
```

---

## Hands-On Exercise

### Exercise: Secure Authentication System

Build a production-ready authentication system with all security features:

```typescript
// TODO: Implement rate limiting
// TODO: Configure CORS properly
// TODO: Add security headers
// TODO: Implement replay attack prevention
// TODO: Set up audit logging
// TODO: Add input validation
// TODO: Test all security measures
```

---

## Quiz Questions

1. What is the primary purpose of rate limiting?
   - A) Improve performance
   - B) Prevent brute force attacks
   - C) Reduce costs
   - D) Encrypt data

2. Which header prevents clickjacking attacks?
   - A) Content-Security-Policy
   - B) X-Frame-Options
   - C) Strict-Transport-Security
   - D) X-Content-Type-Options

3. How does timestamp validation prevent replay attacks?
   - A) By encrypting timestamps
   - B) By rejecting old requests
   - C) By hashing timestamps
   - D) By storing all timestamps

4. What should be done with sensitive data in logs?
   - A) Encrypt it
   - B) Delete it
   - C) Redact it
   - D) Compress it

5. Why regenerate session IDs after login?
   - A) For better performance
   - B) To prevent session fixation
   - C) To reduce storage
   - D) To improve UX

**Answers:** 1-B, 2-B, 3-B, 4-C, 5-B

---

## Key Takeaways

1. Rate limiting is essential for preventing abuse
2. CORS must be configured correctly for security
3. Security headers provide defense-in-depth
4. Audit logging enables threat detection
5. Input validation prevents injection attacks
6. Multiple layers of security are necessary

---

## Module Complete

You've completed Module 8: Bitcoin Authentication Systems. You now understand:
- Message signing with BSM and BRC-77
- Session management with refresh tokens
- OAuth integration patterns
- Multi-device authentication
- Production security practices

**Next:** Apply these skills in the [Weekend Project: Build bitcoin-auth into a Web App](./project-authenticated-app.md)

[→ View Module Assessment](./README.md#assessment)
