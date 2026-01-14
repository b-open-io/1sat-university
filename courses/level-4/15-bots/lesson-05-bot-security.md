# Lesson 15.5: Bot Security and Operations

## Introduction

Bot security is critical - compromised bots can drain user funds, leak private keys, or enable attackers to access systems. This lesson covers:
- Secure key management for hot wallets
- Rate limiting and DDoS protection
- User authentication and authorization
- Monitoring and incident response
- Operational best practices

## Learning Objectives

After this lesson, you will:
- Implement secure hot wallet key storage
- Protect bots from rate limit abuse
- Authenticate users securely
- Monitor bot health and performance
- Respond to security incidents
- Deploy bots securely in production

## Secure Key Management

### Never Store Keys in Plain Text

```typescript
// ❌ NEVER DO THIS
const PRIVATE_KEY = 'L5EZT4TQE3fN9vxvN...' // Exposed in code
const key = PrivateKey.fromWif('L5EZT4TQE3fN9vxvN...') // Hardcoded

// ✅ Use environment variables
const key = PrivateKey.fromWif(process.env.BOT_PRIVATE_KEY!)

// ✅ Or encrypted storage
import { decryptBackup } from 'bitcoin-backup'
const backup = await decryptBackup(
  process.env.ENCRYPTED_BACKUP!,
  process.env.BACKUP_PASSWORD!
)
const key = PrivateKey.fromWif(backup.wif)
```

### Environment Variable Management

```typescript
// Use .env files (NEVER commit to git)
// .env.example (commit this)
BOT_PRIVATE_KEY=your_key_here
DISCORD_TOKEN=your_token_here
TELEGRAM_TOKEN=your_token_here
DATABASE_URL=sqlite:bot.db
ENCRYPTION_KEY=your_32_byte_hex_key

// .gitignore (must include)
.env
.env.local
*.db
*.key
backup.bep
```

### Encrypted Key Storage

```typescript
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'crypto'
import { promisify } from 'util'

const scryptAsync = promisify(scrypt)

class SecureKeyStorage {
  private algorithm = 'aes-256-gcm'

  async encrypt(text: string, password: string): Promise<string> {
    const salt = randomBytes(16)
    const iv = randomBytes(16)

    // Derive key from password
    const key = await scryptAsync(password, salt, 32) as Buffer

    const cipher = createCipheriv(this.algorithm, key, iv)

    let encrypted = cipher.update(text, 'utf8', 'hex')
    encrypted += cipher.final('hex')

    const authTag = cipher.getAuthTag()

    // Return: salt:iv:authTag:encrypted
    return `${salt.toString('hex')}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`
  }

  async decrypt(encrypted: string, password: string): Promise<string> {
    const [saltHex, ivHex, authTagHex, encryptedData] = encrypted.split(':')

    const salt = Buffer.from(saltHex, 'hex')
    const iv = Buffer.from(ivHex, 'hex')
    const authTag = Buffer.from(authTagHex, 'hex')

    // Derive same key
    const key = await scryptAsync(password, salt, 32) as Buffer

    const decipher = createDecipheriv(this.algorithm, key, iv)
    decipher.setAuthTag(authTag)

    let decrypted = decipher.update(encryptedData, 'hex', 'utf8')
    decrypted += decipher.final('utf8')

    return decrypted
  }

  async storeKey(wif: string, password: string, filepath: string): Promise<void> {
    const encrypted = await this.encrypt(wif, password)
    await Bun.write(filepath, encrypted)
  }

  async loadKey(filepath: string, password: string): Promise<string> {
    const file = await Bun.file(filepath).text()
    return this.decrypt(file, password)
  }
}

// Usage
const storage = new SecureKeyStorage()

// Store key (do once)
await storage.storeKey(
  privateKey.toWif(),
  process.env.MASTER_PASSWORD!,
  'keys/bot.key'
)

// Load key on startup
const wif = await storage.loadKey('keys/bot.key', process.env.MASTER_PASSWORD!)
const botKey = PrivateKey.fromWif(wif)
```

### Hot Wallet Best Practices

```typescript
class HotWallet {
  private privateKey: PrivateKey
  private maxBalance: number // Maximum balance to keep in hot wallet
  private coldWalletAddress: string

  constructor(privateKey: PrivateKey, maxBalance: number, coldWalletAddress: string) {
    this.privateKey = privateKey
    this.maxBalance = maxBalance
    this.coldWalletAddress = coldWalletAddress
  }

  async checkAndSweepExcess(): Promise<void> {
    const balance = await this.getBalance()

    if (balance > this.maxBalance) {
      const excess = balance - this.maxBalance
      console.log(`Sweeping ${excess} satoshis to cold wallet`)

      await this.sweep(excess, this.coldWalletAddress)
    }
  }

  private async getBalance(): Promise<number> {
    const address = this.privateKey.toPublicKey().toAddress()
    const response = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/address/${address}/balance`
    )
    const data = await response.json()
    return data.confirmed + data.unconfirmed
  }

  private async sweep(amount: number, destination: string): Promise<string> {
    // Implementation of sweep transaction
    return 'txid'
  }
}

