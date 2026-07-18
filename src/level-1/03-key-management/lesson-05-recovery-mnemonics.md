# Lesson 3.5: Recovery and Mnemonics

## Learning Objectives

This lesson covers:
- BIP39 mnemonic phrases and their purpose
- Generating secure mnemonic phrases (12, 15, 18, 21, or 24 words)
- Converting mnemonics to seeds for HD wallet generation
- Wallet recovery procedures
- Advanced recovery techniques (multi-sig, time-locks)
- Key rotation strategies

## What are Mnemonic Phrases?

A **mnemonic phrase** (also called a "seed phrase" or "recovery phrase") is a human-readable representation of a wallet seed.

### The Problem Mnemonics Solve

```typescript
//  Hard to backup and remember:
const seed = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'

//  Easy to backup and remember:
const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
```

### Why Mnemonics Matter

1. **Human-readable** - Words instead of hex
2. **Error detection** - Built-in checksum
3. **Standardized** - BIP39 specification
4. **Universal** - Works across all BIP39 wallets
5. **Language support** - Multiple language wordlists
6. **Easier backup** - Write on paper, memorize if needed

## BIP39 Standard

**BIP39** (Bitcoin Improvement Proposal 39) defines the standard for mnemonic code words.

### The BIP39 Wordlist

The English wordlist contains **2048 words** (2^11):
- Each word represents 11 bits
- Words are carefully chosen to be distinct
- No word is a prefix of another
- Only the first 4 letters are needed for identification

**Example words:**
```
abandon, ability, able, about, above, absent, absorb, abstract,
absurd, abuse, access, accident, account, accuse, achieve, acid,
acoustic, acquire, across, act, action, actor, actress, actual...
```

### Mnemonic Length Options

| Words | Entropy | Checksum | Total Bits |
|-------|---------|----------|------------|
| 12    | 128 bit | 4 bit    | 132 bit    |
| 15    | 160 bit | 5 bit    | 165 bit    |
| 18    | 192 bit | 6 bit    | 198 bit    |
| 21    | 224 bit | 7 bit    | 231 bit    |
| 24    | 256 bit | 8 bit    | 264 bit    |

**Most common:** 12 words (sufficient security) or 24 words (maximum security)

### Mnemonic Generation Process

```
1. Generate random entropy (128-256 bits)
   ↓
2. Calculate checksum (SHA256, take first entropy_length/32 bits)
   ↓
3. Append checksum to entropy
   ↓
4. Split into 11-bit groups
   ↓
5. Map each group to a word from the wordlist
   ↓
6. Result: 12-24 word mnemonic phrase
```

## Generating Mnemonics with @bsv/sdk

### Creating a New Mnemonic

```typescript
import { Mnemonic } from '@bsv/sdk'

// Generate 12-word mnemonic (128-bit entropy)
const mnemonic12 = Mnemonic.fromRandom()
console.log('12 words:', mnemonic12.toString())
// Example: witch collapse practice feed shame open despair creek road again ice least

// Generate 24-word mnemonic (256-bit entropy, more secure)
const mnemonic24 = Mnemonic.fromRandom(256)
console.log('24 words:', mnemonic24.toString())

// Get the individual words
const words = mnemonic12.toString().split(' ')
console.log('Word array:', words)
// ['witch', 'collapse', 'practice', ...]
```

### Loading from Existing Mnemonic

```typescript
import { Mnemonic } from '@bsv/sdk'

// From string
const mnemonic = Mnemonic.fromString(
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
)

// From word array
const words = ['abandon', 'abandon', 'abandon', /* ... */ 'about']
const mnemonicFromWords = Mnemonic.fromString(words.join(' '))

// Validate mnemonic
const isValid = mnemonic.isValid()
console.log('Valid mnemonic:', isValid) // true
```

### Converting Mnemonic to Seed

