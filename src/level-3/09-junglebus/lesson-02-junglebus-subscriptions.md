# Lesson 9.2: JungleBus Subscriptions

## What is JungleBus?

JungleBus is GorillaPool's real-time transaction streaming service for Bitcoin SV. It provides instant notifications for blockchain events using Server-Sent Events (SSE), enabling developers to build responsive, real-time applications without polling.

**Key Features:**
- Real-time transaction streaming
- Historical replay from any block
- Multiple subscription types
- Free for reasonable usage
- Production-grade reliability

## Learning Objectives

After this lesson, you will:
- Understand JungleBus API endpoints and subscription types
- Create subscriptions for addresses, protocols, and patterns
- Implement connection lifecycle management
- Handle errors and reconnection strategies
- Optimize subscriptions for production use
- Monitor and debug JungleBus connections

## JungleBus API Overview

**Base URL:** `https://junglebus.gorillapool.io`

**Endpoints:**
- `/v1/subscribe/mempool` - All unconfirmed transactions
- `/v1/subscribe/address/{address}` - Transactions for specific address
- `/v1/subscribe/tx/{txid}` - Watch for specific transaction
- `/v1/subscribe/block/{height}` - Transactions in specific block
- `/v1/subscribe` - Custom subscription with query parameters

**Query Parameters:**
- `?from={blockHeight}` - Start from specific block (historical replay)
- `?to={blockHeight}` - Stop at specific block
- `?protocol={name}` - Filter by protocol (map, bap, ord, etc.)

## Subscription Types

### 1. Mempool Subscription

Monitor all unconfirmed transactions:

```typescript
import { EventSource } from 'eventsource'

const source = new EventSource('https://junglebus.gorillapool.io/v1/subscribe/mempool')

source.onmessage = (event) => {
  const data = JSON.parse(event.data)

  console.log('Mempool transaction:', {
    id: data.id,
    txid: data.transaction.h,
    size: data.transaction.r.length / 2, // hex length / 2
    timestamp: new Date(data.timestamp * 1000)
  })
}
```

**Response Format:**
```json
{
  "id": "12345",
  "transaction": {
    "h": "abc123...",
    "r": "0100000001..."
  },
  "block_height": null,
  "block_hash": null,
  "block_time": null,
  "timestamp": 1704067200
}
```

**Use Cases:**
- Network monitoring
- Fee estimation
- Transaction propagation analysis
- Double-spend detection

### 2. Address Subscription

Monitor transactions involving a specific address:

```typescript
const address = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
const url = `https://junglebus.gorillapool.io/v1/subscribe/address/${address}`

const source = new EventSource(url)

source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  const tx = Transaction.fromHex(data.transaction.r)

  // Check if address received or spent
  const received = tx.outputs.filter(out =>
    out.script?.toAddress() === address
  )
  const spent = tx.inputs.filter(inp =>
    inp.sourceTXID // Check if spending from this address
  )

  console.log(`Address ${address}:`, {
    received: received.reduce((sum, out) => sum + out.satoshis, 0),
    spent: spent.length
  })
}
```

**Use Cases:**
- Wallet balance tracking
- Payment detection
- User activity monitoring
- Address analytics

### 3. Historical Replay

Sync from a specific block then stream live:

```typescript
const address = '1abc...'
const fromBlock = 800000 // Start from block 800,000

const url = `https://junglebus.gorillapool.io/v1/subscribe/address/${address}?from=${fromBlock}`

const source = new EventSource(url)
let transactionCount = 0

source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  transactionCount++

  const status = data.block_height
    ? `Block ${data.block_height}`
    : 'Mempool'

  console.log(`[${transactionCount}] ${status}: ${data.transaction.h}`)
}
```

**Use Cases:**
- Initial indexer sync
- Wallet restoration
- Historical analysis
- Audit trails

### 4. Protocol Subscription

Filter by specific protocol patterns:

```typescript
// Subscribe to all MAP protocol transactions
const url = 'https://junglebus.gorillapool.io/v1/subscribe?protocol=map'

