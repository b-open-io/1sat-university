# Lesson 12.3: AI-Powered Blockchain Tools

## Building Tools AI Systems Can Use Effectively

Creating tools for AI consumption is different from building traditional APIs. LLMs need clear descriptions, structured outputs, and thoughtful error handling. In this lesson, we'll build production-quality tools that make blockchain operations accessible to AI assistants.

## Learning Objectives

After this lesson, you will:
- Design tool schemas that LLMs understand intuitively
- Build transaction analysis tools that explain blockchain data
- Create Ordinals and token management tools
- Implement robust validation for AI-generated inputs
- Handle errors in ways that help AI systems recover
- Build compound tools that perform multi-step operations

## Designing AI-Friendly Tools

### Principles of Good Tool Design

**1. Clear, Specific Names**
```typescript
// Bad: vague name
server.tool('process', ...)

// Good: specific action + target
server.tool('lookup_transaction', ...)
server.tool('create_inscription', ...)
server.tool('transfer_bsv20_token', ...)
```

**2. Descriptive Parameter Names**
```typescript
// Bad: abbreviated or unclear
{
  addr: z.string(),
  amt: z.number()
}

// Good: full words with context
{
  recipientAddress: z.string().describe('BSV address to receive the payment'),
  amountSatoshis: z.number().positive().describe('Amount to send in satoshis (1 BSV = 100,000,000 satoshis)')
}
```

**3. Rich Descriptions**
```typescript
server.tool(
  'send_bsv',
  // Description should explain what, when, and any important constraints
  `Send BSV to an address. Creates a transaction and returns it for confirmation.
   Use this when users want to send money, pay for something, or transfer funds.
   Requires user confirmation before broadcast. Cannot be undone once broadcast.`,
  schema,
  handler
)
```

**4. Structured Output**
```typescript
// Bad: just a string
return { content: [{ type: 'text', text: 'Transaction sent' }] }

// Good: structured data the AI can reference
return {
  content: [{
    type: 'text',
    text: JSON.stringify({
      status: 'success',
      txid: 'abc123...',
      amount: 50000,
      fee: 226,
      recipient: '1xyz...',
      explorerUrl: 'https://whatsonchain.com/tx/abc123...'
    }, null, 2)
  }]
}
```

## Transaction Analysis Tools

Build tools that explain transactions in human terms:

```typescript
// src/tools/analysis.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { Transaction } from '@bsv/sdk'

export function registerAnalysisTools(server: McpServer) {
  server.tool(
    'analyze_transaction',
    `Analyze a BSV transaction and provide a human-readable explanation.
     Returns structured data about inputs, outputs, fees, and detected protocols.
     Use this to help users understand what a transaction does.`,
    {
      txid: z.string().length(64).describe('Transaction ID (64 character hex)')
    },
    async ({ txid }) => {
      const tx = await fetchTransaction(txid)
      const analysis = analyzeTransaction(tx)

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            summary: analysis.summary,
            type: analysis.type,
            totalInput: analysis.totalInput,
            totalOutput: analysis.totalOutput,
            fee: analysis.fee,
            feeRate: `${(analysis.fee / analysis.size).toFixed(2)} sat/byte`,
            protocols: analysis.detectedProtocols,
            inputs: analysis.inputs.map(i => ({
              address: i.address,
              amount: `${i.satoshis.toLocaleString()} sats`
            })),
            outputs: analysis.outputs.map(o => ({
              address: o.address || o.type,
              amount: `${o.satoshis.toLocaleString()} sats`,
              purpose: o.purpose
            })),
            humanReadable: generateHumanDescription(analysis)
          }, null, 2)
        }]
      }
    }
  )

  server.tool(
    'explain_script',
    `Explain what a Bitcoin script does in plain English.
     Takes raw script hex and returns explanation of the script type and purpose.`,
    {
      scriptHex: z.string().describe('Script in hexadecimal format')
    },
    async ({ scriptHex }) => {
      const explanation = explainScript(scriptHex)

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            scriptType: explanation.type,
            purpose: explanation.purpose,
            details: explanation.details,
            humanReadable: explanation.summary
          }, null, 2)
        }]
      }
    }
  )

  server.tool(
    'compare_transactions',
    `Compare two transactions and highlight differences.
     Useful for understanding transaction variations or verifying recreated transactions.`,
    {
      txid1: z.string().length(64).describe('First transaction ID'),
      txid2: z.string().length(64).describe('Second transaction ID')
    },
    async ({ txid1, txid2 }) => {
      const tx1 = await fetchTransaction(txid1)
      const tx2 = await fetchTransaction(txid2)

      const comparison = compareTransactions(tx1, tx2)

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            summary: comparison.summary,
            identical: comparison.identical,
            differences: comparison.differences,
            tx1Stats: comparison.tx1Stats,
            tx2Stats: comparison.tx2Stats
          }, null, 2)
        }]
      }
    }
  )
}

interface TransactionAnalysis {
  summary: string
  type: 'payment' | 'data' | 'token' | 'ordinal' | 'contract' | 'unknown'
  totalInput: number
  totalOutput: number
  fee: number
  size: number
  detectedProtocols: string[]
  inputs: Array<{ address: string; satoshis: number }>
  outputs: Array<{ address?: string; type: string; satoshis: number; purpose: string }>
}

function analyzeTransaction(tx: any): TransactionAnalysis {
  const inputs = tx.vin.map((vin: any) => ({
    address: vin.addr || 'Unknown',
    satoshis: vin.valueSat || 0
  }))

  const totalInput = inputs.reduce((sum: number, i: any) => sum + i.satoshis, 0)

  const outputs = tx.vout.map((vout: any) => {
    const satoshis = Math.round((vout.value || 0) * 100_000_000)
    const scriptType = vout.scriptPubKey?.type || 'unknown'
    const address = vout.scriptPubKey?.addresses?.[0]

    let purpose = 'payment'
    if (scriptType === 'nulldata') {
      purpose = 'data'
    } else if (satoshis === 1) {
      purpose = 'possible ordinal'
    }

    return { address, type: scriptType, satoshis, purpose }
  })

  const totalOutput = outputs.reduce((sum: number, o: any) => sum + o.satoshis, 0)
  const fee = totalInput - totalOutput

  // Detect protocols
  const protocols: string[] = []
  const opReturnOutputs = outputs.filter((o: any) => o.type === 'nulldata')

  for (const opReturn of opReturnOutputs) {
    // Check for known protocol prefixes in the actual script data
    // This is simplified - real detection would parse the OP_RETURN data
    if (tx.vout.find((v: any) => v.scriptPubKey?.hex?.includes('313361744f'))) {
      protocols.push('Ordinals')
    }
    if (tx.vout.find((v: any) => v.scriptPubKey?.hex?.includes('3139694733'))) {
      protocols.push('BAP')
    }
    // Add more protocol detection as needed
  }

  // Determine transaction type
  let type: TransactionAnalysis['type'] = 'payment'
  if (opReturnOutputs.length > 0) type = 'data'
  if (protocols.includes('Ordinals')) type = 'ordinal'
  if (protocols.includes('BSV20') || protocols.includes('BSV21')) type = 'token'

  // Generate summary
  const senderCount = new Set(inputs.map((i: any) => i.address)).size
  const recipientCount = outputs.filter((o: any) => o.type !== 'nulldata').length

  let summary = `Transaction with ${inputs.length} input(s) and ${outputs.length} output(s). `
  summary += `Fee: ${fee.toLocaleString()} satoshis. `
  if (protocols.length > 0) {
    summary += `Detected protocols: ${protocols.join(', ')}.`
  }

  return {
    summary,
    type,
    totalInput,
    totalOutput,
    fee,
    size: tx.size || 0,
    detectedProtocols: protocols,
    inputs,
    outputs
  }
}

function generateHumanDescription(analysis: TransactionAnalysis): string {
  const lines: string[] = []

  lines.push(`This is a ${analysis.type} transaction.`)

  if (analysis.inputs.length === 1) {
    lines.push(`It spends from address ${analysis.inputs[0].address}.`)
  } else {
    lines.push(`It combines funds from ${analysis.inputs.length} different inputs.`)
  }

  const paymentOutputs = analysis.outputs.filter(o => o.purpose === 'payment')
  if (paymentOutputs.length === 1) {
    lines.push(`The payment goes to ${paymentOutputs[0].address} for ${paymentOutputs[0].satoshis.toLocaleString()} satoshis.`)
  } else if (paymentOutputs.length > 1) {
    lines.push(`It sends to ${paymentOutputs.length} recipients.`)
  }

  if (analysis.detectedProtocols.length > 0) {
    lines.push(`The transaction uses ${analysis.detectedProtocols.join(' and ')} protocol(s).`)
  }

  lines.push(`The miner fee was ${analysis.fee.toLocaleString()} satoshis.`)

  return lines.join(' ')
}

function explainScript(scriptHex: string): {
  type: string
  purpose: string
  details: string[]
  summary: string
} {
  // P2PKH detection
  if (scriptHex.startsWith('76a914') && scriptHex.endsWith('88ac')) {
    const pubKeyHash = scriptHex.slice(6, -4)
    return {
      type: 'P2PKH (Pay to Public Key Hash)',
      purpose: 'Standard payment to a Bitcoin address',
      details: [
        'OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG',
        `Public key hash: ${pubKeyHash}`
      ],
      summary: 'This is a standard payment script. To spend, the recipient must provide their public key and a valid signature.'
    }
  }

  // OP_RETURN detection
  if (scriptHex.startsWith('6a')) {
    const dataHex = scriptHex.slice(2)
    let dataPreview = ''
    try {
      // Try to decode as ASCII
      const bytes = Buffer.from(dataHex, 'hex')
      dataPreview = bytes.toString('utf8').replace(/[^\x20-\x7E]/g, '.')
    } catch {
      dataPreview = `${dataHex.slice(0, 40)}...`
    }

    return {
      type: 'OP_RETURN (Data Carrier)',
      purpose: 'Stores data on the blockchain',
      details: [
        'OP_RETURN <data>',
        `Data preview: ${dataPreview.slice(0, 100)}`
      ],
      summary: 'This output stores data on the blockchain. It cannot be spent and is used for protocols like Ordinals, BMAP, and tokens.'
    }
  }

  // P2SH detection
  if (scriptHex.startsWith('a914') && scriptHex.endsWith('87')) {
    return {
      type: 'P2SH (Pay to Script Hash)',
      purpose: 'Payment requiring a specific script to unlock',
      details: [
        'OP_HASH160 <scriptHash> OP_EQUAL',
        'The actual spending conditions are hidden until the output is spent'
      ],
      summary: 'This is a script hash payment. The spending conditions are only revealed when spent, allowing for complex contracts.'
    }
  }

  return {
    type: 'Unknown/Custom',
    purpose: 'Custom script or unknown pattern',
    details: [`Raw hex: ${scriptHex.slice(0, 100)}...`],
    summary: 'This script uses a non-standard pattern. It may be a custom contract or a newer protocol.'
  }
}
```

