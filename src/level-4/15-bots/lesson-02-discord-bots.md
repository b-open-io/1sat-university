# Lesson 15.2: Discord Bot Development with BSV

## Introduction

Discord has become the hub for crypto communities. Building BSV-integrated Discord bots enables:
- Tipping community members
- Trading NFTs without leaving chat
- Gated access based on token holdings
- Automated reward distribution
- Interactive marketplace commands

This lesson covers Discord.js fundamentals and BSV payment integration.

## Learning Objectives

After this lesson, you will:
- Set up Discord bots with slash commands
- Integrate BSV wallet functionality
- Implement ordinals tipping system
- Create rich embeds and interactive buttons
- Manage user wallets securely
- Deploy bots to production

## Discord Bot Setup

### Creating a Bot Application

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click "New Application"
3. Navigate to "Bot" tab
4. Click "Add Bot"
5. Enable "Message Content Intent" under Privileged Gateway Intents
6. Copy bot token (keep secret!)

### Installation

```bash
bun add discord.js @bsv/sdk js-1sat-ord better-sqlite3
bun add -d @types/better-sqlite3
```

### Basic Bot Setup

```typescript
import { Client, GatewayIntentBits, Events } from 'discord.js'

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages
  ]
})

client.once(Events.ClientReady, (c) => {
  console.log(`Ready! Logged in as ${c.user.tag}`)
})

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return

  if (message.content === '!ping') {
    await message.reply('Pong!')
  }
})

client.login(process.env.DISCORD_TOKEN)
```

## Slash Commands

Modern Discord bots use slash commands:

```typescript
import {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  ChatInputCommandInteraction
} from 'discord.js'

// Define commands
const commands = [
  new SlashCommandBuilder()
    .setName('balance')
    .setDescription('Check your BSV balance'),

  new SlashCommandBuilder()
    .setName('tip')
    .setDescription('Tip BSV to another user')
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('User to tip')
        .setRequired(true)
    )
    .addNumberOption((option) =>
      option
        .setName('amount')
        .setDescription('Amount in BSV')
        .setRequired(true)
        .setMinValue(0.0001)
    ),

  new SlashCommandBuilder()
    .setName('withdraw')
    .setDescription('Withdraw BSV to external address')
    .addStringOption((option) =>
      option
        .setName('address')
        .setDescription('BSV address')
        .setRequired(true)
    )
    .addNumberOption((option) =>
      option
        .setName('amount')
        .setDescription('Amount in BSV')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('deposit')
    .setDescription('Get your deposit address')
].map((command) => command.toJSON())

// Register commands with Discord
async function registerCommands(clientId: string, token: string): Promise<void> {
  const rest = new REST({ version: '10' }).setToken(token)

  try {
    console.log('Registering slash commands...')

    await rest.put(
      Routes.applicationCommands(clientId),
      { body: commands }
    )

    console.log('Successfully registered slash commands!')
  } catch (error) {
    console.error('Error registering commands:', error)
  }
}

// Handle command interactions
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return

  const { commandName } = interaction

  try {
    switch (commandName) {
      case 'balance':
        await handleBalance(interaction)
        break
      case 'tip':
        await handleTip(interaction)
        break
      case 'withdraw':
        await handleWithdraw(interaction)
        break
      case 'deposit':
        await handleDeposit(interaction)
        break
    }
  } catch (error) {
    console.error(`Error handling ${commandName}:`, error)
    await interaction.reply({
      content: 'An error occurred. Please try again.',
      ephemeral: true
    })
  }
})
```

## BSV Wallet Integration

### User Wallet Management

