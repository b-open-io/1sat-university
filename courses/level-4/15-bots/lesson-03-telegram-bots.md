# Lesson 15.3: Telegram Bot Development with BSV

## Introduction

Telegram is massively popular in crypto communities worldwide. Its bot API is developer-friendly and supports:
- Rich inline keyboards for interactive UIs
- QR code generation for payments
- Group management and moderation
- Channels for broadcasting updates
- Payment callbacks and webhooks

This lesson covers building production Telegram bots with BSV integration.

## Learning Objectives

After this lesson, you will:
- Build Telegram bots using Grammy framework
- Implement conversation flows with sessions
- Generate payment QR codes for deposits
- Create inline keyboards for interactive commands
- Deploy bots with webhooks or long polling
- Manage groups and handle admin commands

## Grammy Framework Setup

Grammy is a modern TypeScript-first Telegram bot framework:

```bash
bun add grammy @grammyjs/conversations @grammyjs/menu
bun add qrcode @bsv/sdk js-1sat-ord
bun add -d @types/qrcode
```

### Basic Bot

```typescript
import { Bot } from 'grammy'

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN!)

bot.command('start', async (ctx) => {
  await ctx.reply('Welcome to BSV Bot! Use /help to see available commands.')
})

bot.command('help', async (ctx) => {
  const helpText = `
Available Commands:
/balance - Check your BSV balance
/deposit - Get deposit address with QR code
/tip - Tip another user
/withdraw - Withdraw to external address
/history - View transaction history
  `
  await ctx.reply(helpText)
})

bot.on('message:text', async (ctx) => {
  console.log(`Message from ${ctx.from?.username}: ${ctx.message.text}`)
})

bot.start()
console.log('Bot started!')
```

## Session Management

Store user state across messages:

```typescript
import { Bot, Context, session, SessionFlavor } from 'grammy'

interface SessionData {
  step?: 'awaiting_amount' | 'awaiting_address' | 'confirming'
  withdrawAmount?: number
  withdrawAddress?: string
}

type MyContext = Context & SessionFlavor<SessionData>

const bot = new Bot<MyContext>(process.env.TELEGRAM_BOT_TOKEN!)

// Session middleware
bot.use(session({ initial: (): SessionData => ({}) }))

bot.command('withdraw', async (ctx) => {
  ctx.session.step = 'awaiting_amount'
  await ctx.reply('How much BSV do you want to withdraw?')
})

bot.on('message:text', async (ctx) => {
  const { step } = ctx.session

  switch (step) {
    case 'awaiting_amount':
      const amount = parseFloat(ctx.message.text)

      if (isNaN(amount) || amount <= 0) {
        await ctx.reply('Invalid amount. Please enter a number.')
        return
      }

      ctx.session.withdrawAmount = amount
      ctx.session.step = 'awaiting_address'
      await ctx.reply('What BSV address should I send to?')
      break

    case 'awaiting_address':
      const address = ctx.message.text.trim()

      // Validate address (simplified)
      if (address.length < 26) {
        await ctx.reply('Invalid address. Please try again.')
        return
      }

      ctx.session.withdrawAddress = address
      ctx.session.step = 'confirming'

      await ctx.reply(
        `Withdraw ${ctx.session.withdrawAmount} BSV to ${address}?\n\n` +
        `Reply 'yes' to confirm or 'no' to cancel.`
      )
      break

    case 'confirming':
      const response = ctx.message.text.toLowerCase()

      if (response === 'yes') {
        const { withdrawAmount, withdrawAddress } = ctx.session

        try {
          const txid = await executeWithdrawal(
            ctx.from!.id.toString(),
            withdrawAmount!,
            withdrawAddress!
          )

          await ctx.reply(
            `✅ Withdrawal successful!\n\nAmount: ${withdrawAmount} BSV\nTxID: \`${txid}\``,
            { parse_mode: 'Markdown' }
          )
        } catch (error) {
          await ctx.reply(`❌ Withdrawal failed: ${error.message}`)
        }

        // Reset session
        ctx.session = {}
      } else if (response === 'no') {
        await ctx.reply('Withdrawal cancelled.')
        ctx.session = {}
      } else {
        await ctx.reply("Please reply 'yes' or 'no'")
      }
      break
  }
})

async function executeWithdrawal(
  userId: string,
  amount: number,
  address: string
): Promise<string> {
  // Implementation from previous lesson
  return 'txid_placeholder'
}
```

## Conversations Plugin

For complex flows, use the conversations plugin:

```typescript
import { Bot, Context, session, SessionFlavor } from 'grammy'
import { conversations, createConversation, ConversationFlavor } from '@grammyjs/conversations'