## Ordinals and NFT Tools

Tools for working with 1Sat Ordinals:

```typescript
// src/tools/ordinals.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'

const ORDINALS_API = 'https://ordinals.gorillapool.io/api'

export function registerOrdinalsTools(server: McpServer) {
  server.tool(
    'lookup_ordinal',
    `Look up an Ordinal inscription by its origin (outpoint).
     Returns metadata including content type, collection info, and current owner.`,
    {
      origin: z.string().describe('Inscription origin in format txid_vout (e.g., abc123...def_0)')
    },
    async ({ origin }) => {
      try {
        const response = await fetch(`${ORDINALS_API}/inscriptions/${origin}`)

        if (!response.ok) {
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                error: 'Inscription not found',
                origin,
                suggestion: 'Check the origin format is txid_vout'
              })
            }],
            isError: true
          }
        }

        const inscription = await response.json()

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              origin: inscription.origin,
              contentType: inscription.contentType,
              contentLength: inscription.contentLength,
              owner: inscription.owner,
              collection: inscription.collection ? {
                id: inscription.collection.id,
                name: inscription.collection.name,
                description: inscription.collection.description
              } : null,
              height: inscription.height,
              timestamp: inscription.timestamp,
              contentUrl: `${ORDINALS_API}/content/${origin}`,
              previewUrl: `${ORDINALS_API}/preview/${origin}`
            }, null, 2)
          }]
        }
      } catch (error) {
        return {
          content: [{
            type: 'text',
            text: `Error looking up inscription: ${error instanceof Error ? error.message : 'Unknown'}`
          }],
          isError: true
        }
      }
    }
  )

  server.tool(
    'search_ordinals',
    `Search for Ordinal inscriptions by various criteria.
     Can search by owner address, collection, or content type.`,
    {
      owner: z.string().optional().describe('Owner address to filter by'),
      collectionId: z.string().optional().describe('Collection ID to filter by'),
      contentType: z.string().optional().describe('Content type (e.g., image/png, text/plain)'),
      limit: z.number().optional().default(10).describe('Maximum results to return')
    },
    async ({ owner, collectionId, contentType, limit }) => {
      try {
        const params = new URLSearchParams()
        if (owner) params.set('owner', owner)
        if (collectionId) params.set('collectionId', collectionId)
        if (contentType) params.set('contentType', contentType)
        params.set('limit', limit.toString())

        const response = await fetch(`${ORDINALS_API}/inscriptions?${params}`)

        if (!response.ok) {
          throw new Error(`API error: ${response.statusText}`)
        }

        const inscriptions = await response.json()

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              count: inscriptions.length,
              filters: { owner, collectionId, contentType },
              inscriptions: inscriptions.map((i: any) => ({
                origin: i.origin,
                contentType: i.contentType,
                collection: i.collection?.name,
                owner: i.owner
              }))
            }, null, 2)
          }]
        }
      } catch (error) {
        return {
          content: [{
            type: 'text',
            text: `Error searching inscriptions: ${error instanceof Error ? error.message : 'Unknown'}`
          }],
          isError: true
        }
      }
    }
  )

  server.tool(
    'get_collection',
    `Get details about an Ordinals collection including floor price and item count.`,
    {
      collectionId: z.string().describe('Collection ID (outpoint of collection inscription)')
    },
    async ({ collectionId }) => {
      try {
        const response = await fetch(`${ORDINALS_API}/collections/${collectionId}`)

        if (!response.ok) {
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                error: 'Collection not found',
                collectionId
              })
            }],
            isError: true
          }
        }

        const collection = await response.json()

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              id: collection.id,
              name: collection.name,
              description: collection.description,
              image: collection.image,
              itemCount: collection.itemCount,
              owners: collection.owners,
              floorPrice: collection.floorPrice,
              totalVolume: collection.totalVolume,
              links: collection.links
            }, null, 2)
          }]
        }
      } catch (error) {
        return {
          content: [{
            type: 'text',
            text: `Error getting collection: ${error instanceof Error ? error.message : 'Unknown'}`
          }],
          isError: true
        }
      }
    }
  )

  server.tool(
    'estimate_inscription_cost',
    `Estimate the cost to create a new Ordinal inscription.
     Calculates based on content size and current fee rates.`,
    {
      contentSizeBytes: z.number().positive().describe('Size of content to inscribe in bytes'),
      contentType: z.string().describe('MIME type of content (e.g., image/png)')
    },
    async ({ contentSizeBytes, contentType }) => {
      // Base transaction overhead
      const baseTxSize = 200 // bytes for basic inscription tx structure
      // Inscription envelope overhead
      const envelopeOverhead = 50 + contentType.length

      const totalSize = baseTxSize + envelopeOverhead + contentSizeBytes

      // Fee rates
      const feeRates = {
        economy: 0.5,
        standard: 1,
        priority: 2
      }

      const costs = {
        economy: Math.ceil(totalSize * feeRates.economy),
        standard: Math.ceil(totalSize * feeRates.standard),
        priority: Math.ceil(totalSize * feeRates.priority)
      }

      // 1 satoshi for the inscription output itself
      const inscriptionOutput = 1

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            contentSize: contentSizeBytes,
            contentType,
            estimatedTxSize: totalSize,
            costs: {
              economy: {
                fee: costs.economy,
                total: costs.economy + inscriptionOutput,
                description: '0.5 sat/byte - slower confirmation'
              },
              standard: {
                fee: costs.standard,
                total: costs.standard + inscriptionOutput,
                description: '1 sat/byte - normal speed'
              },
              priority: {
                fee: costs.priority,
                total: costs.priority + inscriptionOutput,
                description: '2 sat/byte - faster confirmation'
              }
            },
            note: 'Actual cost may vary slightly based on exact inscription format'
          }, null, 2)
        }]
      }
    }
  )
}
```

