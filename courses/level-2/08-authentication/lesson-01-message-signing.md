# Lesson 8.1: Message Signing and Verification

## Learning Objectives

- How Bitcoin message signing enables authentication
- The difference between BSM (legacy) and BRC-77 (modern) schemes
- Generating authentication tokens using bitcoin-auth
- Verifying signatures server-side
- Implementing secure authentication flows

## Prerequisites
- Understanding of Bitcoin private/public key pairs
- Basic knowledge of HTTP headers and REST APIs
- Familiarity with cryptographic signatures

---

## Introduction to Bitcoin Authentication

Bitcoin authentication leverages the cryptographic signatures used in Bitcoin transactions for user authentication. Instead of passwords, users prove ownership of a private key by signing messages.

### Why Bitcoin Authentication?

**Traditional Authentication Problems:**
- Passwords can be stolen, forgotten, or leaked
- Requires centralized password databases
- Vulnerable to phishing attacks
- Users must trust service providers

**Bitcoin Authentication Benefits:**
- No password storage required
- User controls their private key
- Cryptographically verifiable
- Works across applications
- Resistant to phishing (signature tied to specific request)

---

## Authentication Schemes

### BSM (Bitcoin Signed Message)

The legacy Bitcoin Signed Message format, used for backwards compatibility.

**Format:**
```
pubkey|bsm|timestamp|requestPath|signature
```

**Use Cases:**
- Legacy system integration
- Compatibility with older wallets
- Applications requiring BSM specifically

### BRC-77 (Modern Standard)

The recommended modern signing standard using `SignedMessage.sign()`.

**Format:**
```
pubkey|brc77|timestamp|requestPath|signature
```

**Advantages:**
- Consistent with other BSV protocols (SIGMA, AIP)
- Uses same signing method as transactions
- Better standardization
- Default in bitcoin-auth library

---

## Setting Up bitcoin-auth

### Installation

```bash
bun add bitcoin-auth @bsv/sdk
```

### Basic Imports

```typescript
import { getAuthToken, verifyAuthToken, parseAuthToken } from 'bitcoin-auth'
import { PrivateKey } from '@bsv/sdk'
```

---

## Client-Side: Generating Auth Tokens

### Basic Token Generation

```typescript
import { getAuthToken } from 'bitcoin-auth'
import { PrivateKey } from '@bsv/sdk'

// User's private key (from wallet)
const privateKey = PrivateKey.fromWif('L5EYT...')
const privateKeyWif = privateKey.toWif()

// Generate token for API request
const token = getAuthToken({
  privateKeyWif,
  requestPath: '/api/items'
})

console.log(token)
// Output: 02a45894...|brc77|2025-01-13T10:30:00.000Z|/api/items|3045022100...
```

### Token with Request Body

For POST/PUT requests with body data:

```typescript
const requestPath = '/api/items'
const body = JSON.stringify({
  name: 'gadget',
  price: 9.99
})

const token = getAuthToken({
  privateKeyWif,
  requestPath,
  body
})

// Use in fetch request
const response = await fetch(apiUrl + requestPath, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Auth-Token': token
  },
  body
})
```

### Using Legacy BSM Scheme

```typescript
const token = getAuthToken({
  privateKeyWif,
  requestPath: '/api/items',
  scheme: 'bsm' // Use legacy format
})
```

### Complete Client Authentication Flow

