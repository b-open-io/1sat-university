# Lesson 9.5: Scaling Event Processing

## Why Scaling Matters

As Bitcoin SV scales to millions of transactions per day, single-threaded indexers become bottlenecks. This lesson teaches you how to build horizontally scalable processing pipelines that can handle massive transaction volumes.

## Learning Objectives

After this lesson, you will:
- Understand when and how to scale blockchain processing
- Implement message queues for decoupling ingestion and processing
- Build worker pools for parallel transaction processing
- Manage distributed state across multiple workers
- Monitor and debug distributed systems
- Deploy scalable indexers to production

## Scaling Challenges

### Single-threaded Bottlenecks

```typescript
//  This won't scale
source.onmessage = async (event) => {
  const data = JSON.parse(event.data)
  await processTransaction(data) // Blocks next transaction
}
```

**Problems:**
- Processing blocks receiving next transaction
- Slow database writes create backpressure
- Memory usage grows if processing can't keep up
- No fault tolerance

### Horizontal Scaling Solution

```
[JungleBus] → [Queue] → [Worker 1]
                     → [Worker 2]
                     → [Worker 3]
                     → [Worker N]
```

**Benefits:**
- Parallel processing
- Fault tolerance
- Elastic scaling
- Backpressure management

## Message Queue Architecture

### Why Use Queues?

Queues decouple ingestion from processing:

```
Producer (fast) → Queue → Consumer (slow)
```

**Advantages:**
- Buffer during traffic spikes
- Retry failed jobs
- Prioritize important work
- Scale consumers independently

### Queue Options

| Queue | Best For | Pros | Cons |
|-------|----------|------|------|
| **BullMQ** | General purpose | Feature-rich, good DX | Requires Redis |
| **pg-boss** | PostgreSQL users | No extra deps | Less performant |
| **RabbitMQ** | Enterprise | Very scalable | Complex setup |
| **Kafka** | High volume | Extreme scale | Heavy weight |

We'll use **BullMQ** for its balance of features and simplicity.

## Implementing BullMQ

### Installation

```bash
bun add bullmq ioredis
```

### Producer: JungleBus to Queue

```typescript
import { Queue } from 'bullmq'
import {
  JungleBusClient,
  type JungleBusSubscription,
  type Transaction as JungleBusTransaction
} from '@gorillapool/js-junglebus'

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379')
}

const transactionQueue = new Queue('transactions', { connection })

class QueueProducer {
  private client = new JungleBusClient('junglebus.gorillapool.io', {
    protocol: 'protobuf',
    useSSL: true
  })
  private subscription: JungleBusSubscription | null = null
  private queuedCount = 0

  async start() {
    const subscriptionId = process.env.JUNGLEBUS_SUBSCRIPTION_ID
    if (!subscriptionId) throw new Error('JUNGLEBUS_SUBSCRIPTION_ID is required')
    const tip = await fetch(
      'https://junglebus.gorillapool.io/v1/block_header/tip'
    ).then((response) => response.json() as Promise<{ height: number }>)

    const enqueue = async (data: JungleBusTransaction) => {
      await transactionQueue.add('process', data, {
        removeOnComplete: 100, // Keep last 100 completed jobs
        removeOnFail: 1000, // Keep last 1000 failed jobs
        attempts: 3, // Retry up to 3 times
        backoff: {
          type: 'exponential',
          delay: 2000
        }
      })

      this.queuedCount++

      if (this.queuedCount % 100 === 0) {
        console.log(`Queued ${this.queuedCount} transactions`)
      }
    }

    this.subscription = await this.client.Subscribe(
      subscriptionId,
      tip.height,
      (data) => void enqueue(data),
      undefined,
      (error) => console.error('JungleBus error:', error),
      (data) => void enqueue(data)
    )
  }

  stop() {
    this.subscription?.UnSubscribe()
    this.subscription = null
  }
}

// Start producer
const producer = new QueueProducer()
await producer.start()

process.on('SIGINT', () => {
  producer.stop()
  process.exit()
})
```