## Token Management Tools

Tools for BSV20 and BSV21 tokens:

```typescript
// src/tools/tokens.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'

const ORDINALS_API = 'https://ordinals.gorillapool.io/api'

export function registerTokenTools(server: McpServer) {
  server.tool(
    'get_token_info',
    `Get information about a BSV20 or BSV21 token including supply and holders.`,
    {
      tokenId: z.string().describe('Token ID (ticker for BSV20 or origin for BSV21)')
    },
    async ({ tokenId }) => {
      try {
        // Try BSV20 first (tickers)
        let response = await fetch(`${ORDINALS_API}/bsv20/${tokenId}`)

        if (!response.ok) {
          // Try BSV21 (origins)
          response = await fetch(`${ORDINALS_API}/bsv21/${tokenId}`)
        }

        if (!response.ok) {
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                error: 'Token not found',
                tokenId,
                suggestion: 'Try the ticker symbol for BSV20 or full origin for BSV21'
              })
            }],
            isError: true
          }
        }

        const token = await response.json()

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              tokenId: token.id || token.tick,
              type: token.tick ? 'BSV20' : 'BSV21',
              name: token.name || token.tick,
              symbol: token.sym || token.tick,
              decimals: token.dec || 0,
              totalSupply: token.supply || token.amt,
              maxSupply: token.max,
              holders: token.holders,
              mintCount: token.mintCount,
              icon: token.icon
            }, null, 2)
          }]
        }
      } catch (error) {
        return {
          content: [{
            type: 'text',
            text: `Error getting token info: ${error instanceof Error ? error.message : 'Unknown'}`
          }],
          isError: true
        }
      }
    }
  )

  server.tool(
    'get_token_balance',
    `Get token balance for an address. Works with both BSV20 and BSV21 tokens.`,
    {
      address: z.string().describe('BSV address to check'),
      tokenId: z.string().describe('Token ID to check balance for')
    },
    async ({ address, tokenId }) => {
      try {
        const response = await fetch(
          `${ORDINALS_API}/address/${address}/tokens/${tokenId}`
        )

        if (!response.ok) {
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                address,
                tokenId,
                balance: '0',
                message: 'No tokens found or invalid token/address'
              })
            }]
          }
        }

        const balance = await response.json()

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              address,
              tokenId,
              balance: balance.confirmed,
              pending: balance.pending || 0,
              utxoCount: balance.utxos?.length || 0
            }, null, 2)
          }]
        }
      } catch (error) {
        return {
          content: [{
            type: 'text',
            text: `Error getting balance: ${error instanceof Error ? error.message : 'Unknown'}`
          }],
          isError: true
        }
      }
    }
  )

  server.tool(
    'list_tokens',
    `List popular or recently active tokens on BSV.`,
    {
      type: z.enum(['bsv20', 'bsv21', 'all']).optional().default('all')
        .describe('Token standard to filter by'),
      sortBy: z.enum(['holders', 'volume', 'recent']).optional().default('holders')
        .describe('Sort order'),
      limit: z.number().optional().default(20).describe('Maximum results')
    },
    async ({ type, sortBy, limit }) => {
      try {
        const params = new URLSearchParams()
        if (type !== 'all') params.set('type', type)
        params.set('sort', sortBy)
        params.set('limit', limit.toString())

        const response = await fetch(`${ORDINALS_API}/tokens?${params}`)
        const tokens = await response.json()

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              count: tokens.length,
              filters: { type, sortBy },
              tokens: tokens.map((t: any) => ({
                id: t.id || t.tick,
                type: t.tick ? 'BSV20' : 'BSV21',
                name: t.name || t.tick,
                holders: t.holders,
                supply: t.supply
              }))
            }, null, 2)
          }]
        }
      } catch (error) {
        return {
          content: [{
            type: 'text',
            text: `Error listing tokens: ${error instanceof Error ? error.message : 'Unknown'}`
          }],
          isError: true
        }
      }
    }
  )
}
```

