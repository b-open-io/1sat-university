# Lesson 15.1: Bot Architecture and State Machines

## Introduction

Building robust bots requires solid architecture. Unlike simple request-response web apps, bots must manage:
- Stateful conversations across multiple messages
- Concurrent users with independent states
- Long-running operations (blockchain confirmations)
- Error recovery without losing user context
- Rate limits from both platforms and APIs

This lesson covers architectural patterns that make bots maintainable, testable, and scalable.

## Learning Objectives

After this lesson, you will:
- Design bot architectures using command routing and middleware
- Implement state machines for complex conversation flows
- Persist bot state across restarts and failures
- Handle concurrent users efficiently
- Structure code for testability and maintainability

## Bot Architecture Fundamentals

### Simple Command Router Pattern

The simplest bot architecture routes commands to handlers:

```typescript
import { Client, Events, Message } from 'discord.js'

interface CommandHandler {
  name: string
  description: string
  execute: (message: Message, args: string[]) => Promise<void>
}

class BotRouter {
  private commands = new Map<string, CommandHandler>()

  register(command: CommandHandler): void {
    this.commands.set(command.name, command)
  }

  async route(message: Message): Promise<void> {
    if (!message.content.startsWith('!')) return

    const args = message.content.slice(1).split(' ')
    const commandName = args.shift()?.toLowerCase()

    const command = this.commands.get(commandName)
    if (!command) {
      await message.reply('Unknown command')
      return
    }

    try {
      await command.execute(message, args)
    } catch (error) {
      console.error(`Error executing ${commandName}:`, error)
      await message.reply('Command failed. Please try again.')
    }
  }
}

// Usage
const router = new BotRouter()

router.register({
  name: 'ping',
  description: 'Check if bot is alive',
  execute: async (message) => {
    await message.reply('Pong!')
  }
})

router.register({
  name: 'balance',
  description: 'Check your BSV balance',
  execute: async (message, args) => {
    const userId = message.author.id
    const balance = await getUserBalance(userId)
    await message.reply(`Your balance: ${balance} BSV`)
  }
})

// Connect to Discord
const client = new Client({ intents: ['Guilds', 'GuildMessages', 'MessageContent'] })

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return
  await router.route(message)
})

client.login(process.env.DISCORD_TOKEN)
```

**Pros:**
- Simple to understand
- Easy to add new commands
- Centralized error handling

**Cons:**
- No state management
- Single-message interactions only
- Hard to test in isolation

### Middleware Pattern

Add cross-cutting concerns with middleware:

```typescript
type Middleware = (
  message: Message,
  next: () => Promise<void>
) => Promise<void>

class BotWithMiddleware {
  private middlewares: Middleware[] = []
  private commands = new Map<string, CommandHandler>()

  use(middleware: Middleware): void {
    this.middlewares.push(middleware)
  }

  register(command: CommandHandler): void {
    this.commands.set(command.name, command)
  }

  async handle(message: Message): Promise<void> {
    let index = 0

    const next = async (): Promise<void> => {
      if (index < this.middlewares.length) {
        const middleware = this.middlewares[index++]
        await middleware(message, next)
      } else {
        await this.executeCommand(message)
      }
    }

    await next()
  }

  private async executeCommand(message: Message): Promise<void> {
    // Command routing logic
    const args = message.content.slice(1).split(' ')
    const commandName = args.shift()?.toLowerCase()
    const command = this.commands.get(commandName)

    if (command) {
      await command.execute(message, args)
    }
  }
}

// Middleware examples
const loggingMiddleware: Middleware = async (message, next) => {
  console.log(`[${new Date().toISOString()}] ${message.author.tag}: ${message.content}`)
  await next()
}

const rateLimitMiddleware: Middleware = async (message, next) => {
  const userId = message.author.id
  const allowed = await checkRateLimit(userId)

  if (!allowed) {
    await message.reply('Rate limit exceeded. Please wait.')
    return
  }

  await next()
}

const authMiddleware: Middleware = async (message, next) => {
  const userId = message.author.id
  const user = await findUser(userId)

  if (!user) {
    await message.reply('Please register first with !register')
    return
  }

  await next()
}

// Setup
const bot = new BotWithMiddleware()
bot.use(loggingMiddleware)
bot.use(rateLimitMiddleware)
bot.use(authMiddleware)

bot.register({
  name: 'tip',
  description: 'Tip another user',
  execute: async (message, args) => {
    // Command logic
  }
})
```