```typescript
import { Mnemonic, HD, Utils } from '@bsv/sdk'

const mnemonic = Mnemonic.fromString(
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
)

// Option 1: Direct conversion to seed (64 bytes)
const seed = mnemonic.toSeed()
console.log('Seed:', Utils.toHex(seed))

// Option 2: Create an HD wallet from the seed
const masterKey = HD.fromSeed(seed)
console.log('Master key:', masterKey.toString())

// The seed is derived using PBKDF2:
// Seed = PBKDF2(mnemonic, "mnemonic" + passphrase, 2048 iterations, HMAC-SHA512)
```

### Using a Passphrase (BIP39 Extension)

BIP39 supports an optional passphrase for additional security:

```typescript
import { Mnemonic } from '@bsv/sdk'

const mnemonic = Mnemonic.fromString(
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
)

// Without passphrase
const seed1 = mnemonic.toSeed()

// With passphrase (creates completely different seed)
const seed2 = mnemonic.toSeed('my-secret-passphrase')

// These create different wallets!
console.log('Same seeds:', Buffer.from(seed1).toString('hex') === Buffer.from(seed2).toString('hex'))
// false - different passphrases = different wallets

/**
 * Passphrase benefits:
 * - Plausible deniability (multiple wallets from same mnemonic)
 * - Additional security layer
 * - Protection if mnemonic is compromised
 *
 * Passphrase risks:
 * - If forgotten, funds are lost
 * - Must be backed up separately
 * - No checksum or recovery
 */
```

## Wallet Recovery

### Basic Recovery Procedure

```typescript
import { Mnemonic, HD, PrivateKey } from '@bsv/sdk'

/**
 * Step-by-step wallet recovery
 */
async function recoverWallet(mnemonicPhrase: string, passphrase?: string) {
  console.log('=== Wallet Recovery ===\n')

  // Step 1: Validate mnemonic
  const mnemonic = Mnemonic.fromString(mnemonicPhrase)

  if (!mnemonic.isValid()) {
    throw new Error('Invalid mnemonic phrase')
  }
  console.log(' Mnemonic validated')

  // Step 2: Generate seed
  const seed = passphrase
    ? mnemonic.toSeed(passphrase)
    : mnemonic.toSeed()
  console.log(' Seed generated')

  // Step 3: Create HD master key
  const masterKey = HD.fromSeed(seed)
  console.log(' Master key derived')

  // Step 4: Derive standard paths
  const firstAddress = masterKey.derive("m/44'/0'/0'/0/0")
  const secondAddress = masterKey.derive("m/44'/0'/0'/0/1")

  console.log('\n=== Recovered Addresses ===')
  console.log('First address:', firstAddress.privKey?.toPublicKey().toAddress())
  console.log('Second address:', secondAddress.privKey?.toPublicKey().toAddress())

  return masterKey
}

// Usage
const mnemonic = 'witch collapse practice feed shame open despair creek road again ice least'
const recovered = await recoverWallet(mnemonic)
```

### Gap Limit Scanning

When recovering a wallet, you need to scan for used addresses:

```typescript
import { HD } from '@bsv/sdk'

/**
 * Scan for used addresses using gap limit
 *
 * Gap limit: Stop after finding N consecutive unused addresses
 * BIP44 recommends gap limit of 20
 */
async function scanForAddresses(
  masterKey: HD,
  gapLimit: number = 20
): Promise<string[]> {
  const usedAddresses: string[] = []
  let consecutiveUnused = 0
  let index = 0

  while (consecutiveUnused < gapLimit) {
    // Derive address
    const key = masterKey.derive(`m/44'/0'/0'/0/${index}`)
    const address = key.privKey?.toPublicKey().toAddress()

    if (!address) {
      break
    }

    // Check if address has been used (query blockchain)
    const hasTransactions = await checkAddressUsage(address)

    if (hasTransactions) {
      usedAddresses.push(address)
      consecutiveUnused = 0
    } else {
      consecutiveUnused++
    }

    index++
  }

  return usedAddresses
}

/**
 * Mock function - replace with actual API call
 */
async function checkAddressUsage(address: string): Promise<boolean> {
  // In real implementation, query WhatsOnChain API:
  // const response = await fetch(`https://api.whatsonchain.com/v1/bsv/main/address/${address}/history`)
  // return response.ok && (await response.json()).length > 0

  // Mock: random for demo
  return Math.random() < 0.3
}

