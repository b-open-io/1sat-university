# Lesson 8.3: OAuth Integration

## Learning Objectives

- OAuth 2.0 flow and its role with Bitcoin auth
- Authorization code grant for web applications
- Client credentials flow for server-to-server authentication
- Integrating Bitcoin signatures with JWT tokens
- Creating OAuth-compatible authentication middleware

## Prerequisites
- Completed Lesson 8.1 and 8.2
- Understanding of OAuth 2.0 concepts
- Knowledge of redirect flows and authorization codes

---

## Introduction to OAuth with Bitcoin

OAuth 2.0 is the industry-standard protocol for authorization. Combining Bitcoin authentication with OAuth provides the best of both worlds: cryptographic proof of identity plus standardized authorization flows.

### Why Combine Bitcoin Auth and OAuth?

**Bitcoin Authentication Strengths:**
- No password storage
- Cryptographically verifiable
- User controls private keys
- Resistant to credential theft

**OAuth Strengths:**
- Standardized flows
- Third-party integrations
- Scope-based permissions
- Widely supported

**Combined Benefits:**
- Replace passwords with Bitcoin signatures
- Maintain OAuth compatibility
- Cryptographic proof + standard flows
- Easier third-party integration

---

## OAuth 2.0 Grant Types

### 1. Authorization Code Grant

For web applications where users authorize third-party access.

**Flow:**
1. Client redirects user to authorization server
2. User authenticates with Bitcoin signature
3. Authorization server returns code
4. Client exchanges code for tokens
5. Client uses tokens to access resources

### 2. Client Credentials Grant

For server-to-server communication.

**Flow:**
1. Client authenticates with Bitcoin signature
2. Server issues access token
3. Client uses token for API requests

### 3. Implicit Grant (Deprecated)

Not recommended for security reasons. Use Authorization Code with PKCE instead.

---

## Authorization Code Grant Implementation

### Authorization Server Setup

```typescript
import { Hono } from 'hono'
import { verifyAuthToken, parseAuthToken } from 'bitcoin-auth'
import { SignJWT, jwtVerify } from 'jose'
import crypto from 'crypto'

const app = new Hono()

interface AuthorizationCode {
  code: string
  pubkey: string
  clientId: string
  redirectUri: string
  scope: string[]
  expiresAt: Date
  codeChallenge?: string
}

// Step 1: Authorization endpoint
app.get('/oauth/authorize', async (c) => {
  const clientId = c.req.query('client_id')
  const redirectUri = c.req.query('redirect_uri')
  const scope = c.req.query('scope') || 'read'
  const state = c.req.query('state')
  const codeChallenge = c.req.query('code_challenge') // PKCE
  const codeChallengeMethod = c.req.query('code_challenge_method')

  if (!clientId || !redirectUri) {
    return c.json({ error: 'invalid_request' }, 400)
  }

  // Verify client is registered
  const client = await db.oauthClients.findOne({ clientId })

  if (!client || !client.redirectUris.includes(redirectUri)) {
    return c.json({ error: 'invalid_client' }, 400)
  }

  // Render consent page with Bitcoin login
  return c.html(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Authorize ${client.name}</title>
      </head>
      <body>
        <h1>Authorize ${client.name}</h1>
        <p>This app wants to:</p>
        <ul>
          ${scope.split(' ').map(s => `<li>${s}</li>`).join('')}
        </ul>
        <form method="POST" action="/oauth/authorize">
          <input type="hidden" name="client_id" value="${clientId}" />
          <input type="hidden" name="redirect_uri" value="${redirectUri}" />
          <input type="hidden" name="scope" value="${scope}" />
          <input type="hidden" name="state" value="${state || ''}" />
          <input type="hidden" name="code_challenge" value="${codeChallenge || ''}" />

          <label>Your WIF Private Key:</label>
          <input type="password" name="wif" required />

          <button type="submit">Authorize</button>
        </form>
      </body>
    </html>
  `)
})

// Step 2: Process authorization
app.post('/oauth/authorize', async (c) => {
  const formData = await c.req.formData()
  const clientId = formData.get('client_id')
  const redirectUri = formData.get('redirect_uri')
  const scope = formData.get('scope')
  const state = formData.get('state')
  const codeChallenge = formData.get('code_challenge')
  const wif = formData.get('wif')

  // Generate auth token from WIF
  const authToken = getAuthToken({
    privateKeyWif: wif,
    requestPath: '/oauth/authorize'
  })

  // Verify signature
  const isValid = verifyAuthToken(authToken, {
    requestPath: '/oauth/authorize',
    timestamp: new Date().toISOString()
  }, 5)

  if (!isValid) {
    return c.json({ error: 'invalid_signature' }, 401)
  }

  const { pubkey } = parseAuthToken(authToken)

  // Generate authorization code
  const code = crypto.randomBytes(32).toString('hex')

  await db.authorizationCodes.insert({
    code,
    pubkey,
    clientId,
    redirectUri,
    scope: scope.split(' '),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
    codeChallenge: codeChallenge || undefined
  })

  // Redirect back to client with code
  const redirectUrl = new URL(redirectUri)
  redirectUrl.searchParams.set('code', code)
  if (state) {
    redirectUrl.searchParams.set('state', state)
  }

  return c.redirect(redirectUrl.toString())
})

