# Lesson 8.2: Session Management

## Learning Objectives

- Session tokens and their role in authentication
- Refresh token patterns for long-lived sessions
- Choosing appropriate token storage strategies
- Building session revocation and logout functionality
- Handling session expiration gracefully

## Prerequisites
- Completed Lesson 8.1: Message Signing and Verification
- Understanding of HTTP cookies and localStorage
- Basic knowledge of JWT (JSON Web Tokens)

---

## Introduction to Session Management

While Bitcoin signatures provide strong authentication, signing every API request is inefficient. Session management allows users to authenticate once and maintain state across multiple requests.

### Session Flow

1. **Initial Authentication**: User signs a message to prove identity
2. **Session Creation**: Server issues a session token
3. **Subsequent Requests**: Client sends session token (no signature needed)
4. **Token Refresh**: Before expiration, client refreshes session token
5. **Logout**: Client or server revokes the session

---

## Session Token Types

### Access Tokens

Short-lived tokens for API requests.

**Characteristics:**
- Expires quickly (5-15 minutes)
- Grants access to protected resources
- Stateless (contains all needed info)
- Cannot be revoked easily

### Refresh Tokens

Long-lived tokens for obtaining new access tokens.

**Characteristics:**
- Expires slowly (days to weeks)
- Only used to get new access tokens
- Can be revoked by server
- Stored securely server-side

---

## Implementing Session Tokens

### Session Token Structure

```typescript
interface SessionToken {
  accessToken: string    // JWT for API requests
  refreshToken: string   // Opaque token for refresh
  expiresAt: number      // Unix timestamp
  pubkey: string         // User's public key
}
```

### Generating Access Tokens (JWT)

```typescript
import { SignJWT } from 'jose'
import { PrivateKey } from '@bsv/sdk'

const JWT_SECRET = process.env.JWT_SECRET! // Server secret
const JWT_ISSUER = 'https://api.example.com'

async function generateAccessToken(pubkey: string): Promise<string> {
  const secret = new TextEncoder().encode(JWT_SECRET)

  const token = await new SignJWT({
    pubkey,
    type: 'access'
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer(JWT_ISSUER)
    .setExpirationTime('15m') // 15 minute expiration
    .sign(secret)

  return token
}
```

### Generating Refresh Tokens

```typescript
import crypto from 'crypto'

function generateRefreshToken(): string {
  // Generate cryptographically secure random token
  return crypto.randomBytes(32).toString('hex')
}

interface RefreshTokenData {
  token: string
  pubkey: string
  expiresAt: Date
  createdAt: Date
}

// Store in database
async function storeRefreshToken(
  pubkey: string,
  token: string
): Promise<void> {
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 30) // 30 days

  await db.refreshTokens.insert({
    token,
    pubkey,
    expiresAt,
    createdAt: new Date()
  })
}
```

### Complete Login Flow

```typescript
import { verifyAuthToken, parseAuthToken } from 'bitcoin-auth'
import { SignJWT } from 'jose'
import crypto from 'crypto'

const app = new Hono()

app.post('/api/auth/login', async (c) => {
  // Verify Bitcoin signature
  const authToken = c.req.header('X-Auth-Token')

  if (!authToken) {
    return c.json({ error: 'Missing auth token' }, 401)
  }

  const isValid = verifyAuthToken(authToken, {
    requestPath: '/api/auth/login',
    timestamp: new Date().toISOString()
  }, 5)

  if (!isValid) {
    return c.json({ error: 'Invalid signature' }, 401)
  }

  const { pubkey } = parseAuthToken(authToken)

  // Generate session tokens
  const accessToken = await generateAccessToken(pubkey)
  const refreshToken = generateRefreshToken()

  // Store refresh token
  await storeRefreshToken(pubkey, refreshToken)

  // Calculate expiration
  const expiresAt = Date.now() + (15 * 60 * 1000) // 15 minutes

  return c.json({
    accessToken,
    refreshToken,
    expiresAt,
    pubkey
  })
})
```

---

## Verifying Access Tokens

### JWT Verification Middleware