const source = new EventSource(url)

source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  const tx = Transaction.fromHex(data.transaction.r)

  // Parse MAP data from OP_RETURN
  tx.outputs.forEach(output => {
    if (output.script?.chunks[0]?.opcodenum === 0 &&
        output.script?.chunks[1]?.opcodenum === 106) {
      console.log('MAP transaction:', parseMapData(output.script))
    }
  })
}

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
  return new Promise((resolve, reject) => {
    const url = `https://junglebus.gorillapool.io/v1/subscribe/tx/${txid}`
    const source = new EventSource(url)

    let currentConfs = 0

    source.onmessage = (event) => {
      const data = JSON.parse(event.data)

      if (data.block_height) {
        currentConfs++
        console.log(`Confirmation ${currentConfs}/${requiredConfs}`)

        if (currentConfs >= requiredConfs) {
          source.close()
          resolve()
        }
      }
    }

    source.onerror = () => {
      source.close()
      reject(new Error('Connection failed'))
    }

    // Timeout after 1 hour
    setTimeout(() => {
      source.close()
      reject(new Error('Confirmation timeout'))
    }, 3600000)
  })
}

// Usage
await waitForConfirmation('abc123...', 6)
console.log('Transaction confirmed!')
```

## Connection Lifecycle Management

### Connection Handler

```typescript
interface JungleBusConfig {
  url: string
  onMessage: (data: any) => void
  onError?: (error: Error) => void
  onConnect?: () => void
  maxReconnects?: number
  reconnectDelay?: number
}

class JungleBusClient {
  private source: EventSource | null = null
  private config: JungleBusConfig
  private reconnectCount = 0
  private isIntentionallyClosed = false

  constructor(config: JungleBusConfig) {
    this.config = {
      maxReconnects: 10,
      reconnectDelay: 5000,
      ...config
    }
  }

  connect() {
    this.isIntentionallyClosed = false
    this.source = new EventSource(this.config.url)

    this.source.onopen = () => {
      console.log('JungleBus connected')
      this.reconnectCount = 0
      this.config.onConnect?.()
    }

    this.source.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        this.config.onMessage(data)
      } catch (error) {
        console.error('Failed to parse message:', error)
      }
    }

    this.source.onerror = (error) => {
      console.error('JungleBus error:', error)

      if (this.isIntentionallyClosed) {
        return
      }

      this.reconnectCount++

      if (this.reconnectCount <= this.config.maxReconnects!) {
        console.log(`Reconnecting... (attempt ${this.reconnectCount})`)
        setTimeout(() => this.reconnect(), this.config.reconnectDelay!)
      } else {
        console.error('Max reconnection attempts reached')
        this.config.onError?.(new Error('Max reconnections exceeded'))
      }
    }
  }

  private reconnect() {
    this.source?.close()
    this.connect()
  }

  close() {
    this.isIntentionallyClosed = true
    this.source?.close()
  }
}

// Usage
const client = new JungleBusClient({
  url: 'https://junglebus.gorillapool.io/v1/subscribe/mempool',
  onMessage: (data) => {
    console.log('Transaction:', data.transaction.h)
  },
  onError: (error) => {
    console.error('Fatal error:', error)
  },
  onConnect: () => {
    console.log('Ready to receive transactions')
  }
})

client.connect()

// Graceful shutdown
process.on('SIGINT', () => {
  client.close()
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
  return new Promise((resolve, reject) => {
    const source = new EventSource('https://junglebus.gorillapool.io/v1/subscribe/mempool')

    source.onopen = () => resolve(source)
    source.onerror = () => {
      source.close()
      reject(new Error('Connection failed'))
    }
  })
})
```

## Transaction Data Format

Understanding the data structure returned by JungleBus:

```typescript
interface JungleBusTransaction {
  id: string // Event ID for resuming
  transaction: {
    h: string // Transaction hash (txid)
    r: string // Raw transaction hex
  }
  block_height: number | null // null if in mempool
  block_hash: string | null
  block_time: number | null // Unix timestamp
  timestamp: number // When JungleBus received it
}

