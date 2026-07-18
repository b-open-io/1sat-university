# Lesson 3.3: WIF and Address Formats

## Learning Objectives

This lesson covers:
- Wallet Import Format (WIF) and its purpose
- Base58Check encoding and decoding
- Generating P2PKH Bitcoin addresses from public keys
- Working with different address types and formats
- Converting between various key and address representations
- Validating addresses and detecting errors using checksums

## Wallet Import Format (WIF)

**WIF** is a standardized way to encode private keys for import/export between wallets.

### Why WIF?

Raw private keys are just 32 bytes of data. WIF adds:
1. **Version byte** - Identifies the network (mainnet/testnet)
2. **Compression flag** - Indicates if key generates compressed public keys
3. **Checksum** - Detects transcription errors
4. **Base58 encoding** - Human-readable, no ambiguous characters

### WIF Structure

```
[Version][Private Key][Compression Flag][Checksum]
   1 byte    32 bytes      1 byte (opt)    4 bytes
```

After Base58 encoding:
- **Compressed WIF**: Starts with 'L' or 'K' (52 chars)
- **Uncompressed WIF**: Starts with '5' (51 chars)

### WIF Encoding Process

```typescript
import { PrivateKey } from '@bsv/sdk'

// Step-by-step WIF encoding (handled automatically by SDK)
const privateKey = PrivateKey.fromRandom()

// 1. Start with version byte
//    0x80 for mainnet private key
const version = 0x80

// 2. Add the 32-byte private key
const keyBytes = privateKey.toArray()

// 3. Add compression flag (0x01) if compressed
const compressionFlag = 0x01

// 4. Combine: version + key + compression
const extended = [version, ...keyBytes, compressionFlag]

// 5. Calculate checksum (first 4 bytes of double SHA256)
//    checksum = SHA256(SHA256(extended))[0:4]

// 6. Append checksum: extended + checksum

// 7. Encode with Base58
//    Result: L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6

// In practice, just use:
const wif = privateKey.toWif()
console.log('WIF:', wif)
```

### Working with WIF

```typescript
import { PrivateKey } from '@bsv/sdk'

// Generate and export
const privateKey = PrivateKey.fromRandom()
const wif = privateKey.toWif()
console.log('Compressed WIF:', wif)
// Example: L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6

// Import from WIF
const imported = PrivateKey.fromWif(wif)
console.log('Imported successfully:', imported.toHex())

// WIF is the standard format for key backup
const backup = privateKey.toWif()
// Later...
const restored = PrivateKey.fromWif(backup)
console.log('Keys match:',
  privateKey.toHex() === restored.toHex()
) // true
```

### Compressed vs Uncompressed WIF

```typescript
import { PrivateKey } from '@bsv/sdk'

const privateKey = PrivateKey.fromRandom()

// Compressed WIF (modern standard)
const compressedWif = privateKey.toWif()
console.log('Compressed:', compressedWif)
// Starts with 'L' or 'K', 52 characters
// Example: L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6

// The compression flag affects the public key derivation
const compressedPubKey = privateKey.toPublicKey()
console.log('Compressed pubkey length:', compressedPubKey.toDER('hex').length)
// 66 characters (33 bytes * 2)

// Note: @bsv/sdk uses compressed keys by default
// Uncompressed keys are legacy and not recommended
```

## Base58Check Encoding

**Base58Check** is a binary-to-text encoding scheme used throughout Bitcoin.

### Why Base58?

Base58 excludes visually similar characters to prevent errors:

**Base64**: `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/`

**Base58**: `123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz`

**Removed characters:**
- `0` (zero) - looks like `O` (capital O)
- `O` (capital O) - looks like `0` (zero)
- `I` (capital I) - looks like `l` (lowercase L)
- `l` (lowercase L) - looks like `I` (capital I)
- `+` and `/` - not URL-safe

### Base58Check Format

```
Base58Check = Base58( [Version] + [Payload] + [Checksum] )

where:
  Checksum = first 4 bytes of SHA256(SHA256([Version] + [Payload]))
```

### The Checksum Protection

The 4-byte checksum catches transcription errors:

```typescript
// Valid WIF
const validWif = 'L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6'
const key1 = PrivateKey.fromWif(validWif)
console.log('Valid:', key1) // 

// Invalid WIF (changed one character)
const invalidWif = 'L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz7'
try {
  const key2 = PrivateKey.fromWif(invalidWif)
} catch (error) {
  console.log('Checksum validation failed') //  Caught the error!
}
```