```typescript
import { jwtVerify } from 'jose'

async function verifyAccessToken(token: string): Promise<string | null> {
  try {
    const secret = new TextEncoder().encode(JWT_SECRET)

    const { payload } = await jwtVerify(token, secret, {
      issuer: JWT_ISSUER
    })

    return payload.pubkey as string
  } catch (error) {
    return null
  }
}

// Middleware
app.use('/api/*', async (c, next) => {
  // Skip auth routes
  if (c.req.path.startsWith('/api/auth/')) {
    return next()
  }

  const authHeader = c.req.header('Authorization')

  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Missing access token' }, 401)
  }

  const token = authHeader.substring(7)
  const pubkey = await verifyAccessToken(token)

  if (!pubkey) {
    return c.json({ error: 'Invalid or expired token' }, 401)
  }

  c.set('userPubKey', pubkey)
  await next()
})
```

---

## Token Refresh Flow

### Refresh Endpoint

```typescript
app.post('/api/auth/refresh', async (c) => {
  const { refreshToken } = await c.req.json()

  if (!refreshToken) {
    return c.json({ error: 'Missing refresh token' }, 400)
  }

  // Look up refresh token
  const storedToken = await db.refreshTokens.findOne({
    token: refreshToken
  })

  if (!storedToken) {
    return c.json({ error: 'Invalid refresh token' }, 401)
  }

  // Check expiration
  if (storedToken.expiresAt < new Date()) {
    // Delete expired token
    await db.refreshTokens.deleteOne({ token: refreshToken })
    return c.json({ error: 'Refresh token expired' }, 401)
  }

  // Generate new access token
  const accessToken = await generateAccessToken(storedToken.pubkey)
  const expiresAt = Date.now() + (15 * 60 * 1000)

  return c.json({
    accessToken,
    expiresAt,
    pubkey: storedToken.pubkey
  })
})
```

### Client-Side Token Refresh

```typescript
class AuthClient {
  private accessToken: string | null = null
  private refreshToken: string | null = null
  private expiresAt: number | null = null
  private refreshTimer: NodeJS.Timeout | null = null

  async login(privateKeyWif: string) {
    // Generate Bitcoin auth token
    const authToken = getAuthToken({
      privateKeyWif,
      requestPath: '/api/auth/login'
    })

    // Login
    const response = await fetch('https://api.example.com/api/auth/login', {
      method: 'POST',
      headers: { 'X-Auth-Token': authToken }
    })

    const data = await response.json()

    // Store tokens
    this.accessToken = data.accessToken
    this.refreshToken = data.refreshToken
    this.expiresAt = data.expiresAt

    // Schedule automatic refresh
    this.scheduleRefresh()
  }

  private scheduleRefresh() {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer)
    }

    if (!this.expiresAt) return

    // Refresh 1 minute before expiration
    const refreshIn = this.expiresAt - Date.now() - (60 * 1000)

    if (refreshIn > 0) {
      this.refreshTimer = setTimeout(() => {
        this.refresh()
      }, refreshIn)
    }
  }

  private async refresh() {
    if (!this.refreshToken) {
      throw new Error('No refresh token available')
    }

    const response = await fetch('https://api.example.com/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: this.refreshToken })
    })

    if (!response.ok) {
      // Refresh failed - user needs to login again
      this.logout()
      throw new Error('Session expired')
    }

    const data = await response.json()

    // Update access token
    this.accessToken = data.accessToken
    this.expiresAt = data.expiresAt

    // Schedule next refresh
    this.scheduleRefresh()
  }

  async authenticatedRequest(url: string, options: RequestInit = {}) {
    if (!this.accessToken) {
      throw new Error('Not logged in')
    }

    // Add access token to request
    const headers = new Headers(options.headers)
    headers.set('Authorization', `Bearer ${this.accessToken}`)

    const response = await fetch(url, {
      ...options,
      headers
    })

    // If 401, try refresh once
    if (response.status === 401) {
      await this.refresh()

      // Retry request with new token
      headers.set('Authorization', `Bearer ${this.accessToken}`)
      return fetch(url, {
        ...options,
        headers
      })
    }

    return response
  }

  logout() {
    this.accessToken = null
    this.refreshToken = null
    this.expiresAt = null

    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer)
      this.refreshTimer = null
    }
  }
}
```

---

## Token Storage Strategies

### 1. LocalStorage (SPA)

**Pros:**
- Easy to implement
- Survives page refresh
- Accessible from JavaScript

**Cons:**
- Vulnerable to XSS attacks
- Not available to server-side code

