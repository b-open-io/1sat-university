# Lesson 9.4: Building Custom Indexers

## What is a Blockchain Indexer?

A blockchain indexer is a system that:
1. Subscribes to blockchain events (via JungleBus)
2. Parses and extracts relevant data
3. Stores structured data in a database
4. Provides queryable APIs for applications

Indexers transform the raw blockchain into application-specific databases optimized for fast queries.

## Learning Objectives

After this lesson, you will:
- Design database schemas for blockchain data
- Build a complete indexer from subscription to API
- Handle blockchain reorganizations (reorgs)
- Implement sync strategies (genesis vs recent)
- Create efficient query APIs
- Deploy production-ready indexers

## Indexer Architecture

### Basic Indexer Flow

```
[JungleBus] → [Parser] → [Validator] → [Database] → [API]
```

### Full Production Architecture

```
[JungleBus SSE]
      ↓
[Event Buffer/Queue]
      ↓
[Worker Pool] → [Parser] → [Validator]
      ↓
[Transaction Store]
      ↓
[Denormalized Views]
      ↓
[REST API] + [WebSocket]
```

## Database Design

### Schema for Transaction Indexer

```sql
-- Transactions table
CREATE TABLE transactions (
  id SERIAL PRIMARY KEY,
  txid VARCHAR(64) UNIQUE NOT NULL,
  block_height INTEGER,
  block_hash VARCHAR(64),
  block_time TIMESTAMP,
  size INTEGER NOT NULL,
  input_count INTEGER NOT NULL,
  output_count INTEGER NOT NULL,
  total_output BIGINT NOT NULL,
  fee BIGINT,
  raw_hex TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_transactions_block ON transactions(block_height);
CREATE INDEX idx_transactions_time ON transactions(block_time);

-- Outputs table (UTXOs)
CREATE TABLE outputs (
  id SERIAL PRIMARY KEY,
  txid VARCHAR(64) NOT NULL,
  vout INTEGER NOT NULL,
  address VARCHAR(64),
  satoshis BIGINT NOT NULL,
  script_hex TEXT,
  spent BOOLEAN DEFAULT FALSE,
  spent_by_txid VARCHAR(64),
  spent_by_vin INTEGER,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(txid, vout)
);

CREATE INDEX idx_outputs_address ON outputs(address);
CREATE INDEX idx_outputs_unspent ON outputs(address, spent) WHERE NOT spent;
CREATE INDEX idx_outputs_txid ON outputs(txid);

-- Protocol data (BMAP)
CREATE TABLE bmap_data (
  id SERIAL PRIMARY KEY,
  txid VARCHAR(64) NOT NULL,
  protocol VARCHAR(50) NOT NULL,
  app VARCHAR(100),
  type VARCHAR(100),
  data JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_bmap_protocol ON bmap_data(protocol);
CREATE INDEX idx_bmap_app_type ON bmap_data(app, type);
CREATE INDEX idx_bmap_data ON bmap_data USING gin(data);

-- Ordinals inscriptions
CREATE TABLE inscriptions (
  id SERIAL PRIMARY KEY,
  txid VARCHAR(64) NOT NULL,
  vout INTEGER NOT NULL,
  content_type VARCHAR(100),
  content BYTEA,
  metadata JSONB,
  owner_address VARCHAR(64),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_inscriptions_owner ON inscriptions(owner_address);
CREATE INDEX idx_inscriptions_type ON inscriptions(content_type);

-- Token transfers (BSV21)
CREATE TABLE token_transfers (
  id SERIAL PRIMARY KEY,
  txid VARCHAR(64) NOT NULL,
  token_id VARCHAR(64) NOT NULL,
  from_address VARCHAR(64),
  to_address VARCHAR(64) NOT NULL,
  amount NUMERIC(30) NOT NULL,
  block_height INTEGER,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_token_transfers_token ON token_transfers(token_id);
CREATE INDEX idx_token_transfers_to ON token_transfers(to_address);
CREATE INDEX idx_token_transfers_from ON token_transfers(from_address);

-- Token balances (denormalized)
CREATE TABLE token_balances (
  token_id VARCHAR(64) NOT NULL,
  address VARCHAR(64) NOT NULL,
  balance NUMERIC(30) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (token_id, address)
);

CREATE INDEX idx_token_balances_address ON token_balances(address);
```