The probability of an undetected error is approximately 1 in 4 billion.

## Bitcoin Addresses

A **Bitcoin address** is a human-readable representation of a public key hash.

### Address Types

#### 1. P2PKH (Pay to Public Key Hash) - Most Common

```
Address = Base58Check(version + RIPEMD160(SHA256(public_key)))
```

**Structure:**
- Version: `0x00` (mainnet)
- Payload: RIPEMD160(SHA256(public_key)) - 20 bytes
- Checksum: First 4 bytes of double SHA256

**Example:** `1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa`

#### 2. P2SH (Pay to Script Hash) - For Complex Scripts

```
Address = Base58Check(0x05 + RIPEMD160(SHA256(script)))
```

**Starts with:** `3`

**Example:** `3J98t1WpEZ73CNmYviecrnyiWrnqRhWNLy`

### Generating P2PKH Addresses

```typescript
import { PrivateKey, PublicKey, P2PKH } from '@bsv/sdk'

const privateKey = PrivateKey.fromRandom()
const publicKey = privateKey.toPublicKey()

// Create P2PKH locking script
const p2pkh = new P2PKH()
const address = publicKey.toAddress()
const lockingScript = p2pkh.lock(address)

console.log('P2PKH Address:', address)
// Example: 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa

// Alternative: Generate directly from public key
const addressDirect = publicKey.toAddress()
console.log('Address (direct):', addressDirect)
```

### Address Generation Step-by-Step

```typescript
import { PrivateKey, Hash } from '@bsv/sdk'

const privateKey = PrivateKey.fromRandom()
const publicKey = privateKey.toPublicKey()

// Step 1: Get public key bytes
const pubKeyBytes = publicKey.toArray()
console.log('1. Public key:', Buffer.from(pubKeyBytes).toString('hex'))

// Step 2: SHA256 hash
const sha256Hash = Hash.sha256(pubKeyBytes)
console.log('2. SHA256:', Buffer.from(sha256Hash).toString('hex'))

// Step 3: RIPEMD160 hash
const ripemd160Hash = Hash.ripemd160(sha256Hash)
console.log('3. RIPEMD160:', Buffer.from(ripemd160Hash).toString('hex'))

// Step 4: Add version byte (0x00 for mainnet)
const versionedPayload = new Uint8Array([0x00, ...ripemd160Hash])

// Step 5: Double SHA256 for checksum
const checksum = Hash.sha256(Hash.sha256(versionedPayload)).slice(0, 4)
console.log('4. Checksum:', Buffer.from(checksum).toString('hex'))

// Step 6: Combine and Base58 encode
const addressBytes = new Uint8Array([
  ...versionedPayload,
  ...checksum
])

// Step 7: Base58 encode (handled by SDK)
const address = publicKey.toAddress()
console.log('5. Final address:', address)
```

## Format Conversions

### Converting Between Formats

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk'

// Start with a private key
const privateKey = PrivateKey.fromRandom()

// To different formats
const formats = {
  // Private key formats
  privateKeyHex: privateKey.toHex(),
  privateKeyWif: privateKey.toWif(),
  privateKeyBytes: privateKey.toArray(),

  // Public key formats
  publicKeyHex: privateKey.toPublicKey().toDER('hex'),
  publicKeyDer: privateKey.toPublicKey().toDER(),

  // Address
  address: privateKey.toPublicKey().toAddress()
}

console.log('=== Key Formats ===')
Object.entries(formats).forEach(([name, value]) => {
  if (value instanceof Uint8Array) {
    console.log(`${name}:`, Buffer.from(value).toString('hex'))
  } else {
    console.log(`${name}:`, value)
  }
})
```

### Loading from Various Formats

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk'

// From WIF
const pk1 = PrivateKey.fromWif('L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6')

// From hex string
const pk2 = PrivateKey.fromHex('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')

// From byte array
const pk3 = PrivateKey.fromArray(new Uint8Array(32))

// From string (auto-detects)
const pk4 = PrivateKey.fromString('L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6')

// Public key from hex
const pubKey1 = PublicKey.fromString('02a45894d4cc9424f779e4403f751cdce383d52a18b2f48fdf6467c097e5cdfc05')

// Public key from DER
const derBytes = new Uint8Array([/* DER encoded bytes */])
const pubKey2 = PublicKey.fromDER(derBytes)
```