// Step 3: Token endpoint
app.post('/oauth/token', async (c) => {
  const body = await c.req.json()
  const grantType = body.grant_type
  const code = body.code
  const redirectUri = body.redirect_uri
  const clientId = body.client_id
  const clientSecret = body.client_secret
  const codeVerifier = body.code_verifier // PKCE

  if (grantType !== 'authorization_code') {
    return c.json({ error: 'unsupported_grant_type' }, 400)
  }

  // Verify client
  const client = await db.oauthClients.findOne({ clientId })

  if (!client || client.clientSecret !== clientSecret) {
    return c.json({ error: 'invalid_client' }, 401)
  }

  // Look up authorization code
  const authCode = await db.authorizationCodes.findOne({ code })

  if (!authCode) {
    return c.json({ error: 'invalid_grant' }, 400)
  }

  // Verify code hasn't expired
  if (authCode.expiresAt < new Date()) {
    await db.authorizationCodes.deleteOne({ code })
    return c.json({ error: 'expired_code' }, 400)
  }

  // Verify redirect URI matches
  if (authCode.redirectUri !== redirectUri) {
    return c.json({ error: 'invalid_grant' }, 400)
  }

  // PKCE verification
  if (authCode.codeChallenge) {
    if (!codeVerifier) {
      return c.json({ error: 'invalid_request' }, 400)
    }

    const hash = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url')

    if (hash !== authCode.codeChallenge) {
      return c.json({ error: 'invalid_grant' }, 400)
    }
  }

  // Delete used code
  await db.authorizationCodes.deleteOne({ code })

  // Generate tokens
  const accessToken = await generateAccessToken(authCode.pubkey, authCode.scope)
  const refreshToken = crypto.randomBytes(32).toString('hex')

  await db.refreshTokens.insert({
    token: refreshToken,
    pubkey: authCode.pubkey,
    clientId,
    scope: authCode.scope,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  })

  return c.json({
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'Bearer',
    expires_in: 900, // 15 minutes
    scope: authCode.scope.join(' ')
  })
})

async function generateAccessToken(
  pubkey: string,
  scope: string[]
): Promise<string> {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET!)

  return await new SignJWT({
    pubkey,
    scope,
    type: 'access'
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer('https://auth.example.com')
    .setExpirationTime('15m')
    .sign(secret)
}
```

---

## Client Credentials Grant Implementation

For server-to-server authentication without user involvement.

### Server Implementation

```typescript
app.post('/oauth/token', async (c) => {
  const body = await c.req.json()
  const grantType = body.grant_type

  if (grantType === 'client_credentials') {
    // Extract Bitcoin auth token
    const authToken = c.req.header('X-Auth-Token')

    if (!authToken) {
      return c.json({ error: 'invalid_client' }, 401)
    }

    // Verify signature
    const isValid = verifyAuthToken(authToken, {
      requestPath: '/oauth/token',
      timestamp: new Date().toISOString(),
      body: JSON.stringify(body)
    }, 5)

    if (!isValid) {
      return c.json({ error: 'invalid_client' }, 401)
    }

    const { pubkey } = parseAuthToken(authToken)

    // Verify this pubkey is registered as a client
    const client = await db.oauthClients.findOne({ pubkey })

    if (!client) {
      return c.json({ error: 'invalid_client' }, 401)
    }

    // Generate access token
    const accessToken = await generateAccessToken(pubkey, client.scope)

    return c.json({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      scope: client.scope.join(' ')
    })
  }

  return c.json({ error: 'unsupported_grant_type' }, 400)
})
```

### Client Usage

```typescript
import { getAuthToken } from 'bitcoin-auth'
import { PrivateKey } from '@bsv/sdk'

class OAuthClient {
  private privateKey: PrivateKey
  private tokenUrl: string
  private accessToken: string | null = null

  constructor(privateKeyWif: string, tokenUrl: string) {
    this.privateKey = PrivateKey.fromWif(privateKeyWif)
    this.tokenUrl = tokenUrl
  }

  async authenticate(): Promise<void> {
    const body = JSON.stringify({
      grant_type: 'client_credentials'
    })

    // Generate Bitcoin auth token
    const authToken = getAuthToken({
      privateKeyWif: this.privateKey.toWif(),
      requestPath: '/oauth/token',
      body
    })

    // Request access token
    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Token': authToken
      },
      body
    })

    const data = await response.json()
    this.accessToken = data.access_token
  }

  async makeRequest(url: string, options: RequestInit = {}) {
    if (!this.accessToken) {
      await this.authenticate()
    }

    const headers = new Headers(options.headers)
    headers.set('Authorization', `Bearer ${this.accessToken}`)

    const response = await fetch(url, {
      ...options,
      headers
    })

    // If 401, re-authenticate and retry
    if (response.status === 401) {
      await this.authenticate()
      headers.set('Authorization', `Bearer ${this.accessToken}`)

      return fetch(url, {
        ...options,
        headers
      })
    }

    return response
  }
}

