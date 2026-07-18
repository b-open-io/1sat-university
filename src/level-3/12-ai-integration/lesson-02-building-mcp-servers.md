# Lesson 12.2: Building MCP Servers for BSV

## From Theory to Practice

In the previous lesson, we explored MCP architecture. Now we'll build actual MCP servers that expose BSV operations to AI systems. By the end of this lesson, you'll have a working MCP server that Claude or other AI assistants can use to interact with the Bitcoin blockchain.

## Learning Objectives

After this lesson, you will:
- Set up the MCP TypeScript SDK
- Build a complete BSV wallet MCP server
- Implement tools for common wallet operations
- Expose blockchain data as MCP resources
- Handle authentication and key management securely
- Test your MCP server with Claude Desktop

## Prerequisites

Before starting, ensure you have:
- Bun installed (`curl -fsSL https://bun.sh/install | bash`)
- Basic understanding of @bsv/sdk
- A testnet wallet for testing
- Claude Desktop (optional, for testing)

## Project Setup

Let's create a BSV MCP server from scratch:

```bash
# Create project directory
mkdir bsv-mcp-server && cd bsv-mcp-server

# Initialize project
bun init -y

# Install dependencies
bun add @modelcontextprotocol/sdk @bsv/sdk zod
bun add -d @types/node typescript
```

Create the project structure:

```
bsv-mcp-server/
├── src/
│   ├── index.ts          # Main entry point
│   ├── server.ts         # MCP server setup
│   ├── tools/
│   │   ├── wallet.ts     # Wallet operation tools
│   │   ├── transaction.ts # Transaction tools
│   │   └── ordinals.ts   # Ordinals tools
│   ├── resources/
│   │   └── blockchain.ts # Blockchain data resources
│   └── lib/
│       ├── wallet.ts     # Wallet implementation
│       └── api.ts        # External API helpers
├── package.json
└── tsconfig.json
```

## Basic MCP Server Setup

Start with the server foundation:

```typescript
// src/index.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { registerWalletTools } from './tools/wallet.js'
import { registerTransactionTools } from './tools/transaction.js'
import { registerBlockchainResources } from './resources/blockchain.js'

async function main() {
  // Create the MCP server
  const server = new McpServer({
    name: 'bsv-wallet',
    version: '1.0.0',
    description: 'BSV wallet operations for AI assistants'
  })

  // Register tools and resources
  registerWalletTools(server)
  registerTransactionTools(server)
  registerBlockchainResources(server)

  // Connect via stdio transport
  const transport = new StdioServerTransport()
  await server.connect(transport)

  console.error('BSV MCP Server running on stdio')
}

main().catch(console.error)
```

## Wallet Implementation

Create a wallet wrapper that manages keys securely:

```typescript
// src/lib/wallet.ts
import {
  PrivateKey,
  P2PKH,
  Transaction,
  SatoshisPerKilobyte,
  Script,
  OP,
  Utils,
  type TransactionOutput
} from '@bsv/sdk'

interface UTXO {
  txid: string
  vout: number
  satoshis: number
  script: string
}

export class BSVWallet {
  private privateKey: PrivateKey
  private network: 'mainnet' | 'testnet'

  constructor(wif?: string, network: 'mainnet' | 'testnet' = 'testnet') {
    this.network = network

    if (wif) {
      this.privateKey = PrivateKey.fromWif(wif)
    } else {
      this.privateKey = PrivateKey.fromRandom()
    }
  }

  get address(): string {
    return this.privateKey.toPublicKey().toAddress()
  }

  get publicKey(): string {
    return this.privateKey.toPublicKey().toString()
  }

  async getBalance(): Promise<number> {
    const utxos = await this.getUtxos()
    return utxos.reduce((sum, utxo) => sum + utxo.satoshis, 0)
  }

  async getUtxos(): Promise<UTXO[]> {
    const baseUrl = this.network === 'mainnet'
      ? 'https://api.whatsonchain.com/v1/bsv/main'
      : 'https://api.whatsonchain.com/v1/bsv/test'

    const response = await fetch(
      `${baseUrl}/address/${this.address}/unspent`
    )

    if (!response.ok) {
      throw new Error(`Failed to fetch UTXOs: ${response.statusText}`)
    }

    const data = await response.json()

    return data.map((utxo: any) => ({
      txid: utxo.tx_hash,
      vout: utxo.tx_pos,
      satoshis: utxo.value,
      script: new P2PKH().lock(this.address).toHex()
    }))
  }

  async createTransaction(
    toAddress: string,
    satoshis: number,
    memo?: string
  ): Promise<{ tx: Transaction; fee: number }> {
    const utxos = await this.getUtxos()

    // Select UTXOs (simple: use all)
    let inputTotal = 0
    const tx = new Transaction()

    for (const utxo of utxos) {
      tx.addInput({
        sourceTXID: utxo.txid,
        sourceOutputIndex: utxo.vout,
        sourceTransaction: await this.fetchTransaction(utxo.txid),
        unlockingScriptTemplate: new P2PKH().unlock(this.privateKey)
      })
      inputTotal += utxo.satoshis
      if (inputTotal >= satoshis + 500) break // Rough fee estimate
    }

    if (inputTotal < satoshis) {
      throw new Error(`Insufficient funds: have ${inputTotal}, need ${satoshis}`)
    }

    // Add payment output
    tx.addOutput({
      lockingScript: new P2PKH().lock(toAddress),
      satoshis
    })

    // Add memo if provided
    if (memo) {
      const opReturnScript = new Script()
        .writeOpCode(OP.OP_FALSE)
        .writeOpCode(OP.OP_RETURN)
        .writeBin(Utils.toArray(memo, 'utf8'))
      tx.addOutput({
        lockingScript: opReturnScript,
        satoshis: 0
      })
    }

    // Add change output
    tx.addOutput({
      lockingScript: new P2PKH().lock(this.address),
      change: true
    })

    // Calculate fee
    await tx.fee(new SatoshisPerKilobyte(1))

    // Sign
    await tx.sign()

    return {
      tx,
      fee: tx.getFee()
    }
  }

  async broadcastTransaction(tx: Transaction): Promise<string> {
    const baseUrl = this.network === 'mainnet'
      ? 'https://api.whatsonchain.com/v1/bsv/main'
      : 'https://api.whatsonchain.com/v1/bsv/test'

    const response = await fetch(`${baseUrl}/tx/raw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txhex: tx.toHex() })
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Broadcast failed: ${error}`)
    }

    return tx.id('hex')
  }

  private async fetchTransaction(txid: string): Promise<Transaction> {
    const baseUrl = this.network === 'mainnet'
      ? 'https://api.whatsonchain.com/v1/bsv/main'
      : 'https://api.whatsonchain.com/v1/bsv/test'

    const response = await fetch(`${baseUrl}/tx/${txid}/hex`)
    const hex = await response.text()
    return Transaction.fromHex(hex)
  }

  signMessage(message: string): string {
    const msgHash = Hash.sha256(Buffer.from(message))
    const signature = this.privateKey.sign(msgHash)
    return signature.toDER('hex')
  }
}
```

## Implementing Wallet Tools

Now let's expose wallet operations as MCP tools:

```typescript
// src/tools/wallet.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { BSVWallet } from '../lib/wallet.js'

// Initialize wallet from environment
const wallet = new BSVWallet(
  process.env.BSV_WALLET_WIF,
  (process.env.BSV_NETWORK as 'mainnet' | 'testnet') || 'testnet'
)

export function registerWalletTools(server: McpServer) {
  // Get wallet balance
  server.tool(
    'get_balance',
    'Get the current wallet balance in satoshis',
    {}, // No parameters needed
    async () => {
      try {
        const balance = await wallet.getBalance()
        const bsv = balance / 100_000_000

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                satoshis: balance,
                bsv: bsv.toFixed(8),
                formatted: `${balance.toLocaleString()} satoshis (${bsv.toFixed(8)} BSV)`
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error getting balance: ${error instanceof Error ? error.message : 'Unknown error'}`
            }
          ],
          isError: true
        }
      }
    }
  )

  // Get wallet address
  server.tool(
    'get_address',
    'Get the wallet receiving address',
    {},
    async () => {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              address: wallet.address,
              network: process.env.BSV_NETWORK || 'testnet'
            }, null, 2)
          }
        ]
      }
    }
  )

  // List UTXOs
  server.tool(
    'list_utxos',
    'List all unspent transaction outputs (UTXOs) in the wallet',
    {},
    async () => {
      try {
        const utxos = await wallet.getUtxos()

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                count: utxos.length,
                total: utxos.reduce((sum, u) => sum + u.satoshis, 0),
                utxos: utxos.map(u => ({
                  txid: u.txid,
                  vout: u.vout,
                  satoshis: u.satoshis
                }))
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error listing UTXOs: ${error instanceof Error ? error.message : 'Unknown error'}`
            }
          ],
          isError: true
        }
      }
    }
  )

  // Create transaction (returns unsigned for confirmation)
  server.tool(
    'create_transaction',
    'Create a BSV transaction. Returns transaction details for confirmation before broadcasting.',
    {
      toAddress: z.string().describe('Destination BSV address'),
      satoshis: z.number().positive().describe('Amount to send in satoshis'),
      memo: z.string().optional().describe('Optional memo to include in OP_RETURN')
    },
    async ({ toAddress, satoshis, memo }) => {
      try {
        // Validate address format
        if (!isValidAddress(toAddress)) {
          return {
            content: [
              {
                type: 'text',
                text: 'Invalid BSV address format'
              }
            ],
            isError: true
          }
        }

        const balance = await wallet.getBalance()
        if (balance < satoshis + 500) {
          return {
            content: [
              {
                type: 'text',
                text: `Insufficient funds: have ${balance} satoshis, need at least ${satoshis + 500} (including fee)`
              }
            ],
            isError: true
          }
        }

        const { tx, fee } = await wallet.createTransaction(toAddress, satoshis, memo)

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                status: 'pending_confirmation',
                requiresConfirmation: true,
                summary: `Send ${satoshis.toLocaleString()} satoshis to ${toAddress}`,
                details: {
                  toAddress,
                  amount: satoshis,
                  fee,
                  memo: memo || null,
                  txid: tx.id('hex')
                },
                warning: 'This transaction has NOT been broadcast. Call confirm_transaction with the txid to broadcast.'
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error creating transaction: ${error instanceof Error ? error.message : 'Unknown error'}`
            }
          ],
          isError: true
        }
      }
    }
  )

  // Confirm and broadcast transaction
  server.tool(
    'confirm_transaction',
    'Broadcast a previously created transaction. IMPORTANT: This sends real funds.',
    {
      txid: z.string().describe('Transaction ID from create_transaction'),
      userConfirmed: z.boolean().describe('Set to true only if user explicitly confirmed')
    },
    async ({ txid, userConfirmed }) => {
      if (!userConfirmed) {
        return {
          content: [
            {
              type: 'text',
              text: 'Transaction not confirmed by user. Set userConfirmed to true only after explicit user approval.'
            }
          ],
          isError: true
        }
      }

      try {
        // In production, retrieve from pending transaction store
        // For simplicity, we'll recreate (should use transaction cache)
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                status: 'broadcast_pending',
                message: 'In production, this would broadcast the cached transaction.',
                txid
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error broadcasting: ${error instanceof Error ? error.message : 'Unknown error'}`
            }
          ],
          isError: true
        }
      }
    }
  )

  // Sign a message
  server.tool(
    'sign_message',
    'Sign a message with the wallet private key for authentication',
    {
      message: z.string().describe('Message to sign')
    },
    async ({ message }) => {
      try {
        const signature = wallet.signMessage(message)

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                message,
                signature,
                address: wallet.address,
                instructions: 'Verify with BSM (Bitcoin Signed Message) verification'
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error signing message: ${error instanceof Error ? error.message : 'Unknown error'}`
            }
          ],
          isError: true
        }
      }
    }
  )
}

function isValidAddress(address: string): boolean {
  // Basic validation - in production use proper address validation
  return /^[1mn][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address)
}
```

## Transaction Tools

Add tools for transaction analysis:

```typescript
// src/tools/transaction.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { Transaction } from '@bsv/sdk'

const NETWORK = process.env.BSV_NETWORK || 'testnet'
const API_BASE = NETWORK === 'mainnet'
  ? 'https://api.whatsonchain.com/v1/bsv/main'
  : 'https://api.whatsonchain.com/v1/bsv/test'