```typescript
import { PrivateKey, P2PKH } from '@bsv/sdk'
import Database from 'better-sqlite3'
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'

interface DiscordUser {
  userId: string
  bsvAddress: string
  encryptedKey: string
  createdAt: number
}

class WalletManager {
  private db: Database.Database
  private encryptionKey: Buffer

  constructor(dbPath: string, encryptionSecret: string) {
    this.db = new Database(dbPath)
    // Derive encryption key from secret
    this.encryptionKey = Buffer.from(encryptionSecret, 'hex')
    this.init()
  }

  private init(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS discord_users (
        user_id TEXT PRIMARY KEY,
        bsv_address TEXT NOT NULL UNIQUE,
        encrypted_key TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        txid TEXT NOT NULL,
        amount INTEGER NOT NULL,
        type TEXT NOT NULL,
        memo TEXT,
        created_at INTEGER NOT NULL
      );
    `)
  }

  private encrypt(text: string): string {
    const iv = randomBytes(16)
    const cipher = createCipheriv('aes-256-cbc', this.encryptionKey, iv)
    let encrypted = cipher.update(text, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    return iv.toString('hex') + ':' + encrypted
  }

  private decrypt(text: string): string {
    const [ivHex, encryptedHex] = text.split(':')
    const iv = Buffer.from(ivHex, 'hex')
    const decipher = createDecipheriv('aes-256-cbc', this.encryptionKey, iv)
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8')
    decrypted += decipher.final('utf8')
    return decrypted
  }

  createWallet(userId: string): DiscordUser {
    // Generate new key
    const privateKey = PrivateKey.fromRandom()
    const address = privateKey.toPublicKey().toAddress()

    const user: DiscordUser = {
      userId,
      bsvAddress: address,
      encryptedKey: this.encrypt(privateKey.toWif()),
      createdAt: Date.now()
    }

    const stmt = this.db.prepare(`
      INSERT INTO discord_users (user_id, bsv_address, encrypted_key, created_at)
      VALUES (?, ?, ?, ?)
    `)
    stmt.run(user.userId, user.bsvAddress, user.encryptedKey, user.createdAt)

    return user
  }

  getUser(userId: string): DiscordUser | undefined {
    const stmt = this.db.prepare(`
      SELECT user_id as userId, bsv_address as bsvAddress,
             encrypted_key as encryptedKey, created_at as createdAt
      FROM discord_users
      WHERE user_id = ?
    `)
    return stmt.get(userId) as DiscordUser | undefined
  }

  getPrivateKey(userId: string): PrivateKey {
    const user = this.getUser(userId)
    if (!user) throw new Error('User not found')

    const wif = this.decrypt(user.encryptedKey)
    return PrivateKey.fromWif(wif)
  }

  async getBalance(userId: string): Promise<number> {
    const user = this.getUser(userId)
    if (!user) throw new Error('User not found')

    // Fetch UTXOs from API
    const response = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/address/${user.bsvAddress}/unspent`
    )

    if (!response.ok) {
      throw new Error('Failed to fetch balance')
    }

    const utxos = await response.json() as Array<{ value: number }>
    const satoshis = utxos.reduce((sum, utxo) => sum + utxo.value, 0)

    return satoshis / 100_000_000
  }

  logTransaction(
    userId: string,
    txid: string,
    amount: number,
    type: 'tip_in' | 'tip_out' | 'withdraw' | 'deposit',
    memo?: string
  ): void {
    const stmt = this.db.prepare(`
      INSERT INTO transactions (user_id, txid, amount, type, memo, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    stmt.run(userId, txid, amount, type, memo, Date.now())
  }

  getTransactionHistory(userId: string, limit = 10): unknown[] {
    const stmt = this.db.prepare(`
      SELECT txid, amount, type, memo, created_at as createdAt
      FROM transactions
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `)
    return stmt.all(userId, limit)
  }
}

const walletManager = new WalletManager('discord-bot.db', process.env.ENCRYPTION_KEY!)
```

### Command Handlers

```typescript
import { EmbedBuilder, ChatInputCommandInteraction } from 'discord.js'
import { Transaction, P2PKH } from '@bsv/sdk'

async function handleBalance(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true })

  const userId = interaction.user.id
  let user = walletManager.getUser(userId)

  if (!user) {
    user = walletManager.createWallet(userId)
  }

  const balance = await walletManager.getBalance(userId)

  const embed = new EmbedBuilder()
    .setColor(0x0099FF)
    .setTitle('Your BSV Wallet')
    .addFields(
      { name: 'Address', value: `\`${user.bsvAddress}\`` },
      { name: 'Balance', value: `${balance.toFixed(8)} BSV`, inline: true },
      { name: 'USD Value', value: `$${(balance * 50).toFixed(2)}`, inline: true }
    )
    .setTimestamp()

  await interaction.editReply({ embeds: [embed] })
}

