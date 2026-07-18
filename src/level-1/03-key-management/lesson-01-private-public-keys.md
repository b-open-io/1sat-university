# Lesson 3.1: Private and Public Key Pairs

## Learning Objectives

This lesson covers:
- The mathematical relationship between private and public keys
- Properties of the secp256k1 elliptic curve
- Generating cryptographically secure private keys
- Deriving public keys from private keys using @bsv/sdk
- Key compression and its benefits
- Working with different key formats

## Introduction to Cryptographic Keys

Bitcoin uses **public-key cryptography** (also called asymmetric cryptography) to secure ownership and transfer of funds. This system relies on a mathematical relationship between two keys:

- **Private Key**: A secret number that proves ownership and enables spending
- **Public Key**: A publicly shareable value derived from the private key

The magic of this system is that you can derive the public key from the private key, but it's computationally impossible to reverse the process.

### The Analogy

Think of it like a special lock:
- The **private key** is a key that can both lock and unlock
- The **public key** is a lock that anyone can use to secure something for you
- Only your private key can unlock what's been locked with your public key

## The Mathematics: secp256k1

Bitcoin uses the **secp256k1** elliptic curve for its cryptography. This is the same curve specified in the original Bitcoin protocol.

### Elliptic Curve Properties

The secp256k1 curve is defined by the equation:

```
y² = x³ + 7
```

Over a finite field with prime:
```
p = 2²⁵⁶ - 2³² - 2⁹ - 2⁸ - 2⁷ - 2⁶ - 2⁴ - 1
```

**Key Properties:**
- **Private keys**: Random 256-bit numbers (32 bytes)
- **Public keys**: Points on the elliptic curve (x, y coordinates)
- **One-way function**: Easy to compute public from private, impossible to reverse
- **Secure**: No known efficient algorithm to break secp256k1

### Why secp256k1?

1. **Efficiency**: Fast computation for signing and verification
2. **Security**: 128-bit security level (very strong)
3. **Standardized**: Well-tested and widely used
4. **Bitcoin standard**: Part of the original protocol

## Private Keys

A private key is simply a 256-bit number (32 bytes). However, not every 256-bit number is valid.

### Valid Private Key Range

```
1 ≤ private_key ≤ n - 1
```

Where `n` is the order of the secp256k1 curve:
```
n = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
```

This gives us approximately **2²⁵⁶** possible private keys - more than the number of atoms in the observable universe.

### Generating Private Keys Securely

**CRITICAL**: Private keys must be generated using cryptographically secure random number generators (CSRNG). Never use standard random functions like `Math.random()`.

#### Using @bsv/sdk

```typescript
import { PrivateKey } from '@bsv/sdk'

// Generate a new random private key
const privateKey = PrivateKey.fromRandom()

console.log('Private Key (hex):', privateKey.toHex())
// Example output: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855

console.log('Private Key (WIF):', privateKey.toWif())
// Example output: L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6
```

The `fromRandom()` method uses the platform's secure random source:
- **Browser**: `window.crypto.getRandomValues()`
- **Node.js**: `crypto.randomBytes()`

### Private Key Formats

Private keys can be represented in several formats:

#### 1. Hexadecimal (64 characters)
```typescript
const hex = privateKey.toHex()
// "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
```

#### 2. Wallet Import Format (WIF) - Compressed
```typescript
const wif = privateKey.toWif()
// "L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6"
// Starts with 'L' or 'K' for compressed keys
```

#### 3. WIF - Uncompressed
```typescript
// Create uncompressed version (legacy)
const uncompressedWif = privateKey.toWif()
// "5K2YUVmWfxbmvsNxCsfvArXdGXm7d5DC9pn4yD75k2UaSYgkXTh"
// Starts with '5' for uncompressed keys
```

#### 4. Binary (32 bytes)
```typescript
const bytes = privateKey.toArray()
// Uint8Array(32) [227, 176, 196, 66, ...]
```

### Loading Existing Private Keys

```typescript
// From WIF
const pk1 = PrivateKey.fromWif('L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6')

// From hex string
const pk2 = PrivateKey.fromHex('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')

// From byte array
const pk3 = PrivateKey.fromArray([227, 176, 196, 66, /* ... 32 bytes */])

// From string (auto-detects format)
const pk4 = PrivateKey.fromString('L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6')
```

## Public Keys

Public keys are derived from private keys using elliptic curve point multiplication.

### The Derivation Process