### TypeScript Database Client

```typescript
import { Pool } from 'pg'

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'bsv_indexer',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  max: 20
})

class Database {
  async saveTransaction(tx: ParsedTransaction) {
    const client = await pool.connect()

    try {
      await client.query('BEGIN')

      // Insert transaction
      await client.query(
        `INSERT INTO transactions
         (txid, block_height, block_hash, block_time, size, input_count, output_count, total_output, raw_hex)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (txid) DO NOTHING`,
        [
          tx.txid,
          tx.blockHeight,
          tx.blockHash,
          tx.blockTime,
          tx.size,
          tx.inputs.length,
          tx.outputs.length,
          tx.totalOutput,
          tx.rawHex
        ]
      )

      // Insert outputs
      for (const output of tx.outputs) {
        await client.query(
          `INSERT INTO outputs (txid, vout, address, satoshis, script_hex)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (txid, vout) DO NOTHING`,
          [tx.txid, output.vout, output.address, output.satoshis, output.script]
        )
      }

      // Mark inputs as spent
      for (const input of tx.inputs) {
        await client.query(
          `UPDATE outputs
           SET spent = TRUE, spent_by_txid = $1, spent_by_vin = $2
           WHERE txid = $3 AND vout = $4`,
          [tx.txid, input.vin, input.prevTxid, input.prevVout]
        )
      }

      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async saveBmapData(txid: string, protocol: string, data: any) {
    await pool.query(
      `INSERT INTO bmap_data (txid, protocol, app, type, data)
       VALUES ($1, $2, $3, $4, $5)`,
      [txid, protocol, data.app, data.type, data.attributes]
    )
  }

  async saveInscription(txid: string, vout: number, inscription: any) {
    await pool.query(
      `INSERT INTO inscriptions (txid, vout, content_type, content, metadata, owner_address)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        txid,
        vout,
        inscription.contentType,
        inscription.content,
        inscription.metadata,
        inscription.owner
      ]
    )
  }

  async getBalance(address: string): Promise<number> {
    const result = await pool.query(
      `SELECT COALESCE(SUM(satoshis), 0) as balance
       FROM outputs
       WHERE address = $1 AND spent = FALSE`,
      [address]
    )

    return parseInt(result.rows[0].balance)
  }

  async getUtxos(address: string) {
    const result = await pool.query(
      `SELECT txid, vout, satoshis, script_hex
       FROM outputs
       WHERE address = $1 AND spent = FALSE
       ORDER BY satoshis DESC`,
      [address]
    )

    return result.rows
  }

  async getTransactionHistory(address: string, limit = 50, offset = 0) {
    const result = await pool.query(
      `SELECT DISTINCT t.*
       FROM transactions t
       JOIN outputs o ON o.txid = t.txid
       WHERE o.address = $1
       ORDER BY t.block_height DESC NULLS FIRST
       LIMIT $2 OFFSET $3`,
      [address, limit, offset]
    )

    return result.rows
  }
}

export const db = new Database()
```

## Complete Indexer Implementation

### Main Indexer Class

```typescript
import { EventSource } from 'eventsource'
import { Transaction } from '@bsv/sdk'

interface IndexerConfig {
  startBlock?: number
  addresses?: string[]
  protocols?: string[]
}

class BsvIndexer {
  private source: EventSource | null = null
  private parser: TransactionParser
  private config: IndexerConfig
  private isRunning = false
  private txCount = 0

  constructor(config: IndexerConfig) {
    this.config = config
    this.parser = new TransactionParser()
  }

  async start() {
    this.isRunning = true

    const url = this.buildSubscriptionUrl()
    console.log('Subscribing to:', url)

    this.source = new EventSource(url)

    this.source.onopen = () => {
      console.log('Indexer connected')
    }

    this.source.onmessage = async (event) => {
      try {
        const data = JSON.parse(event.data)
        await this.processTransaction(data)
      } catch (error) {
        console.error('Error processing transaction:', error)
      }
    }

    this.source.onerror = (error) => {
      console.error('JungleBus error:', error)
      // Auto-reconnects
    }

    // Stats logging
    setInterval(() => this.logStats(), 10000)
  }

