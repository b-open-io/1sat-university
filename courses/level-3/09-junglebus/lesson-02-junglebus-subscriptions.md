# Lesson 9.2: JungleBus Subscriptions

## What is JungleBus?

JungleBus is GorillaPool's transaction streaming and lookup service for Bitcoin
SV. Public REST lookups need no API key. Streaming uses an official client and
a subscription ID created in the JungleBus dashboard.

**Key Features:**
- Real-time transaction streaming
- Historical replay from any block
- Dashboard-defined subscription queries
- Free for reasonable usage
- Production-grade reliability

## Learning Objectives

After this lesson, you will:
- Use the public REST endpoints for direct lookups
- Stream a dashboard-defined query with a subscription ID
- Implement connection lifecycle management
- Handle errors and reconnection strategies
- Optimize subscriptions for production use
- Monitor and debug JungleBus connections

## JungleBus API Overview

**REST base URL:** `https://junglebus.gorillapool.io/v1`

These live endpoints do not require an API key:

- `/block_header/tip` - current block header
- `/transaction/get/{txid}` - transaction details
- `/address/get/{address}` - transaction references for an address

Do not construct `/v1/subscribe/...` EventSource routes. For streaming, create
the filter in the JungleBus dashboard, copy its subscription ID, and call the
official client's `Subscribe(subscriptionId, fromBlock, ...)` method.

## Subscription Types

### 1. Mempool Subscription

Install the official client and connect with a dashboard subscription ID:

```bash
bun add @gorillapool/js-junglebus
```

```typescript
import {
  ControlMessageStatusCode,
  JungleBusClient,
  type Transaction
} from '@gorillapool/js-junglebus'

const subscriptionId = process.env.JUNGLEBUS_SUBSCRIPTION_ID
if (!subscriptionId) throw new Error('JUNGLEBUS_SUBSCRIPTION_ID is required')

const tip = await fetch(
  'https://junglebus.gorillapool.io/v1/block_header/tip'
).then((response) => response.json() as Promise<{ height: number }>)

const client = new JungleBusClient('junglebus.gorillapool.io', {
  protocol: 'protobuf',
  useSSL: true
})

const onTransaction = (tx: Transaction) => {
  console.log('Mined transaction:', tx.id, tx.block_height)
}

const onMempool = (tx: Transaction) => {
  console.log('Mempool transaction:', tx.id)
}

const subscription = await client.Subscribe(
  subscriptionId,
  tip.height,
  onTransaction,
  (status) => {
    if (status.statusCode === ControlMessageStatusCode.BLOCK_DONE) {
      console.log('Block complete:', status.block)
    }
  },
  (error) => console.error('JungleBus error:', error),
  onMempool
)

process.on('SIGINT', () => subscription.UnSubscribe())
```

**Response Format:**
```json
{
  "id": "abc123...",
  "transaction": "0100000001...",
  "block_height": 800000,
  "block_hash": "def456...",
  "block_index": 42,
  "block_time": 1704067200,
  "merkle_proof": "..."
}
```

**Use Cases:**
- Network monitoring
- Fee estimation
- Transaction propagation analysis
- Double-spend detection

### 2. Address Subscription

Use public REST for a one-time address lookup. Use a dashboard subscription
whose query matches the address when you need a live stream.

```typescript
const address = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
const references = await fetch(
  `https://junglebus.gorillapool.io/v1/address/get/${address}`
).then((response) => {
  if (!response.ok) throw new Error(`JungleBus returned ${response.status}`)
  return response.json()
})

console.log('Address transaction references:', references)
```

**Use Cases:**
- Wallet balance tracking
- Payment detection
- User activity monitoring
- Address analytics

### 3. Historical Replay

Sync from a specific block then stream live:

```typescript
const fromBlock = 800000 // Start from block 800,000
let transactionCount = 0