// Usage
const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const masterKey = HD.fromSeed(Mnemonic.fromString(mnemonic).toSeed())
const addresses = await scanForAddresses(masterKey, 20)
console.log('Found addresses:', addresses)
```

### Full Wallet Recovery Tool

```typescript
import { Mnemonic, HD } from '@bsv/sdk'

class WalletRecovery {
  private masterKey: HD
  private mnemonic: string

  constructor(mnemonicPhrase: string, passphrase?: string) {
    // Validate mnemonic
    const mnemonic = Mnemonic.fromString(mnemonicPhrase)
    if (!mnemonic.isValid()) {
      throw new Error('Invalid mnemonic phrase')
    }

    this.mnemonic = mnemonicPhrase
    this.masterKey = HD.fromSeed(mnemonic.toSeed(passphrase))
  }

  /**
   * Recover specific derivation path
   */
  recoverPath(path: string): {
    path: string
    privateKey: string
    publicKey: string
    address: string
  } {
    const key = this.masterKey.derive(path)

    if (!key.privKey || !key.pubKey) {
      throw new Error('Failed to derive key')
    }

    return {
      path,
      privateKey: key.privKey.toWif(),
      publicKey: key.pubKey.toDER('hex'),
      address: key.pubKey.toAddress()
    }
  }

  /**
   * Recover standard BIP44 addresses
   */
  recoverStandardAddresses(count: number = 10): Array<{
    index: number
    path: string
    address: string
  }> {
    const addresses = []

    for (let i = 0; i < count; i++) {
      const path = `m/44'/0'/0'/0/${i}`
      const key = this.masterKey.derive(path)

      if (key.privKey) {
        addresses.push({
          index: i,
          path,
          address: key.privKey.toPublicKey().toAddress()
        })
      }
    }

    return addresses
  }

  /**
   * Recover BAP identity key
   */
  recoverBapIdentity(): {
    path: string
    privateKey: string
    address: string
  } {
    return this.recoverPath("m/0'/236'/0'/0/0")
  }

  /**
   * Export recovery information
   */
  exportRecoveryInfo() {
    return {
      mnemonic: this.mnemonic,
      masterXpub: this.masterKey.toPublic().toString(),
      standardAddresses: this.recoverStandardAddresses(5),
      bapIdentity: this.recoverBapIdentity()
    }
  }

  /**
   * Verify recovery against known address
   */
  verifyRecovery(expectedAddress: string): boolean {
    const addresses = this.recoverStandardAddresses(100)
    return addresses.some(addr => addr.address === expectedAddress)
  }
}

// Usage
const recovery = new WalletRecovery(
  'witch collapse practice feed shame open despair creek road again ice least'
)

// Recover standard addresses
const addresses = recovery.recoverStandardAddresses(10)
console.log('Recovered addresses:', addresses)

// Recover BAP identity
const identity = recovery.recoverBapIdentity()
console.log('BAP identity:', identity)

// Verify recovery
const verified = recovery.verifyRecovery('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')
console.log('Recovery verified:', verified)

// Export full recovery info
const info = recovery.exportRecoveryInfo()
console.log('Recovery info:', JSON.stringify(info, null, 2))
```

## Key Rotation Strategies

**Key rotation** is the practice of periodically changing cryptographic keys.

### Why Rotate Keys?

1. **Limit exposure** - Compromised keys have limited lifetime
2. **Regulatory compliance** - Some industries require rotation
3. **Proactive security** - Reduce risk over time
4. **Employee changes** - When team members leave
5. **Suspected compromise** - After security incidents

### Basic Key Rotation

```typescript
import { PrivateKey } from '@bsv/sdk'

class KeyRotation {
  private currentKey: PrivateKey
  private previousKey?: PrivateKey
  private rotationDate: Date

  constructor(initialKey?: PrivateKey) {
    this.currentKey = initialKey || PrivateKey.fromRandom()
    this.rotationDate = new Date()
  }