### Consumer: Processing Workers

```typescript
import { Worker } from 'bullmq'
import { Transaction } from '@bsv/sdk'

const transactionWorker = new Worker(
  'transactions',
  async (job) => {
    const data = job.data
    const tx = Transaction.fromHex(data.transaction)

    // Process transaction
    await db.saveTransaction({
      txid: data.id,
      blockHeight: data.block_height,
      blockHash: data.block_hash,
      size: data.transaction.length / 2,
      rawHex: data.transaction
    })

    // Parse protocols
    const protocols = detectProtocols(tx)

    if (protocols.includes('MAP')) {
      const mapData = parseMapProtocol(tx)
      await db.saveBmapData(data.id, 'MAP', mapData)
    }

    return { txid: data.id, processed: true }
  },
  {
    connection,
    concurrency: 5, // Process 5 jobs in parallel
    limiter: {
      max: 100, // Max 100 jobs
      duration: 1000 // per second
    }
  }
)

transactionWorker.on('completed', (job) => {
  console.log(` Processed ${job.returnvalue.txid}`)
})

transactionWorker.on('failed', (job, err) => {
  console.error(` Failed ${job?.data?.transaction?.h}:`, err.message)
})

transactionWorker.on('error', (err) => {
  console.error('Worker error:', err)
})

console.log('Worker started, waiting for jobs...')
```

### Running Multiple Workers

```bash
# Terminal 1: Start producer
bun run producer.ts

# Terminal 2: Start worker 1
bun run worker.ts

# Terminal 3: Start worker 2
bun run worker.ts

# Terminal 4: Start worker 3
bun run worker.ts
```

## Advanced Queue Patterns

### Priority Queues

Process important transactions first:

```typescript
// High priority for large transactions
await transactionQueue.add('process', data, {
  priority: data.transaction.length > 100000 ? 1 : 10
})
```

### Delayed Jobs

Process transactions after confirmation:

```typescript
await transactionQueue.add('process', data, {
  delay: 600000 // Process after 10 minutes (6 confirmations)
})
```

### Job Groups

Batch related transactions:

```typescript
await transactionQueue.add('process', data, {
  group: {
    id: data.block_hash || 'mempool'
  }
})
```

### Rate Limiting

Protect downstream services:

```typescript
const worker = new Worker('transactions', processor, {
  connection,
  limiter: {
    max: 10, // Max 10 requests
    duration: 1000, // per second
    groupKey: 'api' // Rate limit per key
  }
})
```

## Worker Pool Management

### Dynamic Concurrency

Adjust based on system load:

```typescript
import os from 'os'

class DynamicWorkerPool {
  private workers: Worker[] = []
  private baseConcurrency = os.cpus().length

  async start() {
    // Start with CPU-based concurrency
    await this.createWorker(this.baseConcurrency)

    // Monitor and adjust
    setInterval(() => this.adjustConcurrency(), 30000)
  }

  private async createWorker(concurrency: number) {
    const worker = new Worker('transactions', processor, {
      connection,
      concurrency
    })

    this.workers.push(worker)
  }

  private async adjustConcurrency() {
    const queueSize = await transactionQueue.count()
    const cpuUsage = os.loadavg()[0] / os.cpus().length

    if (queueSize > 1000 && cpuUsage < 0.7) {
      // Queue building up, scale up
      console.log('Scaling up workers...')
      await this.createWorker(this.baseConcurrency)
    } else if (queueSize < 100 && this.workers.length > 1) {
      // Queue empty, scale down
      console.log('Scaling down workers...')
      const worker = this.workers.pop()
      await worker?.close()
    }
  }

  async stop() {
    await Promise.all(this.workers.map(w => w.close()))
  }
}

const pool = new DynamicWorkerPool()
await pool.start()
```

### Worker Health Monitoring

