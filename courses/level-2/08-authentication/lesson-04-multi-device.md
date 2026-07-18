# Lesson 8.4: Multi-Device Support

## Learning Objectives

- Device registration and linking
- QR code authentication flows
- Session synchronization across devices
- Hardware wallet authentication integration
- Secure device revocation mechanisms

## Prerequisites
- Completed Lessons 8.1-8.3
- Understanding of session management
- Basic knowledge of QR codes

---

## Introduction to Multi-Device Authentication

Modern users access applications from multiple devices: phones, tablets, desktops, and hardware wallets. Multi-device support enables seamless authentication across all these devices while maintaining security.

### Challenges

1. **Key Distribution**: How to securely share keys across devices
2. **Session Sync**: Keeping authentication state consistent
3. **Device Trust**: Determining which devices are authorized
4. **Revocation**: Removing compromised devices
5. **Hardware Integration**: Supporting hardware wallets

---

## Device Registration

### Device Model

```typescript
interface Device {
  deviceId: string          // Unique device identifier
  pubkey: string            // User's public key
  deviceName: string        // User-friendly name
  deviceType: 'mobile' | 'desktop' | 'hardware' | 'web'
  userAgent: string
  ipAddress: string
  registeredAt: Date
  lastUsedAt: Date
  trusted: boolean          // Requires confirmation
}
```

### Device Registration Flow

```typescript
import { Hono } from 'hono'
import { verifyAuthToken, parseAuthToken } from 'bitcoin-auth'
import crypto from 'crypto'

const app = new Hono()

app.post('/api/devices/register', async (c) => {
  const authToken = c.req.header('X-Auth-Token')

  if (!authToken) {
    return c.json({ error: 'Missing auth token' }, 401)
  }

  // Verify Bitcoin signature
  const isValid = verifyAuthToken(authToken, {
    requestPath: '/api/devices/register',
    timestamp: new Date().toISOString()
  }, 5)

  if (!isValid) {
    return c.json({ error: 'Invalid signature' }, 401)
  }

  const { pubkey } = parseAuthToken(authToken)

  // Get device info from request
  const { deviceName, deviceType } = await c.req.json()

  // Generate unique device ID
  const deviceId = crypto.randomBytes(16).toString('hex')

  // Create device record
  const device: Device = {
    deviceId,
    pubkey,
    deviceName: deviceName || 'Unknown Device',
    deviceType: deviceType || 'web',
    userAgent: c.req.header('User-Agent') || 'unknown',
    ipAddress: c.req.header('X-Forwarded-For') || c.req.header('X-Real-IP') || 'unknown',
    registeredAt: new Date(),
    lastUsedAt: new Date(),
    trusted: false // Requires confirmation
  }

  await db.devices.insert(device)

  // Generate confirmation token
  const confirmationToken = crypto.randomBytes(32).toString('hex')

  await db.deviceConfirmations.insert({
    token: confirmationToken,
    deviceId,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000) // 15 minutes
  })

  return c.json({
    deviceId,
    confirmationToken,
    message: 'Device registered. Please confirm from a trusted device.'
  })
})

// Confirm device from trusted device
app.post('/api/devices/confirm', async (c) => {
  const authToken = c.req.header('X-Auth-Token')
  const { confirmationToken } = await c.req.json()

  if (!authToken) {
    return c.json({ error: 'Missing auth token' }, 401)
  }

  // Verify this is a trusted device
  const isValid = verifyAuthToken(authToken, {
    requestPath: '/api/devices/confirm',
    timestamp: new Date().toISOString(),
    body: JSON.stringify({ confirmationToken })
  }, 5)

  if (!isValid) {
    return c.json({ error: 'Invalid signature' }, 401)
  }

  const { pubkey } = parseAuthToken(authToken)

  // Look up confirmation
  const confirmation = await db.deviceConfirmations.findOne({
    token: confirmationToken
  })

  if (!confirmation || confirmation.expiresAt < new Date()) {
    return c.json({ error: 'Invalid or expired confirmation' }, 400)
  }

  // Verify device belongs to this user
  const device = await db.devices.findOne({
    deviceId: confirmation.deviceId,
    pubkey
  })

  if (!device) {
    return c.json({ error: 'Device not found' }, 404)
  }

  // Mark device as trusted
  await db.devices.updateOne(
    { deviceId: confirmation.deviceId },
    { $set: { trusted: true } }
  )

  // Delete confirmation token
  await db.deviceConfirmations.deleteOne({ token: confirmationToken })

  return c.json({
    success: true,
    message: 'Device confirmed and trusted'
  })
})
```