export function registerTransactionTools(server: McpServer) {
  // Lookup transaction
  server.tool(
    'lookup_transaction',
    'Get details about a transaction by its ID',
    {
      txid: z.string().describe('Transaction ID (64 character hex string)')
    },
    async ({ txid }) => {
      try {
        // Validate txid format
        if (!/^[a-fA-F0-9]{64}$/.test(txid)) {
          return {
            content: [{ type: 'text', text: 'Invalid transaction ID format' }],
            isError: true
          }
        }

        const response = await fetch(`${API_BASE}/tx/${txid}`)

        if (!response.ok) {
          return {
            content: [{ type: 'text', text: `Transaction not found: ${txid}` }],
            isError: true
          }
        }

        const tx = await response.json()

        // Calculate totals
        const inputTotal = tx.vin.reduce((sum: number, vin: any) =>
          sum + (vin.valueSat || 0), 0)
        const outputTotal = tx.vout.reduce((sum: number, vout: any) =>
          sum + Math.round((vout.value || 0) * 100_000_000), 0)

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                txid: tx.txid,
                confirmed: tx.confirmations > 0,
                confirmations: tx.confirmations,
                blockHeight: tx.blockheight,
                blockTime: tx.blocktime ? new Date(tx.blocktime * 1000).toISOString() : null,
                size: tx.size,
                fee: inputTotal - outputTotal,
                inputs: tx.vin.map((vin: any) => ({
                  txid: vin.txid,
                  vout: vin.vout,
                  address: vin.addr,
                  satoshis: vin.valueSat
                })),
                outputs: tx.vout.map((vout: any) => ({
                  index: vout.n,
                  address: vout.scriptPubKey?.addresses?.[0],
                  satoshis: Math.round((vout.value || 0) * 100_000_000),
                  type: vout.scriptPubKey?.type
                }))
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error looking up transaction: ${error instanceof Error ? error.message : 'Unknown error'}`
            }
          ],
          isError: true
        }
      }
    }
  )

  // Get address history
  server.tool(
    'get_address_history',
    'Get transaction history for a BSV address',
    {
      address: z.string().describe('BSV address to look up'),
      limit: z.number().optional().default(10).describe('Maximum transactions to return')
    },
    async ({ address, limit }) => {
      try {
        const response = await fetch(`${API_BASE}/address/${address}/history`)

        if (!response.ok) {
          return {
            content: [{ type: 'text', text: `Failed to get history for ${address}` }],
            isError: true
          }
        }

        const history = await response.json()
        const limited = history.slice(0, limit)

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                address,
                transactionCount: history.length,
                showing: limited.length,
                transactions: limited.map((tx: any) => ({
                  txid: tx.tx_hash,
                  height: tx.height
                }))
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error getting history: ${error instanceof Error ? error.message : 'Unknown error'}`
            }
          ],
          isError: true
        }
      }
    }
  )

  // Decode raw transaction
  server.tool(
    'decode_transaction',
    'Decode a raw transaction hex and explain its structure',
    {
      txHex: z.string().describe('Raw transaction in hexadecimal format')
    },
    async ({ txHex }) => {
      try {
        const tx = Transaction.fromHex(txHex)

        const inputs = tx.inputs.map((input, i) => ({
          index: i,
          sourceTxid: input.sourceTXID,
          sourceOutput: input.sourceOutputIndex,
          scriptLength: input.unlockingScript?.toHex().length || 0
        }))

        const outputs = tx.outputs.map((output, i) => ({
          index: i,
          satoshis: output.satoshis,
          scriptType: detectScriptType(output.lockingScript?.toHex() || ''),
          isOpReturn: output.lockingScript?.toHex().startsWith('6a')
        }))

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                txid: tx.id('hex'),
                version: tx.version,
                inputCount: inputs.length,
                outputCount: outputs.length,
                inputs,
                outputs,
                sizeBytes: txHex.length / 2
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error decoding transaction: ${error instanceof Error ? error.message : 'Unknown error'}`
            }
          ],
          isError: true
        }
      }
    }
  )

  // Estimate fee
  server.tool(
    'estimate_fee',
    'Estimate the fee for a transaction of given size',
    {
      inputCount: z.number().positive().describe('Number of inputs'),
      outputCount: z.number().positive().describe('Number of outputs'),
      includeOpReturn: z.boolean().optional().describe('Include OP_RETURN output'),
      opReturnSize: z.number().optional().describe('Size of OP_RETURN data in bytes')
    },
    async ({ inputCount, outputCount, includeOpReturn, opReturnSize }) => {
      // Rough size estimation
      // Input: ~148 bytes, Output: ~34 bytes, OP_RETURN: ~10 + data
      const baseSize = 10 // version + locktime
      const inputSize = inputCount * 148
      const outputSize = outputCount * 34
      const opReturnOutputSize = includeOpReturn ? 10 + (opReturnSize || 0) : 0

      const totalSize = baseSize + inputSize + outputSize + opReturnOutputSize

      // 1 sat/byte is standard, but calculate for different rates
      const fees = {
        low: Math.ceil(totalSize * 0.5),
        standard: totalSize,
        high: Math.ceil(totalSize * 2)
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              estimatedSize: totalSize,
              fees: {
                low: { satoshis: fees.low, description: '0.5 sat/byte' },
                standard: { satoshis: fees.standard, description: '1 sat/byte' },
                high: { satoshis: fees.high, description: '2 sat/byte' }
              },
              recommendation: 'Standard (1 sat/byte) is usually sufficient for BSV'
            }, null, 2)
          }
        ]
      }
    }
  )
}

function detectScriptType(scriptHex: string): string {
  if (scriptHex.startsWith('76a914') && scriptHex.endsWith('88ac')) {
    return 'P2PKH'
  }
  if (scriptHex.startsWith('a914') && scriptHex.endsWith('87')) {
    return 'P2SH'
  }
  if (scriptHex.startsWith('6a')) {
    return 'OP_RETURN'
  }
  return 'Unknown'
}
```

## Blockchain Resources

Expose blockchain data as MCP resources:

```typescript
// src/resources/blockchain.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'

const NETWORK = process.env.BSV_NETWORK || 'testnet'
const API_BASE = NETWORK === 'mainnet'
  ? 'https://api.whatsonchain.com/v1/bsv/main'
  : 'https://api.whatsonchain.com/v1/bsv/test'

export function registerBlockchainResources(server: McpServer) {
  // Network info resource
  server.resource(
    'bsv://network/info',
    'Current BSV network information',
    async () => {
      try {
        const response = await fetch(`${API_BASE}/chain/info`)
        const info = await response.json()

        return {
          contents: [
            {
              uri: 'bsv://network/info',
              mimeType: 'application/json',
              text: JSON.stringify({
                network: NETWORK,
                chain: info.chain,
                blocks: info.blocks,
                headers: info.headers,
                bestBlockHash: info.bestblockhash,
                difficulty: info.difficulty,
                medianTime: info.mediantime
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          contents: [
            {
              uri: 'bsv://network/info',
              mimeType: 'text/plain',
              text: `Error fetching network info: ${error instanceof Error ? error.message : 'Unknown'}`
            }
          ]
        }
      }
    }
  )

  // Exchange rate resource
  server.resource(
    'bsv://price/usd',
    'Current BSV price in USD',
    async () => {
      try {
        const response = await fetch(`${API_BASE}/exchangerate`)
        const data = await response.json()

        return {
          contents: [
            {
              uri: 'bsv://price/usd',
              mimeType: 'application/json',
              text: JSON.stringify({
                currency: 'USD',
                rate: data.rate,
                timestamp: new Date().toISOString(),
                source: 'WhatsOnChain'
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          contents: [
            {
              uri: 'bsv://price/usd',
              mimeType: 'text/plain',
              text: `Error fetching price: ${error instanceof Error ? error.message : 'Unknown'}`
            }
          ]
        }
      }
    }
  )

  // Mempool stats resource
  server.resource(
    'bsv://mempool/stats',
    'Current mempool statistics',
    async () => {
      try {
        const response = await fetch(`${API_BASE}/mempool/info`)
        const info = await response.json()

        return {
          contents: [
            {
              uri: 'bsv://mempool/stats',
              mimeType: 'application/json',
              text: JSON.stringify({
                size: info.size,
                bytes: info.bytes,
                usage: info.usage,
                maxMempool: info.maxmempool,
                mempoolMinFee: info.mempoolminfee
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          contents: [
            {
              uri: 'bsv://mempool/stats',
              mimeType: 'text/plain',
              text: `Error fetching mempool stats: ${error instanceof Error ? error.message : 'Unknown'}`
            }
          ]
        }
      }
    }
  )

  // Recent blocks resource
  server.resource(
    'bsv://blocks/recent',
    'List of recent blocks',
    async () => {
      try {
        // Get chain info first for current height
        const infoResponse = await fetch(`${API_BASE}/chain/info`)
        const info = await infoResponse.json()

        const currentHeight = info.blocks
        const blocks = []

        // Fetch last 10 blocks
        for (let i = 0; i < 10; i++) {
          const height = currentHeight - i
          const blockResponse = await fetch(`${API_BASE}/block/height/${height}`)
          const block = await blockResponse.json()

          blocks.push({
            height,
            hash: block.hash,
            time: block.time,
            txCount: block.nTx,
            size: block.size
          })
        }

        return {
          contents: [
            {
              uri: 'bsv://blocks/recent',
              mimeType: 'application/json',
              text: JSON.stringify({
                currentHeight,
                blocks
              }, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          contents: [
            {
              uri: 'bsv://blocks/recent',
              mimeType: 'text/plain',
              text: `Error fetching blocks: ${error instanceof Error ? error.message : 'Unknown'}`
            }
          ]
        }
      }
    }
  )
}
```

## Key Management Best Practices

Never hardcode private keys. Use secure methods:

```typescript
// src/lib/key-management.ts

interface KeyConfig {
  method: 'env' | 'file' | 'prompt'
  path?: string
}

export async function loadPrivateKey(config: KeyConfig): Promise<string> {
  switch (config.method) {
    case 'env':
      const wif = process.env.BSV_WALLET_WIF
      if (!wif) {
        throw new Error('BSV_WALLET_WIF environment variable not set')
      }
      return wif

    case 'file':
      if (!config.path) {
        throw new Error('File path required for file-based key loading')
      }
      const fs = await import('fs/promises')
      const content = await fs.readFile(config.path, 'utf-8')
      return content.trim()

    case 'prompt':
      // In production, integrate with secure key storage
      throw new Error('Prompt-based key loading not implemented')

    default:
      throw new Error(`Unknown key loading method: ${config.method}`)
  }
}

// Environment variable setup example
// Create a .env file (never commit this!)
// BSV_WALLET_WIF=your-private-key-wif
// BSV_NETWORK=testnet
```

## Claude Desktop Configuration

To use your MCP server with Claude Desktop, create a configuration file:

```json
// ~/Library/Application Support/Claude/claude_desktop_config.json (macOS)
// %APPDATA%/Claude/claude_desktop_config.json (Windows)
{
  "mcpServers": {
    "bsv-wallet": {
      "command": "bun",
      "args": ["run", "/absolute/path/to/bsv-mcp-server/src/index.ts"],
      "env": {
        "BSV_WALLET_WIF": "your-testnet-private-key-wif",
        "BSV_NETWORK": "testnet"
      }
    }
  }
}
```

Then restart Claude Desktop and you'll see the BSV tools available.

## Testing Your Server

Create a test script:

```typescript
// src/test.ts
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { spawn } from 'child_process'

async function testServer() {
  // Start the server as a subprocess
  const serverProcess = spawn('bun', ['run', 'src/index.ts'], {
    env: {
      ...process.env,
      BSV_NETWORK: 'testnet'
    }
  })

  const transport = new StdioClientTransport({
    command: 'bun',
    args: ['run', 'src/index.ts'],
    env: {
      BSV_NETWORK: 'testnet'
    }
  })

  const client = new Client({
    name: 'test-client',
    version: '1.0.0'
  })

  await client.connect(transport)

  // List available tools
  const tools = await client.listTools()
  console.log('Available tools:', tools.tools.map(t => t.name))

  // Test get_balance
  console.log('\nTesting get_balance...')
  const balanceResult = await client.callTool('get_balance', {})
  console.log('Balance:', balanceResult.content)

  // Test get_address
  console.log('\nTesting get_address...')
  const addressResult = await client.callTool('get_address', {})
  console.log('Address:', addressResult.content)

  // List resources
  const resources = await client.listResources()
  console.log('\nAvailable resources:', resources.resources.map(r => r.uri))

  // Read network info
  console.log('\nReading network info...')
  const networkInfo = await client.readResource('bsv://network/info')
  console.log('Network:', networkInfo.contents)

  await client.close()
  serverProcess.kill()
}

testServer().catch(console.error)
```

Run tests:

```bash
bun run src/test.ts
```

## Error Handling Patterns

Robust error handling for production:

```typescript
// src/lib/errors.ts
export class MCPError extends Error {
  constructor(
    message: string,
    public code: number,
    public data?: unknown
  ) {
    super(message)
    this.name = 'MCPError'
  }
}

export const ErrorCodes = {
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  INSUFFICIENT_FUNDS: -32000,
  INVALID_ADDRESS: -32001,
  NETWORK_ERROR: -32002,
  UNAUTHORIZED: -32003
} as const

export function handleToolError(error: unknown): {
  content: Array<{ type: 'text'; text: string }>
  isError: true
} {
  if (error instanceof MCPError) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            error: error.message,
            code: error.code,
            data: error.data
          })
        }
      ],
      isError: true
    }
  }

  if (error instanceof Error) {
    return {
      content: [{ type: 'text', text: `Error: ${error.message}` }],
      isError: true
    }
  }

  return {
    content: [{ type: 'text', text: 'Unknown error occurred' }],
    isError: true
  }
}
```

## Summary

You've learned how to:

- **Set up an MCP server** with the TypeScript SDK
- **Implement wallet tools** for balance, sending, and signing
- **Create transaction tools** for lookup and analysis
- **Expose blockchain resources** for AI consumption
- **Handle key management** securely
- **Configure Claude Desktop** to use your server
- **Test your MCP server** programmatically

The next lesson covers designing AI-friendly tools and handling more complex blockchain operations.

## Practice Exercises

### Exercise 1: Add Ordinals Tool
Add a tool that queries the 1Sat Ordinals API for NFT information by inscription ID.

### Exercise 2: Transaction History Resource
Create a dynamic resource `bsv://wallet/history` that returns the wallet's transaction history.

### Exercise 3: Multi-Wallet Support
Modify the server to support multiple wallets, with tools taking a `walletId` parameter.

### Exercise 4: Rate Limiting
Implement rate limiting to prevent abuse of the MCP server.

## Quiz Questions

1. What transport does Claude Desktop use for MCP communication?
   - a) HTTP
   - b) WebSocket
   - c) stdio (standard I/O)
   - d) gRPC