```typescript
class WorkerMonitor {
  private workers = new Map<string, WorkerHealth>()

  trackWorker(workerId: string, worker: Worker) {
    this.workers.set(workerId, {
      workerId,
      startTime: Date.now(),
      processed: 0,
      failed: 0,
      lastActivity: Date.now()
    })

    worker.on('completed', () => {
      const health = this.workers.get(workerId)!
      health.processed++
      health.lastActivity = Date.now()
    })

    worker.on('failed', () => {
      const health = this.workers.get(workerId)!
      health.failed++
      health.lastActivity = Date.now()
    })
  }

  getHealth(workerId: string) {
    const health = this.workers.get(workerId)
    if (!health) return null

    const uptime = (Date.now() - health.startTime) / 1000
    const rate = health.processed / uptime

    return {
      ...health,
      uptime,
      rate,
      isHealthy: Date.now() - health.lastActivity < 60000 // Active in last minute
    }
  }

  getAllHealth() {
    return Array.from(this.workers.values()).map(w =>
      this.getHealth(w.workerId)
    )
  }
}
```

## State Management

### Shared State with Redis

```typescript
import { Redis } from 'ioredis'

const redis = new Redis({
  host: process.env.REDIS_HOST,
  port: parseInt(process.env.REDIS_PORT || '6379')
})

class DistributedState {
  // Track last processed block
  async setLastBlock(height: number) {
    await redis.set('last_block', height)
  }

  async getLastBlock(): Promise<number> {
    const height = await redis.get('last_block')
    return height ? parseInt(height) : 0
  }

  // Track address balances (cache)
  async setBalance(address: string, balance: number) {
    await redis.setex(`balance:${address}`, 60, balance.toString())
  }

  async getBalance(address: string): Promise<number | null> {
    const balance = await redis.get(`balance:${address}`)
    return balance ? parseInt(balance) : null
  }

  // Distributed locks
  async acquireLock(key: string, ttl = 10000): Promise<boolean> {
    const result = await redis.set(
      `lock:${key}`,
      'locked',
      'PX',
      ttl,
      'NX'
    )
    return result === 'OK'
  }

  async releaseLock(key: string) {
    await redis.del(`lock:${key}`)
  }

  // Rate limiting
  async checkRateLimit(key: string, limit: number, window: number): Promise<boolean> {
    const count = await redis.incr(`rate:${key}`)

    if (count === 1) {
      await redis.expire(`rate:${key}`, window)
    }

    return count <= limit
  }
}

export const state = new DistributedState()
```

### Using Distributed Locks

```typescript
// Prevent duplicate processing
const worker = new Worker('transactions', async (job) => {
  const txid = job.data.id

  // Try to acquire lock
  const locked = await state.acquireLock(txid, 30000)

  if (!locked) {
    console.log(`Transaction ${txid} already being processed`)
    return { skipped: true }
  }

  try {
    await processTransaction(job.data)
    return { processed: true }
  } finally {
    await state.releaseLock(txid)
  }
}, { connection })
```

## Database Scaling

### Connection Pooling

```typescript
import { Pool } from 'pg'

const pool = new Pool({
  host: process.env.DB_HOST,
  port: 5432,
  database: 'bsv_indexer',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 20, // Max 20 connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000
})

// Monitor pool
setInterval(async () => {
  console.log('Pool stats:', {
    total: pool.totalCount,
    idle: pool.idleCount,
    waiting: pool.waitingCount
  })
}, 10000)
```

### Batch Inserts

Insert multiple rows at once:

```typescript
async function batchInsertTransactions(transactions: Transaction[]) {
  const values = transactions.flatMap((tx, i) => [
    tx.txid,
    tx.blockHeight,
    tx.blockHash,
    tx.size,
    tx.rawHex
  ])

  const placeholders = transactions
    .map((_, i) => {
      const offset = i * 5
      return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`
    })
    .join(', ')

  await pool.query(
    `INSERT INTO transactions (txid, block_height, block_hash, size, raw_hex)
     VALUES ${placeholders}
     ON CONFLICT (txid) DO NOTHING`,
    values
  )
}

