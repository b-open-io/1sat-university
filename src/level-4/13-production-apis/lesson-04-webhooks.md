# Lesson 13.4: Webhook Systems

## Why Webhooks Matter for BSV Applications

Blockchain events happen asynchronously. Instead of clients polling for updates, webhooks push events to subscribers immediately:

- **Payment notifications**: Instant alerts when payments arrive
- **Transaction confirmations**: Know when transactions confirm
- **Token transfers**: Track NFT and token movements
- **Price updates**: Real-time market data

Webhooks turn passive APIs into active notification systems.

## Learning Objectives

After this lesson, you will:
- Design webhook architectures for BSV applications
- Implement reliable event delivery with retries
- Secure webhooks with signature verification
- Handle failures with dead letter queues
- Build subscription management systems
- Monitor webhook delivery health

## Webhook Architecture Overview

### System Components

```
[Blockchain Events]
        |
        v
[Event Processor] -> [Event Queue (Redis)]
        |                    |
        v                    v
[Event Router]       [Delivery Workers]
        |                    |
        v                    v
[Subscription DB]    [Target Webhooks]
                            |
                            v
                     [Retry Queue]
                            |
                            v
                     [Dead Letter Queue]
```

### Event Types

```typescript
// BSV webhook event types
enum WebhookEventType {
  // Transaction events
  TRANSACTION_BROADCAST = 'transaction.broadcast',
  TRANSACTION_CONFIRMED = 'transaction.confirmed',
  TRANSACTION_FAILED = 'transaction.failed',

  // Address events
  ADDRESS_RECEIVED = 'address.received',
  ADDRESS_SPENT = 'address.spent',
  ADDRESS_BALANCE_CHANGED = 'address.balance_changed',

  // Token events
  TOKEN_TRANSFER = 'token.transfer',
  TOKEN_MINT = 'token.mint',
  TOKEN_BURN = 'token.burn',

  // NFT events
  NFT_TRANSFERRED = 'nft.transferred',
  NFT_LISTED = 'nft.listed',
  NFT_SOLD = 'nft.sold',

  // Order events
  ORDER_CREATED = 'order.created',
  ORDER_FILLED = 'order.filled',
  ORDER_CANCELLED = 'order.cancelled'
}

// Webhook payload structure
interface WebhookPayload<T = unknown> {
  id: string              // Unique event ID
  type: WebhookEventType  // Event type
  timestamp: number       // Unix timestamp
  data: T                 // Event-specific data
  metadata: {
    attempt: number       // Delivery attempt number
    webhookId: string     // Subscription ID
    version: string       // API version
  }
}
```

## Webhook Subscription Management

### Database Schema

```typescript
// Webhook subscription schema
interface WebhookSubscription {
  id: string
  userId: string
  url: string
  secret: string
  events: WebhookEventType[]
  filters: {
    addresses?: string[]
    tokenIds?: string[]
    minAmount?: number
  }
  active: boolean
  createdAt: Date
  updatedAt: Date
  // Delivery stats
  stats: {
    delivered: number
    failed: number
    lastDelivery?: Date
    lastFailure?: Date
  }
}

// Prisma schema
// prisma/schema.prisma
model WebhookSubscription {
  id        String   @id @default(uuid())
  userId    String
  url       String
  secret    String
  events    String[] // Array of event types
  filters   Json?
  active    Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  // Stats
  delivered    Int      @default(0)
  failed       Int      @default(0)
  lastDelivery DateTime?
  lastFailure  DateTime?

  // Relations
  user     User              @relation(fields: [userId], references: [id])
  attempts WebhookAttempt[]

  @@index([userId])
  @@index([active, events])
}
```

### Subscription API