## State Machine Architecture

For complex conversations, state machines are essential:

```typescript
import { PrivateKey } from '@bsv/sdk'

// State machine definition
type State = 'idle' | 'awaiting_amount' | 'awaiting_address' | 'confirming'

interface UserState {
  state: State
  data: {
    amount?: number
    address?: string
  }
}

class StateMachine {
  private states = new Map<string, UserState>()

  getState(userId: string): UserState {
    return this.states.get(userId) || { state: 'idle', data: {} }
  }

  setState(userId: string, state: UserState): void {
    this.states.set(userId, state)
  }

  reset(userId: string): void {
    this.states.set(userId, { state: 'idle', data: {} })
  }
}

// Send command with state machine
async function handleSendCommand(
  message: Message,
  args: string[],
  stateMachine: StateMachine
): Promise<void> {
  const userId = message.author.id
  const currentState = stateMachine.getState(userId)

  switch (currentState.state) {
    case 'idle':
      if (args.length === 0) {
        // Start conversation flow
        stateMachine.setState(userId, {
          state: 'awaiting_amount',
          data: {}
        })
        await message.reply('How much BSV do you want to send?')
      } else {
        // All args provided
        const amount = parseFloat(args[0])
        const address = args[1]
        await executeSend(userId, amount, address)
        await message.reply(`Sent ${amount} BSV to ${address}`)
      }
      break

    case 'awaiting_amount':
      const amount = parseFloat(message.content)
      if (isNaN(amount) || amount <= 0) {
        await message.reply('Invalid amount. Please enter a number.')
        return
      }

      stateMachine.setState(userId, {
        state: 'awaiting_address',
        data: { amount }
      })
      await message.reply('What address should I send to?')
      break

    case 'awaiting_address':
      const address = message.content.trim()

      // Validate address
      try {
        // Simple validation - in production, use proper address validation
        if (address.length < 26) throw new Error('Invalid address')

        stateMachine.setState(userId, {
          state: 'confirming',
          data: { ...currentState.data, address }
        })

        const { amount: confirmAmount } = currentState.data
        await message.reply(
          `Send ${confirmAmount} BSV to ${address}?\nReply 'yes' to confirm or 'no' to cancel.`
        )
      } catch (error) {
        await message.reply('Invalid address. Please try again.')
      }
      break

    case 'confirming':
      const response = message.content.toLowerCase()

      if (response === 'yes') {
        const { amount: sendAmount, address: sendAddress } = currentState.data

        try {
          const txid = await executeSend(userId, sendAmount!, sendAddress!)
          await message.reply(`✅ Sent ${sendAmount} BSV\nTxID: ${txid}`)
        } catch (error) {
          await message.reply(`❌ Transaction failed: ${error.message}`)
        }

        stateMachine.reset(userId)
      } else if (response === 'no') {
        stateMachine.reset(userId)
        await message.reply('Send cancelled.')
      } else {
        await message.reply("Please reply 'yes' or 'no'")
      }
      break
  }
}

async function executeSend(
  userId: string,
  amount: number,
  address: string
): Promise<string> {
  // Get user's private key from secure storage
  const userKey = await getUserPrivateKey(userId)
  const privateKey = PrivateKey.fromWif(userKey)

  // Build and broadcast transaction
  const satoshis = Math.floor(amount * 100_000_000)

  // Implementation details in later lessons
  return 'txid_placeholder'
}

async function getUserPrivateKey(userId: string): Promise<string> {
  // Retrieve from encrypted storage
  return 'L5EZT...'
}
```

### XState for Complex State Machines

For production bots, use a proper state machine library:

```typescript
import { createMachine, interpret } from 'xstate'

const withdrawalMachine = createMachine({
  id: 'withdrawal',
  initial: 'idle',
  context: {
    amount: 0,
    address: '',
    balance: 0
  },
  states: {
    idle: {
      on: {
        START_WITHDRAWAL: 'checkingBalance'
      }
    },
    checkingBalance: {
      invoke: {
        src: 'checkBalance',
        onDone: {
          target: 'awaitingAmount',
          actions: 'saveBalance'
        },
        onError: 'error'
      }
    },
    awaitingAmount: {
      on: {
        SUBMIT_AMOUNT: {
          target: 'validatingAmount',
          actions: 'saveAmount'
        },
        CANCEL: 'idle'
      }
    },
    validatingAmount: {
      always: [
        { target: 'awaitingAddress', cond: 'isValidAmount' },
        { target: 'awaitingAmount', actions: 'notifyInvalidAmount' }
      ]
    },
    awaitingAddress: {
      on: {
        SUBMIT_ADDRESS: {
          target: 'validatingAddress',
          actions: 'saveAddress'
        },
        CANCEL: 'idle'
      }
    },
    validatingAddress: {
      always: [
        { target: 'confirming', cond: 'isValidAddress' },
        { target: 'awaitingAddress', actions: 'notifyInvalidAddress' }
      ]
    },
    confirming: {
      on: {
        CONFIRM: 'processing',
        CANCEL: 'idle'
      }
    },
    processing: {
      invoke: {
        src: 'executeWithdrawal',
        onDone: {
          target: 'success',
          actions: 'notifySuccess'
        },
        onError: {
          target: 'error',
          actions: 'notifyError'
        }
      }
    },
    success: {
      type: 'final'
    },
    error: {
      on: {
        RETRY: 'idle'
      }
    }
  }
}, {
  guards: {
    isValidAmount: (context) => {
      return context.amount > 0 && context.amount <= context.balance
    },
    isValidAddress: (context) => {
      return context.address.length >= 26 // Simplified validation
    }
  },
  actions: {
    saveAmount: (context, event) => {
      context.amount = event.amount
    },
    saveAddress: (context, event) => {
      context.address = event.address
    },
    saveBalance: (context, event) => {
      context.balance = event.data.balance
    },
    notifyInvalidAmount: () => {
      console.log('Invalid amount')
    },
    notifyInvalidAddress: () => {
      console.log('Invalid address')
    },
    notifySuccess: (context, event) => {
      console.log(`Withdrawal successful: ${event.data.txid}`)
    },
    notifyError: (context, event) => {
      console.log(`Withdrawal failed: ${event.data.message}`)
    }
  },
  services: {
    checkBalance: async () => {
      // Fetch user balance
      return { balance: 1.5 }
    },
    executeWithdrawal: async (context) => {
      // Execute blockchain transaction
      return { txid: 'abc123...' }
    }
  }
})

// Usage
const service = interpret(withdrawalMachine)
  .onTransition((state) => {
    console.log('State:', state.value)
  })
  .start()

// Trigger events from Discord messages
service.send({ type: 'START_WITHDRAWAL' })
service.send({ type: 'SUBMIT_AMOUNT', amount: 0.5 })
service.send({ type: 'SUBMIT_ADDRESS', address: '1abc...' })
service.send({ type: 'CONFIRM' })
```

## Database Design for Bot State

Persist state across restarts:

```typescript
import Database from 'better-sqlite3'

interface BotUser {
  userId: string
  platform: 'discord' | 'telegram'
  bsvAddress: string
  encryptedKey: string
  createdAt: number
}

interface ConversationState {
  userId: string
  state: string
  data: string // JSON
  expiresAt: number
}

class BotDatabase {
  private db: Database.Database

  constructor(filename: string) {
    this.db = new Database(filename)
    this.init()
  }

  private init(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        user_id TEXT PRIMARY KEY,
        platform TEXT NOT NULL,
        bsv_address TEXT NOT NULL,
        encrypted_key TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS conversation_states (
        user_id TEXT PRIMARY KEY,
        state TEXT NOT NULL,
        data TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        txid TEXT NOT NULL,
        amount INTEGER NOT NULL,
        direction TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_user
        ON transactions(user_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_created
        ON transactions(created_at);
    `)
  }

  createUser(user: BotUser): void {
    const stmt = this.db.prepare(`
      INSERT INTO users (user_id, platform, bsv_address, encrypted_key, created_at)
      VALUES (?, ?, ?, ?, ?)
    `)
    stmt.run(
      user.userId,
      user.platform,
      user.bsvAddress,
      user.encryptedKey,
      user.createdAt
    )
  }

  getUser(userId: string): BotUser | undefined {
    const stmt = this.db.prepare(`
      SELECT user_id as userId, platform, bsv_address as bsvAddress,
             encrypted_key as encryptedKey, created_at as createdAt
      FROM users
      WHERE user_id = ?
    `)
    return stmt.get(userId) as BotUser | undefined
  }

  saveConversationState(userId: string, state: string, data: unknown): void {
    const expiresAt = Date.now() + 3600_000 // 1 hour
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO conversation_states (user_id, state, data, expires_at)
      VALUES (?, ?, ?, ?)
    `)
    stmt.run(userId, state, JSON.stringify(data), expiresAt)
  }

  getConversationState(userId: string): ConversationState | undefined {
    const stmt = this.db.prepare(`
      SELECT user_id as userId, state, data, expires_at as expiresAt
      FROM conversation_states
      WHERE user_id = ? AND expires_at > ?
    `)
    const result = stmt.get(userId, Date.now()) as ConversationState | undefined

    if (result) {
      return {
        ...result,
        data: JSON.parse(result.data as unknown as string)
      } as unknown as ConversationState
    }

    return undefined
  }

  clearConversationState(userId: string): void {
    const stmt = this.db.prepare(`
      DELETE FROM conversation_states WHERE user_id = ?
    `)
    stmt.run(userId)
  }

  // Clean up expired states periodically
  cleanupExpiredStates(): void {
    const stmt = this.db.prepare(`
      DELETE FROM conversation_states WHERE expires_at <= ?
    `)
    stmt.run(Date.now())
  }
}

// Usage
const db = new BotDatabase('bot.db')

// Cleanup task
setInterval(() => {
  db.cleanupExpiredStates()
}, 300_000) // Every 5 minutes
```

## Error Handling and Recovery

Robust error handling is critical:

```typescript
class ErrorHandler {
  async handleCommandError(
    error: Error,
    message: Message,
    commandName: string
  ): Promise<void> {
    console.error(`Error in ${commandName}:`, error)

    // User-friendly error messages
    if (error.message.includes('insufficient funds')) {
      await message.reply('Insufficient balance for this transaction.')
    } else if (error.message.includes('invalid address')) {
      await message.reply('Invalid BSV address provided.')
    } else if (error.message.includes('rate limit')) {
      await message.reply('Rate limit exceeded. Please wait before trying again.')
    } else {
      await message.reply('An error occurred. Please try again or contact support.')
    }

    // Log to monitoring service
    await this.logError({
      command: commandName,
      userId: message.author.id,
      error: error.message,
      stack: error.stack,
      timestamp: Date.now()
    })
  }

  private async logError(errorLog: unknown): Promise<void> {
    // Send to monitoring service (Sentry, DataDog, etc.)
    console.error('Error log:', errorLog)
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...')

  // Close database connections
  db.close()

  // Disconnect from Discord
  await client.destroy()

  // Close other resources
  process.exit(0)
})

process.on('unhandledRejection', (error: Error) => {
  console.error('Unhandled promise rejection:', error)
  // Log but don't crash
})
```

## Hands-On Exercise

Build a stateful deposit bot:

```typescript
// Exercise: Implement a deposit flow
// 1. User types !deposit
// 2. Bot generates unique address
// 3. Bot monitors address for payment
// 4. Bot credits user on confirmation
// 5. Handle timeout if no payment received

// Your implementation here
```

## Quiz

1. What is the main advantage of middleware in bot architecture?
   - a) Faster command execution
   - b) Reusable cross-cutting concerns
   - c) Better database performance
   - d) Smaller code size

2. When should you use a state machine?
   - a) For single-message commands
   - b) For multi-step conversations
   - c) For read-only operations
   - d) Never

3. How long should conversation state be persisted?
   - a) Forever
   - b) Until user logs out
   - c) With reasonable timeout (1 hour)
   - d) Only in memory

**Answers:** 1-b, 2-b, 3-c

## Summary

Solid bot architecture enables:
- **Maintainability**: Clear separation of concerns
- **Testability**: Isolated command handlers
- **Scalability**: Middleware for common operations
- **Reliability**: State persistence across restarts
- **User Experience**: Smooth multi-step flows

Next lesson covers Discord-specific implementation with BSV integration.