// Usage: batch every 100 transactions
const batch: Transaction[] = []

const worker = new Worker('transactions', async (job) => {
  batch.push(job.data)

  if (batch.length >= 100) {
    await batchInsertTransactions(batch)
    batch.length = 0 // Clear batch
  }
}, { connection })
```

### Read Replicas

Separate reads and writes:

```typescript
const writePool = new Pool({
  host: process.env.DB_WRITE_HOST,
  // ... other config
})

const readPool = new Pool({
  host: process.env.DB_READ_HOST,
  // ... other config
})

// Write to primary
async function saveTransaction(tx: Transaction) {
  await writePool.query('INSERT INTO transactions ...')
}

// Read from replica
async function getBalance(address: string) {
  const result = await readPool.query('SELECT SUM(satoshis) FROM outputs ...')
  return result.rows[0].balance
}
```

## Monitoring and Observability

### Metrics Collection

```typescript
import { Counter, Gauge, Histogram, register } from 'prom-client'

// Counters
const txProcessed = new Counter({
  name: 'transactions_processed_total',
  help: 'Total transactions processed'
})

const txFailed = new Counter({
  name: 'transactions_failed_total',
  help: 'Total transactions failed'
})

// Gauges
const queueSize = new Gauge({
  name: 'queue_size',
  help: 'Current queue size'
})

const activeWorkers = new Gauge({
  name: 'active_workers',
  help: 'Number of active workers'
})

// Histograms
const processingDuration = new Histogram({
  name: 'processing_duration_seconds',
  help: 'Transaction processing duration',
  buckets: [0.1, 0.5, 1, 2, 5]
})

// Update metrics
const worker = new Worker('transactions', async (job) => {
  const start = Date.now()

  try {
    await processTransaction(job.data)
    txProcessed.inc()
  } catch (error) {
    txFailed.inc()
    throw error
  } finally {
    const duration = (Date.now() - start) / 1000
    processingDuration.observe(duration)
  }
}, { connection })

// Metrics endpoint
app.get('/metrics', async (c) => {
  // Update queue size
  queueSize.set(await transactionQueue.count())

  return c.text(await register.metrics())
})
```

### Alerting

```typescript
class AlertManager {
  async checkHealth() {
    const queueSize = await transactionQueue.count()
    const failedCount = await transactionQueue.getFailedCount()

    if (queueSize > 10000) {
      await this.sendAlert({
        severity: 'warning',
        message: `Queue size: ${queueSize}`
      })
    }

    if (failedCount > 100) {
      await this.sendAlert({
        severity: 'error',
        message: `Failed jobs: ${failedCount}`
      })
    }
  }

  private async sendAlert(alert: Alert) {
    // Send to Slack, PagerDuty, etc.
    console.error(`[ALERT] ${alert.severity}: ${alert.message}`)
  }
}

const alertManager = new AlertManager()
setInterval(() => alertManager.checkHealth(), 60000)
```

### Distributed Tracing

```typescript
import { trace, context } from '@opentelemetry/api'

const tracer = trace.getTracer('bsv-indexer')

const worker = new Worker('transactions', async (job) => {
  const span = tracer.startSpan('process_transaction', {
    attributes: {
      'tx.id': job.data.id,
      'tx.size': job.data.transaction.length
    }
  })

  try {
    await context.with(trace.setSpan(context.active(), span), async () => {
      await processTransaction(job.data)
    })

    span.setStatus({ code: 0 }) // OK
  } catch (error) {
    span.recordException(error as Error)
    span.setStatus({ code: 2, message: error.message }) // Error
    throw error
  } finally {
    span.end()
  }
}, { connection })
```

## Deployment Strategies

### Docker Compose

```yaml
version: '3.8'