// Keep only small amounts in hot wallet
const hotWallet = new HotWallet(
  botKey,
  50_000_000, // Max 0.5 BSV in hot wallet
  'cold_wallet_address'
)

// Check periodically
setInterval(() => hotWallet.checkAndSweepExcess(), 3600_000) // Every hour
```

## Rate Limiting

### User Rate Limiting

```typescript
import { RateLimiterMemory } from 'rate-limiter-flexible'

class BotRateLimiter {
  private limiter: RateLimiterMemory

  constructor(points: number, duration: number) {
    this.limiter = new RateLimiterMemory({
      points, // Number of requests
      duration // Time window in seconds
    })
  }

  async checkLimit(userId: string): Promise<boolean> {
    try {
      await this.limiter.consume(userId)
      return true
    } catch (error) {
      return false
    }
  }

  async getRemainingPoints(userId: string): Promise<number> {
    const res = await this.limiter.get(userId)
    if (!res) return this.limiter.points

    return res.remainingPoints
  }

  async getResetTime(userId: string): Promise<Date> {
    const res = await this.limiter.get(userId)
    if (!res) return new Date()

    return new Date(Date.now() + res.msBeforeNext)
  }
}

// Different rate limits for different commands
const commandLimiter = new BotRateLimiter(
  10, // 10 commands
  60  // per minute
)

const withdrawLimiter = new BotRateLimiter(
  3,   // 3 withdrawals
  3600 // per hour
)

const tipLimiter = new BotRateLimiter(
  20,  // 20 tips
  60   // per minute
)

// Use in command handlers
bot.command('tip', async (ctx) => {
  const userId = ctx.from!.id.toString()

  if (!(await tipLimiter.checkLimit(userId))) {
    const resetTime = await tipLimiter.getResetTime(userId)
    await ctx.reply(
      `Rate limit exceeded. Try again after ${resetTime.toLocaleTimeString()}`
    )
    return
  }

  // Process tip command
})
```

### API Rate Limiting

```typescript
class APIRateLimiter {
  private lastRequest = 0
  private minInterval = 100 // milliseconds between requests

  async waitForSlot(): Promise<void> {
    const now = Date.now()
    const timeSinceLastRequest = now - this.lastRequest

    if (timeSinceLastRequest < this.minInterval) {
      const delay = this.minInterval - timeSinceLastRequest
      await new Promise(resolve => setTimeout(resolve, delay))
    }

    this.lastRequest = Date.now()
  }

  async fetchWithLimit(url: string, options?: RequestInit): Promise<Response> {
    await this.waitForSlot()
    return fetch(url, options)
  }
}

const apiLimiter = new APIRateLimiter()

// Use for all API calls
const response = await apiLimiter.fetchWithLimit(
  'https://api.whatsonchain.com/v1/bsv/main/address/1abc.../balance'
)
```

## User Authentication

### Signature-Based Authentication

```typescript
import { PrivateKey, PublicKey, Hash, Signature } from '@bsv/sdk'

class BotAuthenticator {
  private sessions = new Map<string, AuthSession>()

  async initiateAuth(userId: string): Promise<string> {
    // Generate random challenge
    const challenge = randomBytes(32).toString('hex')

    this.sessions.set(userId, {
      challenge,
      timestamp: Date.now(),
      authenticated: false
    })

    return challenge
  }

  async verifyAuth(
    userId: string,
    address: string,
    signature: string
  ): Promise<boolean> {
    const session = this.sessions.get(userId)

    if (!session) {
      throw new Error('No active authentication session')
    }

    // Check if challenge expired (5 minutes)
    if (Date.now() - session.timestamp > 300_000) {
      this.sessions.delete(userId)
      throw new Error('Authentication challenge expired')
    }

    try {
      // Verify signature
      const message = Buffer.from(session.challenge, 'utf8')
      const messageHash = Hash.sha256(message)

      const sig = Signature.fromDER(signature, 'hex')
      const pubKey = PublicKey.fromString(address)

      const valid = sig.verify(messageHash, pubKey)

      if (valid) {
        session.authenticated = true
        session.address = address
      }

      return valid
    } catch (error) {
      console.error('Signature verification failed:', error)
      return false
    }
  }

  isAuthenticated(userId: string): boolean {
    const session = this.sessions.get(userId)
    return session?.authenticated || false
  }

  getAuthenticatedAddress(userId: string): string | undefined {
    const session = this.sessions.get(userId)
    return session?.address
  }
}

