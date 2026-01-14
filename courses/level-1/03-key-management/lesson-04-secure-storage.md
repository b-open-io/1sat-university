# Lesson 3.4: Secure Key Storage

## Learning Objectives

This lesson covers:
- Why secure key storage matters
- Encrypting keys with the bitcoin-backup library
- AES-256-GCM encryption for wallet backups
- Type 42 backup format
- PBKDF2 for passphrase-based key derivation
- Security best practices for production systems

## Why Secure Storage Matters

**Private keys are money.** Anyone with access to your private keys controls your Bitcoin.

### The Threat Landscape

1. **Malware** - Keyloggers, clipboard hijackers, screen capture
2. **Physical theft** - Stolen devices, unauthorized access
3. **Data breaches** - Compromised servers, database leaks
4. **Social engineering** - Phishing, impersonation
5. **Insider threats** - Malicious employees, contractors
6. **Accidental exposure** - Logs, screenshots, version control

### Common Mistakes (Never Do These!)

```typescript
// ❌ NEVER: Store private keys in plaintext
const config = {
  privateKey: 'L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6'
}

// ❌ NEVER: Commit keys to version control
// .env
PRIVATE_KEY=L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6

// ❌ NEVER: Log private keys
console.log('Private key:', privateKey.toWif())

// ❌ NEVER: Send keys over unencrypted channels
fetch('http://api.example.com/key', {
  body: JSON.stringify({ key: privateKey.toWif() })
})

// ❌ NEVER: Store in browser localStorage unencrypted
localStorage.setItem('privateKey', privateKey.toWif())
```

### The Right Approach

```typescript
// ✅ Always encrypt before storage
// ✅ Use strong passphrases
// ✅ Store encrypted backups in secure locations
// ✅ Never transmit private keys
// ✅ Use hardware wallets for significant funds
```

## The bitcoin-backup Library

The **bitcoin-backup** library provides secure encryption for Bitcoin private keys and wallet data.

### Installation

```bash
bun add bitcoin-backup
```

### Key Features

1. **AES-256-GCM** - Industry-standard encryption
2. **PBKDF2** - 600,000 iterations by default
3. **Type 42 format** - Modern backup standard
4. **Legacy support** - BIP32, WIF backups
5. **CLI tool** - Command-line encryption/decryption

## AES-256-GCM Encryption

**AES** (Advanced Encryption Standard) with **GCM** (Galois/Counter Mode) provides:

- **Confidentiality** - Data is encrypted
- **Integrity** - Tampering is detected
- **Authentication** - Origin is verified

### How AES-256-GCM Works

```
Plaintext + Key (256-bit) + IV (Initialization Vector)
  ↓ AES-GCM Encryption
Ciphertext + Authentication Tag
```

**Properties:**
- **Key size**: 256 bits (very strong)
- **IV**: Unique per encryption (prevents pattern detection)
- **Auth tag**: Detects tampering
- **AEAD**: Authenticated Encryption with Associated Data

## PBKDF2: Password-Based Key Derivation

**PBKDF2** (Password-Based Key Derivation Function 2) converts a passphrase into a cryptographic key.

### Why PBKDF2?

Passphrases are weak compared to cryptographic keys. PBKDF2:
1. **Stretches** weak passwords into strong keys
2. **Slows** brute-force attacks with iterations
3. **Salts** prevents rainbow table attacks

### PBKDF2 Process

```
Passphrase + Salt + Iterations
  ↓ PBKDF2 (HMAC-SHA512)
Derived Key (256 bits)
```

**bitcoin-backup settings:**
- **Iterations**: 600,000 (default, very secure)
- **Legacy**: 100,000 (older backups)
- **Hash**: SHA-512
- **Key length**: 256 bits

### Iteration Count Impact

```typescript
// More iterations = More secure but slower

100,000 iterations ≈ 0.5 seconds  (legacy)
600,000 iterations ≈ 3 seconds    (current default)
1,000,000 iterations ≈ 5 seconds  (extra secure)

// Brute force attack resistance:
// 600,000 iterations makes each password guess take 3 seconds
// Testing 1 billion passwords would take ~57,000 years on one CPU
```

## Backup Formats

### Type 42 Format (Recommended)

Type 42 is the modern Bitcoin SV backup standard:

```typescript
interface BapMasterBackup {
  ids: string           // Encrypted BAP identity data
  rootPk: string        // Root private key (WIF)
  label?: string        // Optional label
}
```

**Benefits:**
- Supports BAP identity data
- Clean, modern structure
- Recommended for new wallets

### Simple WIF Format

