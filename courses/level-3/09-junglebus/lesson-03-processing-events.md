# Lesson 9.3: Processing Blockchain Events

## From Events to Insights

Receiving transactions from JungleBus is just the first step. The real value comes from efficiently parsing, classifying, and extracting meaningful data from these transactions. This lesson teaches you how to process blockchain events at scale.

## Learning Objectives

After this lesson, you will:
- Parse transactions efficiently using @bsv/sdk
- Detect and classify protocols (BMAP, Ordinals, tokens)
- Extract metadata from OP_RETURN outputs
- Track UTXO state changes
- Implement validation and error handling
- Optimize parsing performance for high-volume streams

## Transaction Parsing Strategies

### Basic Transaction Parsing

```typescript
import { Transaction } from '@bsv/sdk'
import type { Transaction as JungleBusTransaction } from '@gorillapool/js-junglebus'

interface ParsedTransaction {
  txid: string
  blockHeight: number | null
  inputs: number
  outputs: number
  totalInput: number
  totalOutput: number
  fee: number
  size: number
  timestamp: number
}

function parseBasicInfo(data: JungleBusTransaction): ParsedTransaction {
  const tx = Transaction.fromHex(data.transaction)

  // Calculate total input (requires UTXO lookup in production)
  const totalOutput = tx.outputs.reduce((sum, out) => sum + out.satoshis, 0)

  return {
    txid: data.id,
    blockHeight: data.block_height,
    inputs: tx.inputs.length,
    outputs: tx.outputs.length,
    totalInput: 0, // Would need UTXO database
    totalOutput,
    fee: 0, // totalInput - totalOutput
    size: data.transaction.length / 2,
    timestamp: data.block_time
  }
}
```

### Efficient Parsing Pipeline

```typescript
class TransactionParser {
  parse(data: JungleBusTransaction) {
    const tx = Transaction.fromHex(data.transaction)

    return {
      basic: this.parseBasic(tx, data),
      protocols: this.detectProtocols(tx),
      addresses: this.extractAddresses(tx),
      metadata: this.extractMetadata(tx)
    }
  }

  private parseBasic(tx: Transaction, data: JungleBusTransaction) {
    return {
      txid: data.id,
      blockHeight: data.block_height,
      size: data.transaction.length / 2,
      timestamp: data.block_time
    }
  }

  private detectProtocols(tx: Transaction): string[] {
    const protocols = new Set<string>()

    for (const output of tx.outputs) {
      if (!output.script) continue

      const detected = this.scanForProtocols(output.script)
      detected.forEach(p => protocols.add(p))
    }

    return Array.from(protocols)
  }

  private scanForProtocols(script: Script): string[] {
    const protocols: string[] = []
    const chunks = script.chunks

    // Check for OP_RETURN
    if (chunks.length < 2 || chunks[1]?.opcodenum !== 106) {
      return protocols
    }

    // Look for protocol identifiers
    for (const chunk of chunks.slice(2)) {
      const data = chunk.data?.toString('utf8') || ''

      if (data === '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5') {
        protocols.push('MAP')
      } else if (data === '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut') {
        protocols.push('B')
      } else if (data === '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva') {
        protocols.push('AIP')
      } else if (data === '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT') {
        protocols.push('BAP')
      } else if (data.includes('ord')) {
        protocols.push('ORDINAL')
      }
    }

    return protocols
  }

  private extractAddresses(tx: Transaction): string[] {
    const addresses = new Set<string>()

    for (const output of tx.outputs) {
      const address = output.script?.toAddress()
      if (address) {
        addresses.add(address)
      }
    }

    return Array.from(addresses)
  }

  private extractMetadata(tx: Transaction): any {
    for (const output of tx.outputs) {
      if (!output.script) continue

      const chunks = output.script.chunks

      if (chunks.length >= 2 && chunks[1]?.opcodenum === 106) {
        return this.parseOpReturnData(chunks.slice(2))
      }
    }

    return null
  }

  private parseOpReturnData(chunks: any[]): any {
    return chunks.map(chunk => {
      if (!chunk.data) return null

      const str = chunk.data.toString('utf8')

      // Try to parse as JSON
      if (str.startsWith('{') || str.startsWith('[')) {
        try {
          return JSON.parse(str)
        } catch {
          return str
        }
      }

      return str
    }).filter(Boolean)
  }
}

// Usage
const parser = new TransactionParser()

source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  const parsed = parser.parse(data)

  console.log('Transaction:', parsed.basic.txid)
  console.log('Protocols:', parsed.protocols)
  console.log('Addresses:', parsed.addresses)
}
```

