# Lesson 10.4: Token Transfers

## Understanding Token Transfers

Token transfers on BSV work fundamentally different from account-based systems. Instead of updating balances in a database, token transfers consume UTXOs (inputs) and create new UTXOs (outputs). This lesson explores the mechanics of moving tokens, handling change, splitting amounts, and verifying balances.

## Learning Objectives

After this lesson, you will:
- Master UTXO-based token transfer mechanics
- Implement multi-recipient distributions
- Handle token splitting and merging
- Verify balances and transaction validity
- Build error handling for transfers
- Optimize UTXO selection strategies

## Transfer Mechanics

### UTXO Model Review

Every token amount exists as a separate UTXO:

```
Your token balance: 1000 tokens

Represented as UTXOs:
- UTXO 1: 500 tokens (txid_a:0)
- UTXO 2: 300 tokens (txid_b:1)
- UTXO 3: 200 tokens (txid_c:0)

Total: 1000 tokens across 3 UTXOs
```

### Transfer Flow

```
Step 1: Select input UTXOs
  ├─ Choose UTXOs totaling ≥ transfer amount
  └─ Must have private key for these UTXOs

Step 2: Create output UTXOs
  ├─ Recipient gets requested amount
  └─ Sender gets change (if any)

Step 3: Sign and broadcast
  ├─ Sign with ordinal private key
  └─ Pay fees with payment UTXO
```

### Basic Transfer Example

```typescript
import { transferOrdTokens, TokenType } from 'js-1sat-ord'
import { fetchPayUtxos, fetchTokenUtxos } from 'js-1sat-ord'

const simpleTransfer = async (
  tokenId: string,
  recipientAddress: string,
  amount: number,
  senderOrdPk: PrivateKey,
  paymentPk: PrivateKey
) => {
  // 1. Get UTXOs
  const senderAddress = senderOrdPk.toAddress().toString()
  const paymentAddress = paymentPk.toAddress().toString()

  const paymentUtxos = await fetchPayUtxos(paymentAddress)
  const tokenUtxos = await fetchTokenUtxos(
    TokenType.BSV21,
    tokenId,
    senderAddress
  )

  // 2. Calculate total available
  const totalTokens = tokenUtxos.reduce(
    (sum, utxo) => sum + (utxo.amt || 0),
    0
  )

  if (totalTokens < amount) {
    throw new Error(
      `Insufficient balance: have ${totalTokens}, need ${amount}`
    )
  }

  // 3. Transfer
  const { tx } = await transferOrdTokens({
    protocol: TokenType.BSV21,
    tokenID: tokenId,
    decimals: 0, // Use the token deployment's actual decimals
    utxos: [paymentUtxos[0]],  // For fees
    inputTokens: tokenUtxos,    // Token inputs
    distributions: [{
      address: recipientAddress,
      tokens: amount
    }],
    paymentPk,
    ordPk: senderOrdPk
  })

  // 4. Broadcast
  const result = await tx.broadcast(oneSatBroadcaster())

  console.log(`Transferred ${amount} tokens to ${recipientAddress}`)
  console.log('TXID:', result.txid)

  return result
}
```

### What Happens Behind the Scenes

```typescript
// Input: You have 1000 tokens, send 600
Input UTXOs:
  - UTXO 1: 500 tokens
  - UTXO 2: 300 tokens
  - UTXO 3: 200 tokens
  Total: 1000 tokens

Output UTXOs:
  - UTXO A → Recipient: 600 tokens
  - UTXO B → You (change): 400 tokens

// The transfer creates a new transaction:
TX:
  Inputs:
    - Token UTXO 1 (500)
    - Token UTXO 2 (300)
    - Token UTXO 3 (200)
    - Payment UTXO (for fees)
  Outputs:
    - Token output to recipient (600)
    - Token change to sender (400)
    - BSV change (if any)
```

## Multi-Recipient Distributions

### Sending to Multiple Addresses