interface AuthSession {
  challenge: string
  timestamp: number
  authenticated: boolean
  address?: string
}

// Usage in bot
const authenticator = new BotAuthenticator()

bot.command('auth', async (ctx) => {
  const userId = ctx.from!.id.toString()
  const challenge = await authenticator.initiateAuth(userId)

  await ctx.reply(
    `To authenticate, sign this challenge with your BSV wallet:\n\n` +
    `\`${challenge}\`\n\n` +
    `Then use /verify <address> <signature>`
  )
})

bot.command('verify', async (ctx) => {
  const userId = ctx.from!.id.toString()
  const args = ctx.message!.text.split(' ')

  if (args.length < 3) {
    await ctx.reply('Usage: /verify <address> <signature>')
    return
  }

  const [, address, signature] = args

  try {
    const valid = await authenticator.verifyAuth(userId, address, signature)

    if (valid) {
      await ctx.reply('✅ Authentication successful!')
    } else {
      await ctx.reply('❌ Authentication failed. Invalid signature.')
    }
  } catch (error) {
    await ctx.reply(`Error: ${error.message}`)
  }
})

// Protect sensitive commands
bot.command('withdraw', async (ctx) => {
  const userId = ctx.from!.id.toString()

  if (!authenticator.isAuthenticated(userId)) {
    await ctx.reply('Please authenticate first with /auth')
    return
  }

  // Process withdrawal
})
```

## Monitoring and Alerting

### Health Checks

```typescript
class BotHealthMonitor {
  private checks: HealthCheck[] = []
  private alertWebhook: string

  constructor(alertWebhook: string) {
    this.alertWebhook = alertWebhook
  }

  registerCheck(check: HealthCheck): void {
    this.checks.push(check)
  }

  async runHealthChecks(): Promise<HealthReport> {
    const results: HealthCheckResult[] = []

    for (const check of this.checks) {
      try {
        const result = await check.run()
        results.push(result)

        if (!result.healthy) {
          await this.sendAlert(result)
        }
      } catch (error) {
        const result: HealthCheckResult = {
          name: check.name,
          healthy: false,
          message: error.message,
          timestamp: Date.now()
        }
        results.push(result)
        await this.sendAlert(result)
      }
    }

    return {
      healthy: results.every(r => r.healthy),
      checks: results,
      timestamp: Date.now()
    }
  }

  private async sendAlert(result: HealthCheckResult): Promise<void> {
    await fetch(this.alertWebhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `⚠️ Health check failed: ${result.name}\n${result.message}`
      })
    })
  }
}

interface HealthCheck {
  name: string
  run: () => Promise<HealthCheckResult>
}

interface HealthCheckResult {
  name: string
  healthy: boolean
  message: string
  timestamp: number
}

interface HealthReport {
  healthy: boolean
  checks: HealthCheckResult[]
  timestamp: number
}

// Define health checks
const balanceCheck: HealthCheck = {
  name: 'Hot Wallet Balance',
  run: async () => {
    const balance = await hotWallet.getBalance()

    return {
      name: 'Hot Wallet Balance',
      healthy: balance > 10_000_000, // Alert if below 0.1 BSV
      message: `Current balance: ${balance} satoshis`,
      timestamp: Date.now()
    }
  }
}

const apiCheck: HealthCheck = {
  name: 'WhatsOnChain API',
  run: async () => {
    const response = await fetch('https://api.whatsonchain.com/v1/bsv/main/chain/info')

    return {
      name: 'WhatsOnChain API',
      healthy: response.ok,
      message: response.ok ? 'API responsive' : 'API down',
      timestamp: Date.now()
    }
  }
}

const databaseCheck: HealthCheck = {
  name: 'Database Connection',
  run: async () => {
    try {
      db.prepare('SELECT 1').get()

      return {
        name: 'Database Connection',
        healthy: true,
        message: 'Database accessible',
        timestamp: Date.now()
      }
    } catch (error) {
      return {
        name: 'Database Connection',
        healthy: false,
        message: `Database error: ${error.message}`,
        timestamp: Date.now()
      }
    }
  }
}

// Setup monitoring
const monitor = new BotHealthMonitor(process.env.ALERT_WEBHOOK!)
monitor.registerCheck(balanceCheck)
monitor.registerCheck(apiCheck)
monitor.registerCheck(databaseCheck)

// Run checks every 5 minutes
setInterval(async () => {
  const report = await monitor.runHealthChecks()
  console.log('Health check:', report.healthy ? '✅' : '❌')
}, 300_000)
```

### Performance Metrics

```typescript
import { Counter, Histogram, Registry } from 'prom-client'

class BotMetrics {
  private registry = new Registry()
  private commandCounter: Counter
  private commandDuration: Histogram
  private errorCounter: Counter