## Protocol-Specific Parsing

### MAP (Magic Attribute Protocol)

```typescript
interface MapData {
  app: string
  type: string
  context?: string
  attributes: Record<string, string>
}

function parseMapProtocol(script: Script): MapData | null {
  const chunks = script.chunks.slice(2) // Skip OP_FALSE OP_RETURN

  // Find MAP prefix
  const mapIndex = chunks.findIndex(
    chunk => chunk.data?.toString('utf8') === '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'
  )

  if (mapIndex === -1) return null

  const mapChunks = chunks.slice(mapIndex + 1)

  if (mapChunks.length < 2) return null

  const result: MapData = {
    app: mapChunks[0]?.data?.toString('utf8') || '',
    type: mapChunks[1]?.data?.toString('utf8') || '',
    attributes: {}
  }

  // Parse key-value pairs
  for (let i = 2; i < mapChunks.length; i += 2) {
    const key = mapChunks[i]?.data?.toString('utf8')
    const value = mapChunks[i + 1]?.data?.toString('utf8')

    if (key && value) {
      result.attributes[key] = value
    }
  }

  return result
}

// Usage
source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  const tx = Transaction.fromHex(data.transaction)

  for (const output of tx.outputs) {
    if (!output.script) continue

    const mapData = parseMapProtocol(output.script)
    if (mapData) {
      console.log('MAP Transaction:', {
        app: mapData.app,
        type: mapData.type,
        attributes: mapData.attributes
      })
    }
  }
}
```

### B Protocol (File Storage)

```typescript
interface BProtocolData {
  content: Buffer
  mediaType: string
  encoding?: string
  filename?: string
}

function parseBProtocol(script: Script): BProtocolData | null {
  const chunks = script.chunks.slice(2)

  const bIndex = chunks.findIndex(
    chunk => chunk.data?.toString('utf8') === '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut'
  )

  if (bIndex === -1) return null

  const bChunks = chunks.slice(bIndex + 1)

  if (bChunks.length < 2) return null

  return {
    content: bChunks[0]?.data || Buffer.from(''),
    mediaType: bChunks[1]?.data?.toString('utf8') || 'application/octet-stream',
    encoding: bChunks[2]?.data?.toString('utf8'),
    filename: bChunks[3]?.data?.toString('utf8')
  }
}

// Save file from blockchain
source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  const tx = Transaction.fromHex(data.transaction)

  for (const output of tx.outputs) {
    if (!output.script) continue

    const bData = parseBProtocol(output.script)
    if (bData) {
      const filename = bData.filename || `${data.id}.${getExtension(bData.mediaType)}`
      console.log(`Found file: ${filename} (${bData.mediaType})`)

      // Save to disk
      // writeFileSync(`./downloads/${filename}`, bData.content)
    }
  }
}

function getExtension(mediaType: string): string {
  const map: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/gif': 'gif',
    'text/plain': 'txt',
    'application/json': 'json',
    'application/pdf': 'pdf'
  }
  return map[mediaType] || 'bin'
}
```

### AIP (Author Identity Protocol)

```typescript
interface AipData {
  algorithm: string
  address: string
  signature: string
  indices: number[]
}

function parseAipProtocol(script: Script): AipData | null {
  const chunks = script.chunks.slice(2)

  const aipIndex = chunks.findIndex(
    chunk => chunk.data?.toString('utf8') === '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva'
  )

  if (aipIndex === -1) return null

  const aipChunks = chunks.slice(aipIndex + 1)

  if (aipChunks.length < 3) return null

  return {
    algorithm: aipChunks[0]?.data?.toString('utf8') || '',
    address: aipChunks[1]?.data?.toString('utf8') || '',
    signature: aipChunks[2]?.data?.toString('hex') || '',
    indices: aipChunks[3]?.data
      ? JSON.parse(aipChunks[3].data.toString('utf8'))
      : []
  }
}

// Verify AIP signature
import { Hash, Signature, PublicKey } from '@bsv/sdk'

function verifyAipSignature(tx: Transaction, aip: AipData): boolean {
  try {
    // Reconstruct signed data
    const signedOutputs = aip.indices.map(i => tx.outputs[i])
    const dataToSign = signedOutputs
      .map(out => out.script?.toHex())
      .join('')

    const hash = Hash.sha256(Buffer.from(dataToSign, 'hex'))
    const signature = Signature.fromDER(Buffer.from(aip.signature, 'hex'))

    // Get public key from address
    // const pubKey = PublicKey.fromAddress(aip.address)
    // return pubKey.verify(hash, signature)

    // Simplified check
    return aip.signature.length > 0
  } catch (error) {
    console.error('AIP verification failed:', error)
    return false
  }
}
```