```typescript
import { Hono } from 'hono'
import { z } from 'zod'
import { zValidator } from '@hono/zod-validator'
import { randomBytes } from 'crypto'

const webhooks = new Hono()

// Create subscription schema
const CreateWebhookSchema = z.object({
  url: z.string().url('Must be a valid URL'),
  events: z.array(z.nativeEnum(WebhookEventType)).min(1),
  filters: z.object({
    addresses: z.array(z.string()).optional(),
    tokenIds: z.array(z.string()).optional(),
    minAmount: z.number().positive().optional()
  }).optional()
})

// Create webhook subscription
webhooks.post('/',
  zValidator('json', CreateWebhookSchema),
  async (c) => {
    const userId = c.get('userId')
    const data = c.req.valid('json')

    // Validate URL is reachable
    const isReachable = await testWebhookUrl(data.url)
    if (!isReachable) {
      return c.json({
        error: {
          code: 'INVALID_URL',
          message: 'Webhook URL is not reachable'
        }
      }, 400)
    }

    // Generate signing secret
    const secret = randomBytes(32).toString('hex')

    // Create subscription
    const subscription = await prisma.webhookSubscription.create({
      data: {
        userId,
        url: data.url,
        secret,
        events: data.events,
        filters: data.filters
      }
    })

    return c.json({
      data: {
        id: subscription.id,
        url: subscription.url,
        secret: subscription.secret, // Only shown once!
        events: subscription.events,
        filters: subscription.filters,
        active: subscription.active,
        createdAt: subscription.createdAt
      }
    }, 201)
  }
)

// List subscriptions
webhooks.get('/', async (c) => {
  const userId = c.get('userId')

  const subscriptions = await prisma.webhookSubscription.findMany({
    where: { userId },
    select: {
      id: true,
      url: true,
      events: true,
      filters: true,
      active: true,
      delivered: true,
      failed: true,
      lastDelivery: true,
      createdAt: true
    }
  })

  return c.json({ data: subscriptions })
})

// Get subscription details
webhooks.get('/:id', async (c) => {
  const userId = c.get('userId')
  const id = c.req.param('id')

  const subscription = await prisma.webhookSubscription.findFirst({
    where: { id, userId }
  })

  if (!subscription) {
    return c.json({
      error: { code: 'NOT_FOUND', message: 'Webhook not found' }
    }, 404)
  }

  return c.json({ data: subscription })
})

// Update subscription
webhooks.patch('/:id',
  zValidator('json', CreateWebhookSchema.partial()),
  async (c) => {
    const userId = c.get('userId')
    const id = c.req.param('id')
    const updates = c.req.valid('json')

    const subscription = await prisma.webhookSubscription.updateMany({
      where: { id, userId },
      data: updates
    })

    if (subscription.count === 0) {
      return c.json({
        error: { code: 'NOT_FOUND', message: 'Webhook not found' }
      }, 404)
    }

    return c.json({ data: { id, ...updates } })
  }
)

// Delete subscription
webhooks.delete('/:id', async (c) => {
  const userId = c.get('userId')
  const id = c.req.param('id')

  await prisma.webhookSubscription.deleteMany({
    where: { id, userId }
  })

  return c.body(null, 204)
})

// Rotate secret
webhooks.post('/:id/rotate-secret', async (c) => {
  const userId = c.get('userId')
  const id = c.req.param('id')

  const newSecret = randomBytes(32).toString('hex')

  const subscription = await prisma.webhookSubscription.updateMany({
    where: { id, userId },
    data: { secret: newSecret }
  })

  if (subscription.count === 0) {
    return c.json({
      error: { code: 'NOT_FOUND', message: 'Webhook not found' }
    }, 404)
  }

  return c.json({
    data: { id, secret: newSecret }
  })
})

export { webhooks }
```

## Webhook Signature Verification

### Generating Signatures

```typescript
import { createHmac, timingSafeEqual } from 'crypto'

// Generate webhook signature
function generateWebhookSignature(
  payload: string,
  secret: string,
  timestamp: number
): string {
  const signedPayload = `${timestamp}.${payload}`
  const signature = createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex')

  return `t=${timestamp},v1=${signature}`
}

// Parse and verify signature header
function parseSignatureHeader(header: string): {
  timestamp: number
  signatures: string[]
} {
  const parts = header.split(',')
  let timestamp = 0
  const signatures: string[] = []

  for (const part of parts) {
    const [key, value] = part.split('=')
    if (key === 't') {
      timestamp = parseInt(value, 10)
    } else if (key === 'v1') {
      signatures.push(value)
    }
  }

  return { timestamp, signatures }
}

// Verify webhook signature
function verifyWebhookSignature(
  payload: string,
  signatureHeader: string,
  secret: string,
  tolerance: number = 300 // 5 minutes
): boolean {
  const { timestamp, signatures } = parseSignatureHeader(signatureHeader)

  // Check timestamp is within tolerance
  const now = Math.floor(Date.now() / 1000)
  if (Math.abs(now - timestamp) > tolerance) {
    return false
  }

  // Calculate expected signature
  const signedPayload = `${timestamp}.${payload}`
  const expectedSignature = createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex')

  // Compare signatures (timing-safe)
  for (const signature of signatures) {
    const sigBuffer = Buffer.from(signature, 'hex')
    const expectedBuffer = Buffer.from(expectedSignature, 'hex')

    if (sigBuffer.length === expectedBuffer.length &&
        timingSafeEqual(sigBuffer, expectedBuffer)) {
      return true
    }
  }

  return false
}

// Example: Client-side verification (for recipients)
async function handleWebhook(request: Request) {
  const payload = await request.text()
  const signature = request.headers.get('X-Webhook-Signature')

  if (!signature) {
    return new Response('Missing signature', { status: 401 })
  }

  const isValid = verifyWebhookSignature(
    payload,
    signature,
    process.env.WEBHOOK_SECRET!
  )

  if (!isValid) {
    return new Response('Invalid signature', { status: 401 })
  }

  // Process the webhook
  const event = JSON.parse(payload)
  await processEvent(event)

  return new Response('OK', { status: 200 })
}
```