type MyContext = Context & SessionFlavor<SessionData> & ConversationFlavor
type MyConversation = Conversation<MyContext>

const bot = new Bot<MyContext>(process.env.TELEGRAM_BOT_TOKEN!)

bot.use(session({ initial: () => ({}) }))
bot.use(conversations())

// Define conversation
async function withdrawConversation(conversation: MyConversation, ctx: MyContext) {
  await ctx.reply('How much BSV do you want to withdraw?')

  // Wait for amount
  const amountMsg = await conversation.wait()
  const amount = parseFloat(amountMsg.message?.text || '')

  if (isNaN(amount) || amount <= 0) {
    await ctx.reply('Invalid amount. Withdrawal cancelled.')
    return
  }

  // Check balance
  const balance = await getBalance(ctx.from!.id.toString())
  if (balance < amount) {
    await ctx.reply(`Insufficient balance. You have ${balance.toFixed(8)} BSV`)
    return
  }

  await ctx.reply('What BSV address should I send to?')

  // Wait for address
  const addressMsg = await conversation.wait()
  const address = addressMsg.message?.text?.trim() || ''

  if (address.length < 26) {
    await ctx.reply('Invalid address. Withdrawal cancelled.')
    return
  }

  // Confirm
  await ctx.reply(
    `Withdraw ${amount} BSV to ${address}?\n\nReply 'yes' to confirm.`
  )

  const confirmMsg = await conversation.wait()
  const confirmed = confirmMsg.message?.text?.toLowerCase() === 'yes'

  if (!confirmed) {
    await ctx.reply('Withdrawal cancelled.')
    return
  }

  // Execute
  try {
    const txid = await executeWithdrawal(ctx.from!.id.toString(), amount, address)
    await ctx.reply(
      `✅ Withdrawal successful!\n\nTxID: \`${txid}\``,
      { parse_mode: 'Markdown' }
    )
  } catch (error) {
    await ctx.reply(`❌ Withdrawal failed: ${error.message}`)
  }
}

// Register conversation
bot.use(createConversation(withdrawConversation))

// Trigger conversation
bot.command('withdraw', async (ctx) => {
  await ctx.conversation.enter('withdrawConversation')
})

async function getBalance(userId: string): Promise<number> {
  // Implementation
  return 1.5
}
```

## Inline Keyboards

Create rich interactive menus:

```typescript
import { InlineKeyboard } from 'grammy'

bot.command('wallet', async (ctx) => {
  const userId = ctx.from!.id.toString()
  const balance = await getBalance(userId)

  const keyboard = new InlineKeyboard()
    .text('💰 Deposit', 'action_deposit')
    .text('💸 Withdraw', 'action_withdraw').row()
    .text('📊 Balance', 'action_balance')
    .text('📜 History', 'action_history').row()
    .text('❌ Close', 'action_close')

  await ctx.reply(
    `BSV Wallet\n\nBalance: ${balance.toFixed(8)} BSV`,
    { reply_markup: keyboard }
  )
})

// Handle button callbacks
bot.on('callback_query:data', async (ctx) => {
  const action = ctx.callbackQuery.data

  switch (action) {
    case 'action_deposit':
      await handleDepositCallback(ctx)
      break

    case 'action_withdraw':
      await ctx.answerCallbackQuery()
      await ctx.conversation.enter('withdrawConversation')
      break

    case 'action_balance':
      await handleBalanceCallback(ctx)
      break

    case 'action_history':
      await handleHistoryCallback(ctx)
      break

    case 'action_close':
      await ctx.deleteMessage()
      await ctx.answerCallbackQuery()
      break
  }
})

async function handleDepositCallback(ctx: Context): Promise<void> {
  await ctx.answerCallbackQuery()

  const userId = ctx.from!.id.toString()
  const user = getOrCreateUser(userId)

  // Generate QR code
  const qrCode = await generateQRCode(user.bsvAddress)

  await ctx.replyWithPhoto(qrCode, {
    caption: `Deposit Address:\n\`${user.bsvAddress}\`\n\nScan QR code or copy address.`,
    parse_mode: 'Markdown'
  })
}

async function handleBalanceCallback(ctx: Context): Promise<void> {
  await ctx.answerCallbackQuery()

  const userId = ctx.from!.id.toString()
  const balance = await getBalance(userId)
  const usdValue = balance * 50 // Simplified price

  await ctx.editMessageText(
    `💰 Your Balance\n\n` +
    `BSV: ${balance.toFixed(8)}\n` +
    `USD: $${usdValue.toFixed(2)}`
  )
}