```typescript
const multiRecipientTransfer = async (
  tokenId: string,
  distributions: Array<{ address: string; tokens: number }>,
  senderOrdPk: PrivateKey,
  paymentPk: PrivateKey
) => {
  const senderAddress = senderOrdPk.toAddress().toString()
  const paymentAddress = paymentPk.toAddress().toString()

  // Calculate total needed
  const totalNeeded = distributions.reduce(
    (sum, dist) => sum + dist.tokens,
    0
  )

  // Get UTXOs
  const paymentUtxos = await fetchPayUtxos(paymentAddress)
  const tokenUtxos = await fetchTokenUtxos(
    TokenType.BSV21,
    tokenId,
    senderAddress
  )

  // Verify balance
  const totalAvailable = tokenUtxos.reduce(
    (sum, utxo) => sum + (utxo.amt || 0),
    0
  )

  if (totalAvailable < totalNeeded) {
    throw new Error(
      `Insufficient balance: have ${totalAvailable}, need ${totalNeeded}`
    )
  }

  // Transfer to all recipients
  const { tx } = await transferOrdTokens({
    protocol: TokenType.BSV21,
    tokenID: tokenId,
    decimals: 0,
    utxos: [paymentUtxos[0]],
    inputTokens: tokenUtxos,
    distributions,  // Array of recipients
    paymentPk,
    ordPk: senderOrdPk
  })

  const result = await tx.broadcast(oneSatBroadcaster())

  console.log(`Sent tokens to ${distributions.length} recipients`)
  console.log('TXID:', result.txid)

  return result
}

// Usage
await multiRecipientTransfer(
  tokenId,
  [
    { address: 'recipient1-address', tokens: 100 },
    { address: 'recipient2-address', tokens: 200 },
    { address: 'recipient3-address', tokens: 300 }
  ],
  senderKey,
  paymentKey
)
```

### Airdrop Implementation

```typescript
interface AirdropRecipient {
  address: string
  amount: number
}

const executeAirdrop = async (
  tokenId: string,
  recipients: AirdropRecipient[],
  senderOrdPk: PrivateKey,
  paymentPk: PrivateKey,
  batchSize = 50  // Max recipients per transaction
) => {
  const results = []

  // Split into batches (transaction size limits)
  for (let i = 0; i < recipients.length; i += batchSize) {
    const batch = recipients.slice(i, i + batchSize)

    console.log(
      `Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(recipients.length / batchSize)}`
    )

    try {
      const result = await multiRecipientTransfer(
        tokenId,
        batch,
        senderOrdPk,
        paymentPk
      )

      results.push({
        batch: Math.floor(i / batchSize) + 1,
        recipients: batch.length,
        txid: result.txid,
        success: true
      })

      // Wait between batches
      if (i + batchSize < recipients.length) {
        console.log('Waiting 10 seconds before next batch...')
        await new Promise(resolve => setTimeout(resolve, 10000))
      }
    } catch (error) {
      console.error(`Batch failed:`, error)
      results.push({
        batch: Math.floor(i / batchSize) + 1,
        recipients: batch.length,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  const successful = results.filter(r => r.success).length
  console.log(`\nAirdrop complete: ${successful}/${results.length} batches successful`)

  return results
}

// Usage: Airdrop to 500 addresses
const airdropList: AirdropRecipient[] = [
  { address: 'address1', amount: 10 },
  { address: 'address2', amount: 10 },
  // ... 498 more recipients
]

await executeAirdrop(tokenId, airdropList, senderKey, paymentKey)
```

## Token Splitting and Merging

### Why Split Tokens?

Splitting tokens into smaller UTXOs enables:
- Better privacy (multiple UTXOs harder to track)
- Parallel transfers (spend different UTXOs simultaneously)
- Precise amounts (easier to match exact transfer amounts)

### Splitting Tokens

```typescript
const splitTokens = async (
  tokenId: string,
  splits: number[],  // Array of amounts to create
  senderOrdPk: PrivateKey,
  paymentPk: PrivateKey
) => {
  const senderAddress = senderOrdPk.toAddress().toString()

  // Calculate total needed
  const totalNeeded = splits.reduce((sum, amt) => sum + amt, 0)

  // Get token UTXOs
  const tokenUtxos = await fetchTokenUtxos(
    TokenType.BSV21,
    tokenId,
    senderAddress
  )

  const totalAvailable = tokenUtxos.reduce(
    (sum, utxo) => sum + (utxo.amt || 0),
    0
  )

  if (totalAvailable < totalNeeded) {
    throw new Error('Insufficient balance for split')
  }

  // Create distributions (all to same address)
  const distributions = splits.map(amount => ({
    address: senderAddress,
    tokens: amount
  }))

  const paymentUtxos = await fetchPayUtxos(
    paymentPk.toAddress().toString()
  )

  const { tx } = await transferOrdTokens({
    protocol: TokenType.BSV21,
    tokenID: tokenId,
    decimals: 0,
    utxos: [paymentUtxos[0]],
    inputTokens: tokenUtxos,
    distributions,
    paymentPk,
    ordPk: senderOrdPk
  })

  const result = await tx.broadcast(oneSatBroadcaster())

  console.log(`Split into ${splits.length} UTXOs:`, splits)
  console.log('TXID:', result.txid)

  return result
}

// Usage: Split 1000 tokens into 10x 100 token UTXOs
await splitTokens(
  tokenId,
  Array(10).fill(100),  // [100, 100, 100, ... x10]
  senderKey,
  paymentKey
)
```