```typescript
interface WifBackup {
  wif: string          // Single private key
}
```

**Use case:** Simple wallets with one key

### 1Sat Ordinals Format

```typescript
interface OneSatBackup {
  ordPk: string         // Ordinals private key
  payPk: string         // Payment private key
  identityPk?: string   // Optional identity key
}
```

**Use case:** 1Sat Ordinals wallets with separate keys

## Encrypting Wallet Backups

### Basic Encryption

```typescript
import { encryptBackup, type WifBackup } from 'bitcoin-backup'
import { PrivateKey } from '@bsv/sdk'

const privateKey = PrivateKey.fromRandom()

// Create backup object
const backup: WifBackup = {
  wif: privateKey.toWif()
}

// Encrypt with passphrase
const passphrase = 'correct horse battery staple 2024!'
const encrypted = await encryptBackup(backup, passphrase)

console.log('Encrypted backup:', encrypted)
// Example: base64-encoded encrypted data
// This is safe to store or transmit
```

### Type 42 Encryption

```typescript
import { encryptBackup, type BapMasterBackup } from 'bitcoin-backup'
import { PrivateKey } from '@bsv/sdk'

const rootKey = PrivateKey.fromRandom()

// Create Type 42 backup
const backup: BapMasterBackup = {
  ids: 'encrypted-bap-identity-data-here',
  rootPk: rootKey.toWif(),
  label: 'Main Wallet 2024'
}

const passphrase = 'ultra-secure-passphrase-with-symbols!@#'
const encrypted = await encryptBackup(backup, passphrase)

// Save encrypted backup to file
import { writeFile } from 'fs/promises'
await writeFile('wallet.bep', encrypted)

console.log('Backup saved to wallet.bep')
```

### 1Sat Ordinals Encryption

```typescript
import { encryptBackup, type OneSatBackup } from 'bitcoin-backup'
import { PrivateKey } from '@bsv/sdk'

const ordKey = PrivateKey.fromRandom()
const payKey = PrivateKey.fromRandom()
const identityKey = PrivateKey.fromRandom()

// Create 1Sat backup
const backup: OneSatBackup = {
  ordPk: ordKey.toWif(),
  payPk: payKey.toWif(),
  identityPk: identityKey.toWif()
}

const passphrase = 'my-ordinals-wallet-2024'
const encrypted = await encryptBackup(backup, passphrase)

console.log('1Sat wallet encrypted')
```

### Custom Iteration Count

```typescript
import { encryptBackup } from 'bitcoin-backup'

const backup = { wif: privateKey.toWif() }
const passphrase = 'strong-passphrase'

// Use 1,000,000 iterations for extra security
const encrypted = await encryptBackup(
  backup,
  passphrase,
  1_000_000  // Custom iteration count
)

// Takes longer to encrypt/decrypt, but much harder to crack
```

## Decrypting Wallet Backups

### Basic Decryption

```typescript
import { decryptBackup } from 'bitcoin-backup'
import { PrivateKey } from '@bsv/sdk'

// Read encrypted backup (from file, database, etc.)
const encrypted = 'base64-encrypted-data-here'
const passphrase = 'correct horse battery staple 2024!'

try {
  // Decrypt backup (auto-detects format)
  const decrypted = await decryptBackup(encrypted, passphrase)

  // Check which format was used
  if ('wif' in decrypted) {
    // Simple WIF backup
    const privateKey = PrivateKey.fromWif(decrypted.wif)
    console.log('Restored private key:', privateKey.toHex())

  } else if ('rootPk' in decrypted) {
    // Type 42 backup
    const rootKey = PrivateKey.fromWif(decrypted.rootPk)
    console.log('Restored root key:', rootKey.toHex())
    console.log('Label:', decrypted.label)
    console.log('BAP IDs:', decrypted.ids)

  } else if ('ordPk' in decrypted) {
    // 1Sat Ordinals backup
    const ordKey = PrivateKey.fromWif(decrypted.ordPk)
    const payKey = PrivateKey.fromWif(decrypted.payPk)
    console.log('Ordinals key restored')
    console.log('Payment key restored')
  }

} catch (error) {
  console.error('Decryption failed:', error.message)
  // Wrong passphrase or corrupted backup
}
```

### Handling Decryption Errors