```typescript
import { getAuthToken } from 'bitcoin-auth'
import { PrivateKey } from '@bsv/sdk'

class BitcoinAuthClient {
  private privateKey: PrivateKey
  private apiUrl: string

  constructor(privateKeyWif: string, apiUrl: string) {
    this.privateKey = PrivateKey.fromWif(privateKeyWif)
    this.apiUrl = apiUrl
  }

  async authenticatedRequest(
    method: string,
    path: string,
    body?: any
  ): Promise<Response> {
    const requestPath = path
    const bodyString = body ? JSON.stringify(body) : undefined

    // Generate auth token
    const token = getAuthToken({
      privateKeyWif: this.privateKey.toWif(),
      requestPath,
      body: bodyString
    })

    // Make authenticated request
    const options: RequestInit = {
      method,
      headers: {
        'X-Auth-Token': token
      }
    }

    if (bodyString) {
      options.headers = {
        ...options.headers,
        'Content-Type': 'application/json'
      }
      options.body = bodyString
    }

    return fetch(this.apiUrl + requestPath, options)
  }

  async get(path: string) {
    return this.authenticatedRequest('GET', path)
  }

  async post(path: string, data: any) {
    return this.authenticatedRequest('POST', path, data)
  }

  async put(path: string, data: any) {
    return this.authenticatedRequest('PUT', path, data)
  }

  async delete(path: string) {
    return this.authenticatedRequest('DELETE', path)
  }
}

// Usage
const client = new BitcoinAuthClient(
  'L5EYT...',
  'https://api.example.com'
)

const response = await client.post('/api/items', {
  name: 'widget',
  price: 19.99
})
```

---

## Server-Side: Verifying Auth Tokens

### Basic Verification

```typescript
import { verifyAuthToken, parseAuthToken } from 'bitcoin-auth'

// Extract token from request header
const token = req.headers['x-auth-token']

if (!token) {
  throw new Error('Missing auth token')
}

// Parse token to inspect fields
const parsed = parseAuthToken(token)
console.log(parsed)
// {
//   pubkey: '02a45894...',
//   scheme: 'brc77',
//   timestamp: '2025-01-13T10:30:00.000Z',
//   requestPath: '/api/items',
//   signature: '3045022100...'
// }

// Verify token
const isValid = verifyAuthToken(
  token,
  {
    requestPath: req.path,
    timestamp: new Date().toISOString(),
    body: req.body ? JSON.stringify(req.body) : undefined
  },
  5 // Time window in minutes
)

if (!isValid) {
  throw new Error('Invalid auth token')
}

// Token is valid - user authenticated as pubkey
const userPubKey = parsed.pubkey
```

### Verification with Request Body

For POST/PUT requests:

```typescript
import { verifyAuthToken, parseAuthToken } from 'bitcoin-auth'

function verifyRequest(req: Request): string {
  const token = req.headers['x-auth-token']

  if (!token) {
    throw new Error('Missing auth token')
  }

  const body = req.body ? JSON.stringify(req.body) : undefined

  const isValid = verifyAuthToken(
    token,
    {
      requestPath: req.path,
      timestamp: new Date().toISOString(),
      body
    },
    5 // 5 minute time window
  )

  if (!isValid) {
    throw new Error('Invalid signature or expired token')
  }

  // Return authenticated public key
  const { pubkey } = parseAuthToken(token)
  return pubkey
}
```

### Complete Server Middleware (Hono)

```typescript
import { Hono } from 'hono'
import { verifyAuthToken, parseAuthToken } from 'bitcoin-auth'

const app = new Hono()

// Authentication middleware
app.use('/api/*', async (c, next) => {
  const token = c.req.header('X-Auth-Token')

  if (!token) {
    return c.json({ error: 'Missing auth token' }, 401)
  }

  try {
    const body = await c.req.raw.clone().text()
    const requestPath = new URL(c.req.url).pathname

    const isValid = verifyAuthToken(
      token,
      {
        requestPath,
        timestamp: new Date().toISOString(),
        body: body || undefined
      },
      5 // 5 minute window
    )

    if (!isValid) {
      return c.json({ error: 'Invalid or expired token' }, 401)
    }

    // Attach authenticated pubkey to context
    const { pubkey } = parseAuthToken(token)
    c.set('userPubKey', pubkey)

    await next()
  } catch (error) {
    return c.json({ error: 'Authentication failed' }, 401)
  }
})

// Protected route
app.get('/api/profile', (c) => {
  const userPubKey = c.get('userPubKey')

  return c.json({
    message: 'Authenticated!',
    pubkey: userPubKey
  })
})
```

### Complete Server Middleware (Next.js)

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { verifyAuthToken, parseAuthToken } from 'bitcoin-auth'