  /**
   * Rotate to a new key
   */
  rotate(): {
    oldAddress: string
    newAddress: string
    rotationDate: Date
  } {
    const oldAddress = this.currentKey.toPublicKey().toAddress()

    // Save current as previous
    this.previousKey = this.currentKey

    // Generate new current
    this.currentKey = PrivateKey.fromRandom()
    this.rotationDate = new Date()

    const newAddress = this.currentKey.toPublicKey().toAddress()

    console.log(' Key rotated')
    console.log('  Old:', oldAddress)
    console.log('  New:', newAddress)

    return {
      oldAddress,
      newAddress,
      rotationDate: this.rotationDate
    }
  }

  /**
   * Check if rotation is due
   */
  needsRotation(daysInterval: number = 90): boolean {
    const daysSinceRotation =
      (Date.now() - this.rotationDate.getTime()) / (1000 * 60 * 60 * 24)

    return daysSinceRotation >= daysInterval
  }

  /**
   * Get current address
   */
  getCurrentAddress(): string {
    return this.currentKey.toPublicKey().toAddress()
  }

  /**
   * Sweep funds from old key to new key
   */
  async sweepFunds(): Promise<void> {
    if (!this.previousKey) {
      throw new Error('No previous key to sweep from')
    }

    // In real implementation:
    // 1. Fetch UTXOs from previous address
    // 2. Create transaction sending all to current address
    // 3. Sign with previous key
    // 4. Broadcast transaction

    console.log('Sweeping funds from old key to new key')
    console.log('From:', this.previousKey.toPublicKey().toAddress())
    console.log('To:', this.currentKey.toPublicKey().toAddress())
  }
}

// Usage
const rotation = new KeyRotation()
console.log('Initial address:', rotation.getCurrentAddress())

// Rotate after 90 days
if (rotation.needsRotation(90)) {
  const result = rotation.rotate()
  await rotation.sweepFunds()
}
```

### HD Wallet Key Rotation

```typescript
import { HD, Mnemonic } from '@bsv/sdk'

/**
 * HD wallet rotation: use next account
 */
class HDRotation {
  private masterKey: HD
  private currentAccount: number

  constructor(mnemonic: string) {
    this.masterKey = HD.fromSeed(Mnemonic.fromString(mnemonic).toSeed())
    this.currentAccount = 0
  }

  /**
   * Rotate to next account
   */
  rotateAccount(): {
    oldAccount: number
    newAccount: number
    newAddress: string
  } {
    const oldAccount = this.currentAccount
    this.currentAccount++

    const newAddress = this.getCurrentAddress()

    console.log(` Rotated from account ${oldAccount} to ${this.currentAccount}`)

    return {
      oldAccount,
      newAccount: this.currentAccount,
      newAddress
    }
  }

  /**
   * Get current receiving address
   */
  getCurrentAddress(): string {
    const key = this.masterKey.derive(
      `m/44'/0'/${this.currentAccount}'/0/0`
    )
    return key.privKey?.toPublicKey().toAddress() || ''
  }

  /**
   * Get all active account addresses
   */
  getAllAccountAddresses(): string[] {
    const addresses: string[] = []

    for (let i = 0; i <= this.currentAccount; i++) {
      const key = this.masterKey.derive(`m/44'/0'/${i}'/0/0`)
      const address = key.privKey?.toPublicKey().toAddress()
      if (address) {
        addresses.push(address)
      }
    }

    return addresses
  }
}

// Usage
const hdRotation = new HDRotation(
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
)

console.log('Account 0:', hdRotation.getCurrentAddress())

// Rotate to next account
hdRotation.rotateAccount()
console.log('Account 1:', hdRotation.getCurrentAddress())

// Get all addresses
console.log('All accounts:', hdRotation.getAllAccountAddresses())
```

## Multi-Signature Basics

**Multi-signature** (multisig) requires multiple keys to authorize transactions.

### Use Cases

1. **Corporate wallets** - Require multiple executives
2. **Escrow** - Buyer, seller, and arbiter
3. **2FA** - Server + user device
4. **Inheritance** - Multiple family members
5. **Security** - No single point of failure

### Basic Multisig Concept

```typescript
/**
 * Conceptual multisig example
 *
 * Real implementation requires Script and Transaction classes
 * This demonstrates the recovery and key management aspects
 */