  private buildSubscriptionUrl(): string {
    let url = 'https://junglebus.gorillapool.io/v1/subscribe'

    if (this.config.addresses && this.config.addresses.length > 0) {
      url += `/address/${this.config.addresses[0]}`
    } else {
      url += '/mempool'
    }

    if (this.config.startBlock) {
      url += `?from=${this.config.startBlock}`
    }

    return url
  }

  private async processTransaction(data: JungleBusTransaction) {
    this.txCount++

    const parsed = this.parser.parse(data)

    // Save to database
    await db.saveTransaction({
      txid: data.transaction.h,
      blockHeight: data.block_height,
      blockHash: data.block_hash,
      blockTime: data.block_time ? new Date(data.block_time * 1000) : null,
      size: data.transaction.r.length / 2,
      inputs: parsed.inputs,
      outputs: parsed.outputs,
      totalOutput: parsed.totalOutput,
      rawHex: data.transaction.r
    })

    // Process protocols
    if (parsed.protocols.includes('MAP')) {
      const mapData = parseMapProtocol(parsed.tx)
      if (mapData) {
        await db.saveBmapData(data.transaction.h, 'MAP', mapData)
      }
    }

    if (parsed.protocols.includes('ORDINAL')) {
      for (const [vout, output] of parsed.tx.outputs.entries()) {
        const inscription = parseOrdinalInscription(output.script!)
        if (inscription) {
          await db.saveInscription(data.transaction.h, vout, {
            ...inscription,
            owner: output.script?.toAddress()
          })
        }
      }
    }

    // Emit event for real-time updates
    this.emit('transaction', parsed)
  }

  private logStats() {
    console.log(`[Indexer Stats] Processed ${this.txCount} transactions`)
  }

  private emit(event: string, data: any) {
    // Implement event emitter for WebSocket updates
  }

  stop() {
    this.isRunning = false
    this.source?.close()
    console.log('Indexer stopped')
  }
}

// Usage
const indexer = new BsvIndexer({
  startBlock: 800000,
  protocols: ['MAP', 'ORDINAL']
})

await indexer.start()

process.on('SIGINT', () => {
  indexer.stop()
  process.exit()
})
```

## Handling Blockchain Reorganizations

### Detecting Reorgs

```typescript
class ReorgHandler {
  private lastBlockHash: string | null = null
  private lastBlockHeight: number | null = null

  async checkForReorg(data: JungleBusTransaction): Promise<boolean> {
    if (!data.block_height || !data.block_hash) {
      return false // Mempool transaction
    }

    // Check if new block connects to our last block
    if (this.lastBlockHeight !== null) {
      if (data.block_height <= this.lastBlockHeight) {
        // Possible reorg - block height went backwards or stayed same
        const isReorg = await this.verifyReorg(data.block_height, data.block_hash)
        if (isReorg) {
          await this.handleReorg(data.block_height)
          return true
        }
      }
    }

    this.lastBlockHeight = data.block_height
    this.lastBlockHash = data.block_hash

    return false
  }

  private async verifyReorg(height: number, hash: string): Promise<boolean> {
    // Check if block at this height has different hash
    const result = await pool.query(
      'SELECT block_hash FROM transactions WHERE block_height = $1 LIMIT 1',
      [height]
    )

    if (result.rows.length > 0) {
      return result.rows[0].block_hash !== hash
    }

    return false
  }