```typescript
// Store tokens
localStorage.setItem('accessToken', accessToken)
localStorage.setItem('refreshToken', refreshToken)

// Retrieve tokens
const accessToken = localStorage.getItem('accessToken')
const refreshToken = localStorage.getItem('refreshToken')

// Clear on logout
localStorage.removeItem('accessToken')
localStorage.removeItem('refreshToken')
```

### 2. HttpOnly Cookies (Recommended)

**Pros:**
- Not accessible to JavaScript (XSS protection)
- Automatically sent with requests
- Server-side control

**Cons:**
- Requires CSRF protection
- Cookie size limits

```typescript
// Server: Set cookies
app.post('/api/auth/login', async (c) => {
  // ... authentication logic ...

  // Set httpOnly cookies
  c.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    maxAge: 15 * 60 // 15 minutes
  })

  c.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    maxAge: 30 * 24 * 60 * 60 // 30 days
  })

  return c.json({ success: true })
})

// Middleware: Read from cookies
app.use('/api/*', async (c, next) => {
  const accessToken = c.req.cookie('accessToken')

  if (!accessToken) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const pubkey = await verifyAccessToken(accessToken)

  if (!pubkey) {
    return c.json({ error: 'Invalid token' }, 401)
  }

  c.set('userPubKey', pubkey)
  await next()
})
```

### 3. Memory (Most Secure for Sensitive Apps)

**Pros:**
- Not persisted anywhere
- Cleared on tab close
- XSS and CSRF resistant

**Cons:**
- Lost on page refresh
- Requires re-authentication more often

```typescript
class InMemoryAuthClient {
  private tokens: {
    accessToken: string | null
    refreshToken: string | null
  } = {
    accessToken: null,
    refreshToken: null
  }

  async login(privateKeyWif: string) {
    // ... login logic ...
    this.tokens.accessToken = data.accessToken
    this.tokens.refreshToken = data.refreshToken
    // Never written to localStorage or cookies
  }

  getAccessToken(): string | null {
    return this.tokens.accessToken
  }
}
```

---

## Session Revocation

### Logout Endpoint

```typescript
app.post('/api/auth/logout', async (c) => {
  const refreshToken = c.req.cookie('refreshToken')

  if (refreshToken) {
    // Delete refresh token from database
    await db.refreshTokens.deleteOne({ token: refreshToken })
  }

  // Clear cookies
  c.cookie('accessToken', '', { maxAge: 0 })
  c.cookie('refreshToken', '', { maxAge: 0 })

  return c.json({ success: true })
})
```

### Revoke All Sessions

```typescript
app.post('/api/auth/revoke-all', async (c) => {
  const pubkey = c.get('userPubKey')

  // Delete all refresh tokens for user
  await db.refreshTokens.deleteMany({ pubkey })

  return c.json({ success: true, message: 'All sessions revoked' })
})
```

### Token Blacklist (for compromised tokens)

```typescript
// Add token to blacklist
async function blacklistToken(token: string) {
  const decoded = await verifyAccessToken(token)
  if (!decoded) return

  // Store until expiration
  await db.blacklistedTokens.insert({
    token,
    blacklistedAt: new Date(),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000)
  })
}

// Check blacklist in middleware
app.use('/api/*', async (c, next) => {
  const token = extractToken(c.req)

  // Check if blacklisted
  const blacklisted = await db.blacklistedTokens.findOne({ token })

  if (blacklisted) {
    return c.json({ error: 'Token revoked' }, 401)
  }

  await next()
})
```

---

## Advanced Session Management

### Multi-Device Session Tracking

```typescript
interface Session {
  refreshToken: string
  pubkey: string
  deviceInfo: {
    userAgent: string
    ip: string
    deviceName?: string
  }
  createdAt: Date
  lastUsedAt: Date
  expiresAt: Date
}

async function createSession(
  pubkey: string,
  req: Request
): Promise<string> {
  const refreshToken = generateRefreshToken()

  await db.sessions.insert({
    refreshToken,
    pubkey,
    deviceInfo: {
      userAgent: req.headers['user-agent'] || 'unknown',
      ip: req.headers['x-forwarded-for'] || req.ip,
      deviceName: req.headers['x-device-name']
    },
    createdAt: new Date(),
    lastUsedAt: new Date(),
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  })

  return refreshToken
}

// List active sessions
app.get('/api/auth/sessions', async (c) => {
  const pubkey = c.get('userPubKey')

  const sessions = await db.sessions.find({ pubkey })

  return c.json({
    sessions: sessions.map(s => ({
      deviceInfo: s.deviceInfo,
      createdAt: s.createdAt,
      lastUsedAt: s.lastUsedAt,
      isCurrent: s.refreshToken === c.req.cookie('refreshToken')
    }))
  })
})

// Revoke specific session
app.delete('/api/auth/sessions/:token', async (c) => {
  const pubkey = c.get('userPubKey')
  const tokenToRevoke = c.req.param('token')

  await db.sessions.deleteOne({
    pubkey,
    refreshToken: tokenToRevoke
  })

  return c.json({ success: true })
})
```