export async function middleware(request: NextRequest) {
  const token = request.headers.get('x-auth-token')

  if (!token) {
    return NextResponse.json(
      { error: 'Missing auth token' },
      { status: 401 }
    )
  }

  try {
    const body = await request.clone().text()
    const requestPath = new URL(request.url).pathname

    const isValid = verifyAuthToken(
      token,
      {
        requestPath,
        timestamp: new Date().toISOString(),
        body: body || undefined
      },
      5
    )

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid or expired token' },
        { status: 401 }
      )
    }

    // Add pubkey to request headers for downstream handlers
    const { pubkey } = parseAuthToken(token)
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-user-pubkey', pubkey)

    return NextResponse.next({
      request: {
        headers: requestHeaders
      }
    })
  } catch (error) {
    return NextResponse.json(
      { error: 'Authentication failed' },
      { status: 401 }
    )
  }
}

export const config = {
  matcher: '/api/:path*'
}
```

---

## Token Structure Deep Dive

### Token Format

```
pubkey | scheme | timestamp | requestPath | signature
```

**Components:**

1. **pubkey**: Compressed public key (33 bytes, hex encoded)
2. **scheme**: `brc77` or `bsm`
3. **timestamp**: ISO 8601 format (e.g., `2025-01-13T10:30:00.000Z`)
4. **requestPath**: The API endpoint (e.g., `/api/items`)
5. **signature**: DER-encoded ECDSA signature (hex)

### Signature Verification Process

1. **Extract Components**: Parse token into parts
2. **Reconstruct Message**: Combine timestamp, requestPath, and body
3. **Verify Signature**: Check signature against pubkey and message
4. **Check Timestamp**: Ensure request is within time window
5. **Compare Path**: Verify requestPath matches actual request

### Time Window Security

The time window prevents replay attacks:

```typescript
// 5 minute window (default recommended)
verifyAuthToken(token, params, 5)

// Stricter 1 minute window
verifyAuthToken(token, params, 1)

// More lenient 10 minute window (not recommended)
verifyAuthToken(token, params, 10)
```

**Considerations:**
- Shorter windows are more secure but sensitive to clock skew
- Longer windows are more forgiving but vulnerable to replay attacks
- 5 minutes is a good balance for most applications

---

## Security Considerations

### 1. HTTPS Only

Always use HTTPS in production:

```typescript
if (process.env.NODE_ENV === 'production' && !req.secure) {
  throw new Error('HTTPS required')
}
```

### 2. Request Path Binding

The signature is tied to the specific request path:

```typescript
// This token only works for /api/items
const token = getAuthToken({
  privateKeyWif,
  requestPath: '/api/items'
})

// Will fail verification for different path
// fetch('/api/users', { headers: { 'X-Auth-Token': token } })
```

### 3. Body Integrity

When including body, the signature covers the entire payload:

```typescript
const body = JSON.stringify({ amount: 100 })

const token = getAuthToken({
  privateKeyWif,
  requestPath: '/api/transfer',
  body
})

// Attacker cannot modify body without breaking signature
```

### 4. Prevent Token Reuse

Tokens are time-bound and path-specific:

```typescript
// Token expires after time window
// Token only valid for specific endpoint
// Token includes body hash (if body present)
```

### 5. Public Key vs Address

Use public key for identification, derive address if needed:

```typescript
import { PublicKey } from '@bsv/sdk'

const { pubkey } = parseAuthToken(token)
const publicKey = PublicKey.fromString(pubkey)
const address = publicKey.toAddress()
```

---

## Practical Examples

### Example 1: User Registration

```typescript
import { getAuthToken } from 'bitcoin-auth'
import { PrivateKey } from '@bsv/sdk'

// Client: Generate key pair
const privateKey = PrivateKey.fromRandom()
const publicKey = privateKey.toPublicKey()

// Register with server
const token = getAuthToken({
  privateKeyWif: privateKey.toWif(),
  requestPath: '/api/register'
})

const response = await fetch('https://api.example.com/api/register', {
  method: 'POST',
  headers: {
    'X-Auth-Token': token
  }
})