## Event Delivery System

### Queue-Based Delivery

```typescript
import { Redis } from '@upstash/redis'

const redis = Redis.fromEnv()

// Event queue service
class WebhookEventQueue {
  private queueKey = 'webhooks:queue'
  private processingKey = 'webhooks:processing'
  private deadLetterKey = 'webhooks:dead_letter'

  // Add event to queue
  async enqueue(event: WebhookPayload): Promise<void> {
    await redis.lpush(this.queueKey, JSON.stringify(event))
  }

  // Process events (run by workers)
  async processEvents(batchSize: number = 10): Promise<void> {
    for (let i = 0; i < batchSize; i++) {
      // Move event from queue to processing
      const eventJson = await redis.rpoplpush(
        this.queueKey,
        this.processingKey
      )

      if (!eventJson) break

      const event = JSON.parse(eventJson as string) as WebhookPayload

      try {
        await this.deliverEvent(event)
        // Remove from processing on success
        await redis.lrem(this.processingKey, 1, eventJson)
      } catch (error) {
        // Handle delivery failure
        await this.handleDeliveryFailure(event, error as Error)
        await redis.lrem(this.processingKey, 1, eventJson)
      }
    }
  }

  private async deliverEvent(event: WebhookPayload): Promise<void> {
    // Get subscription
    const subscription = await prisma.webhookSubscription.findUnique({
      where: { id: event.metadata.webhookId }
    })

    if (!subscription || !subscription.active) {
      throw new Error('Subscription not found or inactive')
    }

    // Prepare payload
    const payload = JSON.stringify(event)
    const timestamp = Math.floor(Date.now() / 1000)
    const signature = generateWebhookSignature(
      payload,
      subscription.secret,
      timestamp
    )

    // Deliver webhook
    const response = await fetch(subscription.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Signature': signature,
        'X-Webhook-ID': event.id,
        'X-Webhook-Timestamp': timestamp.toString()
      },
      body: payload,
      signal: AbortSignal.timeout(30000) // 30 second timeout
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${await response.text()}`)
    }

    // Update delivery stats
    await prisma.webhookSubscription.update({
      where: { id: subscription.id },
      data: {
        delivered: { increment: 1 },
        lastDelivery: new Date()
      }
    })

    // Log successful delivery
    await this.logDelivery(event, subscription.id, true)
  }

  private async handleDeliveryFailure(
    event: WebhookPayload,
    error: Error
  ): Promise<void> {
    const attempt = event.metadata.attempt

    // Update failure stats
    await prisma.webhookSubscription.update({
      where: { id: event.metadata.webhookId },
      data: {
        failed: { increment: 1 },
        lastFailure: new Date()
      }
    })

    // Log failure
    await this.logDelivery(event, event.metadata.webhookId, false, error.message)

    // Retry logic with exponential backoff
    if (attempt < 5) {
      const delay = Math.pow(2, attempt) * 1000 // 2s, 4s, 8s, 16s, 32s

      event.metadata.attempt = attempt + 1

      // Schedule retry
      await redis.zadd('webhooks:retry', {
        score: Date.now() + delay,
        member: JSON.stringify(event)
      })
    } else {
      // Move to dead letter queue
      await redis.lpush(this.deadLetterKey, JSON.stringify({
        event,
        error: error.message,
        failedAt: new Date().toISOString()
      }))

      // Optionally disable subscription after too many failures
      await this.checkSubscriptionHealth(event.metadata.webhookId)
    }
  }

  private async checkSubscriptionHealth(subscriptionId: string): Promise<void> {
    const subscription = await prisma.webhookSubscription.findUnique({
      where: { id: subscriptionId }
    })

    if (!subscription) return

    // Disable if failure rate is too high
    const failureRate = subscription.failed / (subscription.delivered + subscription.failed)
    if (failureRate > 0.9 && subscription.failed > 10) {
      await prisma.webhookSubscription.update({
        where: { id: subscriptionId },
        data: { active: false }
      })

      // Notify user
      await sendWebhookDisabledNotification(subscription.userId, subscriptionId)
    }
  }

  private async logDelivery(
    event: WebhookPayload,
    subscriptionId: string,
    success: boolean,
    errorMessage?: string
  ): Promise<void> {
    await prisma.webhookAttempt.create({
      data: {
        subscriptionId,
        eventId: event.id,
        eventType: event.type,
        attempt: event.metadata.attempt,
        success,
        errorMessage,
        timestamp: new Date()
      }
    })
  }
}
```

### Retry Worker

```typescript
// Retry worker - runs on schedule
class RetryWorker {
  private retryKey = 'webhooks:retry'