---

## QR Code Device Linking

Link new devices by scanning QR codes from trusted devices.

### QR Code Linking Flow

```typescript
import QRCode from 'qrcode'

// Step 1: Generate linking token on trusted device
app.post('/api/devices/link/generate', async (c) => {
  const authToken = c.req.header('X-Auth-Token')

  if (!authToken) {
    return c.json({ error: 'Missing auth token' }, 401)
  }

  const isValid = verifyAuthToken(authToken, {
    requestPath: '/api/devices/link/generate',
    timestamp: new Date().toISOString()
  }, 5)

  if (!isValid) {
    return c.json({ error: 'Invalid signature' }, 401)
  }

  const { pubkey } = parseAuthToken(authToken)

  // Generate one-time linking token
  const linkingToken = crypto.randomBytes(32).toString('hex')

  await db.linkingTokens.insert({
    token: linkingToken,
    pubkey,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
    used: false
  })

  // Generate QR code
  const qrData = JSON.stringify({
    type: 'device_link',
    token: linkingToken,
    server: 'https://api.example.com'
  })

  const qrCodeDataUrl = await QRCode.toDataURL(qrData)

  return c.json({
    linkingToken,
    qrCode: qrCodeDataUrl,
    expiresIn: 300 // seconds
  })
})

// Step 2: New device scans QR and links
app.post('/api/devices/link/scan', async (c) => {
  const { linkingToken, deviceName, deviceType } = await c.req.json()

  // Look up linking token
  const storedToken = await db.linkingTokens.findOne({
    token: linkingToken,
    used: false
  })

  if (!storedToken || storedToken.expiresAt < new Date()) {
    return c.json({ error: 'Invalid or expired linking token' }, 400)
  }

  // Mark token as used
  await db.linkingTokens.updateOne(
    { token: linkingToken },
    { $set: { used: true } }
  )

  // Generate device ID
  const deviceId = crypto.randomBytes(16).toString('hex')

  // Register device as trusted (already confirmed via QR)
  const device: Device = {
    deviceId,
    pubkey: storedToken.pubkey,
    deviceName,
    deviceType,
    userAgent: c.req.header('User-Agent') || 'unknown',
    ipAddress: c.req.header('X-Forwarded-For') || 'unknown',
    registeredAt: new Date(),
    lastUsedAt: new Date(),
    trusted: true // Already confirmed by scanning QR
  }

  await db.devices.insert(device)

  // Generate session for new device
  const accessToken = await generateAccessToken(storedToken.pubkey)
  const refreshToken = generateRefreshToken()

  await storeRefreshToken(storedToken.pubkey, refreshToken, deviceId)

  return c.json({
    deviceId,
    accessToken,
    refreshToken,
    message: 'Device linked successfully'
  })
})
```

### Client-Side QR Implementation

```typescript
// Trusted device: Generate QR code
async function generateDeviceLinkQR(privateKeyWif: string) {
  const authToken = getAuthToken({
    privateKeyWif,
    requestPath: '/api/devices/link/generate'
  })

  const response = await fetch('https://api.example.com/api/devices/link/generate', {
    method: 'POST',
    headers: { 'X-Auth-Token': authToken }
  })

  const data = await response.json()

  // Display QR code
  const img = document.getElementById('qr-code')
  img.src = data.qrCode

  // Show expiration timer
  setTimeout(() => {
    alert('QR code expired. Generate a new one.')
  }, data.expiresIn * 1000)
}

// New device: Scan QR code
async function scanAndLinkDevice(qrData: string) {
  const parsed = JSON.parse(qrData)

  if (parsed.type !== 'device_link') {
    throw new Error('Invalid QR code')
  }

  const response = await fetch(`${parsed.server}/api/devices/link/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      linkingToken: parsed.token,
      deviceName: 'My Phone',
      deviceType: 'mobile'
    })
  })

  const data = await response.json()

  // Store tokens
  localStorage.setItem('accessToken', data.accessToken)
  localStorage.setItem('refreshToken', data.refreshToken)
  localStorage.setItem('deviceId', data.deviceId)

  return data
}
```

---

## Session Synchronization

Keep sessions in sync across devices.

### Session Broadcast

When a user logs out or updates settings, notify all devices.

```typescript
// Using Redis Pub/Sub or similar
import Redis from 'ioredis'

const redis = new Redis()

// Publish logout event
async function logoutAllDevices(pubkey: string) {
  // Delete all refresh tokens
  await db.refreshTokens.deleteMany({ pubkey })

  // Broadcast logout to all devices
  await redis.publish(`user:${pubkey}:logout`, JSON.stringify({
    type: 'logout',
    timestamp: new Date().toISOString()
  }))

  return { success: true }
}