### Merging Tokens

```typescript
const mergeTokens = async (
  tokenId: string,
  senderOrdPk: PrivateKey,
  paymentPk: PrivateKey
) => {
  const senderAddress = senderOrdPk.toAddress().toString()

  // Get all token UTXOs
  const tokenUtxos = await fetchTokenUtxos(
    TokenType.BSV21,
    tokenId,
    senderAddress
  )

  if (tokenUtxos.length <= 1) {
    console.log('Nothing to merge (0 or 1 UTXO)')
    return
  }

  const totalTokens = tokenUtxos.reduce(
    (sum, utxo) => sum + (utxo.amt || 0),
    0
  )

  console.log(`Merging ${tokenUtxos.length} UTXOs into 1`)
  console.log(`Total tokens: ${totalTokens}`)

  const paymentUtxos = await fetchPayUtxos(
    paymentPk.toAddress().toString()
  )

  // Send all tokens to yourself in one UTXO
  const { tx } = await transferOrdTokens({
    protocol: TokenType.BSV21,
    tokenID: tokenId,
    decimals: 0,
    utxos: [paymentUtxos[0]],
    inputTokens: tokenUtxos,
    distributions: [{
      address: senderAddress,
      tokens: totalTokens
    }],
    paymentPk,
    ordPk: senderOrdPk
  })

  const result = await tx.broadcast(oneSatBroadcaster())

  console.log('Merge complete. All tokens in 1 UTXO')
  console.log('TXID:', result.txid)

  return result
}
```

## Balance Verification

### Real-Time Balance Check

```typescript
interface TokenBalance {
  tokenId: string
  address: string
  balance: number
  utxoCount: number
  utxos: Array<{
    txid: string
    vout: number
    amount: number
  }>
}

const getDetailedBalance = async (
  tokenId: string,
  address: string
): Promise<TokenBalance> => {
  const utxos = await fetchTokenUtxos(
    TokenType.BSV21,
    tokenId,
    address
  )

  const balance = utxos.reduce(
    (sum, utxo) => sum + (utxo.amt || 0),
    0
  )

  const utxoDetails = utxos.map(utxo => ({
    txid: utxo.txid,
    vout: utxo.vout,
    amount: utxo.amt || 0
  }))

  return {
    tokenId,
    address,
    balance,
    utxoCount: utxos.length,
    utxos: utxoDetails
  }
}

// Usage
const balance = await getDetailedBalance(tokenId, address)

console.log(`Token: ${balance.tokenId}`)
console.log(`Address: ${balance.address}`)
console.log(`Balance: ${balance.balance} tokens`)
console.log(`Held in ${balance.utxoCount} UTXOs:`)

balance.utxos.forEach((utxo, i) => {
  console.log(`  ${i + 1}. ${utxo.txid}:${utxo.vout} → ${utxo.amount} tokens`)
})
```

### Verify Transfer Completion

```typescript
const verifyTransfer = async (
  txid: string,
  expectedRecipient: string,
  expectedAmount: number,
  tokenId: string
): Promise<boolean> => {
  // Wait for transaction to propagate
  await new Promise(resolve => setTimeout(resolve, 5000))

  // Check recipient's balance increased
  const recipientBalance = await getDetailedBalance(
    tokenId,
    expectedRecipient
  )

  // Find the UTXO from this transaction
  const transferUtxo = recipientBalance.utxos.find(
    utxo => utxo.txid === txid
  )

  if (!transferUtxo) {
    console.log('Transfer UTXO not found yet')
    return false
  }

  if (transferUtxo.amount !== expectedAmount) {
    console.log(
      `Amount mismatch: expected ${expectedAmount}, got ${transferUtxo.amount}`
    )
    return false
  }

  console.log(' Transfer verified')
  return true
}

// Usage
const result = await simpleTransfer(tokenId, recipient, 500, senderKey, paymentKey)
const verified = await verifyTransfer(result.txid, recipient, 500, tokenId)
```

## UTXO Selection Strategies

### Greedy Selection (Minimize UTXOs)

```typescript
const selectUtxosGreedy = (
  utxos: TokenUtxo[],
  targetAmount: number
): TokenUtxo[] => {
  // Sort largest first
  const sorted = [...utxos].sort((a, b) =>
    (b.amt || 0) - (a.amt || 0)
  )

  const selected: TokenUtxo[] = []
  let total = 0

  for (const utxo of sorted) {
    selected.push(utxo)
    total += (utxo.amt || 0)

    if (total >= targetAmount) {
      break
    }
  }

  if (total < targetAmount) {
    throw new Error(
      `Insufficient balance: have ${total}, need ${targetAmount}`
    )
  }

  return selected
}
```

