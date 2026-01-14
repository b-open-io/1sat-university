# Lesson 12.4: LLM Integration Patterns

## Connecting AI Models to Blockchain Operations

Now that we've built MCP servers and AI-friendly tools, let's integrate them with Large Language Models. This lesson covers prompt engineering for BSV operations, function calling patterns, and the Vercel AI SDK for building production-ready AI applications.

## Learning Objectives

After this lesson, you will:
- Write effective prompts for blockchain operations
- Implement function calling with OpenAI and Anthropic APIs
- Use the Vercel AI SDK for streaming responses
- Manage context windows for blockchain state
- Implement safety patterns for financial operations
- Build a complete AI-powered wallet interface

## Prompt Engineering for BSV

### System Prompts

System prompts set the behavior and constraints for AI assistants:

```typescript
const BSV_SYSTEM_PROMPT = `You are a BSV (Bitcoin SV) wallet assistant. You help users manage their Bitcoin, send payments, and understand transactions.

## Capabilities
You can:
- Check wallet balance and transaction history
- Send BSV to addresses (with user confirmation)
- Explain transactions and blockchain concepts
- Look up Ordinals, tokens, and other BSV protocols
- Sign messages for authentication

## Important Rules
1. ALWAYS confirm with the user before sending any transaction
2. NEVER guess or assume transaction amounts - ask if unclear
3. ALWAYS show the full transaction details before broadcasting
4. Use testnet for any testing or demonstration
5. If a request seems unusual (large amount, unknown address), ask for verification

## Response Style
- Be concise but thorough
- Use satoshis for precision, show BSV equivalent for context
- Format large numbers with commas for readability
- Include transaction IDs as links when available

## Safety
- Never share or expose private keys
- Warn about potential scams or phishing
- Recommend caution for large transactions
- Suggest testnet for learning and experimentation`
```

### Task-Specific Prompts

Create focused prompts for specific operations:

```typescript
const TRANSACTION_ANALYSIS_PROMPT = `Analyze this BSV transaction and explain it clearly:

Transaction ID: {{txid}}
Data: {{transactionData}}

Please provide:
1. A one-sentence summary of what this transaction does
2. Who sent and received funds (addresses)
3. The amounts involved (in satoshis and BSV)
4. Any embedded data or protocols detected
5. The transaction fee paid
6. Any notable or unusual aspects

Use simple language. If technical details are relevant, explain them briefly.`

const PAYMENT_CONFIRMATION_PROMPT = `You are about to send a payment. Please confirm the following details:

Recipient: {{address}}
Amount: {{satoshis}} satoshis ({{bsv}} BSV)
Fee: {{fee}} satoshis
Total Cost: {{total}} satoshis