```typescript
import { decryptBackup } from 'bitcoin-backup'

async function safeDecrypt(
  encrypted: string,
  passphrase: string,
  maxAttempts: number = 3
) {
  let attempts = 0

  while (attempts < maxAttempts) {
    try {
      const decrypted = await decryptBackup(encrypted, passphrase)
      return decrypted
    } catch (error) {
      attempts++

      if (error.message.includes('authentication')) {
        console.error(`Invalid passphrase (attempt ${attempts}/${maxAttempts})`)

        if (attempts >= maxAttempts) {
          throw new Error('Maximum attempts exceeded')
        }

        // Prompt for passphrase again
        // passphrase = await promptForPassphrase()
      } else {
        // Corrupted data or other error
        throw error
      }
    }
  }
}
```

## Building a Secure Wallet Manager

```typescript
import { encryptBackup, decryptBackup } from 'bitcoin-backup'
import type { BapMasterBackup } from 'bitcoin-backup'
import { PrivateKey } from '@bsv/sdk'
import { writeFile, readFile } from 'fs/promises'
import { existsSync } from 'fs'

class SecureWalletManager {
  private rootKey?: PrivateKey
  private bapIds?: string
  private label?: string

  /**
   * Create new wallet
   */
  static async create(label: string = 'New Wallet'): Promise<SecureWalletManager> {
    const manager = new SecureWalletManager()
    manager.rootKey = PrivateKey.fromRandom()
    manager.label = label
    manager.bapIds = '' // Empty for new wallet
    return manager
  }

  /**
   * Save wallet to encrypted backup file
   */
  async saveToFile(filepath: string, passphrase: string): Promise<void> {
    if (!this.rootKey) {
      throw new Error('No wallet loaded')
    }

    // Validate passphrase strength
    if (passphrase.length < 12) {
      throw new Error('Passphrase must be at least 12 characters')
    }

    // Create backup object
    const backup: BapMasterBackup = {
      ids: this.bapIds || '',
      rootPk: this.rootKey.toWif(),
      label: this.label
    }

    // Encrypt with 600,000 iterations (default)
    const encrypted = await encryptBackup(backup, passphrase)

    // Save to file
    await writeFile(filepath, encrypted, 'utf8')
    console.log(`✓ Wallet saved to ${filepath}`)
  }

  /**
   * Load wallet from encrypted backup file
   */
  static async loadFromFile(
    filepath: string,
    passphrase: string
  ): Promise<SecureWalletManager> {
    if (!existsSync(filepath)) {
      throw new Error(`File not found: ${filepath}`)
    }

    // Read encrypted file
    const encrypted = await readFile(filepath, 'utf8')

    // Decrypt
    const decrypted = await decryptBackup(encrypted, passphrase)

    // Verify it's a Type 42 backup
    if (!('rootPk' in decrypted)) {
      throw new Error('Invalid backup format (expected Type 42)')
    }

    // Create manager and load keys
    const manager = new SecureWalletManager()
    manager.rootKey = PrivateKey.fromWif(decrypted.rootPk)
    manager.bapIds = decrypted.ids
    manager.label = decrypted.label

    console.log(`✓ Wallet loaded from ${filepath}`)
    return manager
  }

  /**
   * Get root private key (use carefully!)
   */
  getRootKey(): PrivateKey {
    if (!this.rootKey) {
      throw new Error('No wallet loaded')
    }
    return this.rootKey
  }

  /**
   * Display wallet info (safe - no private keys)
   */
  displayInfo(): void {
    if (!this.rootKey) {
      console.log('No wallet loaded')
      return
    }

    console.log('=== Wallet Information ===')
    console.log('Label:', this.label || 'Unnamed')
    console.log('Address:', this.rootKey.toPublicKey().toAddress())
    console.log('Public Key:', this.rootKey.toPublicKey().toHex())
    console.log('Has BAP IDs:', this.bapIds ? 'Yes' : 'No')
  }

  /**
   * Change encryption passphrase
   */
  async changePassphrase(
    filepath: string,
    oldPassphrase: string,
    newPassphrase: string
  ): Promise<void> {
    // Load with old passphrase
    const wallet = await SecureWalletManager.loadFromFile(filepath, oldPassphrase)

    // Save with new passphrase
    await wallet.saveToFile(filepath, newPassphrase)
    console.log('✓ Passphrase updated')
  }
}

// Usage Example
async function demo() {
  // Create new wallet
  const wallet = await SecureWalletManager.create('My BSV Wallet')
  wallet.displayInfo()

  // Save with strong passphrase
  await wallet.saveToFile(
    'my-wallet.bep',
    'ultra-secure-passphrase-2024!@#'
  )

  // Later: Load wallet
  const loaded = await SecureWalletManager.loadFromFile(
    'my-wallet.bep',
    'ultra-secure-passphrase-2024!@#'
  )
  loaded.displayInfo()

  // Change passphrase
  await loaded.changePassphrase(
    'my-wallet.bep',
    'ultra-secure-passphrase-2024!@#',
    'new-even-better-passphrase-2024!@#$%'
  )
}
```