async function handleHistoryCallback(ctx: Context): Promise<void> {
  await ctx.answerCallbackQuery()

  const userId = ctx.from!.id.toString()
  const history = getTransactionHistory(userId, 5)

  let text = '📜 Recent Transactions\n\n'

  for (const tx of history) {
    const amount = tx.amount > 0 ? `+${tx.amount}` : tx.amount
    text += `${tx.type}: ${amount} BSV\n`
    text += `TxID: \`${tx.txid.substring(0, 16)}...\`\n\n`
  }

  await ctx.editMessageText(text, { parse_mode: 'Markdown' })
}

function getOrCreateUser(userId: string): { bsvAddress: string } {
  // Implementation
  return { bsvAddress: '1abc...' }
}

function getTransactionHistory(userId: string, limit: number): unknown[] {
  // Implementation
  return []
}
```

## QR Code Generation

Generate QR codes for deposits:

```typescript
import QRCode from 'qrcode'
import { InputFile } from 'grammy'

async function generateQRCode(address: string): Promise<InputFile> {
  // Generate QR code as buffer
  const qrBuffer = await QRCode.toBuffer(address, {
    errorCorrectionLevel: 'M',
    type: 'png',
    width: 400,
    margin: 2
  })

  return new InputFile(qrBuffer, 'qr-code.png')
}

bot.command('deposit', async (ctx) => {
  const userId = ctx.from!.id.toString()
  const user = getOrCreateUser(userId)

  const qrCode = await generateQRCode(user.bsvAddress)

  await ctx.replyWithPhoto(qrCode, {
    caption:
      `💰 Deposit BSV\n\n` +
      `Address: \`${user.bsvAddress}\`\n\n` +
      `Scan QR code or copy address above.\n` +
      `Deposits are credited after 1 confirmation.`,
    parse_mode: 'Markdown'
  })
})
```

## Tipping in Groups

Handle mentions and replies:

```typescript
bot.command('tip', async (ctx) => {
  const tipper = ctx.from!.id.toString()

  // Check if replying to someone
  if (!ctx.message?.reply_to_message) {
    await ctx.reply('Reply to a message with /tip <amount> to tip that user.')
    return
  }

  const recipient = ctx.message.reply_to_message.from!.id.toString()

  if (recipient === tipper) {
    await ctx.reply('You cannot tip yourself!')
    return
  }

  // Parse amount from command
  const args = ctx.message.text.split(' ')
  if (args.length < 2) {
    await ctx.reply('Usage: /tip <amount>')
    return
  }

  const amount = parseFloat(args[1])

  if (isNaN(amount) || amount <= 0) {
    await ctx.reply('Invalid amount.')
    return
  }

  // Check balance
  const balance = await getBalance(tipper)
  if (balance < amount) {
    await ctx.reply(`Insufficient balance. You have ${balance.toFixed(8)} BSV`)
    return
  }

  try {
    // Get recipient address
    const recipientUser = getOrCreateUser(recipient)

    // Execute tip
    const txid = await executeTip(tipper, recipientUser.bsvAddress, amount)

    // Reply with success
    const tipperUsername = ctx.from!.username || 'User'
    const recipientUsername = ctx.message.reply_to_message.from!.username || 'User'

    await ctx.reply(
      `💸 @${tipperUsername} tipped @${recipientUsername} ${amount.toFixed(8)} BSV\n\n` +
      `TxID: \`${txid}\``,
      { parse_mode: 'Markdown' }
    )
  } catch (error) {
    await ctx.reply('Tip failed. Please try again.')
  }
})

async function executeTip(
  fromUserId: string,
  toAddress: string,
  amount: number
): Promise<string> {
  // Implementation
  return 'txid_placeholder'
}
```

## Menu Plugin

Create persistent menus:

```typescript
import { Menu } from '@grammyjs/menu'

const walletMenu = new Menu<MyContext>('wallet-menu')
  .text('💰 Deposit', async (ctx) => {
    const userId = ctx.from!.id.toString()
    const user = getOrCreateUser(userId)
    const qrCode = await generateQRCode(user.bsvAddress)

    await ctx.replyWithPhoto(qrCode, {
      caption: `Deposit Address:\n\`${user.bsvAddress}\``,
      parse_mode: 'Markdown'
    })
  })
  .text('💸 Withdraw', async (ctx) => {
    await ctx.conversation.enter('withdrawConversation')
  }).row()
  .text('📊 Balance', async (ctx) => {
    const balance = await getBalance(ctx.from!.id.toString())
    await ctx.reply(`Your balance: ${balance.toFixed(8)} BSV`)
  })
  .text('📜 History', async (ctx) => {
    const history = getTransactionHistory(ctx.from!.id.toString(), 5)
    let text = 'Recent transactions:\n\n'

    for (const tx of history) {
      text += `${tx.type}: ${tx.amount} BSV\n`
    }

    await ctx.reply(text)
  }).row()
  .text('❌ Close', async (ctx) => {
    await ctx.deleteMessage()
  })