  private async handleReorg(fromHeight: number) {
    console.log(`⚠️  Reorg detected at height ${fromHeight}`)

    // Rollback transactions from reorged blocks
    await pool.query('BEGIN')

    try {
      // Mark outputs as unspent if they were spent in reorged blocks
      await pool.query(
        `UPDATE outputs SET spent = FALSE, spent_by_txid = NULL, spent_by_vin = NULL
         WHERE spent_by_txid IN (
           SELECT txid FROM transactions WHERE block_height >= $1
         )`,
        [fromHeight]
      )

      // Delete transactions from reorged blocks
      await pool.query(
        'DELETE FROM transactions WHERE block_height >= $1',
        [fromHeight]
      )

      // Delete associated data
      await pool.query(
        'DELETE FROM bmap_data WHERE txid NOT IN (SELECT txid FROM transactions)'
      )

      await pool.query('COMMIT')

      console.log(`✓ Rolled back to height ${fromHeight - 1}`)
    } catch (error) {
      await pool.query('ROLLBACK')
      throw error
    }
  }
}
```

## Sync Strategies

### Full Sync from Genesis

```typescript
async function syncFromGenesis() {
  const genesisBlock = 0
  const indexer = new BsvIndexer({ startBlock: genesisBlock })

  console.log('Starting full sync from genesis...')
  console.log('This will take several hours/days depending on chain size')

  await indexer.start()
}
```

### Recent Blocks Sync

```typescript
async function syncRecentBlocks(blocksBack = 1000) {
  // Get current block height
  const response = await fetch('https://api.whatsonchain.com/v1/bsv/main/chain/info')
  const { blocks } = await response.json()

  const startBlock = Math.max(0, blocks - blocksBack)

  const indexer = new BsvIndexer({ startBlock })

  console.log(`Syncing from block ${startBlock} to ${blocks}`)

  await indexer.start()
}
```

### Checkpoint-based Sync

```typescript
class CheckpointSync {
  private checkpointInterval = 1000 // Save every 1000 blocks

  async sync(fromBlock: number) {
    const checkpoint = await this.getLastCheckpoint()
    const startBlock = checkpoint?.block_height || fromBlock

    const indexer = new BsvIndexer({ startBlock })

    indexer.on('transaction', async (tx) => {
      if (tx.blockHeight && tx.blockHeight % this.checkpointInterval === 0) {
        await this.saveCheckpoint(tx.blockHeight)
      }
    })

    await indexer.start()
  }

  private async getLastCheckpoint() {
    const result = await pool.query(
      'SELECT block_height FROM sync_checkpoints ORDER BY block_height DESC LIMIT 1'
    )
    return result.rows[0] || null
  }

  private async saveCheckpoint(blockHeight: number) {
    await pool.query(
      'INSERT INTO sync_checkpoints (block_height, synced_at) VALUES ($1, NOW())',
      [blockHeight]
    )
    console.log(`✓ Checkpoint saved at block ${blockHeight}`)
  }
}
```

## Query API

### REST API with Hono

```typescript
import { Hono } from 'hono'
import { cors } from 'hono/cors'

const app = new Hono()

app.use('/*', cors())

// Get address balance
app.get('/address/:address/balance', async (c) => {
  const address = c.req.param('address')
  const balance = await db.getBalance(address)

  return c.json({ address, balance })
})

// Get address UTXOs
app.get('/address/:address/utxos', async (c) => {
  const address = c.req.param('address')
  const utxos = await db.getUtxos(address)

  return c.json({ address, utxos })
})

// Get transaction history
app.get('/address/:address/history', async (c) => {
  const address = c.req.param('address')
  const limit = parseInt(c.req.query('limit') || '50')
  const offset = parseInt(c.req.query('offset') || '0')

  const transactions = await db.getTransactionHistory(address, limit, offset)

  return c.json({
    address,
    limit,
    offset,
    count: transactions.length,
    transactions
  })
})

// Get transaction by ID
app.get('/tx/:txid', async (c) => {
  const txid = c.req.param('txid')

  const result = await pool.query(
    'SELECT * FROM transactions WHERE txid = $1',
    [txid]
  )

  if (result.rows.length === 0) {
    return c.json({ error: 'Transaction not found' }, 404)
  }

  return c.json(result.rows[0])
})