import { PrivateKey } from '@bsv/sdk'

class MultisigSetup {
  private keys: PrivateKey[]
  private requiredSignatures: number

  constructor(numberOfKeys: number, requiredSignatures: number) {
    if (requiredSignatures > numberOfKeys) {
      throw new Error('Required signatures cannot exceed number of keys')
    }

    this.requiredSignatures = requiredSignatures
    this.keys = []

    // Generate keys
    for (let i = 0; i < numberOfKeys; i++) {
      this.keys.push(PrivateKey.fromRandom())
    }
  }

  /**
   * Export public keys for multisig address creation
   */
  getPublicKeys(): string[] {
    return this.keys.map(key => key.toPublicKey().toDER('hex') as string)
  }

  /**
   * Backup information for each key holder
   */
  createBackups(): Array<{
    keyIndex: number
    privateKeyWif: string
    publicKey: string
  }> {
    return this.keys.map((key, index) => ({
      keyIndex: index,
      privateKeyWif: key.toWif(),
      publicKey: key.toPublicKey().toDER('hex') as string
    }))
  }

  /**
   * Recovery: verify we have enough keys
   */
  canRecover(availableKeyIndices: number[]): boolean {
    return availableKeyIndices.length >= this.requiredSignatures
  }
}

// 2-of-3 multisig
const multisig = new MultisigSetup(3, 2)

// Get public keys
const pubKeys = multisig.getPublicKeys()
console.log('Public keys for multisig:', pubKeys)

// Create backups for each key holder
const backups = multisig.createBackups()
backups.forEach((backup, i) => {
  console.log(`\nBackup for key holder ${i + 1}:`)
  console.log('  WIF:', backup.privateKeyWif)
  console.log('  Keep this safe!')
})

// Recovery scenario: lost one key
console.log('\nCan recover with keys 0,1?', multisig.canRecover([0, 1])) // true
console.log('Can recover with key 0 only?', multisig.canRecover([0])) // false
```

## Hands-On Exercise

Build a comprehensive recovery tool:

```typescript
import { Mnemonic, HD, PrivateKey } from '@bsv/sdk'

/**
 * Exercise: Complete Recovery System
 *
 * Features:
 * 1. Generate mnemonic
 * 2. Test recovery
 * 3. Verify against known addresses
 * 4. Export recovery sheet
 */

class RecoverySystem {
  /**
   * Generate new wallet with mnemonic
   */
  static generateNew(wordCount: 12 | 24 = 12): {
    mnemonic: string
    masterKey: HD
    addresses: string[]
  } {
    const entropy = wordCount === 12 ? 128 : 256
    const mnemonic = Mnemonic.fromRandom(entropy)
    const masterKey = HD.fromSeed(mnemonic.toSeed())

    // Generate first 5 addresses
    const addresses: string[] = []
    for (let i = 0; i < 5; i++) {
      const key = masterKey.derive(`m/44'/0'/0'/0/${i}`)
      const address = key.privKey?.toPublicKey().toAddress()
      if (address) addresses.push(address)
    }

    return {
      mnemonic: mnemonic.toString(),
      masterKey,
      addresses
    }
  }

  /**
   * Test recovery process
   */
  static testRecovery(mnemonic: string, expectedAddresses: string[]): boolean {
    try {
      const masterKey = HD.fromSeed(Mnemonic.fromString(mnemonic).toSeed())

      // Verify each expected address
      for (let i = 0; i < expectedAddresses.length; i++) {
        const key = masterKey.derive(`m/44'/0'/0'/0/${i}`)
        const address = key.privKey?.toPublicKey().toAddress()

        if (address !== expectedAddresses[i]) {
          console.error(`Address mismatch at index ${i}`)
          return false
        }
      }

      console.log(' Recovery test passed')
      return true
    } catch (error) {
      console.error('Recovery test failed:', error)
      return false
    }
  }