### Ordinals / 1Sat Inscriptions

```typescript
interface OrdinalInscription {
  contentType: string
  content: Buffer
  metadata?: any
}

function parseOrdinalInscription(script: Script): OrdinalInscription | null {
  const chunks = script.chunks

  // Look for "ord" marker
  const ordIndex = chunks.findIndex(
    chunk => chunk.data?.toString('utf8') === 'ord'
  )

  if (ordIndex === -1) return null

  // Parse inscription envelope
  const inscriptionChunks = chunks.slice(ordIndex + 1)

  if (inscriptionChunks.length < 2) return null

  return {
    contentType: inscriptionChunks[0]?.data?.toString('utf8') || 'text/plain',
    content: inscriptionChunks[1]?.data || Buffer.from(''),
    metadata: inscriptionChunks[2]?.data
      ? JSON.parse(inscriptionChunks[2].data.toString('utf8'))
      : undefined
  }
}

// Detect ordinal transfers
function isOrdinalTransfer(output: any): boolean {
  return output.satoshis === 1 && output.script?.chunks.length > 0
}

source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  const tx = Transaction.fromHex(data.transaction)

  for (const output of tx.outputs) {
    if (isOrdinalTransfer(output)) {
      console.log('Ordinal transfer detected:', {
        txid: data.id,
        address: output.script?.toAddress()
      })
    }

    const inscription = parseOrdinalInscription(output.script!)
    if (inscription) {
      console.log('Ordinal inscription:', {
        contentType: inscription.contentType,
        size: inscription.content.length
      })
    }
  }
}
```

### BSV21 Tokens

```typescript
interface Bsv21Token {
  id: string
  symbol: string
  amount: bigint
  decimals: number
}

function parseBsv21Token(script: Script): Bsv21Token | null {
  const chunks = script.chunks

  // BSV21 uses specific inscription format
  const bsv21Index = chunks.findIndex(
    chunk => chunk.data?.toString('utf8').includes('bsv-20')
  )

  if (bsv21Index === -1) return null

  try {
    const tokenData = JSON.parse(chunks[bsv21Index].data!.toString('utf8'))

    return {
      id: tokenData.id || '',
      symbol: tokenData.sym || '',
      amount: BigInt(tokenData.amt || 0),
      decimals: tokenData.dec || 0
    }
  } catch {
    return null
  }
}

// Track token transfers
const tokenBalances = new Map<string, Map<string, bigint>>()

source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  const tx = Transaction.fromHex(data.transaction)

  for (const [index, output] of tx.outputs.entries()) {
    if (!output.script) continue

    const token = parseBsv21Token(output.script)
    if (token) {
      const address = output.script.toAddress()
      if (!address) continue

      if (!tokenBalances.has(token.id)) {
        tokenBalances.set(token.id, new Map())
      }

      const balances = tokenBalances.get(token.id)!
      const current = balances.get(address) || 0n
      balances.set(address, current + token.amount)

      console.log(`Token transfer: ${token.amount} ${token.symbol} to ${address}`)
    }
  }
}
```

## UTXO State Tracking

### Building a UTXO Database

```typescript
interface Utxo {
  txid: string
  vout: number
  address: string
  satoshis: number
  script: string
  blockHeight: number | null
  spent: boolean
}

class UtxoTracker {
  private utxos = new Map<string, Utxo>()

  processTransaction(data: JungleBusTransaction) {
    const tx = Transaction.fromHex(data.transaction)

    // Mark inputs as spent
    for (const input of tx.inputs) {
      const key = `${input.sourceTXID}_${input.sourceOutputIndex}`
      const utxo = this.utxos.get(key)

      if (utxo) {
        utxo.spent = true
      }
    }

    // Add new UTXOs from outputs
    for (const [index, output] of tx.outputs.entries()) {
      const address = output.script?.toAddress()
      if (!address) continue

      const key = `${data.id}_${index}`

      this.utxos.set(key, {
        txid: data.id,
        vout: index,
        address,
        satoshis: output.satoshis,
        script: output.script!.toHex(),
        blockHeight: data.block_height,
        spent: false
      })
    }
  }

  getUtxosForAddress(address: string): Utxo[] {
    return Array.from(this.utxos.values()).filter(
      utxo => utxo.address === address && !utxo.spent
    )
  }

  getBalance(address: string): number {
    return this.getUtxosForAddress(address)
      .reduce((sum, utxo) => sum + utxo.satoshis, 0)
  }
}

// Usage
const tracker = new UtxoTracker()

source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  tracker.processTransaction(data)

  const balance = tracker.getBalance('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')
  console.log('Address balance:', balance)
}
```