### Exact Match Selection (No Change)

```typescript
const selectUtxosExact = (
  utxos: TokenUtxo[],
  targetAmount: number
): TokenUtxo[] | null => {
  // Try to find combination that equals exactly targetAmount
  // This avoids creating change UTXO

  // Check for single UTXO match
  const exactMatch = utxos.find(utxo => utxo.amt === targetAmount)
  if (exactMatch) {
    return [exactMatch]
  }

  // Try combinations (simplified - use subset sum for production)
  for (let i = 0; i < utxos.length; i++) {
    for (let j = i + 1; j < utxos.length; j++) {
      const sum = (utxos[i].amt || 0) + (utxos[j].amt || 0)
      if (sum === targetAmount) {
        return [utxos[i], utxos[j]]
      }
    }
  }

  // No exact match found
  return null
}
```

### Privacy-Focused Selection (Random)

```typescript
const selectUtxosRandom = (
  utxos: TokenUtxo[],
  targetAmount: number
): TokenUtxo[] => {
  // Shuffle UTXOs for privacy
  const shuffled = [...utxos].sort(() => Math.random() - 0.5)

  const selected: TokenUtxo[] = []
  let total = 0

  for (const utxo of shuffled) {
    selected.push(utxo)
    total += (utxo.amt || 0)

    if (total >= targetAmount) {
      break
    }
  }

  if (total < targetAmount) {
    throw new Error('Insufficient balance')
  }

  return selected
}
```

### Combined Strategy

```typescript
const smartUtxoSelection = (
  utxos: TokenUtxo[],
  targetAmount: number
): TokenUtxo[] => {
  // 1. Try exact match first (no change)
  const exact = selectUtxosExact(utxos, targetAmount)
  if (exact) {
    console.log('Using exact match - no change needed')
    return exact
  }

  // 2. Use greedy selection (minimize UTXOs)
  console.log('Using greedy selection')
  return selectUtxosGreedy(utxos, targetAmount)
}
```

## Error Handling and Edge Cases

### Error Handling

```typescript
const robustTransfer = async (
  tokenId: string,
  recipientAddress: string,
  amount: number,
  senderOrdPk: PrivateKey,
  paymentPk: PrivateKey,
  retries = 3
): Promise<any> => {
  // Validate inputs
  if (amount <= 0) {
    throw new Error('Amount must be positive')
  }

  if (!isValidAddress(recipientAddress)) {
    throw new Error('Invalid recipient address')
  }

  if (!isValidTokenId(tokenId)) {
    throw new Error('Invalid token ID')
  }

  const senderAddress = senderOrdPk.toAddress().toString()
  const paymentAddress = paymentPk.toAddress().toString()

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`Transfer attempt ${attempt}/${retries}`)

      // Get fresh UTXOs each attempt
      const paymentUtxos = await fetchPayUtxos(paymentAddress)
      if (paymentUtxos.length === 0) {
        throw new Error('No payment UTXOs available. Send BSV for fees.')
      }

      const tokenUtxos = await fetchTokenUtxos(
        TokenType.BSV21,
        tokenId,
        senderAddress
      )

      if (tokenUtxos.length === 0) {
        throw new Error('No token UTXOs found')
      }

      // Check balance
      const totalBalance = tokenUtxos.reduce(
        (sum, utxo) => sum + (utxo.amt || 0),
        0
      )

      if (totalBalance < amount) {
        throw new Error(
          `Insufficient balance: have ${totalBalance}, need ${amount}`
        )
      }

      // Select UTXOs
      const selectedUtxos = smartUtxoSelection(tokenUtxos, amount)

      console.log(`Using ${selectedUtxos.length} token UTXOs`)

      // Build transaction
      const { tx } = await transferOrdTokens({
        protocol: TokenType.BSV21,
        tokenID: tokenId,
        decimals: 0,
        utxos: [paymentUtxos[0]],
        inputTokens: selectedUtxos,
        distributions: [{
          address: recipientAddress,
          tokens: amount
        }],
        paymentPk,
        ordPk: senderOrdPk
      })

      // Broadcast
      const result = await tx.broadcast(oneSatBroadcaster())

      if (result.status === 'success') {
        console.log(' Transfer successful')
        console.log('TXID:', result.txid)
        return result
      } else {
        throw new Error(`Broadcast failed: ${result.message}`)
      }

    } catch (error) {
      console.error(`Attempt ${attempt} failed:`, error)

      if (attempt === retries) {
        throw new Error(
          `Transfer failed after ${retries} attempts: ${error instanceof Error ? error.message : 'Unknown error'}`
        )
      }

      // Wait before retry
      const waitTime = attempt * 5000  // Exponential backoff
      console.log(`Waiting ${waitTime / 1000}s before retry...`)
      await new Promise(resolve => setTimeout(resolve, waitTime))
    }
  }
}
```