  constructor() {
    this.commandCounter = new Counter({
      name: 'bot_commands_total',
      help: 'Total number of commands processed',
      labelNames: ['command', 'status']
    })

    this.commandDuration = new Histogram({
      name: 'bot_command_duration_seconds',
      help: 'Command execution duration',
      labelNames: ['command'],
      buckets: [0.1, 0.5, 1, 2, 5]
    })

    this.errorCounter = new Counter({
      name: 'bot_errors_total',
      help: 'Total number of errors',
      labelNames: ['type']
    })

    this.registry.registerMetric(this.commandCounter)
    this.registry.registerMetric(this.commandDuration)
    this.registry.registerMetric(this.errorCounter)
  }

  recordCommand(command: string, status: 'success' | 'error'): void {
    this.commandCounter.inc({ command, status })
  }

  recordDuration(command: string, duration: number): void {
    this.commandDuration.observe({ command }, duration)
  }

  recordError(type: string): void {
    this.errorCounter.inc({ type })
  }

  getMetrics(): Promise<string> {
    return this.registry.metrics()
  }
}

const metrics = new BotMetrics()

// Instrument commands
async function executeCommand(command: string, handler: () => Promise<void>): Promise<void> {
  const start = Date.now()

  try {
    await handler()
    metrics.recordCommand(command, 'success')
  } catch (error) {
    metrics.recordCommand(command, 'error')
    metrics.recordError(error.constructor.name)
    throw error
  } finally {
    const duration = (Date.now() - start) / 1000
    metrics.recordDuration(command, duration)
  }
}

// Expose metrics endpoint
serve({
  port: 9090,
  async fetch(req) {
    if (req.url.endsWith('/metrics')) {
      return new Response(await metrics.getMetrics(), {
        headers: { 'Content-Type': 'text/plain' }
      })
    }
    return new Response('Not found', { status: 404 })
  }
})
```

## Incident Response

### Automated Circuit Breaker

```typescript
class CircuitBreaker {
  private failures = 0
  private lastFailure = 0
  private state: 'closed' | 'open' | 'half-open' = 'closed'

  constructor(
    private threshold: number,
    private timeout: number
  ) {}

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailure > this.timeout) {
        this.state = 'half-open'
      } else {
        throw new Error('Circuit breaker is open')
      }
    }

    try {
      const result = await fn()

      if (this.state === 'half-open') {
        this.reset()
      }

      return result
    } catch (error) {
      this.recordFailure()
      throw error
    }
  }

  private recordFailure(): void {
    this.failures++
    this.lastFailure = Date.now()

    if (this.failures >= this.threshold) {
      this.state = 'open'
      console.error('Circuit breaker opened after', this.failures, 'failures')
    }
  }

  private reset(): void {
    this.failures = 0
    this.state = 'closed'
    console.log('Circuit breaker reset')
  }
}

// Use for external API calls
const apiCircuitBreaker = new CircuitBreaker(
  5,      // Open after 5 failures
  60_000  // Try again after 60 seconds
)

async function fetchWithCircuitBreaker(url: string): Promise<Response> {
  return apiCircuitBreaker.execute(() => fetch(url))
}
```

## Hands-On Exercise

Build a secure bot with:
1. Encrypted key storage
2. Rate limiting on all commands
3. Health monitoring
4. Performance metrics
5. Circuit breaker for API calls

## Quiz

1. Where should private keys be stored?
   - a) In code
   - b) In git repository
   - c) Encrypted with strong password
   - d) Plain text in database

2. Why is rate limiting important?
   - a) Makes bot slower
   - b) Prevents abuse and API quota exhaustion
   - c) Reduces features
   - d) Not important

3. What should trigger an alert?
   - a) Every command
   - b) Low hot wallet balance
   - c) Successful transactions
   - d) User messages

**Answers:** 1-c, 2-b, 3-b

## Summary

Bot security requires:
- Encrypted key storage, never plain text
- Hot wallet limits with cold storage sweep
- Rate limiting on commands and APIs
- User authentication for sensitive operations
- Health monitoring and alerting
- Incident response automation

Production bots must balance functionality with security. Always assume compromise is possible and design accordingly.

## Deployment Checklist

- [ ] Keys stored encrypted, not in code
- [ ] Environment variables in .env (not committed)
- [ ] Rate limiting on all user commands
- [ ] Hot wallet balance monitoring
- [ ] Health checks every 5 minutes
- [ ] Error tracking and alerting
- [ ] Circuit breakers on external APIs
- [ ] Performance metrics collection
- [ ] Incident response procedures documented
- [ ] Backup and recovery tested

Module 15 covered bots and automation. You can now build secure, production-ready bots for Discord, Telegram, and trading automation with BSV integration.
