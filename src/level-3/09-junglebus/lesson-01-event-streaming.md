# Lesson 9.1: Event Streaming Architecture

## Why Real-time Blockchain Data Matters

In traditional blockchain applications, developers poll APIs every few seconds to check for new transactions. This approach is:
- **Inefficient**: Wasted requests when nothing changed
- **Slow**: Multi-second delays between updates
- **Expensive**: High API costs at scale
- **Complex**: Managing polling intervals and state

Real-time streaming solves these problems by pushing data as it happens.

## Learning Objectives

After this lesson, you will:
- Understand polling vs streaming architectures
- Know when to use Server-Sent Events vs WebSockets vs polling
- Recognize common streaming patterns in blockchain applications
- Design event-driven applications for real-time data
- Understand BSV's streaming infrastructure

## Polling vs Streaming

### Traditional Polling Approach

```typescript
// Poll every 5 seconds for new transactions
setInterval(async () => {
  const response = await fetch(`https://api.whatsonchain.com/v1/bsv/main/address/${address}/history`)
  const transactions = await response.json()

  // Check if anything new
  const newTxs = transactions.filter(tx => !seenTxIds.has(tx.tx_hash))

  if (newTxs.length > 0) {
    processTransactions(newTxs)
  }
}, 5000)
```

**Problems:**
- 99% of requests return no new data
- Minimum 5-second latency
- API rate limits hit quickly
- Poor user experience

### Event Streaming Approach

```typescript
// Generic SSE example; JungleBus uses its official clients, shown in Lesson 9.2.
const eventSource = new EventSource('https://api.example.com/events')

eventSource.onmessage = (event) => {
  const transaction = JSON.parse(event.data)
  processTransaction(transaction) // Process immediately
}
```

**Benefits:**
- No wasted requests
- Sub-second latency
- Scales to many subscribers
- Simple to implement

## Server-Sent Events (SSE)

SSE is one possible streaming transport. JungleBus application code should use
the official JavaScript or Go client rather than constructing EventSource URLs.

### How SSE Works

```
Client                          Server
  |                               |
  |--- GET /events -------------->|
  |<-- HTTP 200 OK ---------------|
  |<-- Content-Type: text/event-stream
  |                               |
  |<-- data: {tx1}----------------|
  |<-- data: {tx2}----------------|
  |<-- data: {tx3}----------------|
  |                               |
```

### SSE Characteristics

**Advantages:**
- Built on standard HTTP
- Automatic reconnection
- Last-Event-ID for resuming
- Simple text-based protocol
- Works through firewalls/proxies

**Limitations:**
- One-way communication (server to client)
- Text-based (no binary)
- Browser connection limits (6 per domain)

### SSE Message Format

```
event: transaction
id: 12345
data: {"txid":"abc123...","vout":0}
data: {"amount":1000}

event: block
id: 12346
data: {"height":800000,"hash":"def456..."}

```

Key components:
- `event:` - Event type (optional)
- `id:` - Event ID for resuming (optional)
- `data:` - Payload (can be multiple lines)
- Empty line signals end of event

### Basic SSE Client (Browser)

```typescript
const eventSource = new EventSource('https://api.example.com/stream')

// Handle messages
eventSource.onmessage = (event) => {
  console.log('Received:', event.data)
}

// Handle specific event types
eventSource.addEventListener('transaction', (event) => {
  const tx = JSON.parse(event.data)
  console.log('New transaction:', tx.txid)
})

// Handle connection open
eventSource.onopen = () => {
  console.log('Connection established')
}

// Handle errors
eventSource.onerror = (error) => {
  console.error('SSE error:', error)
  // EventSource auto-reconnects by default
}

// Close connection
eventSource.close()
```

### SSE Client (Node.js)

```typescript
import { EventSource } from 'eventsource'

const eventSource = new EventSource('https://api.example.com/events')

eventSource.onmessage = (event) => {
  const tx = JSON.parse(event.data)
  console.log(`[${tx.id}] ${tx.transaction}`)
}

eventSource.onerror = (error) => {
  console.error('Connection error:', error)
}

// Graceful shutdown
process.on('SIGINT', () => {
  eventSource.close()
  process.exit()
})
```

## WebSockets vs Server-Sent Events

### When to Use WebSockets

**Best for:**
- Bi-directional communication (client sends data too)
- Binary data streaming
- Gaming or real-time collaboration
- Custom protocols

**Example:**
```typescript
const ws = new WebSocket('wss://api.example.com/socket')

ws.onopen = () => {
  // Send subscription request
  ws.send(JSON.stringify({ type: 'subscribe', address: '1abc...' }))
}