// Get BMAP data
app.get('/bmap/:protocol', async (c) => {
  const protocol = c.req.param('protocol')
  const limit = parseInt(c.req.query('limit') || '100')

  const result = await pool.query(
    `SELECT * FROM bmap_data
     WHERE protocol = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [protocol.toUpperCase(), limit]
  )

  return c.json({ protocol, count: result.rows.length, data: result.rows })
})

// Get inscriptions
app.get('/inscriptions/:address', async (c) => {
  const address = c.req.param('address')

  const result = await pool.query(
    `SELECT txid, vout, content_type, metadata, created_at
     FROM inscriptions
     WHERE owner_address = $1
     ORDER BY created_at DESC`,
    [address]
  )

  return c.json({ address, inscriptions: result.rows })
})

// Health check
app.get('/health', async (c) => {
  try {
    await pool.query('SELECT 1')
    return c.json({ status: 'healthy' })
  } catch {
    return c.json({ status: 'unhealthy' }, 500)
  }
})

export default app
```

### WebSocket Real-time Updates

```typescript
import { Hono } from 'hono'
import { upgradeWebSocket } from 'hono/cloudflare-workers'

app.get('/ws', upgradeWebSocket((c) => {
  return {
    onOpen: (evt, ws) => {
      console.log('Client connected')
    },

    onMessage: (evt, ws) => {
      const message = JSON.parse(evt.data.toString())

      if (message.type === 'subscribe') {
        // Subscribe client to specific address/protocol
        subscribeClient(ws, message.data)
      }
    },

    onClose: () => {
      console.log('Client disconnected')
    }
  }
}))

// Broadcast new transactions to subscribed clients
indexer.on('transaction', (tx) => {
  // Send to all relevant WebSocket clients
  broadcastTransaction(tx)
})
```

## Production Considerations

### Rate Limiting

```typescript
import { rateLimiter } from 'hono-rate-limiter'

app.use(
  '*',
  rateLimiter({
    windowMs: 60 * 1000, // 1 minute
    limit: 100, // 100 requests per minute
    standardHeaders: 'draft-6',
    keyGenerator: (c) => c.req.header('x-forwarded-for') || 'unknown'
  })
)
```

### Caching

```typescript
import { cache } from 'hono/cache'

app.get(
  '/address/:address/balance',
  cache({
    cacheName: 'bsv-indexer',
    cacheControl: 'max-age=60' // Cache for 60 seconds
  }),
  async (c) => {
    // Handler
  }
)
```

### Monitoring

```typescript
class IndexerMonitor {
  private startTime = Date.now()
  private txProcessed = 0
  private errors = 0

  incrementTx() {
    this.txProcessed++
  }

  incrementErrors() {
    this.errors++
  }

  getStats() {
    const uptime = (Date.now() - this.startTime) / 1000
    const txPerSecond = this.txProcessed / uptime

    return {
      uptime,
      txProcessed: this.txProcessed,
      errors: this.errors,
      txPerSecond: txPerSecond.toFixed(2)
    }
  }
}

// Expose metrics endpoint
app.get('/metrics', (c) => {
  return c.json(monitor.getStats())
})
```

## Summary

Building a production indexer requires:

- **Good database schema** for efficient queries
- **Transaction processing pipeline** from JungleBus to storage
- **Reorg handling** to maintain consistency
- **Sync strategies** for initial and ongoing indexing
- **Query APIs** for application consumption
- **Monitoring and alerting** for operations

The next lesson covers scaling indexers horizontally for high-volume processing.

## Practice Exercises

### Exercise 1: Basic Indexer
Build an indexer that tracks transactions for a single address.

### Exercise 2: BMAP Indexer
Create an indexer focused on MAP protocol transactions with search API.

### Exercise 3: Token Indexer
Build a complete BSV21 token indexer with balance tracking.

### Exercise 4: Reorg Handler
Implement and test reorg detection and rollback.

## Quiz Questions

1. What are the main components of a blockchain indexer?
2. Why do you need separate tables for transactions and outputs?
3. How do you detect a blockchain reorganization?
4. What is the difference between syncing from genesis vs recent blocks?
5. How should UTXOs be marked when spent?
6. What indexes improve query performance?
7. How can you provide real-time updates to clients?
8. What is a checkpoint in syncing?
9. How should you handle parse errors in production?
10. What monitoring metrics are important for indexers?

## Additional Resources

- [PostgreSQL Performance Tuning](https://wiki.postgresql.org/wiki/Performance_Optimization)
- [Hono Web Framework](https://hono.dev/)
- [Database Indexing Best Practices](https://use-the-index-luke.com/)
- [Time-series Data in PostgreSQL](https://www.timescale.com/blog/time-series-data-postgresql-10-vs-timescaledb-816ee808bac5/)