async function handleDeposit(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true })

  const userId = interaction.user.id
  let user = walletManager.getUser(userId)

  if (!user) {
    user = walletManager.createWallet(userId)
  }

  const embed = new EmbedBuilder()
    .setColor(0x00FF00)
    .setTitle('Deposit BSV')
    .setDescription('Send BSV to this address:')
    .addFields({ name: 'Address', value: `\`${user.bsvAddress}\`` })
    .setFooter({ text: 'Deposits are credited after 1 confirmation' })
    .setTimestamp()

  await interaction.editReply({ embeds: [embed] })
}

async function handleTip(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply()

  const tipper = interaction.user.id
  const recipient = interaction.options.getUser('user', true)
  const amount = interaction.options.getNumber('amount', true)

  // Validation
  if (recipient.bot) {
    await interaction.editReply('Cannot tip bots!')
    return
  }

  if (recipient.id === tipper) {
    await interaction.editReply('Cannot tip yourself!')
    return
  }

  // Check balance
  const balance = await walletManager.getBalance(tipper)
  if (balance < amount) {
    await interaction.editReply(
      `Insufficient balance. You have ${balance.toFixed(8)} BSV`
    )
    return
  }

  // Get or create recipient wallet
  let recipientUser = walletManager.getUser(recipient.id)
  if (!recipientUser) {
    recipientUser = walletManager.createWallet(recipient.id)
  }

  try {
    // Execute tip transaction
    const txid = await executeTip(tipper, recipientUser.bsvAddress, amount)

    // Log transactions
    walletManager.logTransaction(
      tipper,
      txid,
      -amount,
      'tip_out',
      `Tip to ${recipient.username}`
    )
    walletManager.logTransaction(
      recipient.id,
      txid,
      amount,
      'tip_in',
      `Tip from ${interaction.user.username}`
    )

    // Success embed
    const embed = new EmbedBuilder()
      .setColor(0xFFD700)
      .setTitle('Tip Sent!')
      .setDescription(
        `${interaction.user.username} tipped ${recipient.username} ${amount.toFixed(8)} BSV`
      )
      .addFields({ name: 'Transaction', value: `\`${txid}\`` })
      .setTimestamp()

    await interaction.editReply({ embeds: [embed] })
  } catch (error) {
    console.error('Tip failed:', error)
    await interaction.editReply('Tip failed. Please try again.')
  }
}

async function executeTip(
  fromUserId: string,
  toAddress: string,
  amount: number
): Promise<string> {
  const privateKey = walletManager.getPrivateKey(fromUserId)
  const user = walletManager.getUser(fromUserId)!

  // Fetch UTXOs
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/address/${user.bsvAddress}/unspent`
  )
  const utxos = await response.json()

  // Build transaction
  const satoshis = Math.floor(amount * 100_000_000)
  const tx = new Transaction()

  // Add inputs
  for (const utxo of utxos) {
    tx.addInput({
      sourceTXID: utxo.tx_hash,
      sourceOutputIndex: utxo.tx_pos,
      unlockingScriptTemplate: new P2PKH().unlock(privateKey),
      sequence: 0xFFFFFFFF
    })
  }

  // Add output to recipient
  tx.addOutput({
    lockingScript: new P2PKH().lock(toAddress),
    satoshis
  })

  // Add change output
  const fee = Math.ceil(tx.toHex().length / 2)
  const totalInput = utxos.reduce((sum: number, u: { value: number }) => sum + u.value, 0)
  const change = totalInput - satoshis - fee

  if (change > 0) {
    tx.addOutput({
      lockingScript: new P2PKH().lock(user.bsvAddress),
      satoshis: change
    })
  }

  // Sign transaction
  await tx.sign()

  // Broadcast
  const broadcastResponse = await fetch(
    'https://api.whatsonchain.com/v1/bsv/main/tx/raw',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txhex: tx.toHex() })
    }
  )

  if (!broadcastResponse.ok) {
    throw new Error('Broadcast failed')
  }

  const result = await broadcastResponse.text()
  return result.replace(/"/g, '')
}

async function handleWithdraw(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ ephemeral: true })

  const userId = interaction.user.id
  const address = interaction.options.getString('address', true)
  const amount = interaction.options.getNumber('amount', true)

  // Validate balance
  const balance = await walletManager.getBalance(userId)
  if (balance < amount) {
    await interaction.editReply('Insufficient balance')
    return
  }

  try {
    const txid = await executeTip(userId, address, amount)

    walletManager.logTransaction(
      userId,
      txid,
      -amount,
      'withdraw',
      `Withdrawal to ${address}`
    )

    const embed = new EmbedBuilder()
      .setColor(0xFF6600)
      .setTitle('Withdrawal Successful')
      .addFields(
        { name: 'Amount', value: `${amount.toFixed(8)} BSV` },
        { name: 'Address', value: `\`${address}\`` },
        { name: 'Transaction', value: `\`${txid}\`` }
      )
      .setTimestamp()

    await interaction.editReply({ embeds: [embed] })
  } catch (error) {
    console.error('Withdrawal failed:', error)
    await interaction.editReply('Withdrawal failed. Please try again.')
  }
}
```

## Interactive Components

Add buttons for better UX:

```typescript
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js'