  async processRetries(): Promise<void> {
    const now = Date.now()

    // Get events ready for retry
    const readyEvents = await redis.zrangebyscore<string[]>(
      this.retryKey,
      0,
      now,
      { limit: { count: 100, offset: 0 } }
    )

    if (!readyEvents || readyEvents.length === 0) return

    const queue = new WebhookEventQueue()

    for (const eventJson of readyEvents) {
      const event = JSON.parse(eventJson) as WebhookPayload

      // Move to main queue for processing
      await queue.enqueue(event)

      // Remove from retry queue
      await redis.zrem(this.retryKey, eventJson)
    }
  }
}

// Cron job endpoint
// api/cron/process-retries.ts
export const runtime = 'edge'

export async function GET() {
  const worker = new RetryWorker()
  await worker.processRetries()

  return Response.json({ success: true })
}
```

## BSV Event Processing

### Transaction Event Processor

```typescript
import {
  JungleBusClient,
  type JungleBusSubscription,
  type Transaction as JungleBusTransaction
} from '@gorillapool/js-junglebus'

class BSVEventProcessor {
  private jungleBus = new JungleBusClient('junglebus.gorillapool.io', {
    protocol: 'protobuf',
    useSSL: true
  })
  private subscription: JungleBusSubscription | null = null
  private queue: WebhookEventQueue

  constructor() {
    this.queue = new WebhookEventQueue()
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
      (event) => void this.processTransaction(event),
      undefined,
      (error) => console.error('JungleBus error:', error),
      (event) => void this.processTransaction(event)
    )