const replay = await client.Subscribe(
  subscriptionId,
  fromBlock,
  (data) => {
  transactionCount++
    console.log(`[${transactionCount}] block ${data.block_height}: ${data.id}`)
  },
  (status) => console.log(status.status, status.block),
  (error) => console.error(error)
)

process.on('SIGINT', () => replay.UnSubscribe())
```

**Use Cases:**
- Initial indexer sync
- Wallet restoration
- Historical analysis
- Audit trails

### 4. Protocol Subscription

Filter by specific protocol patterns:

```typescript
import { Script, Transaction } from '@bsv/sdk'

// Configure a MAP query in the dashboard and use its subscription ID here.
const mapSubscriptionId = process.env.JUNGLEBUS_MAP_SUBSCRIPTION_ID
if (!mapSubscriptionId) throw new Error('JUNGLEBUS_MAP_SUBSCRIPTION_ID is required')

await client.Subscribe(mapSubscriptionId, fromBlock, (event) => {
  const tx = Transaction.fromHex(event.transaction)

  // Parse MAP data from OP_RETURN
  tx.outputs.forEach(output => {
    if (output.script?.chunks[0]?.opcodenum === 0 &&
        output.script?.chunks[1]?.opcodenum === 106) {
      console.log('MAP transaction:', parseMapData(output.script))
    }
  })
})

function parseMapData(script: Script) {
  const chunks = script.chunks.slice(2) // Skip OP_FALSE OP_RETURN

  // Look for MAP protocol identifier
  const mapPrefix = '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'

  if (chunks[0]?.data?.toString('utf8') === mapPrefix) {
    const app = chunks[1]?.data?.toString('utf8')
    const type = chunks[2]?.data?.toString('utf8')
    const data = chunks.slice(3).map(c => c.data?.toString('utf8'))

    return { app, type, data }
  }

  return null
}
```

**Supported Protocols:**
- `map` - Magic Attribute Protocol
- `bap` - Bitcoin Attestation Protocol
- `ord` - Ordinals/1Sat inscriptions
- `bsv20` / `bsv21` - Token protocols
- Custom protocol patterns

### 5. Transaction Watch

Monitor for a specific transaction to be mined:

```typescript
async function waitForConfirmation(txid: string, requiredConfs = 6): Promise<void> {
  const deadline = Date.now() + 60 * 60 * 1000

  while (Date.now() < deadline) {
    const transaction = await client.GetTransaction(txid)
    if (transaction?.block_height) {
      const tip = await fetch(
        'https://junglebus.gorillapool.io/v1/block_header/tip'
      ).then((response) => response.json() as Promise<{ height: number }>)
      const confirmations = tip.height - transaction.block_height + 1

      console.log(`Confirmations ${confirmations}/${requiredConfs}`)
      if (confirmations >= requiredConfs) return
    }

    await new Promise((resolve) => setTimeout(resolve, 10_000))
  }

  throw new Error('Confirmation timeout')
}

// Usage
await waitForConfirmation('abc123...', 6)
console.log('Transaction confirmed!')
```

## Connection Lifecycle Management

### Connection Handler

```typescript
import {
  JungleBusClient,
  type JungleBusSubscription,
  type Transaction as JungleBusTransaction
} from '@gorillapool/js-junglebus'

interface JungleBusConfig {
  subscriptionId: string
  fromBlock: number
  onTransaction: (data: JungleBusTransaction) => void
  onError?: (error: Error) => void
}

class ManagedJungleBusClient {
  private client = new JungleBusClient('junglebus.gorillapool.io', {
    protocol: 'protobuf',
    useSSL: true
  })
  private subscription: JungleBusSubscription | null = null

  constructor(private config: JungleBusConfig) {}

  async connect() {
    this.subscription = await this.client.Subscribe(
      this.config.subscriptionId,
      this.config.fromBlock,
      this.config.onTransaction,
      (status) => console.log(status.status, status.block),
      (error) => this.config.onError?.(new Error(String(error)))
    )
  }

  close() {
    this.subscription?.UnSubscribe()
    this.subscription = null
  }
}