// Server stores pubkey as user identifier
// No password needed!
```

### Example 2: Protected API Endpoint

```typescript
// Server: Verify and extract user
app.get('/api/profile', async (c) => {
  const token = c.req.header('X-Auth-Token')

  if (!verifyAuthToken(token, {
    requestPath: '/api/profile',
    timestamp: new Date().toISOString()
  }, 5)) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const { pubkey } = parseAuthToken(token)

  // Load user profile by pubkey
  const user = await db.users.findOne({ pubkey })

  return c.json({ user })
})
```

### Example 3: Transaction Submission

```typescript
// Client: Sign transaction submission
const txData = {
  rawtx: '0100000001...',
  metadata: { note: 'Payment' }
}

const token = getAuthToken({
  privateKeyWif,
  requestPath: '/api/transactions',
  body: JSON.stringify(txData)
})

await fetch('https://api.example.com/api/transactions', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Auth-Token': token
  },
  body: JSON.stringify(txData)
})

// Server: Verify signature and process
app.post('/api/transactions', async (c) => {
  const token = c.req.header('X-Auth-Token')
  const body = await c.req.json()

  if (!verifyAuthToken(token, {
    requestPath: '/api/transactions',
    timestamp: new Date().toISOString(),
    body: JSON.stringify(body)
  }, 5)) {
    return c.json({ error: 'Invalid signature' }, 401)
  }

  // Process transaction
  const { pubkey } = parseAuthToken(token)
  await processTransaction(body.rawtx, pubkey)

  return c.json({ status: 'success' })
})
```

---

## Hands-On Exercise

### Exercise 1: Basic Authentication

Create a simple authentication system:

```typescript
// TODO: Implement client-side token generation
// TODO: Implement server-side verification
// TODO: Create a protected endpoint
// TODO: Test with valid and invalid tokens
```

**Solution:**

```typescript
// client.ts
import { getAuthToken } from 'bitcoin-auth'
import { PrivateKey } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('YOUR_WIF_HERE')

async function login() {
  const token = getAuthToken({
    privateKeyWif: privateKey.toWif(),
    requestPath: '/api/login'
  })

  const response = await fetch('http://localhost:3000/api/login', {
    headers: { 'X-Auth-Token': token }
  })

  const data = await response.json()
  console.log(data)
}

login()

// server.ts
import { Hono } from 'hono'
import { verifyAuthToken, parseAuthToken } from 'bitcoin-auth'

const app = new Hono()

app.post('/api/login', async (c) => {
  const token = c.req.header('X-Auth-Token')

  if (!token) {
    return c.json({ error: 'Missing token' }, 401)
  }

  const isValid = verifyAuthToken(token, {
    requestPath: '/api/login',
    timestamp: new Date().toISOString()
  }, 5)

  if (!isValid) {
    return c.json({ error: 'Invalid token' }, 401)
  }

  const { pubkey } = parseAuthToken(token)

  return c.json({
    message: 'Authenticated successfully',
    pubkey
  })
})

export default app
```

---

## Quiz Questions

1. What are the two authentication schemes supported by bitcoin-auth?
   - A) MD5 and SHA256
   - B) BSM and BRC-77
   - C) JWT and OAuth
   - D) AES and RSA

2. Which scheme is recommended for new projects?
   - A) BSM
   - B) BRC-77
   - C) Both are equal
   - D) Neither

3. What does the time window parameter control in `verifyAuthToken`?
   - A) Token expiration time
   - B) Maximum request duration
   - C) Allowed clock skew for timestamp validation
   - D) Session timeout

4. Why is the request path included in the auth token?
   - A) For routing purposes
   - B) To prevent token reuse on different endpoints
   - C) To improve performance
   - D) For logging

5. What happens if an attacker modifies the request body after token generation?
   - A) Request succeeds
   - B) Server crashes
   - C) Signature verification fails
   - D) Token automatically updates

**Answers:** 1-B, 2-B, 3-C, 4-B, 5-C

---

## Key Takeaways

1. Bitcoin authentication eliminates passwords using cryptographic signatures
2. BRC-77 is the modern standard, BSM is for legacy compatibility
3. Tokens are time-bound and path-specific for security
4. Always use HTTPS in production
5. Server verifies signatures without needing private keys
6. Public keys serve as user identifiers

---

## Next Steps

In the next lesson, we'll explore session management and how to maintain authenticated state across multiple requests without regenerating tokens for every API call.

[→ Continue to Lesson 8.2: Session Management](./lesson-02-session-management.md)