### Session Activity Tracking

```typescript
// Update last used timestamp
app.use('/api/*', async (c, next) => {
  await next()

  // After request completes
  const refreshToken = c.req.cookie('refreshToken')

  if (refreshToken) {
    await db.sessions.updateOne(
      { refreshToken },
      { $set: { lastUsedAt: new Date() } }
    )
  }
})
```

---

## Practical Examples

### Example 1: React Authentication Context

```typescript
import React, { createContext, useContext, useState, useEffect } from 'react'
import { getAuthToken } from 'bitcoin-auth'

interface AuthContextType {
  isAuthenticated: boolean
  login: (privateKeyWif: string) => Promise<void>
  logout: () => Promise<void>
  getAccessToken: () => string | null
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [refreshToken, setRefreshToken] = useState<string | null>(null)

  useEffect(() => {
    // Load from localStorage
    setAccessToken(localStorage.getItem('accessToken'))
    setRefreshToken(localStorage.getItem('refreshToken'))
  }, [])

  async function login(privateKeyWif: string) {
    const authToken = getAuthToken({
      privateKeyWif,
      requestPath: '/api/auth/login'
    })

    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'X-Auth-Token': authToken }
    })

    const data = await response.json()

    setAccessToken(data.accessToken)
    setRefreshToken(data.refreshToken)

    localStorage.setItem('accessToken', data.accessToken)
    localStorage.setItem('refreshToken', data.refreshToken)
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })

    setAccessToken(null)
    setRefreshToken(null)

    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
  }

  function getAccessToken() {
    return accessToken
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: !!accessToken,
        login,
        logout,
        getAccessToken
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
```

---

## Hands-On Exercise

### Exercise: Complete Session System

Implement a full session management system:

1. Login with Bitcoin signature
2. Issue access and refresh tokens
3. Verify access tokens on protected routes
4. Implement token refresh logic
5. Add logout functionality
6. Track active sessions

**Starter Code:**

```typescript
// TODO: Implement generateAccessToken()
// TODO: Implement generateRefreshToken()
// TODO: Implement /api/auth/login endpoint
// TODO: Implement /api/auth/refresh endpoint
// TODO: Implement /api/auth/logout endpoint
// TODO: Implement token verification middleware
// TODO: Build client with automatic refresh
```

---

## Quiz Questions

1. What is the main purpose of refresh tokens?
   - A) Making API requests
   - B) Obtaining new access tokens
   - C) Storing user data
   - D) Encrypting requests

2. Which storage method is most secure against XSS attacks?
   - A) localStorage
   - B) sessionStorage
   - C) httpOnly cookies
   - D) Memory

3. How long should access tokens typically last?
   - A) 1 hour
   - B) 5-15 minutes
   - C) 1 day
   - D) 1 week

4. What should happen when a refresh token expires?
   - A) Generate a new one automatically
   - B) User must re-authenticate
   - C) Access token becomes permanent
   - D) System crashes

5. Why schedule token refresh before expiration?
   - A) To improve performance
   - B) To prevent authentication gaps
   - C) To reduce server load
   - D) To save bandwidth

**Answers:** 1-B, 2-C, 3-B, 4-B, 5-B

---

## Key Takeaways

1. Use short-lived access tokens and long-lived refresh tokens
2. Store tokens securely (httpOnly cookies recommended)
3. Implement automatic token refresh before expiration
4. Provide session revocation for security
5. Track sessions for multi-device support

---

## Next Steps

In the next lesson, we'll explore OAuth integration and how to combine Bitcoin authentication with traditional OAuth flows.

[→ Continue to Lesson 8.3: OAuth Integration](./lesson-03-oauth-integration.md)