// Usage
const client = new OAuthClient(
  'L5EYT...',
  'https://auth.example.com/oauth/token'
)

const response = await client.makeRequest('https://api.example.com/data')
```

---

## PKCE (Proof Key for Code Exchange)

PKCE prevents authorization code interception attacks. Recommended for all clients, required for public clients (SPAs, mobile apps).

### Client-Side PKCE Implementation

```typescript
import crypto from 'crypto'

function generateCodeVerifier(): string {
  return crypto.randomBytes(32).toString('base64url')
}

function generateCodeChallenge(verifier: string): string {
  return crypto
    .createHash('sha256')
    .update(verifier)
    .digest('base64url')
}

// Step 1: Start authorization
async function startOAuthFlow() {
  // Generate PKCE values
  const codeVerifier = generateCodeVerifier()
  const codeChallenge = generateCodeChallenge(codeVerifier)

  // Store verifier for later
  sessionStorage.setItem('code_verifier', codeVerifier)

  // Build authorization URL
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: 'your-client-id',
    redirect_uri: 'https://yourapp.com/callback',
    scope: 'read write',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state: crypto.randomBytes(16).toString('hex')
  })

  // Redirect to authorization server
  window.location.href = `https://auth.example.com/oauth/authorize?${params}`
}

// Step 2: Handle callback
async function handleCallback() {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  const state = params.get('state')

  if (!code) {
    throw new Error('No authorization code')
  }

  // Retrieve stored verifier
  const codeVerifier = sessionStorage.getItem('code_verifier')
  sessionStorage.removeItem('code_verifier')

  if (!codeVerifier) {
    throw new Error('Missing code verifier')
  }

  // Exchange code for token
  const response = await fetch('https://auth.example.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://yourapp.com/callback',
      client_id: 'your-client-id',
      code_verifier: codeVerifier
    })
  })

  const tokens = await response.json()
  return tokens
}
```

---

## Scope-Based Permissions

Implement granular permissions using OAuth scopes.

### Defining Scopes

```typescript
const SCOPES = {
  'read:profile': 'View your profile information',
  'write:profile': 'Update your profile',
  'read:transactions': 'View your transaction history',
  'write:transactions': 'Create transactions on your behalf',
  'read:ordinals': 'View your ordinals',
  'transfer:ordinals': 'Transfer your ordinals'
}

type Scope = keyof typeof SCOPES
```

### Scope Validation Middleware

```typescript
import { jwtVerify } from 'jose'

function requireScopes(...requiredScopes: Scope[]) {
  return async (c: Context, next: Next) => {
    const token = c.req.header('Authorization')?.substring(7)

    if (!token) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const secret = new TextEncoder().encode(process.env.JWT_SECRET!)
    const { payload } = await jwtVerify(token, secret)

    const userScopes = payload.scope as string[]

    // Check if user has all required scopes
    const hasPermission = requiredScopes.every(scope =>
      userScopes.includes(scope)
    )

    if (!hasPermission) {
      return c.json({ error: 'Insufficient permissions' }, 403)
    }

    c.set('userPubKey', payload.pubkey)
    c.set('userScopes', userScopes)

    await next()
  }
}

// Usage
app.get(
  '/api/profile',
  requireScopes('read:profile'),
  async (c) => {
    const pubkey = c.get('userPubKey')
    const profile = await db.profiles.findOne({ pubkey })
    return c.json(profile)
  }
)

app.put(
  '/api/profile',
  requireScopes('write:profile'),
  async (c) => {
    const pubkey = c.get('userPubKey')
    const updates = await c.req.json()
    await db.profiles.updateOne({ pubkey }, { $set: updates })
    return c.json({ success: true })
  }
)