// Subscribe to user events
async function subscribeToUserEvents(pubkey: string, callback: (event: any) => void) {
  const subscriber = new Redis()

  await subscriber.subscribe(`user:${pubkey}:logout`)
  await subscriber.subscribe(`user:${pubkey}:settings`)

  subscriber.on('message', (channel, message) => {
    const event = JSON.parse(message)
    callback(event)
  })
}

// Client-side: Listen for logout
const eventSource = new EventSource(`/api/events?pubkey=${pubkey}`)

eventSource.addEventListener('logout', (event) => {
  // Clear local tokens
  localStorage.clear()

  // Redirect to login
  window.location.href = '/login'
})
```

### Server-Sent Events Implementation

```typescript
app.get('/api/events', async (c) => {
  const pubkey = c.req.query('pubkey')

  if (!pubkey) {
    return c.json({ error: 'Missing pubkey' }, 400)
  }

  // Verify this request is authenticated
  const authToken = c.req.header('X-Auth-Token')
  // ... verify authToken ...

  // Set up SSE
  c.header('Content-Type', 'text/event-stream')
  c.header('Cache-Control', 'no-cache')
  c.header('Connection', 'keep-alive')

  const stream = new ReadableStream({
    start(controller) {
      // Subscribe to Redis
      const subscriber = new Redis()

      subscriber.subscribe(`user:${pubkey}:logout`)
      subscriber.subscribe(`user:${pubkey}:settings`)

      subscriber.on('message', (channel, message) => {
        const event = JSON.parse(message)
        controller.enqueue(`event: ${event.type}\ndata: ${message}\n\n`)
      })

      // Heartbeat
      const heartbeat = setInterval(() => {
        controller.enqueue(': heartbeat\n\n')
      }, 30000)

      // Cleanup
      return () => {
        clearInterval(heartbeat)
        subscriber.disconnect()
      }
    }
  })

  return new Response(stream)
})
```

---

## Hardware Wallet Integration

Support hardware wallets for maximum security.

### Hardware Wallet Flow

```typescript
interface HardwareWallet {
  type: 'ledger' | 'trezor' | 'keystone'
  pubkey: string
  derivationPath: string
}

// Request signature from hardware wallet
async function requestHardwareSignature(
  walletType: string,
  message: string
): Promise<string> {
  // This would use hardware wallet SDK
  // Example for conceptual understanding

  if (walletType === 'ledger') {
    // Use @ledgerhq/hw-app-btc
    const transport = await TransportWebUSB.create()
    const btc = new AppBtc(transport)

    const signature = await btc.signMessage(
      "m/44'/236'/0'/0/0", // BSV derivation path
      Buffer.from(message)
    )

    return signature.toString('hex')
  }

  throw new Error('Unsupported wallet type')
}

// Authentication with hardware wallet
app.post('/api/auth/hardware', async (c) => {
  const { walletType, pubkey, signature, message } = await c.req.json()

  // Verify signature
  const publicKey = PublicKey.fromString(pubkey)
  const messageHash = Hash.sha256(Buffer.from(message))

  const sig = Signature.fromDER(signature)
  const isValid = publicKey.verify(messageHash, sig)

  if (!isValid) {
    return c.json({ error: 'Invalid signature' }, 401)
  }

  // Generate session tokens
  const accessToken = await generateAccessToken(pubkey)
  const refreshToken = generateRefreshToken()

  await storeRefreshToken(pubkey, refreshToken)

  return c.json({
    accessToken,
    refreshToken,
    message: 'Hardware wallet authenticated'
  })
})
```

### Client-Side Hardware Wallet Integration

```typescript
import { PrivateKey, PublicKey, Signature, Hash } from '@bsv/sdk'

class HardwareWalletAuth {
  async authenticate() {
    // Prompt user to connect hardware wallet
    const pubkey = await this.getPublicKey()

    // Generate challenge
    const challenge = crypto.randomBytes(32).toString('hex')
    const message = `Login challenge: ${challenge}`

    // Request signature from hardware wallet
    const signature = await this.requestSignature(message)

    // Send to server
    const response = await fetch('/api/auth/hardware', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        walletType: 'ledger',
        pubkey,
        signature,
        message
      })
    })

    const tokens = await response.json()
    return tokens
  }

  async getPublicKey(): Promise<string> {
    // Get pubkey from hardware wallet
    // This is wallet-specific implementation
    return '02a458...'
  }

  async requestSignature(message: string): Promise<string> {
    // Request signature from hardware wallet
    // User must confirm on device
    return '3045022100...'
  }
}
```

---

## Device Management

List and manage registered devices.

```typescript
// List all devices
app.get('/api/devices', async (c) => {
  const pubkey = c.get('userPubKey')

  const devices = await db.devices.find({ pubkey })

  return c.json({
    devices: devices.map(d => ({
      deviceId: d.deviceId,
      deviceName: d.deviceName,
      deviceType: d.deviceType,
      registeredAt: d.registeredAt,
      lastUsedAt: d.lastUsedAt,
      trusted: d.trusted
    }))
  })
})