// Parsing example
source.onmessage = (event) => {
  const data: JungleBusTransaction = JSON.parse(event.data)

  const tx = Transaction.fromHex(data.r)
  const isConfirmed = data.block_height !== null

  console.log({
    txid: data.transaction.h,
    confirmed: isConfirmed,
    block: data.block_height,
    inputs: tx.inputs.length,
    outputs: tx.outputs.length,
    size: data.transaction.r.length / 2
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
    const tx = Transaction.fromHex(data.transaction.r)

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
    console.log('Matched transaction:', data.transaction.h)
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
  const tx = Transaction.fromHex(data.transaction.r)
  const protocols = detectProtocols(tx)

  if (protocols.length > 0) {
    console.log(`Transaction ${data.transaction.h} uses:`, protocols.join(', '))
  }
}
```

## Multiple Subscriptions

Managing multiple JungleBus subscriptions:

```typescript
class SubscriptionManager {
  private subscriptions = new Map<string, JungleBusClient>()

  subscribe(name: string, url: string, handler: (data: any) => void) {
    if (this.subscriptions.has(name)) {
      throw new Error(`Subscription ${name} already exists`)
    }

    const client = new JungleBusClient({
      url,
      onMessage: handler,
      onError: (error) => {
        console.error(`Subscription ${name} error:`, error)
        this.unsubscribe(name)
      }
    })

    client.connect()
    this.subscriptions.set(name, client)
  }

  unsubscribe(name: string) {
    const client = this.subscriptions.get(name)
    if (client) {
      client.close()
      this.subscriptions.delete(name)
    }
  }

  unsubscribeAll() {
    for (const [name, client] of this.subscriptions) {
      client.close()
    }
    this.subscriptions.clear()
  }

  getActiveCount(): number {
    return this.subscriptions.size
  }
}

// Usage
const manager = new SubscriptionManager()

// Subscribe to mempool
manager.subscribe('mempool', 'https://junglebus.gorillapool.io/v1/subscribe/mempool', (data) => {
  console.log('Mempool:', data.transaction.h)
})

// Subscribe to specific address
manager.subscribe('wallet', 'https://junglebus.gorillapool.io/v1/subscribe/address/1abc...', (data) => {
  console.log('Wallet transaction:', data.transaction.h)
})

// Cleanup
process.on('SIGINT', () => {
  manager.unsubscribeAll()
  process.exit()
})
```

## Performance Optimization

### Connection Sharing

When monitoring multiple addresses, use a single mempool subscription:

```typescript
class AddressWatcher {
  private addresses = new Set<string>()
  private handlers = new Map<string, Set<Function>>()
  private source: EventSource | null = null

  addAddress(address: string, handler: (data: any) => void) {
    this.addresses.add(address)

    if (!this.handlers.has(address)) {
      this.handlers.set(address, new Set())
    }
    this.handlers.get(address)!.add(handler)

    if (!this.source) {
      this.startWatching()
    }
  }

  private startWatching() {
    this.source = new EventSource('https://junglebus.gorillapool.io/v1/subscribe/mempool')

    this.source.onmessage = (event) => {
      const data = JSON.parse(event.data)
      const tx = Transaction.fromHex(data.transaction.r)

      // Check if transaction involves any watched addresses
      for (const output of tx.outputs) {
        const address = output.script?.toAddress()
        if (address && this.addresses.has(address)) {
          this.handlers.get(address)?.forEach(handler => handler(data))
        }
      }
    }
  }

  removeAddress(address: string) {
    this.addresses.delete(address)
    this.handlers.delete(address)

    if (this.addresses.size === 0) {
      this.source?.close()
      this.source = null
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
- [EventSource Polyfill](https://www.npmjs.com/package/eventsource)