## Performance Optimization

### Lazy Parsing

Only parse what you need:

```typescript
class LazyTransactionParser {
  private rawHex: string
  private _parsed: Transaction | null = null

  constructor(hex: string) {
    this.rawHex = hex
  }

  get tx(): Transaction {
    if (!this._parsed) {
      this._parsed = Transaction.fromHex(this.rawHex)
    }
    return this._parsed
  }

  hasOpReturn(): boolean {
    // Quick check without full parsing
    return this.rawHex.includes('006a') // OP_FALSE OP_RETURN in hex
  }

  getOutputCount(): number {
    // Could parse just output count without full transaction
    return this.tx.outputs.length
  }
}
```

### Batch Processing

Process transactions in batches:

```typescript
class BatchProcessor {
  private batch: JungleBusTransaction[] = []
  private batchSize = 100
  private processing = false

  async add(data: JungleBusTransaction) {
    this.batch.push(data)

    if (this.batch.length >= this.batchSize && !this.processing) {
      await this.processBatch()
    }
  }

  private async processBatch() {
    this.processing = true
    const toProcess = this.batch.splice(0, this.batchSize)

    try {
      await Promise.all(toProcess.map(tx => this.processOne(tx)))
    } catch (error) {
      console.error('Batch processing error:', error)
    }

    this.processing = false

    // Process any accumulated while we were processing
    if (this.batch.length >= this.batchSize) {
      await this.processBatch()
    }
  }

  private async processOne(data: JungleBusTransaction) {
    // Your processing logic
    const tx = Transaction.fromHex(data.transaction)
    // ...
  }
}
```

### Caching Parsed Results

```typescript
class CachingParser {
  private cache = new Map<string, any>()

  parse(txid: string, hex: string): any {
    if (this.cache.has(txid)) {
      return this.cache.get(txid)
    }

    const tx = Transaction.fromHex(hex)
    const result = {
      txid,
      protocols: this.detectProtocols(tx),
      addresses: this.extractAddresses(tx)
    }

    this.cache.set(txid, result)

    // Prevent cache from growing too large
    if (this.cache.size > 10000) {
      const firstKey = this.cache.keys().next().value
      this.cache.delete(firstKey)
    }

    return result
  }

  private detectProtocols(tx: Transaction): string[] {
    // Implementation
    return []
  }

  private extractAddresses(tx: Transaction): string[] {
    // Implementation
    return []
  }
}
```

## Error Handling

### Safe Parsing

```typescript
function safeParse(data: JungleBusTransaction): any {
  try {
    const tx = Transaction.fromHex(data.transaction)
    return { success: true, tx }
  } catch (error) {
    console.error(`Failed to parse transaction ${data.id}:`, error)
    return { success: false, error }
  }
}

source.onmessage = (event) => {
  const data = JSON.parse(event.data)
  const result = safeParse(data)

  if (result.success) {
    processTransaction(result.tx)
  } else {
    // Log for investigation
    logParseFailure(data, result.error)
  }
}
```

## Summary

Efficient event processing requires:

- **Protocol-aware parsing** for different data formats
- **UTXO tracking** for balance calculations
- **Performance optimization** with lazy loading and batching
- **Error handling** for malformed transactions
- **Caching strategies** to reduce redundant work

The next lesson combines these parsing techniques with database storage to build production-ready indexers.

## Practice Exercises

### Exercise 1: Protocol Parser
Build a parser that detects and extracts all protocols from transactions.

### Exercise 2: UTXO Tracker
Implement a UTXO tracker that maintains address balances.

### Exercise 3: Token Indexer
Create an indexer that tracks all BSV21 token transfers.

### Exercise 4: Performance Benchmark
Measure parsing performance and optimize for 1000+ tx/s throughput.

## Quiz Questions

1. What are the key components to extract from a transaction?
2. How do you detect if a transaction uses the MAP protocol?
3. What is the B protocol used for?
4. How can you verify an AIP signature?
5. What makes an output an ordinal transfer?
6. How do you track UTXO state changes?
7. What is lazy parsing and when is it useful?
8. How can batch processing improve performance?
9. Why is error handling critical in transaction parsing?
10. What caching strategies can improve parser efficiency?

## Additional Resources

- [@bsv/sdk Script Documentation](https://docs.bsvblockchain.org/)
- [BMAP Specification](https://bmap.app/)
- [1Sat Ordinals](https://1satordinals.com/)
- [`@1sat/actions`](https://www.npmjs.com/package/@1sat/actions) - Current BSV21 token implementation