async function handleNFTListing(interaction: ChatInputCommandInteraction): Promise<void> {
  const listingId = interaction.options.getString('listing', true)

  // Fetch listing details
  const listing = await fetchNFTListing(listingId)

  const row = new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`buy_${listingId}`)
        .setLabel(`Buy for ${listing.price} BSV`)
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`details_${listingId}`)
        .setLabel('View Details')
        .setStyle(ButtonStyle.Primary)
    )

  const embed = new EmbedBuilder()
    .setColor(0x9B59B6)
    .setTitle(listing.name)
    .setDescription(listing.description)
    .setImage(listing.imageUrl)
    .addFields(
      { name: 'Price', value: `${listing.price} BSV`, inline: true },
      { name: 'Seller', value: listing.seller, inline: true }
    )

  await interaction.reply({
    embeds: [embed],
    components: [row]
  })
}

// Handle button clicks
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isButton()) return

  const [action, listingId] = interaction.customId.split('_')

  if (action === 'buy') {
    await interaction.deferReply({ ephemeral: true })

    try {
      const txid = await purchaseNFT(interaction.user.id, listingId)
      await interaction.editReply(`Purchase successful! TxID: ${txid}`)
    } catch (error) {
      await interaction.editReply('Purchase failed. Please try again.')
    }
  }
})

async function fetchNFTListing(listingId: string): Promise<unknown> {
  // Fetch from 1Sat Ordinals API
  return {
    name: 'Cool NFT',
    description: 'A rare ordinal',
    price: 0.01,
    imageUrl: 'https://example.com/nft.png',
    seller: 'user123'
  }
}

async function purchaseNFT(userId: string, listingId: string): Promise<string> {
  // Implement NFT purchase logic
  return 'txid_placeholder'
}
```

## Hands-On Exercise

Build a complete tip bot with:
1. Wallet creation on first use
2. Balance checking
3. Tipping between users
4. Deposit addresses
5. Transaction history

## Quiz

1. What intents are required for reading message content?
   - a) GuildMessages only
   - b) MessageContent only
   - c) Both GuildMessages and MessageContent
   - d) No intents needed

2. How should private keys be stored?
   - a) Plain text in database
   - b) Encrypted with AES-256
   - c) In Discord user data
   - d) In environment variables

3. What happens if a slash command handler throws an error?
   - a) Bot crashes
   - b) Discord retries automatically
   - c) User sees no response
   - d) Caught in try-catch and handled gracefully

**Answers:** 1-c, 2-b, 3-d

## Summary

Discord bots with BSV enable rich crypto experiences without leaving chat. Key takeaways:
- Use slash commands for modern Discord interactions
- Encrypt and securely store user private keys
- Provide clear feedback with embeds
- Handle errors gracefully
- Log all transactions for audit trails

Next lesson covers Telegram bot development with BSV integration.