app.post(
  '/api/ordinals/transfer',
  requireScopes('transfer:ordinals'),
  async (c) => {
    const pubkey = c.get('userPubKey')
    // Transfer ordinal
    return c.json({ txid: '...' })
  }
)
```

---

## Resource Server Integration

Protecting APIs with OAuth tokens.

### Token Introspection

```typescript
// Introspection endpoint
app.post('/oauth/introspect', async (c) => {
  const { token } = await c.req.json()

  if (!token) {
    return c.json({ active: false })
  }

  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET!)
    const { payload } = await jwtVerify(token, secret)

    return c.json({
      active: true,
      pubkey: payload.pubkey,
      scope: payload.scope,
      exp: payload.exp
    })
  } catch (error) {
    return c.json({ active: false })
  }
})

// Resource server uses introspection
async function validateToken(token: string): Promise<boolean> {
  const response = await fetch('https://auth.example.com/oauth/introspect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token })
  })

  const result = await response.json()
  return result.active
}
```

---

## Refresh Token Flow

Implementing token refresh in OAuth context.

```typescript
app.post('/oauth/token', async (c) => {
  const body = await c.req.json()

  if (body.grant_type === 'refresh_token') {
    const refreshToken = body.refresh_token

    // Look up refresh token
    const storedToken = await db.refreshTokens.findOne({
      token: refreshToken
    })

    if (!storedToken || storedToken.expiresAt < new Date()) {
      return c.json({ error: 'invalid_grant' }, 400)
    }

    // Generate new access token
    const accessToken = await generateAccessToken(
      storedToken.pubkey,
      storedToken.scope
    )

    // Optionally rotate refresh token
    const newRefreshToken = crypto.randomBytes(32).toString('hex')

    await db.refreshTokens.deleteOne({ token: refreshToken })
    await db.refreshTokens.insert({
      token: newRefreshToken,
      pubkey: storedToken.pubkey,
      clientId: storedToken.clientId,
      scope: storedToken.scope,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    })

    return c.json({
      access_token: accessToken,
      refresh_token: newRefreshToken,
      token_type: 'Bearer',
      expires_in: 900
    })
  }
})
```

---

## Practical Examples

### Example: Third-Party App Integration

```typescript
// Your app wants to integrate with another BSV service

// 1. Register your app with the service
const clientRegistration = {
  name: 'My BSV App',
  redirectUris: ['https://myapp.com/callback'],
  scope: ['read:transactions', 'write:transactions']
}

// 2. User clicks "Connect to Service"
function connectToService() {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: 'your-client-id',
    redirect_uri: 'https://myapp.com/callback',
    scope: 'read:transactions write:transactions',
    state: generateState()
  })

  window.location.href = `https://service.com/oauth/authorize?${params}`
}

// 3. Handle callback
async function handleServiceCallback() {
  const code = new URLSearchParams(window.location.search).get('code')

  const response = await fetch('https://service.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://myapp.com/callback',
      client_id: 'your-client-id',
      client_secret: 'your-client-secret'
    })
  })

  const tokens = await response.json()

  // Store tokens
  localStorage.setItem('service_access_token', tokens.access_token)
  localStorage.setItem('service_refresh_token', tokens.refresh_token)

  // Now you can make requests to the service
  await fetchUserTransactions(tokens.access_token)
}

async function fetchUserTransactions(accessToken: string) {
  const response = await fetch('https://service.com/api/transactions', {
    headers: { Authorization: `Bearer ${accessToken}` }
  })

  return response.json()
}
```

---

## Quiz Questions

1. What is the main benefit of combining Bitcoin auth with OAuth?
   - A) Faster authentication
   - B) Cryptographic proof + standardized flows
   - C) Smaller tokens
   - D) Simpler implementation

2. Which OAuth grant type is recommended for web applications?
   - A) Implicit
   - B) Password
   - C) Authorization Code with PKCE
   - D) Device Code

3. What does PKCE protect against?
   - A) XSS attacks
   - B) Authorization code interception
   - C) SQL injection
   - D) DDoS attacks

4. How are scopes used in OAuth?
   - A) To encrypt tokens
   - B) To define granular permissions
   - C) To compress data
   - D) To store user data

5. What should happen to an authorization code after use?
   - A) Store it permanently
   - B) Delete it immediately
   - C) Refresh it
   - D) Share it with clients

**Answers:** 1-B, 2-C, 3-B, 4-B, 5-B

---

## Key Takeaways

1. OAuth provides standardized authorization flows
2. Bitcoin signatures replace client secrets for stronger auth
3. PKCE is essential for public clients (SPAs, mobile)
4. Scopes enable granular permission control
5. Token introspection validates tokens across services

---

## Next Steps

In the next lesson, we'll explore multi-device authentication and how to synchronize sessions across different devices.

[→ Continue to Lesson 8.4: Multi-Device Support](./lesson-04-multi-device.md)