{{#if memo}}
Memo: {{memo}}
{{/if}}

Please respond with:
- "CONFIRM" to proceed with the transaction
- "CANCEL" to abort
- Or ask any questions about this transaction`
```

### Context Management

Handle blockchain state in the conversation:

```typescript
interface ConversationContext {
  walletAddress: string
  network: 'mainnet' | 'testnet'
  lastBalance?: number
  lastBalanceTime?: Date
  pendingTransactions: Array<{
    txid: string
    amount: number
    status: 'pending_confirmation' | 'broadcast' | 'confirmed'
  }>
  recentAddresses: Array<{
    address: string
    label?: string
    lastUsed: Date
  }>
}

function buildContextPrompt(ctx: ConversationContext): string {
  const lines: string[] = []

  lines.push(`## Current Session Context`)
  lines.push(`Network: ${ctx.network}`)
  lines.push(`Wallet Address: ${ctx.walletAddress}`)

  if (ctx.lastBalance !== undefined) {
    const age = ctx.lastBalanceTime
      ? Math.round((Date.now() - ctx.lastBalanceTime.getTime()) / 1000)
      : 'unknown'
    lines.push(`Last Known Balance: ${ctx.lastBalance.toLocaleString()} satoshis (${age}s ago)`)
  }

  if (ctx.pendingTransactions.length > 0) {
    lines.push(`\n## Pending Transactions`)
    for (const tx of ctx.pendingTransactions) {
      lines.push(`- ${tx.txid.slice(0, 8)}...: ${tx.amount} sats (${tx.status})`)
    }
  }

  if (ctx.recentAddresses.length > 0) {
    lines.push(`\n## Recently Used Addresses`)
    for (const addr of ctx.recentAddresses.slice(0, 5)) {
      const label = addr.label ? ` (${addr.label})` : ''
      lines.push(`- ${addr.address.slice(0, 8)}...${label}`)
    }
  }

  return lines.join('\n')
}
```

## Function Calling with OpenAI

### Tool Definitions

Define BSV tools in OpenAI's function calling format:

```typescript
import OpenAI from 'openai'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

const tools: OpenAI.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_balance',
      description: 'Get the current wallet balance in satoshis',
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'send_bsv',
      description: 'Create a transaction to send BSV. Returns transaction for confirmation.',
      parameters: {
        type: 'object',
        properties: {
          toAddress: {
            type: 'string',
            description: 'Recipient BSV address'
          },
          satoshis: {
            type: 'number',
            description: 'Amount to send in satoshis'
          },
          memo: {
            type: 'string',
            description: 'Optional memo to include in transaction'
          }
        },
        required: ['toAddress', 'satoshis']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'lookup_transaction',
      description: 'Get details about a transaction by ID',
      parameters: {
        type: 'object',
        properties: {
          txid: {
            type: 'string',
            description: 'Transaction ID (64 hex characters)'
          }
        },
        required: ['txid']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'lookup_ordinal',
      description: 'Look up an Ordinal inscription',
      parameters: {
        type: 'object',
        properties: {
          origin: {
            type: 'string',
            description: 'Inscription origin (txid_vout format)'
          }
        },
        required: ['origin']
      }
    }
  }
]
```

### Handling Tool Calls

Process tool calls and return results:

```typescript
interface Message {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: OpenAI.ChatCompletionMessageToolCall[]
  tool_call_id?: string
}

async function chat(userMessage: string, history: Message[]): Promise<string> {
  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: 'system', content: BSV_SYSTEM_PROMPT },
    ...history.map(m => ({
      role: m.role,
      content: m.content,
      tool_calls: m.tool_calls,
      tool_call_id: m.tool_call_id
    })),
    { role: 'user', content: userMessage }
  ]

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages,
    tools,
    tool_choice: 'auto'
  })

  const assistantMessage = response.choices[0].message

  // Handle tool calls
  if (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
    // Add assistant message with tool calls to history
    history.push({
      role: 'assistant',
      content: assistantMessage.content || '',
      tool_calls: assistantMessage.tool_calls
    })

    // Execute each tool call
    for (const toolCall of assistantMessage.tool_calls) {
      const result = await executeToolCall(
        toolCall.function.name,
        JSON.parse(toolCall.function.arguments)
      )

      // Add tool result to history
      history.push({
        role: 'tool',
        content: JSON.stringify(result),
        tool_call_id: toolCall.id
      })
    }

    // Continue conversation with tool results
    return chat('', history)
  }

  return assistantMessage.content || ''
}