    console.log('BSV event processor started')
  }

  private async processTransaction(txData: JungleBusTransaction): Promise<void> {
    const tx = Transaction.fromHex(txData.transaction)
    const txid = tx.id('hex')

    // Find matching subscriptions
    const subscriptions = await this.findMatchingSubscriptions(tx)

    for (const subscription of subscriptions) {
      const eventType = this.determineEventType(tx, subscription)

      if (!eventType) continue

      const event: WebhookPayload = {
        id: crypto.randomUUID(),
        type: eventType,
        timestamp: Date.now(),
        data: {
          txid: txData.id,
          transaction: txData.transaction,
          blockHeight: txData.block_height,
          outputs: tx.outputs.map((out, i) => ({
            index: i,
            satoshis: out.satoshis,
            address: out.script?.toAddress(),
            script: out.script?.toHex()
          }))
        },
        metadata: {
          attempt: 1,
          webhookId: subscription.id,
          version: 'v1'
        }
      }

      await this.queue.enqueue(event)
    }
  }

  private async findMatchingSubscriptions(tx: Transaction) {
    // Collect all addresses from transaction
    const addresses = new Set<string>()

    for (const output of tx.outputs) {
      const addr = output.script?.toAddress()
      if (addr) addresses.add(addr)
    }

    // Find subscriptions matching these addresses
    const subscriptions = await prisma.webhookSubscription.findMany({
      where: {
        active: true,
        OR: [
          // Subscriptions without address filters (receive all)
          { filters: { equals: null } },
          // Subscriptions with matching address filters
          {
            filters: {
              path: ['addresses'],
              array_contains: Array.from(addresses)
            }
          }
        ]
      }
    })

    return subscriptions
  }

  private determineEventType(
    tx: Transaction,
    subscription: WebhookSubscription
  ): WebhookEventType | null {
    const addresses = subscription.filters?.addresses || []

    // Check if subscription address received funds
    for (const output of tx.outputs) {
      const addr = output.script?.toAddress()
      if (addr && addresses.includes(addr)) {
        return WebhookEventType.ADDRESS_RECEIVED
      }
    }

    return null
  }

  stop() {
    this.subscription?.UnSubscribe()
    this.subscription = null
  }
}
```

### Token Transfer Events

```typescript
class TokenEventProcessor {
  async processTokenTransfer(transfer: TokenTransfer): Promise<void> {
    const queue = new WebhookEventQueue()

    // Find subscriptions watching this token or addresses
    const subscriptions = await prisma.webhookSubscription.findMany({
      where: {
        active: true,
        events: { has: WebhookEventType.TOKEN_TRANSFER },
        OR: [
          { filters: { path: ['tokenIds'], array_contains: [transfer.tokenId] } },
          { filters: { path: ['addresses'], array_contains: [transfer.from, transfer.to] } }
        ]
      }
    })

    for (const subscription of subscriptions) {
      const event: WebhookPayload<TokenTransferData> = {
        id: crypto.randomUUID(),
        type: WebhookEventType.TOKEN_TRANSFER,
        timestamp: Date.now(),
        data: {
          tokenId: transfer.tokenId,
          ticker: transfer.ticker,
          from: transfer.from,
          to: transfer.to,
          amount: transfer.amount,
          txid: transfer.txid
        },
        metadata: {
          attempt: 1,
          webhookId: subscription.id,
          version: 'v1'
        }
      }

      await queue.enqueue(event)
    }
  }
}
```

## Webhook Testing and Debugging

### Test Endpoint

```typescript
// Send test webhook
webhooks.post('/:id/test', async (c) => {
  const userId = c.get('userId')
  const id = c.req.param('id')

  const subscription = await prisma.webhookSubscription.findFirst({
    where: { id, userId }
  })

  if (!subscription) {
    return c.json({
      error: { code: 'NOT_FOUND', message: 'Webhook not found' }
    }, 404)
  }

  // Create test event
  const testEvent: WebhookPayload = {
    id: crypto.randomUUID(),
    type: WebhookEventType.TRANSACTION_CONFIRMED,
    timestamp: Date.now(),
    data: {
      txid: '0'.repeat(64),
      message: 'This is a test webhook',
      test: true
    },
    metadata: {
      attempt: 1,
      webhookId: subscription.id,
      version: 'v1'
    }
  }

  // Attempt delivery
  const payload = JSON.stringify(testEvent)
  const timestamp = Math.floor(Date.now() / 1000)
  const signature = generateWebhookSignature(payload, subscription.secret, timestamp)

  try {
    const response = await fetch(subscription.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Signature': signature,
        'X-Webhook-ID': testEvent.id,
        'X-Webhook-Timestamp': timestamp.toString()
      },
      body: payload,
      signal: AbortSignal.timeout(10000)
    })

    return c.json({
      data: {
        success: response.ok,
        statusCode: response.status,
        responseBody: await response.text().catch(() => null)
      }
    })
  } catch (error) {
    return c.json({
      data: {
        success: false,
        error: (error as Error).message
      }
    })
  }
})

// Get recent delivery attempts
webhooks.get('/:id/attempts', async (c) => {
  const userId = c.get('userId')
  const id = c.req.param('id')

  const subscription = await prisma.webhookSubscription.findFirst({
    where: { id, userId }
  })

  if (!subscription) {
    return c.json({
      error: { code: 'NOT_FOUND', message: 'Webhook not found' }
    }, 404)
  }

  const attempts = await prisma.webhookAttempt.findMany({
    where: { subscriptionId: id },
    orderBy: { timestamp: 'desc' },
    take: 100
  })

  return c.json({ data: attempts })
})
```

### Webhook Logs and Monitoring

```typescript
// Webhook monitoring dashboard data
app.get('/api/v1/admin/webhooks/stats', async (c) => {
  const stats = await prisma.$queryRaw`
    SELECT
      DATE_TRUNC('hour', timestamp) as hour,
      COUNT(*) as total,
      SUM(CASE WHEN success THEN 1 ELSE 0 END) as successful,
      SUM(CASE WHEN NOT success THEN 1 ELSE 0 END) as failed,
      AVG(CASE WHEN success THEN 1.0 ELSE 0.0 END) as success_rate
    FROM webhook_attempts
    WHERE timestamp > NOW() - INTERVAL '24 hours'
    GROUP BY DATE_TRUNC('hour', timestamp)
    ORDER BY hour DESC
  `

  const deadLetterCount = await redis.llen('webhooks:dead_letter')
  const queueLength = await redis.llen('webhooks:queue')
  const retryCount = await redis.zcard('webhooks:retry')

  return c.json({
    data: {
      hourlyStats: stats,
      queues: {
        pending: queueLength,
        retry: retryCount,
        deadLetter: deadLetterCount
      }
    }
  })
})