## Input Validation Patterns

Robust validation helps AI systems correct mistakes:

```typescript
// src/lib/validation.ts
import { z } from 'zod'

// Reusable validation schemas with helpful error messages
export const schemas = {
  bsvAddress: z.string()
    .min(25, 'Address too short')
    .max(35, 'Address too long')
    .regex(/^[1mn][a-km-zA-HJ-NP-Z1-9]+$/, {
      message: 'Invalid BSV address format. Addresses start with 1 (mainnet) or m/n (testnet)'
    }),

  txid: z.string()
    .length(64, 'Transaction ID must be exactly 64 characters')
    .regex(/^[a-fA-F0-9]+$/, {
      message: 'Transaction ID must be hexadecimal (0-9, a-f)'
    }),

  satoshis: z.number()
    .int('Amount must be a whole number')
    .positive('Amount must be positive')
    .max(21_000_000 * 100_000_000, 'Amount exceeds total BSV supply'),

  wif: z.string()
    .regex(/^[5KL][1-9A-HJ-NP-Za-km-z]{50,51}$/, {
      message: 'Invalid WIF format'
    }),

  origin: z.string()
    .regex(/^[a-fA-F0-9]{64}_\d+$/, {
      message: 'Origin must be in format txid_vout (e.g., abc...def_0)'
    }),

  contentType: z.string()
    .regex(/^[a-z]+\/[a-z0-9\-\+\.]+$/i, {
      message: 'Invalid MIME type format (e.g., image/png, application/json)'
    })
}

// Validation helper that returns helpful errors
export function validateInput<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: string; suggestions: string[] } {
  const result = schema.safeParse(data)

  if (result.success) {
    return { success: true, data: result.data }
  }

  const errors = result.error.errors
  const primaryError = errors[0]

  // Generate helpful suggestions based on error type
  const suggestions: string[] = []

  if (primaryError.code === 'too_small') {
    suggestions.push(`Minimum length is ${(primaryError as any).minimum}`)
  }
  if (primaryError.code === 'too_big') {
    suggestions.push(`Maximum length is ${(primaryError as any).maximum}`)
  }
  if (primaryError.code === 'invalid_string') {
    suggestions.push('Check the format matches the expected pattern')
  }

  return {
    success: false,
    error: primaryError.message,
    suggestions
  }
}

// Use in tools
server.tool(
  'send_bsv',
  'Send BSV to an address',
  {
    toAddress: schemas.bsvAddress,
    satoshis: schemas.satoshis
  },
  async ({ toAddress, satoshis }) => {
    // Zod already validated, but we can add business logic validation
    const balance = await wallet.getBalance()

    if (satoshis > balance) {
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            error: 'Insufficient funds',
            requested: satoshis,
            available: balance,
            shortfall: satoshis - balance,
            suggestion: `Reduce amount to ${balance - 500} or less (leaving room for fee)`
          })
        }],
        isError: true
      }
    }

    // Continue with transaction...
  }
)
```