2. Why should `create_transaction` return a pending status instead of broadcasting immediately?
   - a) Performance optimization
   - b) To allow user confirmation before spending funds
   - c) MCP doesn't support immediate execution
   - d) To reduce API calls

3. What's the recommended way to handle private keys in an MCP server?
   - a) Hardcode in source code
   - b) Store in config.json
   - c) Environment variables or secure key storage
   - d) Pass as tool parameters

4. How do you expose read-only blockchain data in MCP?
   - a) Tools with no side effects
   - b) Resources with URI-based access
   - c) Prompts with data templates
   - d) All of the above

5. What JSON-RPC version does MCP use?
   - a) 1.0
   - b) 2.0
   - c) 3.0
   - d) Custom protocol

6. Which method validates parameters in MCP tools?
   - a) JSON Schema
   - b) Zod schemas
   - c) TypeScript types
   - d) Any of the above (MCP uses JSON Schema internally)

7. How should an MCP server handle network errors?
   - a) Throw unhandled exceptions
   - b) Return `isError: true` with descriptive message
   - c) Silently fail
   - d) Retry indefinitely

8. What's the purpose of the `env` field in Claude Desktop config?
   - a) Set Node.js environment
   - b) Pass secrets to MCP server securely
   - c) Configure MCP protocol version
   - d) Set logging level

9. How do you test an MCP server without Claude Desktop?
   - a) You can't - it requires Claude
   - b) Use the MCP SDK client to connect programmatically
   - c) Use curl to send HTTP requests
   - d) Use Postman

10. What should happen if a user asks to send more BSV than available?
    - a) Send whatever is available
    - b) Return an error before creating the transaction
    - c) Create a partial transaction
    - d) Silently fail

## Additional Resources

- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) - Official SDK
- [MCP Server Examples](https://github.com/modelcontextprotocol/servers) - Reference implementations
- [Zod Documentation](https://zod.dev/) - Schema validation
- [@bsv/sdk Documentation](https://www.npmjs.com/package/@bsv/sdk) - BSV SDK
- [WhatsOnChain API](https://whatsonchain.com/api) - Blockchain API reference