// Usage
const managedClient = new ManagedJungleBusClient({
  subscriptionId,
  fromBlock: tip.height,
  onTransaction: (data) => console.log('Transaction:', data.id),
  onError: (error) => console.error('Fatal error:', error)
})

await managedClient.connect()

// Graceful shutdown
process.on('SIGINT', () => {
  managedClient.close()
  process.exit()
})
```

### Exponential Backoff

For more sophisticated reconnection strategies:

```typescript
class ExponentialBackoff {
  private attempt = 0
  private readonly baseDelay: number
  private readonly maxDelay: number
  private readonly maxAttempts: number

  constructor(baseDelay = 1000, maxDelay = 60000, maxAttempts = 10) {
    this.baseDelay = baseDelay
    this.maxDelay = maxDelay
    this.maxAttempts = maxAttempts
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    try {
      const result = await fn()
      this.reset()
      return result
    } catch (error) {
      this.attempt++

      if (this.attempt >= this.maxAttempts) {
        throw new Error('Max retry attempts exceeded')
      }

      const delay = Math.min(
        this.baseDelay * Math.pow(2, this.attempt),
        this.maxDelay
      )

      console.log(`Retry attempt ${this.attempt} after ${delay}ms`)
      await new Promise(resolve => setTimeout(resolve, delay))

      return this.execute(fn)
    }
  }

  reset() {
    this.attempt = 0
  }
}

// Usage
const backoff = new ExponentialBackoff()

await backoff.execute(async () => {
  const response = await fetch(
    'https://junglebus.gorillapool.io/v1/block_header/tip'
  )
  if (!response.ok) throw new Error(`JungleBus returned ${response.status}`)
  return response.json()
})
```

## Transaction Data Format

Understanding the data structure returned by JungleBus:

```typescript
interface JungleBusTransaction {
  id: string // Transaction ID
  transaction: string // Raw transaction hex
  block_height: number
  block_hash: string
  block_index: number
  block_time: number
  merkle_proof: string
}

// Parsing example
source.onmessage = (event) => {
  const data: JungleBusTransaction = JSON.parse(event.data)

  const tx = Transaction.fromHex(data.r)
  const isConfirmed = data.block_height !== null

  console.log({
    txid: data.id,
    confirmed: isConfirmed,
    block: data.block_height,
    inputs: tx.inputs.length,
    outputs: tx.outputs.length,
    size: data.transaction.length / 2
  })
}
```

## Filtering and Processing

### Client-side Filtering

```typescript
class TransactionFilter {
  private minAmount: number
  private protocols: Set<string>

  constructor(minAmount = 0, protocols: string[] = []) {
    this.minAmount = minAmount
    this.protocols = new Set(protocols)
  }

  matches(data: JungleBusTransaction): boolean {
    const tx = Transaction.fromHex(data.transaction)

    // Check minimum amount
    const totalOutput = tx.outputs.reduce((sum, out) => sum + out.satoshis, 0)
    if (totalOutput < this.minAmount) {
      return false
    }

    // Check protocols
    if (this.protocols.size > 0) {
      const hasProtocol = tx.outputs.some(output => {
        const script = output.script
        if (!script) return false

        // Check for protocol identifiers in OP_RETURN
        const chunks = script.chunks
        return chunks.some(chunk =>
          this.protocols.has(chunk.data?.toString('utf8') || '')
        )
      })

      if (!hasProtocol) {
        return false
      }
    }

    return true
  }
}

// Usage
const filter = new TransactionFilter(10000, ['1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'])

source.onmessage = (event) => {
  const data = JSON.parse(event.data)

  if (filter.matches(data)) {
    console.log('Matched transaction:', data.id)
  }
}
```

### Protocol Detection

```typescript
const PROTOCOL_PREFIXES = {
  MAP: '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5',
  B: '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut',
  AIP: '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva',
  SIGMA: '1SigmaAIP...',
  BAP: '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT'
}