## Error Recovery Patterns

Help AI systems understand and recover from errors:

```typescript
// src/lib/error-handling.ts

interface RecoverableError {
  error: string
  code: string
  recoverable: boolean
  suggestions: string[]
  nextSteps: string[]
}

export function createRecoverableError(
  error: Error,
  context: Record<string, unknown>
): RecoverableError {
  // Map common errors to helpful responses
  const errorPatterns: Array<{
    pattern: RegExp
    handler: (match: RegExpMatchArray) => Partial<RecoverableError>
  }> = [
    {
      pattern: /insufficient funds/i,
      handler: () => ({
        code: 'INSUFFICIENT_FUNDS',
        recoverable: true,
        suggestions: [
          'Check current balance with get_balance tool',
          'Request a smaller amount',
          'Wait for pending transactions to confirm'
        ],
        nextSteps: [
          'Call get_balance to check available funds',
          'If amount is close, subtract fee (~500 sats) from total'
        ]
      })
    },
    {
      pattern: /invalid address/i,
      handler: () => ({
        code: 'INVALID_ADDRESS',
        recoverable: true,
        suggestions: [
          'Verify the address starts with 1 (mainnet) or m/n (testnet)',
          'Check for typos or missing characters',
          'Ensure it is 25-35 characters long'
        ],
        nextSteps: [
          'Ask user to confirm the address',
          'Verify network matches (mainnet vs testnet)'
        ]
      })
    },
    {
      pattern: /not found|404/i,
      handler: () => ({
        code: 'NOT_FOUND',
        recoverable: true,
        suggestions: [
          'Verify the identifier (txid, address, origin) is correct',
          'Check if using correct network (mainnet vs testnet)',
          'Item may not exist yet or may have been pruned'
        ],
        nextSteps: [
          'Try alternative lookup methods',
          'Confirm the identifier with the user'
        ]
      })
    },
    {
      pattern: /rate limit|429/i,
      handler: () => ({
        code: 'RATE_LIMITED',
        recoverable: true,
        suggestions: [
          'Wait a few seconds before retrying',
          'Reduce frequency of requests',
          'Batch multiple queries if possible'
        ],
        nextSteps: [
          'Wait 5-10 seconds',
          'Retry the same request'
        ]
      })
    },
    {
      pattern: /timeout|ETIMEDOUT/i,
      handler: () => ({
        code: 'TIMEOUT',
        recoverable: true,
        suggestions: [
          'Network may be slow',
          'Try again in a moment',
          'Check if service is available'
        ],
        nextSteps: [
          'Retry the request',
          'If persistent, try alternative API'
        ]
      })
    }
  ]

  // Find matching pattern
  for (const { pattern, handler } of errorPatterns) {
    const match = error.message.match(pattern)
    if (match) {
      const result = handler(match)
      return {
        error: error.message,
        code: result.code || 'UNKNOWN',
        recoverable: result.recoverable ?? false,
        suggestions: result.suggestions || [],
        nextSteps: result.nextSteps || []
      }
    }
  }

  // Default unrecognized error
  return {
    error: error.message,
    code: 'UNKNOWN_ERROR',
    recoverable: false,
    suggestions: [
      'This error was unexpected',
      'Check the input parameters',
      'Try again or contact support'
    ],
    nextSteps: []
  }
}

// Use in tool handlers
async function handleToolError(
  error: unknown,
  context: Record<string, unknown>
): Promise<{ content: Array<{ type: 'text'; text: string }>; isError: true }> {
  const recoverable = createRecoverableError(
    error instanceof Error ? error : new Error(String(error)),
    context
  )

  return {
    content: [{
      type: 'text',
      text: JSON.stringify({
        ...recoverable,
        context: Object.keys(context).length > 0 ? context : undefined
      }, null, 2)
    }],
    isError: true
  }
}
```