```
Public_Key = Private_Key × G
```

Where:
- `G` is the generator point (a constant on the secp256k1 curve)
- `×` represents elliptic curve point multiplication

This operation is a **one-way function** - easy to compute forward, impossible to reverse.

### Generating Public Keys

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk'

const privateKey = PrivateKey.fromRandom()

// Derive the public key
const publicKey = privateKey.toPublicKey()

console.log('Public Key (hex):', publicKey.toDER('hex'))
// Example: 02a45894d4cc9424f779e4403f751cdce383d52a18b2f48fdf6467c097e5cdfc05

console.log('Public Key (DER):', publicKey.toDER())
// Returns Uint8Array
```

### Compressed vs Uncompressed Public Keys

Public keys are points on the elliptic curve with x and y coordinates. Since the curve equation is known, we can save space.

#### Uncompressed Public Key (65 bytes)
```
04 || x-coordinate (32 bytes) || y-coordinate (32 bytes)
```

Example:
```
04a45894d4cc9424f779e4403f751cdce383d52a18b2f48fdf6467c097e5cdfc05
  e8f3c8f9eb8c3d4e9f2a1b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e
```

#### Compressed Public Key (33 bytes)
```
02/03 || x-coordinate (32 bytes)
```

The prefix indicates the y-coordinate's parity:
- `02` = y is even
- `03` = y is odd

Example:
```
02a45894d4cc9424f779e4403f751cdce383d52a18b2f48fdf6467c097e5cdfc05
```

### Why Use Compressed Keys?

1. **Smaller transactions** - Saves 32 bytes per public key
2. **Lower fees** - Smaller transactions cost less
3. **Modern standard** - All new wallets use compressed keys
4. **Same security** - No security difference

**Best Practice**: Always use compressed public keys (the default in @bsv/sdk).

### Working with Public Keys

```typescript
import { PublicKey } from '@bsv/sdk'

// Create from private key
const privateKey = PrivateKey.fromRandom()
const publicKey = privateKey.toPublicKey()

// Get different representations
console.log('Compressed (hex):', publicKey.toDER('hex'))
console.log('DER format:', publicKey.toDER())
console.log('String representation:', publicKey.toString())

// Load from hex
const loadedPubKey = PublicKey.fromString(
  '02a45894d4cc9424f779e4403f751cdce383d52a18b2f48fdf6467c097e5cdfc05'
)

// Verify it's a valid point on the curve
const isValid = publicKey.verify()
console.log('Is valid public key:', isValid)
```

## Key Relationships

```typescript
import { PrivateKey } from '@bsv/sdk'

// Generate private key
const privateKey = PrivateKey.fromRandom()

// These are mathematically linked:
const publicKey1 = privateKey.toPublicKey()
const publicKey2 = privateKey.toPublicKey()

// Same private key always produces the same public key
console.log(publicKey1.toDER('hex') === publicKey2.toDER('hex')) // true

// But you cannot reverse it:
// There's no publicKey.toPrivateKey() - it's impossible!
```

## Security Considerations

### Private Key Security

1. **Never share private keys** - Anyone with your private key controls your funds
2. **Never log private keys** - Don't print them to console in production
3. **Never commit to version control** - Use .gitignore for key files
4. **Use secure random generation** - Always use CSRNG
5. **Encrypt at rest** - Store private keys encrypted (we'll cover this in Lesson 3.4)

### Public Key Security

Public keys are safe to share, but:
- **Address reuse** - Don't reuse addresses (links transactions)
- **Privacy** - Public keys reveal transaction history
- **Future quantum threats** - Unused addresses (hash only) offer more protection

## Practical Example: Key Management Class

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk'

class KeyManager {
  private privateKey: PrivateKey
  private publicKey: PublicKey

  constructor(privateKey?: PrivateKey) {
    if (privateKey) {
      this.privateKey = privateKey
    } else {
      // Generate new random key
      this.privateKey = PrivateKey.fromRandom()
    }
    this.publicKey = this.privateKey.toPublicKey()
  }

  /**
   * Get the private key in WIF format
   * WARNING: Sensitive operation - use with caution
   */
  exportPrivateKey(): string {
    return this.privateKey.toWif()
  }

  /**
   * Get the public key in compressed hex format
   */
  getPublicKey(): string {
    return this.publicKey.toDER('hex')
  }

  /**
   * Display key information (safe - no private key exposed)
   */
  displayInfo(): void {
    console.log('=== Key Information ===')
    console.log('Public Key:', this.publicKey.toDER('hex'))
    console.log('Compressed:', true)
    console.log('Valid:', this.publicKey.verify())
    // Never log private key in production!
  }

  /**
   * Load from existing WIF
   */
  static fromWif(wif: string): KeyManager {
    const privateKey = PrivateKey.fromWif(wif)
    return new KeyManager(privateKey)
  }
}

// Usage example
const keyManager = new KeyManager()
keyManager.displayInfo()

// Export for backup (do this securely!)
const backup = keyManager.exportPrivateKey()
console.log('Backup WIF (keep safe!):', backup)

// Later, restore from backup
const restored = KeyManager.fromWif(backup)
console.log('Successfully restored keys')
```