ws.onmessage = (event) => {
  const data = JSON.parse(event.data)
  console.log('Received:', data)
}
```

### When to Use Server-Sent Events

**Best for:**
- One-way data flow (server to client)
- Automatic reconnection required
- Working with existing HTTP infrastructure
- Blockchain transaction streaming

**For JungleBus:** let `@gorillapool/js-junglebus` or `go-junglebus` manage the
transport, authentication token, reconnection, and replay cursor.

## Event Streaming Patterns

The following EventSource snippets are provider-neutral teaching examples, not
JungleBus API calls. With JungleBus, create the address or protocol filter in
the dashboard and pass its subscription ID to the official client.

### Pattern 1: Subscribe by Address

Monitor all transactions for a specific address:

```typescript
const address = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
const url = `https://stream.example.com/address/${address}`

const source = new EventSource(url)
source.onmessage = (event) => {
  const tx = JSON.parse(event.data)
  console.log(`Transaction: ${tx.id}`)
}
```

**Use cases:**
- Wallet balance updates
- Payment detection
- User activity tracking

### Pattern 2: Subscribe by Protocol

Monitor all transactions matching a protocol pattern:

```typescript
// Monitor all MAP (BMAP) transactions
const url = 'https://stream.example.com/protocol/map'

const source = new EventSource(url)
source.onmessage = (event) => {
  const tx = JSON.parse(event.data)
  const mapData = parseMapProtocol(tx)
  console.log('MAP transaction:', mapData)
}
```

**Use cases:**
- Social media indexers
- NFT marketplace trackers
- Protocol analytics

### Pattern 3: Mempool Monitoring

See all unconfirmed transactions:

```typescript
const url = 'https://stream.example.com/mempool'

const source = new EventSource(url)
source.onmessage = (event) => {
  const tx = JSON.parse(event.data)
  console.log(`Mempool tx: ${tx.id}`)
}
```

**Use cases:**
- Network monitoring
- Fee estimation
- Double-spend detection
- Real-time analytics

### Pattern 4: Historical + Live

Sync from a specific block then stream live:

```typescript
// Start from block 800000
const fromBlock = 800000
const url = `https://stream.example.com/address/${address}?from=${fromBlock}`

const source = new EventSource(url)
let isSyncing = true

source.onmessage = (event) => {
  const tx = JSON.parse(event.data)

  if (isSyncing && tx.block_height >= currentBlockHeight) {
    console.log('Sync complete, now live')
    isSyncing = false
  }

  processTransaction(tx)
}
```

**Use cases:**
- Initial indexer sync
- Wallet restoration
- Historical analysis

## Handling Backpressure

When events arrive faster than you can process them:

```typescript
const queue: Transaction[] = []
let processing = false

source.onmessage = (event) => {
  const tx = JSON.parse(event.data)
  queue.push(tx)

  if (!processing) {
    processBatch()
  }
}

async function processBatch() {
  processing = true

  while (queue.length > 0) {
    const batch = queue.splice(0, 100) // Process 100 at a time
    await Promise.all(batch.map(tx => processTransaction(tx)))
  }

  processing = false
}
```

## Error Handling and Reconnection

### Automatic Reconnection

SSE clients automatically reconnect on connection loss:

```typescript
let reconnectCount = 0

source.onerror = (error) => {
  reconnectCount++
  console.log(`Connection lost, reconnecting... (attempt ${reconnectCount})`)

  if (reconnectCount > 10) {
    console.error('Too many reconnection attempts, giving up')
    source.close()
  }
}

source.onopen = () => {
  console.log('Connected')
  reconnectCount = 0 // Reset on successful connection
}
```

### Resuming with Last-Event-ID

```typescript
let lastEventId: string | null = null

source.onmessage = (event) => {
  lastEventId = event.lastEventId
  processTransaction(JSON.parse(event.data))
}

// On reconnection, automatically resumes from lastEventId
// Most SSE servers support this via the Last-Event-ID header
```

## Architecture Patterns

### Pattern 1: Direct Processing

```
[JungleBus client] --> [Your App] --> [Database]
```

Simple, low latency, but limited scalability.

### Pattern 2: Queue-based

```
[JungleBus client] --> [Message Queue] --> [Worker Pool] --> [Database]
```

Scalable, fault-tolerant, handles backpressure.

### Pattern 3: Multi-stage Pipeline

```
[JungleBus client] --> [Filter] --> [Parser] --> [Validator] --> [Storage]
```

Separation of concerns, easy to optimize each stage.

## Real-world Example: Payment Processor

This is non-runnable, provider-neutral SSE pseudocode. The runnable JungleBus
version in Lesson 9.2 uses a dashboard subscription ID and `Subscribe(...)`.

```typescript
import { EventSource } from 'eventsource'
import { Transaction } from '@bsv/sdk'

class PaymentProcessor {
  private source: EventSource | null = null
  private expectedPayments = new Map<string, PaymentExpectation>()