async function executeToolCall(
  name: string,
  args: Record<string, unknown>
): Promise<unknown> {
  switch (name) {
    case 'get_balance':
      return await wallet.getBalance()

    case 'send_bsv':
      return await wallet.createTransaction(
        args.toAddress as string,
        args.satoshis as number,
        args.memo as string | undefined
      )

    case 'lookup_transaction':
      return await lookupTransaction(args.txid as string)

    case 'lookup_ordinal':
      return await lookupOrdinal(args.origin as string)

    default:
      throw new Error(`Unknown tool: ${name}`)
  }
}
```

## Anthropic Claude Integration

### Tool Use with Claude

Claude's tool use follows a similar pattern:

```typescript
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const claudeTools: Anthropic.Tool[] = [
  {
    name: 'get_balance',
    description: 'Get the current wallet balance in satoshis',
    input_schema: {
      type: 'object' as const,
      properties: {},
      required: []
    }
  },
  {
    name: 'send_bsv',
    description: 'Create a BSV transaction. Returns details for user confirmation before broadcast.',
    input_schema: {
      type: 'object' as const,
      properties: {
        toAddress: {
          type: 'string',
          description: 'Recipient BSV address'
        },
        satoshis: {
          type: 'number',
          description: 'Amount in satoshis'
        },
        memo: {
          type: 'string',
          description: 'Optional transaction memo'
        }
      },
      required: ['toAddress', 'satoshis']
    }
  }
]

async function chatWithClaude(
  userMessage: string,
  history: Anthropic.MessageParam[]
): Promise<string> {
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    system: BSV_SYSTEM_PROMPT,
    tools: claudeTools,
    messages: [
      ...history,
      { role: 'user', content: userMessage }
    ]
  })

  // Check for tool use
  const toolUseBlocks = response.content.filter(
    (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
  )

  if (toolUseBlocks.length > 0) {
    // Add assistant response to history
    history.push({
      role: 'assistant',
      content: response.content
    })

    // Execute tools and collect results
    const toolResults: Anthropic.ToolResultBlockParam[] = []

    for (const toolUse of toolUseBlocks) {
      const result = await executeToolCall(
        toolUse.name,
        toolUse.input as Record<string, unknown>
      )

      toolResults.push({
        type: 'tool_result',
        tool_use_id: toolUse.id,
        content: JSON.stringify(result)
      })
    }

    // Add tool results
    history.push({
      role: 'user',
      content: toolResults
    })

    // Continue conversation
    return chatWithClaude('', history)
  }

  // Extract text response
  const textBlock = response.content.find(
    (block): block is Anthropic.TextBlock => block.type === 'text'
  )

  return textBlock?.text || ''
}
```

## Vercel AI SDK Integration

The Vercel AI SDK provides a unified interface for multiple providers with streaming support:

### Server-Side Route

```typescript
// app/api/chat/route.ts
import { streamText, tool } from 'ai'
import { openai } from '@ai-sdk/openai'
import { z } from 'zod'

// Import your BSV wallet/tools
import { wallet, lookupTransaction, lookupOrdinal } from '@/lib/bsv'

const tools = {
  get_balance: tool({
    description: 'Get wallet balance in satoshis',
    parameters: z.object({}),
    execute: async () => {
      const balance = await wallet.getBalance()
      return {
        satoshis: balance,
        bsv: (balance / 100_000_000).toFixed(8)
      }
    }
  }),

  send_bsv: tool({
    description: 'Create a BSV transaction for user confirmation',
    parameters: z.object({
      toAddress: z.string().describe('Recipient BSV address'),
      satoshis: z.number().positive().describe('Amount in satoshis'),
      memo: z.string().optional().describe('Optional memo')
    }),
    execute: async ({ toAddress, satoshis, memo }) => {
      const { tx, fee } = await wallet.createTransaction(toAddress, satoshis, memo)
      return {
        status: 'pending_confirmation',
        txid: tx.id('hex'),
        amount: satoshis,
        fee,
        recipient: toAddress,
        memo,
        warning: 'User must confirm before broadcast'
      }
    }
  }),

  lookup_transaction: tool({
    description: 'Get transaction details by ID',
    parameters: z.object({
      txid: z.string().length(64).describe('Transaction ID')
    }),
    execute: async ({ txid }) => {
      return await lookupTransaction(txid)
    }
  }),

  lookup_ordinal: tool({
    description: 'Look up Ordinal inscription details',
    parameters: z.object({
      origin: z.string().describe('Inscription origin (txid_vout)')
    }),
    execute: async ({ origin }) => {
      return await lookupOrdinal(origin)
    }
  }),

  get_token_balance: tool({
    description: 'Get token balance for an address',
    parameters: z.object({
      address: z.string().describe('BSV address'),
      tokenId: z.string().describe('Token ID (ticker or origin)')
    }),
    execute: async ({ address, tokenId }) => {
      // Implement token balance lookup
      return { address, tokenId, balance: '0' }
    }
  })
}