## Hands-On Exercise

Create a simple key generator and validator:

```typescript
import { PrivateKey } from '@bsv/sdk'

/**
 * Exercise: Key Generator
 *
 * Tasks:
 * 1. Generate 5 private keys
 * 2. For each, derive the public key
 * 3. Display both in multiple formats
 * 4. Verify the public keys are valid
 * 5. Store them in an array for later use
 */

interface KeyPair {
  privateKeyWif: string
  privateKeyHex: string
  publicKeyHex: string
  isValid: boolean
}

function generateKeyPairs(count: number): KeyPair[] {
  const pairs: KeyPair[] = []

  for (let i = 0; i < count; i++) {
    const privateKey = PrivateKey.fromRandom()
    const publicKey = privateKey.toPublicKey()

    pairs.push({
      privateKeyWif: privateKey.toWif(),
      privateKeyHex: privateKey.toHex(),
      publicKeyHex: publicKey.toDER('hex'),
      isValid: publicKey.verify()
    })
  }

  return pairs
}

// Test it
const keyPairs = generateKeyPairs(5)
keyPairs.forEach((pair, index) => {
  console.log(`\n=== Key Pair ${index + 1} ===`)
  console.log('Private Key (WIF):', pair.privateKeyWif)
  console.log('Public Key:', pair.publicKeyHex)
  console.log('Valid:', pair.isValid)
})
```

## Knowledge Check

**Question 1**: What is the size of a private key in Bitcoin?
- A) 128 bits
- B) 256 bits 
- C) 512 bits
- D) 1024 bits

**Question 2**: Can you derive a private key from a public key?
- A) Yes, it's easy
- B) Yes, but it's slow
- C) No, it's computationally infeasible 
- D) Only with quantum computers

**Question 3**: What does a compressed public key start with?
- A) 00 or 01
- B) 02 or 03 
- C) 04 or 05
- D) 0x or 0y

**Question 4**: What should you use to generate private keys?
- A) Math.random()
- B) Date.now()
- C) Cryptographically secure random generator 
- D) Your favorite number

**Question 5**: How many possible private keys exist (approximately)?
- A) 2^128
- B) 2^192
- C) 2^256 
- D) Infinite

## Key Takeaways

1. **Private keys** are 256-bit random numbers that prove ownership
2. **Public keys** are derived from private keys using elliptic curve math
3. **secp256k1** is Bitcoin's elliptic curve standard
4. **Compression** saves 32 bytes per public key with no security loss
5. **One-way function** makes it impossible to reverse public → private
6. **Secure random generation** is critical for key security
7. **@bsv/sdk** provides all tools needed for key management
8. **Never expose private keys** in logs, commits, or insecure storage

## Next Steps

In the next lesson, we'll learn about:
- **HD Wallets** - Generating multiple keys from a single seed
- **BIP32** - Hierarchical deterministic key derivation
- **BIP44** - Multi-account wallet structure
- **Key derivation paths** - Organizing keys systematically

## Additional Resources

- [Bitcoin Wiki: Private Keys](https://en.bitcoin.it/wiki/Private_key)
- [Bitcoin Wiki: Public Keys](https://en.bitcoin.it/wiki/Public_key)
- [secp256k1 Curve Parameters](https://en.bitcoin.it/wiki/Secp256k1)
- [@bsv/sdk PrivateKey Documentation](https://github.com/bitcoin-sv/ts-sdk)
- [Mastering Bitcoin Chapter 4: Keys and Addresses](https://github.com/bitcoinbook/bitcoinbook)

---

**Security note**: The code examples in this lesson are for educational purposes. In production, always encrypt private keys, never log them, and follow security best practices covered in Lesson 3.4.