  async watchForPayment(address: string, expectedAmount: number): Promise<string> {
    return new Promise((resolve, reject) => {
      this.expectedPayments.set(address, {
        amount: expectedAmount,
        resolve,
        reject,
        timeout: setTimeout(() => {
          this.expectedPayments.delete(address)
          reject(new Error('Payment timeout'))
        }, 600000) // 10 minute timeout
      })

      if (!this.source) {
        this.startListening(address)
      }
    })
  }

  private startListening(address: string) {
    const url = `https://stream.example.com/address/${address}`
    this.source = new EventSource(url)

    this.source.onmessage = (event) => {
      const data = JSON.parse(event.data)
      this.handleTransaction(data)
    }

    this.source.onerror = (error) => {
      console.error('Stream connection error:', error)
      // Auto-reconnects
    }
  }

  private handleTransaction(txData: any) {
    const tx = Transaction.fromHex(txData.transaction)

    // Check all outputs for expected payments
    tx.outputs.forEach((output, index) => {
      const address = output.script?.toAddress()
      if (!address) return

      const expected = this.expectedPayments.get(address)
      if (!expected) return

      if (output.satoshis >= expected.amount) {
        clearTimeout(expected.timeout)
        this.expectedPayments.delete(address)
        expected.resolve(txData.id)
      }
    })
  }

  stop() {
    this.source?.close()
  }
}

// Usage
const processor = new PaymentProcessor()
const txid = await processor.watchForPayment('1abc...', 10000)
console.log('Payment received:', txid)
```

## Performance Considerations

### Connection Pooling

Reuse SSE connections when possible:

```typescript
class SubscriptionManager {
  private connections = new Map<string, EventSource>()

  subscribe(address: string, handler: (tx: any) => void) {
    const key = `address:${address}`

    if (!this.connections.has(key)) {
      const source = new EventSource(`https://stream.example.com/address/${address}`)
      this.connections.set(key, source)

      source.onmessage = (event) => {
        const tx = JSON.parse(event.data)
        this.handlers.get(key)?.forEach(h => h(tx))
      }
    }

    // Add handler
    if (!this.handlers.has(key)) {
      this.handlers.set(key, [])
    }
    this.handlers.get(key)!.push(handler)
  }
}
```

### Memory Management

Prevent memory leaks from accumulated event listeners:

```typescript
class ManagedEventSource {
  private source: EventSource
  private handlers: Set<Function> = new Set()

  constructor(url: string) {
    this.source = new EventSource(url)
    this.source.onmessage = (event) => {
      const data = JSON.parse(event.data)
      this.handlers.forEach(handler => handler(data))
    }
  }

  addHandler(handler: Function) {
    this.handlers.add(handler)
  }

  removeHandler(handler: Function) {
    this.handlers.delete(handler)
  }

  close() {
    this.handlers.clear()
    this.source.close()
  }
}
```

## Summary

Event streaming is the foundation of modern real-time blockchain applications:

- **Streaming clients** avoid wasteful polling for high-volume event feeds
- **Official clients** should own JungleBus transport and reconnection
- **Multiple subscription patterns** enable flexible architectures
- **Proper error handling** is critical for production
- **Queue-based processing** handles high-volume scenarios

The next lesson covers JungleBus specifically and how to create subscriptions for different use cases.

## Practice Exercises

### Exercise 1: Basic SSE Client
Create a generic SSE client against a local/example SSE server. Do not point an
EventSource directly at JungleBus.

### Exercise 2: Address Monitor
Build a script that monitors a specific address and sends a notification when a payment is received.

### Exercise 3: Protocol Filter
Subscribe to all transactions and filter for BMAP (MAP protocol) transactions.

### Exercise 4: Reconnection Handler
Implement error handling with exponential backoff for reconnections.

## Quiz Questions

1. What is the main advantage of event streaming over polling?
2. What protocol does JungleBus use for streaming?
3. How does SSE handle automatic reconnection?
4. What is the purpose of the Last-Event-ID header?
5. When should you use WebSockets instead of SSE?
6. How do you handle backpressure in event streaming?
7. What are the three main SSE event fields?
8. Why should application code use the official JungleBus client instead of constructing a transport URL?
9. Which value controls historical replay in `Subscribe(subscriptionId, fromBlock, ...)`?
10. What is the recommended approach for processing high-volume event streams?

## Additional Resources

- [Server-Sent Events Specification](https://html.spec.whatwg.org/multipage/server-sent-events.html)
- [JungleBus Documentation](https://junglebus.gorillapool.io/)
- [EventSource MDN](https://developer.mozilla.org/en-US/docs/Web/API/EventSource)
- [Stream Processing Patterns](https://www.confluent.io/blog/event-streaming-platform-1/)