### Validation Helpers

```typescript
const isValidAddress = (address: string): boolean => {
  try {
    Address.fromString(address)
    return true
  } catch {
    return false
  }
}

const isValidTokenId = (tokenId: string): boolean => {
  const parts = tokenId.split('_')
  if (parts.length !== 2) return false

  const [txid, vout] = parts
  return /^[a-f0-9]{64}$/i.test(txid) && /^\d+$/.test(vout)
}

const validateTransferRequest = (
  amount: number,
  recipient: string,
  tokenId: string
): void => {
  if (amount <= 0) {
    throw new Error('Amount must be positive')
  }

  if (!isValidAddress(recipient)) {
    throw new Error(`Invalid recipient address: ${recipient}`)
  }

  if (!isValidTokenId(tokenId)) {
    throw new Error(`Invalid token ID: ${tokenId}`)
  }
}
```

## Hands-On Exercise

### Build a Token Transfer CLI

```typescript
import { Command } from 'commander'

const program = new Command()

program
  .name('token-transfer')
  .description('BSV20 token transfer utility')
  .version('1.0.0')

program
  .command('send')
  .description('Send tokens to an address')
  .requiredOption('-t, --token <id>', 'Token ID')
  .requiredOption('-to, --recipient <address>', 'Recipient address')
  .requiredOption('-a, --amount <number>', 'Amount to send')
  .option('-r, --retries <number>', 'Number of retries', '3')
  .action(async (options) => {
    const amount = parseFloat(options.amount)
    const retries = parseInt(options.retries)

    const result = await robustTransfer(
      options.token,
      options.recipient,
      amount,
      senderKey,
      paymentKey,
      retries
    )

    console.log('Transfer complete:', result.txid)
  })

program
  .command('split')
  .description('Split tokens into multiple UTXOs')
  .requiredOption('-t, --token <id>', 'Token ID')
  .requiredOption('-s, --splits <amounts...>', 'Space-separated amounts')
  .action(async (options) => {
    const splits = options.splits.map((s: string) => parseFloat(s))

    await splitTokens(
      options.token,
      splits,
      senderKey,
      paymentKey
    )
  })

program
  .command('merge')
  .description('Merge all token UTXOs into one')
  .requiredOption('-t, --token <id>', 'Token ID')
  .action(async (options) => {
    await mergeTokens(
      options.token,
      senderKey,
      paymentKey
    )
  })

program
  .command('balance')
  .description('Check token balance')
  .requiredOption('-t, --token <id>', 'Token ID')
  .requiredOption('-a, --address <address>', 'Address to check')
  .action(async (options) => {
    const balance = await getDetailedBalance(
      options.token,
      options.address
    )

    console.log(`Balance: ${balance.balance} tokens`)
    console.log(`UTXOs: ${balance.utxoCount}`)
  })

program.parse()
```

## Key Takeaways

1. **Token transfers consume input UTXOs** and create output UTXOs
2. **Change is automatic** - excess tokens return to sender
3. **Multi-recipient transfers** send to multiple addresses in one transaction
4. **Splitting creates smaller UTXOs** for flexibility
5. **Merging consolidates UTXOs** to reduce UTXO count
6. **Smart UTXO selection** optimizes transfers and fees

## Check Your Understanding

1. What happens to excess tokens in a transfer?
2. How do you send tokens to multiple recipients?
3. Why would you split tokens into smaller UTXOs?
4. How is token balance calculated?
5. What's the difference between greedy and exact UTXO selection?

## What's Next?

The next lesson covers DEX trading, including creating listings, executing swaps, and providing liquidity.

[→ Continue to Lesson 10.5: DEX Trading](./lesson-05-dex-trading.md)

---

## Additional Resources

- [js-1sat-ord Transfer Examples](https://github.com/shruggr/js-1sat-ord) - Code samples
- [UTXO Model Deep Dive](https://bitcoinsv.com/resources/) - BSV resources
- [Transaction Building Guide](https://docs.bsvblockchain.org/) - BSV docs

---

**Tip**: When building production applications, use smart UTXO selection to minimize transaction size and fees. Try exact matches first, then fall back to greedy selection.