  /**
   * Generate recovery sheet (to print)
   */
  static generateRecoverySheet(mnemonic: string): string {
    const masterKey = HD.fromSeed(Mnemonic.fromString(mnemonic).toSeed())
    const firstAddress = masterKey.derive("m/44'/0'/0'/0/0")
      .privKey?.toPublicKey().toAddress()

    return `
╔════════════════════════════════════════════════════════════╗
║              BSV WALLET RECOVERY SHEET                     ║
╠════════════════════════════════════════════════════════════╣
║                                                            ║
║  Mnemonic Phrase (KEEP SECRET):                           ║
║  ${mnemonic.padEnd(58)}║
║                                                            ║
║  First Address (for verification):                        ║
║  ${(firstAddress || '').padEnd(58)}║
║                                                            ║
║  Recovery Instructions:                                   ║
║  1. Import mnemonic into BIP39-compatible wallet          ║
║  2. Verify first address matches above                    ║
║  3. Use BIP44 path: m/44'/0'/0'/0/N                       ║
║  4. Scan with gap limit of 20                             ║
║                                                            ║
║  Date: ${new Date().toISOString().split('T')[0]}                                      ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝

IMPORTANT: Store this in a secure location. Anyone with this
mnemonic can access your Bitcoin. Consider using a safe deposit
box or fireproof safe. Make multiple copies in different locations.
    `.trim()
  }
}

// Demo the system
console.log('=== Generating New Wallet ===\n')
const wallet = RecoverySystem.generateNew(12)
console.log('Generated addresses:', wallet.addresses)

console.log('\n=== Testing Recovery ===\n')
const recovered = RecoverySystem.testRecovery(
  wallet.mnemonic,
  wallet.addresses
)

if (recovered) {
  console.log('\n=== Recovery Sheet ===\n')
  const sheet = RecoverySystem.generateRecoverySheet(wallet.mnemonic)
  console.log(sheet)
}
```

## Knowledge Check

**Question 1**: How many words are in the BIP39 English wordlist?
- A) 1024
- B) 2048 
- C) 4096
- D) 8192

**Question 2**: What is the recommended gap limit for address scanning?
- A) 5
- B) 10
- C) 20 
- D) 100

**Question 3**: What is the purpose of a passphrase in BIP39?
- A) Encrypt the mnemonic
- B) Create plausible deniability 
- C) Speed up derivation
- D) Reduce mnemonic length

**Question 4**: How often should keys be rotated?
- A) Daily
- B) Weekly
- C) 90 days (typical) 
- D) Never

**Question 5**: What does 2-of-3 multisig mean?
- A) 2 keys total, need 3 signatures
- B) 3 keys total, need 2 to sign 
- C) 2 addresses, 3 keys
- D) 3 transactions, 2 confirmations

## Key Takeaways

1. **BIP39 mnemonics** provide human-readable wallet backups
2. **12 or 24 words** are the most common lengths
3. **Passphrases** add an extra security layer (but must be backed up)
4. **Gap limit scanning** (20) is required for recovery
5. **Recovery procedures** should be tested regularly
6. **Key rotation** limits exposure and improves security
7. **Multisig** provides redundancy and security
8. **Always verify** recovery before using the wallet

## Next Steps

You now have a solid foundation in key management. Next up:

- **Module 4: Transaction Mastery** - Build and sign transactions with your keys
- **Weekend Project**: Build a complete wallet with all features you've learned

## Additional Resources

- [BIP39 Specification](https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki)
- [BIP39 Wordlists](https://github.com/bitcoin/bips/blob/master/bip-0039/bip-0039-wordlists.md)
- [Interactive BIP39 Tool](https://iancoleman.io/bip39/)
- [@bsv/sdk Mnemonic Documentation](https://github.com/bitcoin-sv/ts-sdk)
- [Key Management Best Practices](https://owasp.org/www-project-cheat-sheets/cheatsheets/Key_Management_Cheat_Sheet)

---

**Note**: Your mnemonic phrase IS your wallet. Anyone with your mnemonic can access all your funds. Store it securely, make multiple backups, and never share it with anyone. Test your recovery procedure before storing significant funds.