// Rename device
app.put('/api/devices/:deviceId', async (c) => {
  const pubkey = c.get('userPubKey')
  const deviceId = c.req.param('deviceId')
  const { deviceName } = await c.req.json()

  await db.devices.updateOne(
    { deviceId, pubkey },
    { $set: { deviceName } }
  )

  return c.json({ success: true })
})

// Revoke device
app.delete('/api/devices/:deviceId', async (c) => {
  const pubkey = c.get('userPubKey')
  const deviceId = c.req.param('deviceId')

  // Delete device
  await db.devices.deleteOne({ deviceId, pubkey })

  // Delete all sessions for this device
  await db.refreshTokens.deleteMany({ pubkey, deviceId })

  // Broadcast revocation
  await redis.publish(`user:${pubkey}:device-revoked`, JSON.stringify({
    deviceId,
    timestamp: new Date().toISOString()
  }))

  return c.json({ success: true })
})
```

---

## Key Synchronization

Securely sync keys across devices using encryption.

### Encrypted Key Backup

```typescript
import { PrivateKey } from '@bsv/sdk'
// Prefer Web Crypto AES-GCM (below) or @bsv/sdk SymmetricKey — there is no AES export

// Encrypt key for backup
async function encryptKeyForBackup(
  privateKeyWif: string,
  password: string
): Promise<string> {
  const privateKey = PrivateKey.fromWif(privateKeyWif)

  // Derive encryption key from password
  const encoder = new TextEncoder()
  const passwordBuffer = encoder.encode(password)

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  const encryptionKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode('1sat-university'),
      iterations: 600000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  )

  // Encrypt WIF
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    encryptionKey,
    encoder.encode(privateKeyWif)
  )

  // Combine IV and ciphertext
  const combined = new Uint8Array(iv.length + encrypted.byteLength)
  combined.set(iv, 0)
  combined.set(new Uint8Array(encrypted), iv.length)

  return Buffer.from(combined).toString('base64')
}

// Decrypt key backup
async function decryptKeyBackup(
  encryptedWif: string,
  password: string
): Promise<string> {
  const combined = Buffer.from(encryptedWif, 'base64')

  // Extract IV and ciphertext
  const iv = combined.slice(0, 12)
  const ciphertext = combined.slice(12)

  // Derive decryption key
  const encoder = new TextEncoder()
  const passwordBuffer = encoder.encode(password)

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  const decryptionKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode('1sat-university'),
      iterations: 600000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  )

  // Decrypt
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    decryptionKey,
    ciphertext
  )

  return new TextDecoder().decode(decrypted)
}
```

---

## Quiz Questions

1. Why is device confirmation important?
   - A) To track device count
   - B) To prevent unauthorized device registration
   - C) To improve performance
   - D) To reduce costs

2. How long should QR linking tokens be valid?
   - A) 1 hour
   - B) 5-10 minutes
   - C) 1 day
   - D) Indefinitely

3. What is the purpose of session synchronization?
   - A) Faster authentication
   - B) Keeping state consistent across devices
   - C) Reducing server load
   - D) Compressing data

4. How should keys be synchronized across devices?
   - A) Plain text transfer
   - B) Email
   - C) Encrypted with user password
   - D) Public blockchain

5. What happens when a device is revoked?
   - A) All sessions remain active
   - B) Only that device's sessions are invalidated
   - C) User must reset password
   - D) Account is deleted

**Answers:** 1-B, 2-B, 3-B, 4-C, 5-B

---

## Key Takeaways

1. Device registration requires confirmation for security
2. QR codes enable easy device linking
3. Session sync keeps authentication state consistent
4. Hardware wallets provide maximum security
5. Revocation mechanisms are essential

---

## Next Steps

In the final lesson, we'll cover security best practices including rate limiting, CORS, and protection against common attacks.

[→ Continue to Lesson 8.5: Security Best Practices](./lesson-05-security-practices.md)