## Address Validation

### Validating Addresses

```typescript
import { PublicKey } from '@bsv/sdk'

/**
 * Validate a Bitcoin address
 */
function validateAddress(address: string): boolean {
  try {
    // Basic format check
    if (address.length < 26 || address.length > 35) {
      return false
    }

    // Check first character (mainnet P2PKH starts with 1)
    if (!address.startsWith('1') && !address.startsWith('3')) {
      return false
    }

    // Additional validation can be done by attempting to use it
    // The SDK will throw if the address is invalid
    return true
  } catch {
    return false
  }
}

// Test
console.log(validateAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')) // true
console.log(validateAddress('not-an-address')) // false
console.log(validateAddress('1InvalidChecksum')) // false
```

### Extracting Public Key Hash from Address

```typescript
import { Utils } from '@bsv/sdk'

const address = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'

// Get the public key hash (the 20-byte RIPEMD160 hash)
const decoded = Utils.fromBase58Check(address)
const pubKeyHash = decoded.data
console.log('Public key hash:', Utils.toHex(pubKeyHash))

// You can use this to create locking scripts
```

## Building an Address Manager

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk'

class AddressManager {
  private privateKey: PrivateKey
  private publicKey: PublicKey

  constructor(privateKey?: PrivateKey) {
    this.privateKey = privateKey || PrivateKey.fromRandom()
    this.publicKey = this.privateKey.toPublicKey()
  }

  /**
   * Get all key representations
   */
  getAllFormats(): {
    privateKey: {
      hex: string
      wif: string
      bytes: Uint8Array
    }
    publicKey: {
      hex: string
      der: Uint8Array
    }
    address: string
  } {
    return {
      privateKey: {
        hex: this.privateKey.toHex(),
        wif: this.privateKey.toWif(),
        bytes: this.privateKey.toArray()
      },
      publicKey: {
        hex: this.publicKey.toDER('hex'),
        der: this.publicKey.toDER()
      },
      address: this.publicKey.toAddress()
    }
  }

  /**
   * Export for backup (WIF is standard)
   */
  exportPrivateKey(): string {
    return this.privateKey.toWif()
  }

  /**
   * Get receiving address
   */
  getAddress(): string {
    return this.publicKey.toAddress()
  }

  /**
   * Display all formats
   */
  displayFormats(): void {
    const formats = this.getAllFormats()

    console.log('=== Address Manager ===\n')
    console.log('Private Key (WIF):', formats.privateKey.wif)
    console.log('Private Key (Hex):', formats.privateKey.hex)
    console.log('\nPublic Key (Hex):', formats.publicKey.hex)
    console.log('\nBitcoin Address:', formats.address)
  }

  /**
   * Load from WIF
   */
  static fromWif(wif: string): AddressManager {
    const privateKey = PrivateKey.fromWif(wif)
    return new AddressManager(privateKey)
  }

  /**
   * Validate an address format
   */
  static isValidAddress(address: string): boolean {
    try {
      return address.length >= 26 &&
             address.length <= 35 &&
             (address.startsWith('1') || address.startsWith('3'))
    } catch {
      return false
    }
  }
}

// Usage
const manager = new AddressManager()
manager.displayFormats()

// Save and restore
const backup = manager.exportPrivateKey()
console.log('\nBackup WIF:', backup)

const restored = AddressManager.fromWif(backup)
console.log('Restored address:', restored.getAddress())