function detectProtocols(tx: Transaction): string[] {
  const protocols: string[] = []

  for (const output of tx.outputs) {
    if (!output.script) continue

    const chunks = output.script.chunks

    // Skip if not OP_RETURN
    if (chunks.length < 2 || chunks[1]?.opcodenum !== 106) continue

    // Check each chunk for protocol identifiers
    for (const chunk of chunks.slice(2)) {
      const str = chunk.data?.toString('utf8') || ''

      for (const [name, prefix] of Object.entries(PROTOCOL_PREFIXES)) {
        if (str === prefix) {
          protocols.push(name)
        }
      }
    }
  }

  return [...new Set(protocols)] // Remove duplicates
}

// Usage
source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  const tx = Transaction.fromHex(data.transaction)
  const protocols = detectProtocols(tx)

  if (protocols.length > 0) {
    console.log(`Transaction ${data.id} uses:`, protocols.join(', '))
  }
}
```

## Multiple Subscriptions

Managing multiple JungleBus subscriptions:

```typescript
import {
  JungleBusClient,
  type JungleBusSubscription,
  type Transaction as JungleBusTransaction
} from '@gorillapool/js-junglebus'

class SubscriptionManager {
  private client = new JungleBusClient('junglebus.gorillapool.io', {
    protocol: 'protobuf',
    useSSL: true
  })
  private subscriptions = new Map<string, JungleBusSubscription>()

  async subscribe(
    name: string,
    subscriptionId: string,
    fromBlock: number,
    handler: (data: JungleBusTransaction) => void
  ) {
    if (this.subscriptions.has(name)) {
      throw new Error(`Subscription ${name} already exists`)
    }

    const subscription = await this.client.Subscribe(
      subscriptionId,
      fromBlock,
      handler,
      undefined,
      (error) => {
        console.error(`Subscription ${name} error:`, error)
        this.unsubscribe(name)
      }
    )
    this.subscriptions.set(name, subscription)
  }

  unsubscribe(name: string) {
    const subscription = this.subscriptions.get(name)
    if (subscription) {
      subscription.UnSubscribe()
      this.subscriptions.delete(name)
    }
  }

  unsubscribeAll() {
    for (const subscription of this.subscriptions.values()) {
      subscription.UnSubscribe()
    }
    this.subscriptions.clear()
  }

  getActiveCount(): number {
    return this.subscriptions.size
  }
}

// Usage
const manager = new SubscriptionManager()

await manager.subscribe('map', process.env.JUNGLEBUS_MAP_SUBSCRIPTION_ID!, 800000, (data) => {
  console.log('MAP transaction:', data.id)
})

await manager.subscribe('wallet', process.env.JUNGLEBUS_WALLET_SUBSCRIPTION_ID!, 800000, (data) => {
  console.log('Wallet transaction:', data.id)
})

// Cleanup
process.on('SIGINT', () => {
  manager.unsubscribeAll()
  process.exit()
})
```

## Performance Optimization

### Connection Sharing

When monitoring multiple addresses covered by one dashboard query, share one
client subscription and filter locally:

```typescript
import {
  JungleBusClient,
  type JungleBusSubscription,
  type Transaction as JungleBusTransaction
} from '@gorillapool/js-junglebus'
import { Transaction } from '@bsv/sdk'

class AddressWatcher {
  private addresses = new Set<string>()
  private handlers = new Map<string, Set<Function>>()
  private client = new JungleBusClient('junglebus.gorillapool.io', {
    protocol: 'protobuf',
    useSSL: true
  })
  private subscription: JungleBusSubscription | null = null

  addAddress(address: string, handler: (data: any) => void) {
    this.addresses.add(address)

    if (!this.handlers.has(address)) {
      this.handlers.set(address, new Set())
    }
    this.handlers.get(address)!.add(handler)

    if (!this.subscription) {
      void this.startWatching()
    }
  }