## Compound Tools

Tools that combine multiple operations:

```typescript
// src/tools/compound.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'

export function registerCompoundTools(server: McpServer) {
  server.tool(
    'get_wallet_summary',
    `Get a complete summary of wallet status including balance, recent transactions, and tokens.
     Combines multiple queries into one comprehensive result.`,
    {
      address: z.string().describe('BSV address to summarize')
    },
    async ({ address }) => {
      try {
        // Parallel fetches for efficiency
        const [balance, history, tokens] = await Promise.all([
          fetchBalance(address),
          fetchHistory(address, 5),
          fetchTokenBalances(address)
        ])

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              address,
              balance: {
                satoshis: balance,
                bsv: (balance / 100_000_000).toFixed(8)
              },
              recentTransactions: history.map((tx: any) => ({
                txid: tx.tx_hash,
                type: tx.value > 0 ? 'received' : 'sent',
                amount: Math.abs(tx.value),
                confirmed: tx.height > 0
              })),
              tokens: tokens.map((t: any) => ({
                name: t.name,
                balance: t.balance,
                type: t.type
              })),
              summary: generateWalletSummary(balance, history, tokens)
            }, null, 2)
          }]
        }
      } catch (error) {
        return {
          content: [{
            type: 'text',
            text: `Error getting wallet summary: ${error instanceof Error ? error.message : 'Unknown'}`
          }],
          isError: true
        }
      }
    }
  )

  server.tool(
    'prepare_batch_payment',
    `Prepare a batch payment to multiple recipients.
     Returns a summary and cost estimate before execution.`,
    {
      payments: z.array(z.object({
        address: z.string().describe('Recipient address'),
        satoshis: z.number().positive().describe('Amount in satoshis'),
        label: z.string().optional().describe('Optional label for this payment')
      })).min(1).max(100).describe('Array of payments to make')
    },
    async ({ payments }) => {
      // Calculate totals
      const totalAmount = payments.reduce((sum, p) => sum + p.satoshis, 0)
      const estimatedSize = 10 + (payments.length * 34) + 148 // simplified
      const estimatedFee = Math.ceil(estimatedSize * 1) // 1 sat/byte

      // Validate addresses
      const invalidAddresses = payments.filter(p => !isValidAddress(p.address))

      if (invalidAddresses.length > 0) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              error: 'Invalid addresses found',
              invalidAddresses: invalidAddresses.map(p => ({
                address: p.address,
                label: p.label
              })),
              suggestion: 'Correct the invalid addresses and try again'
            })
          }],
          isError: true
        }
      }

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            status: 'ready',
            paymentCount: payments.length,
            totalAmount,
            estimatedFee,
            totalCost: totalAmount + estimatedFee,
            payments: payments.map(p => ({
              ...p,
              percentage: ((p.satoshis / totalAmount) * 100).toFixed(1) + '%'
            })),
            warning: 'This is an estimate. Call confirm_batch_payment to execute.',
            humanReadable: `Batch payment of ${totalAmount.toLocaleString()} satoshis to ${payments.length} recipients. Estimated fee: ${estimatedFee} satoshis.`
          }, null, 2)
        }]
      }
    }
  )
}

function generateWalletSummary(
  balance: number,
  history: any[],
  tokens: any[]
): string {
  const lines: string[] = []

  if (balance === 0) {
    lines.push('This wallet has no BSV balance.')
  } else {
    lines.push(`Balance: ${(balance / 100_000_000).toFixed(8)} BSV (${balance.toLocaleString()} satoshis).`)
  }

  if (history.length === 0) {
    lines.push('No recent transaction history.')
  } else {
    const received = history.filter(tx => tx.value > 0).length
    const sent = history.filter(tx => tx.value < 0).length
    lines.push(`Recent activity: ${received} received, ${sent} sent.`)
  }

  if (tokens.length > 0) {
    lines.push(`Holds ${tokens.length} different token(s).`)
  }

  return lines.join(' ')
}
```