export const runtime = 'edge'

export async function POST(req: Request) {
  const { messages } = await req.json()

  const result = await streamText({
    model: openai('gpt-4o'),
    system: BSV_SYSTEM_PROMPT,
    messages,
    tools,
    // Automatically run tools and include results
    maxSteps: 5
  })

  return result.toDataStreamResponse()
}
```

### Client-Side Component

```tsx
// app/wallet/page.tsx
'use client'

import { useChat } from 'ai/react'
import { useState } from 'react'

export default function WalletChat() {
  const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat({
    api: '/api/chat'
  })

  const [pendingTx, setPendingTx] = useState<any>(null)

  // Check for pending transactions in messages
  const lastMessage = messages[messages.length - 1]
  if (lastMessage?.role === 'assistant') {
    try {
      // Look for pending transaction in tool results
      const toolInvocations = lastMessage.toolInvocations
      if (toolInvocations) {
        for (const invocation of toolInvocations) {
          if (invocation.toolName === 'send_bsv' && invocation.result?.status === 'pending_confirmation') {
            if (!pendingTx || pendingTx.txid !== invocation.result.txid) {
              setPendingTx(invocation.result)
            }
          }
        }
      }
    } catch {}
  }

  const handleConfirmTransaction = async () => {
    if (!pendingTx) return

    // In production, call a confirm endpoint
    const response = await fetch('/api/confirm-transaction', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txid: pendingTx.txid })
    })

    if (response.ok) {
      setPendingTx(null)
      // Add confirmation message
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">BSV Wallet Assistant</h1>

      {/* Message List */}
      <div className="space-y-4 mb-4 h-96 overflow-y-auto">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-3 rounded-lg ${
              m.role === 'user'
                ? 'bg-blue-100 ml-12'
                : 'bg-gray-100 mr-12'
            }`}
          >
            <div className="font-semibold text-sm text-gray-600">
              {m.role === 'user' ? 'You' : 'Assistant'}
            </div>
            <div className="whitespace-pre-wrap">{m.content}</div>

            {/* Show tool invocations */}
            {m.toolInvocations?.map((tool, i) => (
              <div key={i} className="mt-2 text-sm bg-gray-200 p-2 rounded">
                <div className="font-mono">{tool.toolName}</div>
                {tool.result && (
                  <pre className="text-xs mt-1 overflow-x-auto">
                    {JSON.stringify(tool.result, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        ))}

        {isLoading && (
          <div className="text-gray-500">Thinking...</div>
        )}
      </div>

      {/* Pending Transaction Confirmation */}
      {pendingTx && (
        <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg mb-4">
          <h3 className="font-bold text-yellow-800">Confirm Transaction</h3>
          <div className="text-sm mt-2">
            <p>To: {pendingTx.recipient}</p>
            <p>Amount: {pendingTx.amount.toLocaleString()} sats</p>
            <p>Fee: {pendingTx.fee} sats</p>
            {pendingTx.memo && <p>Memo: {pendingTx.memo}</p>}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              onClick={handleConfirmTransaction}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
            >
              Confirm & Send
            </button>
            <button
              onClick={() => setPendingTx(null)}
              className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={input}
          onChange={handleInputChange}
          placeholder="Ask about your wallet, send BSV, or look up transactions..."
          className="flex-1 p-3 border rounded-lg"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          Send
        </button>
      </form>

      {/* Quick Actions */}
      <div className="mt-4 flex flex-wrap gap-2">
        <QuickAction onClick={() => handleInputChange({ target: { value: "What's my balance?" } } as any)}>
          Check Balance
        </QuickAction>
        <QuickAction onClick={() => handleInputChange({ target: { value: 'Show my recent transactions' } } as any)}>
          Recent Transactions
        </QuickAction>
        <QuickAction onClick={() => handleInputChange({ target: { value: 'Show my Ordinals' } } as any)}>
          My Ordinals
        </QuickAction>
      </div>
    </div>
  )
}

function QuickAction({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1 text-sm bg-gray-200 rounded-full hover:bg-gray-300"
    >
      {children}
    </button>
  )
}
```

## Safety Patterns

### Transaction Confirmation Flow

Never auto-execute financial operations:

```typescript
// lib/safety.ts

interface TransactionRequest {
  txid: string
  amount: number
  recipient: string
  createdAt: Date
  expiresAt: Date
  confirmed: boolean
}

// In-memory store (use Redis/DB in production)
const pendingTransactions = new Map<string, TransactionRequest>()

export function createPendingTransaction(
  txid: string,
  amount: number,
  recipient: string
): TransactionRequest {
  const request: TransactionRequest = {
    txid,
    amount,
    recipient,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 minute expiry
    confirmed: false
  }

  pendingTransactions.set(txid, request)
  return request
}

export function confirmTransaction(txid: string): TransactionRequest | null {
  const request = pendingTransactions.get(txid)

  if (!request) {
    return null
  }

  if (new Date() > request.expiresAt) {
    pendingTransactions.delete(txid)
    return null
  }

  request.confirmed = true
  return request
}

export function getPendingTransaction(txid: string): TransactionRequest | null {
  const request = pendingTransactions.get(txid)

  if (!request) return null
  if (new Date() > request.expiresAt) {
    pendingTransactions.delete(txid)
    return null
  }

  return request
}
```

### Spending Limits

Implement configurable limits:

```typescript
// lib/limits.ts

interface SpendingLimits {
  perTransaction: number    // Max per single transaction
  perHour: number          // Rolling hourly limit
  perDay: number           // Rolling daily limit
  requireConfirmation: number  // Amount above which confirmation is required
}

const DEFAULT_LIMITS: SpendingLimits = {
  perTransaction: 1_000_000,      // 0.01 BSV
  perHour: 5_000_000,             // 0.05 BSV
  perDay: 50_000_000,             // 0.5 BSV
  requireConfirmation: 100_000    // 0.001 BSV
}

interface SpendingRecord {
  amount: number
  timestamp: Date
}

const spendingHistory: SpendingRecord[] = []

export function checkSpendingLimit(
  amount: number,
  limits: SpendingLimits = DEFAULT_LIMITS
): { allowed: boolean; reason?: string; requiresConfirmation: boolean } {
  // Check per-transaction limit
  if (amount > limits.perTransaction) {
    return {
      allowed: false,
      reason: `Amount exceeds per-transaction limit of ${limits.perTransaction} satoshis`,
      requiresConfirmation: true
    }
  }

  // Calculate rolling totals
  const now = new Date()
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000)
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)

  const hourlyTotal = spendingHistory
    .filter(r => r.timestamp > hourAgo)
    .reduce((sum, r) => sum + r.amount, 0)

  const dailyTotal = spendingHistory
    .filter(r => r.timestamp > dayAgo)
    .reduce((sum, r) => sum + r.amount, 0)

  if (hourlyTotal + amount > limits.perHour) {
    return {
      allowed: false,
      reason: `Would exceed hourly limit of ${limits.perHour} satoshis`,
      requiresConfirmation: true
    }
  }

  if (dailyTotal + amount > limits.perDay) {
    return {
      allowed: false,
      reason: `Would exceed daily limit of ${limits.perDay} satoshis`,
      requiresConfirmation: true
    }
  }

  // Check if confirmation required
  const requiresConfirmation = amount >= limits.requireConfirmation

  return { allowed: true, requiresConfirmation }
}

export function recordSpending(amount: number): void {
  spendingHistory.push({
    amount,
    timestamp: new Date()
  })

  // Cleanup old records (keep 24h)
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const cutoff = spendingHistory.findIndex(r => r.timestamp > dayAgo)
  if (cutoff > 0) {
    spendingHistory.splice(0, cutoff)
  }
}
```

### Input Sanitization

Protect against prompt injection:

```typescript
// lib/sanitize.ts

export function sanitizeUserInput(input: string): string {
  // Remove potential prompt injection patterns
  const dangerous = [
    /ignore\s+(previous|above|all)\s+(instructions?|prompts?)/gi,
    /system\s*:/gi,
    /assistant\s*:/gi,
    /\bpretend\b.*\byou\s+are\b/gi,
    /<\/?(?:system|prompt|instruction)[^>]*>/gi
  ]

  let sanitized = input

  for (const pattern of dangerous) {
    sanitized = sanitized.replace(pattern, '[FILTERED]')
  }

  // Truncate extremely long inputs
  if (sanitized.length > 10000) {
    sanitized = sanitized.slice(0, 10000) + '... [truncated]'
  }

  return sanitized
}

export function validateAddress(address: string): {
  valid: boolean
  network: 'mainnet' | 'testnet' | 'unknown'
  warning?: string
} {
  // Basic validation
  if (!/^[1mn][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address)) {
    return { valid: false, network: 'unknown' }
  }

  // Detect network
  const network = address.startsWith('1') ? 'mainnet' : 'testnet'

  // Check for known problematic addresses (burn addresses, etc.)
  const burnAddresses = [
    '1111111111111111111114oLvT2',
    '1BitcoinEaterAddressDontSendf59kuE'
  ]

  if (burnAddresses.includes(address)) {
    return {
      valid: true,
      network,
      warning: 'This appears to be a burn address. Funds sent here cannot be recovered.'
    }
  }

  return { valid: true, network }
}
```

## Context Window Management

LLMs have limited context windows. Manage blockchain state efficiently:

```typescript
// lib/context.ts

interface ContextManager {
  addMessage(role: 'user' | 'assistant', content: string): void
  getMessages(): Array<{ role: string; content: string }>
  summarize(): Promise<string>
  getTokenEstimate(): number
}

export function createContextManager(maxTokens: number = 8000): ContextManager {
  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = []
  const TOKEN_ESTIMATE_RATIO = 4 // ~4 chars per token

  return {
    addMessage(role, content) {
      messages.push({ role, content })

      // If context is getting large, summarize older messages
      if (this.getTokenEstimate() > maxTokens * 0.8) {
        this.trimContext()
      }
    },

    getMessages() {
      return [...messages]
    },

    async summarize() {
      // Summarize conversation for context compression
      const conversationText = messages
        .map(m => `${m.role}: ${m.content}`)
        .join('\n')

      // In production, call LLM to summarize
      return `Conversation summary: ${messages.length} messages exchanged about wallet operations.`
    },

    getTokenEstimate() {
      const totalChars = messages.reduce((sum, m) => sum + m.content.length, 0)
      return Math.ceil(totalChars / TOKEN_ESTIMATE_RATIO)
    },

    trimContext() {
      // Keep system context and recent messages, summarize the rest
      if (messages.length > 10) {
        const toSummarize = messages.splice(0, messages.length - 5)
        // Add summary as first message
        messages.unshift({
          role: 'assistant',
          content: `[Previous conversation summary: ${toSummarize.length} messages about wallet operations]`
        })
      }
    }
  }
}
```

## Streaming Responses

Handle streaming for better UX:

```typescript
// lib/streaming.ts

export async function* streamResponse(
  response: AsyncIterable<string>
): AsyncGenerator<{ type: 'text' | 'tool_call' | 'tool_result'; data: any }> {
  let buffer = ''

  for await (const chunk of response) {
    buffer += chunk

    // Check for complete JSON objects (tool calls)
    const jsonMatch = buffer.match(/\{[^{}]*\}/)
    if (jsonMatch) {
      try {
        const data = JSON.parse(jsonMatch[0])
        if (data.tool_call) {
          yield { type: 'tool_call', data: data.tool_call }
          buffer = buffer.replace(jsonMatch[0], '')
        }
      } catch {
        // Not valid JSON yet, continue buffering
      }
    }

    // Yield text chunks
    if (buffer.length > 0 && !buffer.includes('{')) {
      yield { type: 'text', data: buffer }
      buffer = ''
    }
  }

  // Yield remaining buffer
  if (buffer.length > 0) {
    yield { type: 'text', data: buffer }
  }
}
```

## Summary

Effective LLM integration for BSV requires:

- **Clear system prompts** that define capabilities and constraints
- **Proper tool definitions** with detailed descriptions
- **Safety patterns** including confirmations and spending limits
- **Context management** to handle conversation state
- **Streaming** for responsive user interfaces

The Vercel AI SDK simplifies much of this, but understanding the underlying patterns helps you build more robust applications.

## Practice Exercises

### Exercise 1: Custom System Prompt
Write a system prompt for an AI that specifically helps with Ordinals trading and collection management.

### Exercise 2: Multi-Step Tool
Implement a tool that performs a complete "buy Ordinal" flow: check balance, verify listing, create transaction, and return for confirmation.

### Exercise 3: Rate Limiting
Add rate limiting to the chat endpoint to prevent abuse of the AI and blockchain APIs.

### Exercise 4: Conversation Memory
Implement persistent conversation storage so users can continue previous sessions.

## Quiz Questions

1. Why should financial tools return "pending_confirmation" instead of executing immediately?
   - a) API limitations
   - b) To give users control over their funds
   - c) Performance optimization
   - d) Required by OpenAI