services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data

  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: bsv_indexer
      POSTGRES_USER: indexer
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - postgres-data:/var/lib/postgresql/data

  producer:
    build: .
    command: bun run producer.ts
    environment:
      REDIS_HOST: redis
      DB_HOST: postgres
    depends_on:
      - redis
      - postgres

  worker:
    build: .
    command: bun run worker.ts
    environment:
      REDIS_HOST: redis
      DB_HOST: postgres
    depends_on:
      - redis
      - postgres
    deploy:
      replicas: 3

  api:
    build: .
    command: bun run api.ts
    ports:
      - "3000:3000"
    environment:
      DB_HOST: postgres
    depends_on:
      - postgres

volumes:
  redis-data:
  postgres-data:
```

### Kubernetes

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: bsv-worker
spec:
  replicas: 5
  selector:
    matchLabels:
      app: bsv-worker
  template:
    metadata:
      labels:
        app: bsv-worker
    spec:
      containers:
      - name: worker
        image: your-registry/bsv-worker:latest
        env:
        - name: REDIS_HOST
          value: redis-service
        - name: DB_HOST
          value: postgres-service
        resources:
          requests:
            cpu: 500m
            memory: 512Mi
          limits:
            cpu: 1000m
            memory: 1Gi

---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: bsv-worker-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: bsv-worker
  minReplicas: 3
  maxReplicas: 20
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
```

## Performance Optimization

### Transaction Parsing Cache

```typescript
import { LRUCache } from 'lru-cache'

const parseCache = new LRUCache<string, Transaction>({
  max: 10000,
  ttl: 60000 // 1 minute
})

function getTransaction(hex: string): Transaction {
  const cached = parseCache.get(hex)
  if (cached) return cached

  const tx = Transaction.fromHex(hex)
  parseCache.set(hex, tx)
  return tx
}
```

### Database Query Optimization

```sql
-- Add indexes for common queries
CREATE INDEX CONCURRENTLY idx_outputs_address_unspent
ON outputs(address) WHERE NOT spent;

CREATE INDEX CONCURRENTLY idx_transactions_block_height
ON transactions(block_height) WHERE block_height IS NOT NULL;

-- Analyze query performance
EXPLAIN ANALYZE
SELECT * FROM outputs WHERE address = '1abc...' AND NOT spent;
```

## Summary

Scaling blockchain processing requires:

- **Message queues** to decouple ingestion and processing
- **Worker pools** for parallel transaction processing
- **Distributed state** management with Redis
- **Database optimization** with pooling and batching
- **Monitoring** for operations
- **Container orchestration** for deployment

You now have the tools to build indexers that can handle BSV at global scale.

## Practice Exercises

### Exercise 1: Queue Setup
Implement a BullMQ producer and consumer for transaction processing.

### Exercise 2: Worker Pool
Create a dynamic worker pool that scales based on queue size.

### Exercise 3: Distributed State
Implement distributed locking for duplicate transaction prevention.

### Exercise 4: Monitoring Dashboard
Build a Grafana dashboard for queue metrics and worker health.

## Quiz Questions

1. Why use message queues for blockchain processing?
2. What is the difference between concurrency and parallelism?
3. How does BullMQ handle job retries?
4. What is a distributed lock and when is it needed?
5. How do you scale database writes?
6. What metrics should you monitor in production?
7. How does horizontal pod autoscaling work?
8. What is backpressure and how do queues help?
9. When should you use batch inserts?
10. How do read replicas improve performance?

## Additional Resources

- [BullMQ Documentation](https://docs.bullmq.io/)
- [Redis Best Practices](https://redis.io/docs/manual/patterns/)
- [PostgreSQL Performance](https://www.postgresql.org/docs/current/performance-tips.html)
- [Prometheus + Grafana](https://prometheus.io/docs/visualization/grafana/)
- [Kubernetes Horizontal Pod Autoscaler](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)