## CLI Tool Usage

The bitcoin-backup package includes a CLI tool:

```bash
# Install globally
bun add -g bitcoin-backup

# Encrypt a wallet file
bbackup enc wallet.json -p "my-passphrase" -o wallet.bep

# Decrypt a backup
bbackup dec wallet.bep -p "my-passphrase" -o wallet.json

# Upgrade old backup to 600k iterations
bbackup upg old-wallet.bep -p "passphrase" -o secure-wallet.bep

# Use custom iterations
bbackup enc wallet.json -p "passphrase" -i 1000000 -o wallet.bep
```

## Security Best Practices

### Passphrase Guidelines

```typescript
// ✅ GOOD Passphrases
'correct horse battery staple 2024 #secure!'  // 47 chars, mixed
'MyW@llet-Is-Secur3d-With-4-Strong-Phrase!'   // 43 chars, complex
'i-love-bitcoin-sv-and-secure-wallets-2024'   // 42 chars, memorable

// ❌ BAD Passphrases
'password'              // Too short, common
'12345678'              // Too short, predictable
'mysecret'              // Too short, no complexity
'MyPassword1'           // Too short, common pattern
```

**Best Practices:**
1. **Minimum 12 characters** (20+ recommended)
2. **Mixed case** letters
3. **Numbers and symbols**
4. **Unique** (not used elsewhere)
5. **Memorable** (but not guessable)
6. **Not in dictionaries** (avoid single words)

### Storage Best Practices

```typescript
// ✅ Good storage locations
// - Encrypted file on encrypted disk
// - Hardware security module (HSM)
// - Password manager (for passphrases)
// - Offline encrypted USB drives
// - Multiple geographic locations (for backups)

// ❌ Bad storage locations
// - Plaintext files
// - Cloud storage (unless encrypted)
// - Email
// - Chat messages
// - Screenshots
// - Version control
```

### Production Checklist

```typescript
/**
 * Security Checklist for Production Wallets
 */
const securityChecklist = {
  encryption: [
    '✓ Use bitcoin-backup for encryption',
    '✓ Minimum 600,000 iterations',
    '✓ Strong passphrase (20+ chars)',
    '✓ AES-256-GCM encryption'
  ],

  storage: [
    '✓ Never store plaintext keys',
    '✓ Encrypt at rest',
    '✓ Secure file permissions',
    '✓ Regular backup rotation',
    '✓ Multiple backup locations'
  ],

  access: [
    '✓ Principle of least privilege',
    '✓ Audit access logs',
    '✓ Two-factor authentication',
    '✓ Separate hot/cold wallets',
    '✓ Hardware wallets for large amounts'
  ],

  code: [
    '✓ Never log private keys',
    '✓ Clear sensitive data from memory',
    '✓ No private keys in client code',
    '✓ Use environment variables carefully',
    '✓ .gitignore for sensitive files'
  ],

  testing: [
    '✓ Test backup/restore procedures',
    '✓ Verify decryption works',
    '✓ Test with small amounts first',
    '✓ Regular security audits',
    '✓ Penetration testing'
  ]
}
```

## Hands-On Exercise

Create a secure wallet backup system:

```typescript
import { encryptBackup, decryptBackup } from 'bitcoin-backup'
import type { BapMasterBackup } from 'bitcoin-backup'
import { PrivateKey } from '@bsv/sdk'

/**
 * Exercise: Secure Backup System
 *
 * Build a system that:
 * 1. Creates encrypted backups
 * 2. Tests passphrase strength
 * 3. Verifies backup integrity
 * 4. Supports backup rotation
 */

class BackupSystem {
  /**
   * Test passphrase strength
   */
  static testPassphraseStrength(passphrase: string): {
    score: number
    feedback: string[]
    isStrong: boolean
  } {
    const feedback: string[] = []
    let score = 0

    // Length check
    if (passphrase.length >= 20) {
      score += 3
    } else if (passphrase.length >= 12) {
      score += 2
    } else {
      feedback.push('Passphrase should be at least 12 characters')
    }

    // Complexity checks
    if (/[a-z]/.test(passphrase)) score += 1
    if (/[A-Z]/.test(passphrase)) score += 1
    if (/[0-9]/.test(passphrase)) score += 1
    if (/[^a-zA-Z0-9]/.test(passphrase)) score += 1

    // Feedback
    if (score < 4) {
      feedback.push('Add mixed case, numbers, and symbols')
    }

    return {
      score,
      feedback,
      isStrong: score >= 6
    }
  }

  /**
   * Create backup with validation
   */
  static async createBackup(
    privateKey: PrivateKey,
    passphrase: string,
    label: string = 'Wallet Backup'
  ): Promise<string> {
    // Test passphrase strength
    const strength = this.testPassphraseStrength(passphrase)

    if (!strength.isStrong) {
      console.warn('⚠️  Weak passphrase detected:')
      strength.feedback.forEach(msg => console.warn(`  - ${msg}`))
      throw new Error('Passphrase too weak')
    }

    // Create backup
    const backup: BapMasterBackup = {
      ids: '',
      rootPk: privateKey.toWif(),
      label
    }

    const encrypted = await encryptBackup(backup, passphrase)
    console.log('✓ Backup created with strong encryption')

    return encrypted
  }

  /**
   * Verify backup integrity
   */
  static async verifyBackup(
    encrypted: string,
    passphrase: string,
    originalKey: PrivateKey
  ): Promise<boolean> {
    try {
      const decrypted = await decryptBackup(encrypted, passphrase)

      if ('rootPk' in decrypted) {
        const restoredKey = PrivateKey.fromWif(decrypted.rootPk)
        const match = restoredKey.toHex() === originalKey.toHex()

        if (match) {
          console.log('✓ Backup integrity verified')
        } else {
          console.error('✗ Backup does not match original key')
        }

        return match
      }

      return false
    } catch (error) {
      console.error('✗ Backup verification failed:', error.message)
      return false
    }
  }
}

// Test the system
async function testBackupSystem() {
  const privateKey = PrivateKey.fromRandom()

  // Test weak passphrase (should fail)
  try {
    await BackupSystem.createBackup(privateKey, 'weak')
  } catch (error) {
    console.log('✓ Weak passphrase correctly rejected')
  }

  // Test strong passphrase (should succeed)
  const strongPassphrase = 'My-Super-Secure-Wallet-Passphrase-2024!'
  const encrypted = await BackupSystem.createBackup(
    privateKey,
    strongPassphrase,
    'Test Wallet'
  )

  // Verify backup
  const isValid = await BackupSystem.verifyBackup(
    encrypted,
    strongPassphrase,
    privateKey
  )

  console.log('Backup system test:', isValid ? 'PASSED' : 'FAILED')
}

testBackupSystem()
```

## Knowledge Check

**Question 1**: What encryption algorithm does bitcoin-backup use?
- A) AES-128-CBC
- B) AES-256-GCM ✓
- C) RSA-2048
- D) ChaCha20

**Question 2**: How many PBKDF2 iterations does bitcoin-backup use by default?
- A) 100,000
- B) 300,000
- C) 600,000 ✓
- D) 1,000,000

**Question 3**: What is the minimum recommended passphrase length?
- A) 8 characters
- B) 10 characters
- C) 12 characters ✓
- D) 16 characters

**Question 4**: What does the Type 42 backup format support?
- A) Only private keys
- B) BAP identity data ✓
- C) Smart contracts
- D) Transaction history

**Question 5**: Where should you NEVER store private keys?
- A) Encrypted files
- B) Hardware wallets
- C) Version control ✓
- D) Password managers

## Key Takeaways

1. **Never store private keys in plaintext** - Always encrypt
2. **bitcoin-backup** provides industry-standard encryption
3. **AES-256-GCM** offers confidentiality and integrity
4. **PBKDF2** with 600k iterations resists brute-force attacks
5. **Strong passphrases** are critical (12+ characters minimum)
6. **Type 42 format** is recommended for modern wallets
7. **Test backups** regularly to ensure recovery works
8. **Multiple secure locations** for backup storage

## Next Steps

In the next lesson, we'll learn about:
- **BIP39 mnemonics** - Human-readable seed phrases
- **Seed generation** from mnemonic words
- **Recovery procedures** for lost wallets
- **Key rotation** strategies

## Additional Resources

- [bitcoin-backup GitHub](https://github.com/bitcoin-sv/bitcoin-backup)
- [AES-GCM Specification](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38d.pdf)
- [PBKDF2 RFC 2898](https://www.ietf.org/rfc/rfc2898.txt)
- [OWASP Cryptographic Storage](https://owasp.org/www-project-cheat-sheets/cheatsheets/Cryptographic_Storage_Cheat_Sheet)

---

**Security note**: The security of your Bitcoin is only as strong as your backup security. Use strong passphrases, test your backups regularly, and never store private keys in plaintext. When in doubt, use hardware wallets for significant amounts.