## Summary

Building effective AI tools requires:

- **Clear naming and descriptions** that guide LLM behavior
- **Structured outputs** the AI can parse and present
- **Robust validation** with helpful error messages
- **Recovery patterns** that suggest next steps
- **Compound tools** that reduce round-trips

The key insight: you're not just building APIs, you're building an interface between human intent and blockchain operations. The clearer that interface, the better the AI can serve users.

## Practice Exercises

### Exercise 1: Portfolio Analysis Tool
Build a tool that analyzes a wallet's complete holdings (BSV + tokens + Ordinals) and generates a portfolio summary.

### Exercise 2: Transaction Comparison
Create a tool that compares a user's transaction with a known good example and identifies differences.

### Exercise 3: Smart Fee Estimation
Build a tool that estimates optimal fees based on current mempool conditions.

### Exercise 4: Multi-Signature Helper
Create tools that help coordinate multi-signature transactions, tracking which parties have signed.

## Quiz Questions

1. Why should tool descriptions mention when to use the tool?
   - a) Documentation requirements
   - b) Helps LLMs choose the right tool for user requests
   - c) API versioning
   - d) Performance optimization

2. What makes error messages "recoverable" for AI systems?
   - a) They contain JSON
   - b) They include suggestions and next steps
   - c) They use specific error codes
   - d) They are short

3. Why return structured JSON instead of plain text from tools?
   - a) Smaller response size
   - b) AI can reference specific fields in its response
   - c) Required by MCP protocol
   - d) Faster parsing

4. What is the benefit of compound tools?
   - a) Reduced code complexity
   - b) Fewer round-trips and more context for AI
   - c) Better error handling
   - d) Lower API costs

5. How should validation errors be formatted for AI consumption?
   - a) Generic error messages
   - b) Stack traces
   - c) Specific issues with suggestions to fix
   - d) Error codes only

6. Why add `.describe()` to Zod schema fields?
   - a) TypeScript requirement
   - b) Provides context that helps AI fill in parameters
   - c) Required for JSON Schema generation
   - d) Documentation only

7. What should a tool return when user confirmation is needed?
   - a) Error response
   - b) Pending status with details for user review
   - c) Success with warning
   - d) Nothing until confirmed

8. Why parallelize fetches in compound tools?
   - a) Required by MCP
   - b) Reduces total response time
   - c) Reduces API calls
   - d) Better error handling

9. How should rate limit errors be handled?
   - a) Fail permanently
   - b) Return error with wait suggestion
   - c) Retry immediately
   - d) Switch to different tool

10. What makes a tool "AI-friendly"?
    - a) Uses latest APIs
    - b) Fast response times
    - c) Clear descriptions, typed params, structured outputs
    - d) Written in TypeScript

## Additional Resources

- [Zod Documentation](https://zod.dev/) - Schema validation
- [JSON Schema](https://json-schema.org/) - MCP parameter format
- [1Sat Ordinals API](https://ordinals.gorillapool.io/) - Ordinals and tokens
- [WhatsOnChain API](https://whatsonchain.com/api) - Blockchain data
- [MCP Tool Examples](https://github.com/modelcontextprotocol/servers) - Reference implementations