2. What is the purpose of a system prompt?
   - a) Define API endpoints
   - b) Set the AI's behavior, capabilities, and constraints
   - c) Configure model parameters
   - d) Authenticate users

3. How does the Vercel AI SDK's `maxSteps` parameter work?
   - a) Limits response length
   - b) Controls how many tool calls the AI can make automatically
   - c) Sets timeout duration
   - d) Limits database queries

4. Why is prompt injection a concern for blockchain AI tools?
   - a) It could make the AI reveal private keys
   - b) It could bypass spending limits or confirmations
   - c) It could slow down responses
   - d) It could break JSON parsing

5. What's the benefit of streaming responses?
   - a) Reduced API costs
   - b) Better UX - users see responses as they're generated
   - c) Required by LLM providers
   - d) Better error handling

6. How should context be managed for long conversations?
   - a) Delete all previous messages
   - b) Summarize old messages to stay within token limits
   - c) Use larger models
   - d) Split into multiple API calls

7. What should happen if a transaction request exceeds spending limits?
   - a) Execute anyway
   - b) Return error with explanation and require manual override
   - c) Silently reduce amount
   - d) Ask user to increase limits

8. Why include transaction IDs in AI responses?
   - a) For logging
   - b) So users can verify and track transactions
   - c) Required by protocol
   - d) For caching

9. How do OpenAI and Anthropic tool calling differ?
   - a) Completely different formats
   - b) Similar concepts with different message structures
   - c) Only OpenAI supports tools
   - d) Only Anthropic supports tools

10. What's the purpose of the `tool_choice` parameter?
    - a) Select which model to use
    - b) Control whether/which tools the AI uses
    - c) Choose output format
    - d) Set response language

## Additional Resources

- [OpenAI Function Calling](https://platform.openai.com/docs/guides/function-calling) - Official guide
- [Anthropic Tool Use](https://docs.anthropic.com/en/docs/tool-use) - Claude tool documentation
- [Vercel AI SDK](https://sdk.vercel.ai/) - Full documentation
- [Prompt Engineering Guide](https://www.promptingguide.ai/) - Best practices
- [LLM Security](https://llmsecurity.net/) - Security considerations