// Validate addresses
console.log('\nValidation Tests:')
console.log('Valid:', AddressManager.isValidAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'))
console.log('Invalid:', AddressManager.isValidAddress('invalid'))
```

## Hands-On Exercise

Create a tool that converts between different formats:

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk'

/**
 * Exercise: Format Converter
 *
 * Build a utility that can:
 * 1. Accept input in any format (WIF, hex, address)
 * 2. Detect the format automatically
 * 3. Output all possible representations
 */

enum FormatType {
  WIF = 'WIF',
  HEX = 'HEX',
  ADDRESS = 'ADDRESS',
  UNKNOWN = 'UNKNOWN'
}

class FormatConverter {
  /**
   * Detect the format of input string
   */
  static detectFormat(input: string): FormatType {
    // WIF starts with L, K, or 5
    if (input.match(/^[LK5][1-9A-HJ-NP-Za-km-z]{50,51}$/)) {
      return FormatType.WIF
    }

    // Hex is 64 characters of 0-9a-f
    if (input.match(/^[0-9a-f]{64}$/i)) {
      return FormatType.HEX
    }

    // Address starts with 1 or 3
    if (input.match(/^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/)) {
      return FormatType.ADDRESS
    }

    return FormatType.UNKNOWN
  }

  /**
   * Convert input to all formats
   */
  static convert(input: string): {
    inputFormat: FormatType
    privateKey?: {
      wif: string
      hex: string
    }
    publicKey?: {
      hex: string
    }
    address: string
  } | null {
    const format = this.detectFormat(input)

    try {
      if (format === FormatType.WIF || format === FormatType.HEX) {
        // Load private key
        const privateKey = format === FormatType.WIF
          ? PrivateKey.fromWif(input)
          : PrivateKey.fromHex(input)

        const publicKey = privateKey.toPublicKey()

        return {
          inputFormat: format,
          privateKey: {
            wif: privateKey.toWif(),
            hex: privateKey.toHex()
          },
          publicKey: {
            hex: publicKey.toDER('hex')
          },
          address: publicKey.toAddress()
        }
      } else if (format === FormatType.ADDRESS) {
        // Only have address (no private key)
        return {
          inputFormat: format,
          address: input
        }
      }
    } catch (error) {
      console.error('Conversion error:', error)
    }

    return null
  }

  /**
   * Display conversion results
   */
  static display(input: string): void {
    const result = this.convert(input)

    if (!result) {
      console.log('Invalid or unsupported format')
      return
    }

    console.log(`\n=== Input Format: ${result.inputFormat} ===\n`)

    if (result.privateKey) {
      console.log('Private Key:')
      console.log('  WIF:', result.privateKey.wif)
      console.log('  Hex:', result.privateKey.hex)
      console.log()
    }

    if (result.publicKey) {
      console.log('Public Key:')
      console.log('  Hex:', result.publicKey.hex)
      console.log()
    }

    console.log('Bitcoin Address:', result.address)
  }
}

// Test the converter
const testInputs = [
  'L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6', // WIF
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // Hex
  '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa' // Address
]

testInputs.forEach(input => {
  FormatConverter.display(input)
})
```

## Knowledge Check

**Question 1**: What does WIF stand for?
- A) Wallet Internet Format
- B) Wallet Import Format 
- C) Wallet Identification Format
- D) Wide Integration Format

**Question 2**: Why does Base58 exclude certain characters?
- A) To save space
- B) To avoid visual confusion 
- C) To make it more secure
- D) For faster encoding

**Question 3**: What does a mainnet P2PKH address start with?
- A) 0
- B) 1 
- C) 3
- D) m

**Question 4**: What is the purpose of the checksum in addresses?
- A) Encrypt the address
- B) Detect transcription errors 
- C) Identify the network
- D) Compress the data

**Question 5**: How many bytes is a public key hash (PKH)?
- A) 16 bytes
- B) 20 bytes 
- C) 32 bytes
- D) 64 bytes

## Key Takeaways

1. **WIF** provides a standardized, checksummed format for private keys
2. **Base58Check** encoding prevents transcription errors and visual confusion
3. **P2PKH addresses** are derived from public key hashes
4. **Checksums** catch errors with ~99.999999% accuracy
5. **Compressed keys** are the modern standard (saves space)
6. **Multiple formats** exist for different use cases
7. **@bsv/sdk** handles all encoding/decoding automatically
8. **Address validation** is critical before sending funds

## Next Steps

In the next lesson, we'll learn about:
- **Secure key storage** using bitcoin-backup
- **Encryption** with AES-256-GCM
- **Passphrase protection** and key derivation
- **Backup formats** including Type 42

## Additional Resources

- [Bitcoin Wiki: WIF](https://en.bitcoin.it/wiki/Wallet_import_format)
- [Bitcoin Wiki: Address](https://en.bitcoin.it/wiki/Address)
- [Base58Check Encoding](https://en.bitcoin.it/wiki/Base58Check_encoding)
- [@bsv/sdk Documentation](https://github.com/bitcoin-sv/ts-sdk)
- [Technical Background of Bitcoin Addresses](https://en.bitcoin.it/wiki/Technical_background_of_version_1_Bitcoin_addresses)

---

**Note**: Always validate addresses before sending transactions. A single character error in a manually entered address could result in permanent loss of funds. The checksum catches most errors, but validation is your first line of defense.