  private async startWatching() {
    const subscriptionId = process.env.JUNGLEBUS_SUBSCRIPTION_ID
    if (!subscriptionId) throw new Error('JUNGLEBUS_SUBSCRIPTION_ID is required')
    const tip = await fetch(
      'https://junglebus.gorillapool.io/v1/block_header/tip'
    ).then((response) => response.json() as Promise<{ height: number }>)

    const handle = (data: JungleBusTransaction) => {
      const tx = Transaction.fromHex(data.transaction)

      // Check if transaction involves any watched addresses
      for (const output of tx.outputs) {
        const address = output.script?.toAddress()
        if (address && this.addresses.has(address)) {
          this.handlers.get(address)?.forEach(handler => handler(data))
        }
      }
    }

    this.subscription = await this.client.Subscribe(
      subscriptionId,
      tip.height,
      handle,
      undefined,
      (error) => console.error(error),
      handle
    )
  }

  removeAddress(address: string) {
    this.addresses.delete(address)
    this.handlers.delete(address)

    if (this.addresses.size === 0) {
      this.subscription?.UnSubscribe()
      this.subscription = null
    }
  }
}

// Usage - single connection for all addresses
const watcher = new AddressWatcher()

watcher.addAddress('1abc...', (data) => {
  console.log('Payment to address 1')
})

watcher.addAddress('1def...', (data) => {
  console.log('Payment to address 2')
})
```

## Debugging and Monitoring

### Logging Helper

```typescript
class JungleBusLogger {
  private txCount = 0
  private startTime = Date.now()
  private lastLogTime = Date.now()

  logTransaction(data: JungleBusTransaction) {
    this.txCount++

    const now = Date.now()
    const totalTime = (now - this.startTime) / 1000
    const intervalTime = (now - this.lastLogTime) / 1000

    if (intervalTime >= 10) { // Log every 10 seconds
      const rate = this.txCount / totalTime

      console.log(`[JungleBus Stats]`)
      console.log(`  Total transactions: ${this.txCount}`)
      console.log(`  Running time: ${totalTime.toFixed(1)}s`)
      console.log(`  Average rate: ${rate.toFixed(2)} tx/s`)

      this.lastLogTime = now
    }
  }
}

const logger = new JungleBusLogger()

source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  logger.logTransaction(data)
}
```

## Summary

JungleBus provides real-time blockchain data streaming:

- **Multiple subscription types** for different use cases
- **Historical replay** for syncing from any block
- **Protocol filtering** for targeted subscriptions
- **Connection management** with automatic reconnection
- **Efficient multi-subscription** patterns for scalability

The next lesson focuses on processing these events efficiently and extracting meaningful data from transactions.

## Practice Exercises

### Exercise 1: Basic Subscription
Connect to JungleBus mempool and log all transactions for 1 minute.

### Exercise 2: Payment Detector
Create a payment detector that watches for payments to a specific address.

### Exercise 3: Protocol Counter
Subscribe to all transactions and count how many use each protocol (MAP, AIP, etc.).

### Exercise 4: Historical Sync
Replay transactions from block 800,000 to current and build a transaction index.

## Quiz Questions

1. What is the base URL for JungleBus API?
2. How do you subscribe to transactions for a specific address?
3. What query parameter enables historical replay?
4. What is the format of JungleBus transaction data?
5. How can you detect which protocols a transaction uses?
6. What happens when a JungleBus connection fails?
7. How can you optimize watching multiple addresses?
8. What is the difference between block_height and timestamp fields?
9. How would you wait for transaction confirmation?
10. What's the best approach for handling thousands of addresses?

## Additional Resources

- [JungleBus Documentation](https://junglebus.gorillapool.io/)
- [GorillaPool Services](https://gorilla.gorillapool.io/)
- [@bsv/sdk Documentation](https://docs.bsvblockchain.org/)
- [`@gorillapool/js-junglebus`](https://www.npmjs.com/package/@gorillapool/js-junglebus)