bot.use(walletMenu)

bot.command('wallet', async (ctx) => {
  await ctx.reply('Select an option:', { reply_markup: walletMenu })
})
```

## Group Management

Moderate groups with BSV requirements:

```typescript
// Require token holdings to join
bot.on('chat_member', async (ctx) => {
  const update = ctx.chatMember

  // Someone joined
  if (update.new_chat_member.status === 'member') {
    const userId = update.new_chat_member.user.id.toString()

    // Check if user holds required token
    const hasAccess = await checkTokenHoldings(userId, 'TOKEN_ID', 100)

    if (!hasAccess) {
      await ctx.banChatMember(update.new_chat_member.user.id)
      await ctx.reply(
        `${update.new_chat_member.user.username} was removed. ` +
        `You need 100 TOKENS to join this group.`
      )
    }
  }
})

async function checkTokenHoldings(
  userId: string,
  tokenId: string,
  requiredAmount: number
): Promise<boolean> {
  // Fetch user's token balance from 1Sat API
  const user = getOrCreateUser(userId)

  const response = await fetch(
    `https://ordinals.gorillapool.io/api/address/${user.bsvAddress}/balance`
  )

  if (!response.ok) return false

  const balances = await response.json()
  const tokenBalance = balances.find((b: { id: string }) => b.id === tokenId)

  return tokenBalance && tokenBalance.balance >= requiredAmount
}

// Anti-spam
const messageCount = new Map<string, number[]>()

bot.on('message', async (ctx) => {
  if (ctx.chat.type === 'private') return

  const userId = ctx.from!.id.toString()
  const now = Date.now()

  // Track messages
  if (!messageCount.has(userId)) {
    messageCount.set(userId, [])
  }

  const userMessages = messageCount.get(userId)!
  userMessages.push(now)

  // Keep only messages from last 10 seconds
  const recentMessages = userMessages.filter(time => now - time < 10_000)
  messageCount.set(userId, recentMessages)

  // Spam detection: more than 5 messages in 10 seconds
  if (recentMessages.length > 5) {
    await ctx.deleteMessage()
    await ctx.reply(`${ctx.from!.username} is sending messages too quickly.`)

    // Mute for 1 minute
    await ctx.restrictChatMember(ctx.from!.id, {
      until_date: Math.floor(Date.now() / 1000) + 60,
      permissions: { can_send_messages: false }
    })
  }
})
```

## Webhook Deployment

For production, use webhooks instead of long polling:

```typescript
import { webhookCallback } from 'grammy'
import { serve } from 'bun'

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN!)

// Set webhook
await bot.api.setWebhook(`https://yourdomain.com/webhook/${process.env.TELEGRAM_BOT_TOKEN}`)

// Create webhook handler
const handleUpdate = webhookCallback(bot, 'std/http')

// Serve webhook
serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url)

    if (url.pathname === `/webhook/${process.env.TELEGRAM_BOT_TOKEN}`) {
      return handleUpdate(req)
    }

    return new Response('Not found', { status: 404 })
  }
})

console.log('Webhook server running on port 3000')
```

## Hands-On Exercise

Build a Telegram bot with:
1. Wallet creation with QR codes
2. Balance checking
3. Tipping via reply
4. Group moderation
5. Transaction notifications

## Quiz

1. What's the advantage of webhooks over long polling?
   - a) Easier to set up
   - b) Lower latency and server costs
   - c) Works without HTTPS
   - d) No advantages

2. How do you identify who to tip in a group?
   - a) Username mention
   - b) Reply to their message
   - c) User ID in command
   - d) All of the above

3. What's the best way to store conversation state?
   - a) Global variables
   - b) Session middleware
   - c) User messages
   - d) Telegram API

**Answers:** 1-b, 2-b, 3-b

## Summary

Telegram bots provide powerful BSV integration:
- Grammy framework for type-safe development
- Conversations plugin for complex flows
- Inline keyboards for interactive UIs
- QR codes for easy deposits
- Group moderation with token gates
- Webhook deployment for production

Next lesson covers trading bots and market making strategies.