// Replay dead letter events
app.post('/api/v1/admin/webhooks/replay-dead-letter', async (c) => {
  const count = parseInt(c.req.query('count') || '10')
  const queue = new WebhookEventQueue()

  const events: string[] = []
  for (let i = 0; i < count; i++) {
    const eventJson = await redis.rpop<string>('webhooks:dead_letter')
    if (!eventJson) break

    const { event } = JSON.parse(eventJson)
    event.metadata.attempt = 1 // Reset attempt counter

    await queue.enqueue(event)
    events.push(event.id)
  }

  return c.json({
    data: {
      replayed: events.length,
      eventIds: events
    }
  })
})
```

## Complete Webhook System Example

```typescript
// Complete webhook system setup
import { Hono } from 'hono'
import { Redis } from '@upstash/redis'

const app = new Hono()
const redis = Redis.fromEnv()

// Initialize services
const eventQueue = new WebhookEventQueue()
const eventProcessor = new BSVEventProcessor()
const retryWorker = new RetryWorker()

// Start event processor (in worker process)
eventProcessor.start()

// Mount webhook management routes
app.route('/api/v1/webhooks', webhooks)

// Worker endpoint - process queued webhooks
app.get('/api/cron/process-webhooks', async (c) => {
  await eventQueue.processEvents(50)
  return c.json({ success: true })
})

// Worker endpoint - process retries
app.get('/api/cron/process-retries', async (c) => {
  await retryWorker.processRetries()
  return c.json({ success: true })
})

// Health check
app.get('/api/webhooks/health', async (c) => {
  const queueLength = await redis.llen('webhooks:queue')
  const retryCount = await redis.zcard('webhooks:retry')

  return c.json({
    status: 'healthy',
    queues: {
      pending: queueLength,
      retry: retryCount
    }
  })
})

export default app
```

## Hands-On Exercise

### Exercise 1: Implement Webhook Subscription API

Build complete webhook management:
- Create/update/delete subscriptions
- Event type filtering
- Address filtering
- Secret rotation

### Exercise 2: Build Delivery System

Create a reliable delivery system:
- Queue-based processing
- Exponential backoff retries
- Dead letter queue
- Delivery logging

### Exercise 3: Add Signature Verification

Implement webhook security:
- HMAC signature generation
- Timestamp validation
- Client-side verification example

## Key Takeaways

1. **Queue-based delivery** ensures reliability
2. **Signature verification** prevents spoofing
3. **Exponential backoff** prevents overwhelming failing endpoints
4. **Dead letter queues** capture undeliverable events
5. **Subscription filtering** reduces unnecessary deliveries
6. **Monitoring** is essential for healthy webhook systems

## Check Your Understanding

1. Why use a queue for webhook delivery instead of synchronous calls?
2. How does webhook signature verification work?
3. What is exponential backoff and why is it important?
4. When should events go to a dead letter queue?
5. How do you handle webhook endpoint failures?
6. What information should webhook headers include?

## What's Next

The final lesson covers API documentation with OpenAPI specifications and SDK generation.

[Continue to Lesson 13.5: API Documentation](./lesson-05-documentation.md)

---

## Additional Resources

- [Webhooks Best Practices](https://webhooks.fyi/)
- [HMAC Signature Verification](https://stripe.com/docs/webhooks/signatures)
- [Event-Driven Architecture](https://martinfowler.com/articles/201701-event-driven.html)
- [Redis Queues](https://redis.io/glossary/redis-queue/)

---

**Tip**: Always implement webhook signature verification. Unsigned webhooks can be spoofed by attackers, potentially leading to fraudulent actions in your application.
