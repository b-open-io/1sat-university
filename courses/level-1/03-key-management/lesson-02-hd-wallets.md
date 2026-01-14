# Lesson 3.2: HD Wallets and Derivation

## Learning Objectives

This lesson covers:
- The purpose and benefits of HD (Hierarchical Deterministic) wallets
- The BIP32 standard for key derivation
- BIP44 derivation paths for multi-account wallets
- Generating extended keys (xprv, xpub) using @bsv/sdk
- Creating child keys from parent keys
- Hardened vs non-hardened derivation

## What are HD Wallets?

Before HD wallets, users had to backup every single private key they generated. This was cumbersome and error-prone.

**HD Wallets** solve this by using a single seed to generate a tree of key pairs deterministically.

### The Problem HD Wallets Solve

**Old Way (Random Keys):**
```
Key 1: L5EZftvrYaSudiozVRzTqLcHLNDoVn7H5HSfM9BAN6tMJX8oTWz6
Key 2: KzQVMvVw6D1KJBsNBHYR3M1j7vW8xB4P2hN5cK9fT3gH2sL1mR8n
Key 3: L1aB2cD3eF4gH5iJ6kL7mN8oP9qR0sT1uV2wX3yZ4aB5cD6eF7g
... (need to backup each one separately!)
```

**HD Wallet Way:**
```
Seed: abandon abandon abandon ... (12-24 words)
  ↓ (generates all keys deterministically)
Key 1, Key 2, Key 3, ... Key 1,000,000
```

### Benefits of HD Wallets

1. **Single backup** - One seed backs up infinite keys
2. **Organized structure** - Keys are hierarchically organized
3. **Account separation** - Different accounts from same seed
4. **Privacy** - New address for each transaction
5. **Auditability** - Extended public keys for watch-only wallets
6. **Delegation** - Share specific branches without exposing seed

## BIP32: The Foundation

**BIP32** (Bitcoin Improvement Proposal 32) defines the standard for HD wallets.

### Master Key Generation

The process starts with a seed (128-512 bits):

```
Seed (512 bits)
  ↓ HMAC-SHA512("Bitcoin seed", seed)
  ↓ Split result into two 256-bit halves
  ├─→ Master Private Key (32 bytes)
  └─→ Master Chain Code (32 bytes)
```

### Extended Keys

An **extended key** combines a key with a chain code:

```
Extended Private Key (xprv) = Private Key + Chain Code
Extended Public Key (xpub) = Public Key + Chain Code
```

The chain code is entropy that enables deriving child keys.

### Key Derivation Function

Child keys are derived using this formula:

```
Child_Key = Parent_Key + HMAC-SHA512(Parent_Chain_Code, Parent_Public_Key || Index)
```

This creates a deterministic tree of keys:

```
                    Master Key
                        │
        ┌───────────────┼───────────────┐
        │               │               │
    Child 0         Child 1         Child 2
        │               │               │
    ┌───┼───┐       ┌───┼───┐       ┌───┼───┐
Child 0/0 0/1     1/0   1/1       2/0   2/1
```

## Hardened vs Non-Hardened Derivation

BIP32 defines two types of derivation:

### Non-Hardened Derivation (Index 0 to 2³¹-1)

```
Child_Private = Parent_Private + tweak
Child_Public = Parent_Public + tweak
```

**Properties:**
- Can derive child public keys from parent public key alone
- Useful for watch-only wallets
- Risk: If child private key + parent public key are exposed, parent private key can be calculated

### Hardened Derivation (Index 2³¹ to 2³²-1)

```
Child_Private = Parent_Private + tweak (using parent private key in HMAC)
Child_Public = (Child_Private × G)
```

**Properties:**
- Requires parent private key to derive child keys
- More secure - prevents parent key recovery
- Denoted with apostrophe: m/0' or m/0h
- Use for account-level branches

### When to Use Each

**Hardened**: Account levels, identity keys, any branch that needs isolation
```
m/44'/0'/0'  ← All hardened for security
```

**Non-hardened**: Address generation within accounts
```
m/44'/0'/0'/0/0  ← Last two non-hardened for convenience
```

## BIP44: Multi-Account Hierarchy

**BIP44** defines a standard derivation path structure:

```
m / purpose' / coin_type' / account' / change / address_index
```

### Derivation Path Breakdown

**m**: Master key (the root)
```
m = Master private key derived from seed
```

**purpose'**: BIP number (always 44' for BIP44)
```
m/44' = BIP44-compatible wallet
```

**coin_type'**: Cryptocurrency (0' for Bitcoin, BSV uses 0')
```
m/44'/0' = Bitcoin/BSV wallet
```

**account'**: Account index (allows multiple accounts)
```
m/44'/0'/0' = First account
m/44'/0'/1' = Second account
m/44'/0'/2' = Third account
```

**change**: External (0) or internal/change (1)
```
m/44'/0'/0'/0 = Receiving addresses
m/44'/0'/0'/1 = Change addresses
```

**address_index**: Address index within the chain
```
m/44'/0'/0'/0/0 = First receiving address
m/44'/0'/0'/0/1 = Second receiving address
m/44'/0'/0'/0/2 = Third receiving address
```

### Example Paths

```typescript
// First receiving address in first account
"m/44'/0'/0'/0/0"

// Fifth change address in first account
"m/44'/0'/0'/1/4"

// First receiving address in second account
"m/44'/0'/1'/0/0"

// Identity key (BAP uses different path)
"m/0'/0'/0'"

// Ordinals address (1Sat Ordinals convention)
"m/44'/0'/0'/1/0"
```

## Implementing HD Wallets with @bsv/sdk

### Generating a Master Key from Seed

```typescript
import { HD } from '@bsv/sdk'

// Generate from mnemonic (we'll cover this in Lesson 3.5)
const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'

// Create HD key from mnemonic
const masterKey = HD.fromMnemonic(mnemonic)

console.log('Master Private Key:', masterKey.privKey?.toWif())
console.log('Master Public Key:', masterKey.pubKey?.toHex())
console.log('Chain Code:', Buffer.from(masterKey.chainCode).toString('hex'))
```

### Deriving Child Keys

```typescript
import { HD } from '@bsv/sdk'

const masterKey = HD.fromMnemonic(mnemonic)

// Derive following BIP44 path: m/44'/0'/0'/0/0
const purpose = masterKey.derive(44, true)    // 44' (hardened)
const coinType = purpose.derive(0, true)      // 0' (BSV)
const account = coinType.derive(0, true)      // 0' (first account)
const change = account.derive(0, false)       // 0 (receiving)
const address = change.derive(0, false)       // 0 (first address)

console.log('Address Private Key:', address.privKey?.toWif())
console.log('Address Public Key:', address.pubKey?.toHex())
```

### Using derivePath for Convenience

```typescript
import { HD } from '@bsv/sdk'

const masterKey = HD.fromMnemonic(mnemonic)

// Derive using path string (much cleaner!)
const firstAddress = masterKey.derivePath("m/44'/0'/0'/0/0")
const secondAddress = masterKey.derivePath("m/44'/0'/0'/0/1")
const changeAddress = masterKey.derivePath("m/44'/0'/0'/1/0")

console.log('First receiving:', firstAddress.privKey?.toWif())
console.log('Second receiving:', secondAddress.privKey?.toWif())
console.log('First change:', changeAddress.privKey?.toWif())
```

### Extended Keys (xprv, xpub)

```typescript
import { HD } from '@bsv/sdk'

const masterKey = HD.fromMnemonic(mnemonic)

// Get account-level extended keys
const account = masterKey.derivePath("m/44'/0'/0'")

// Export extended private key (xprv)
const xprv = account.toExtendedPrivateKey()
console.log('Extended Private Key:', xprv)
// Example: xprv9s21ZrQH143K3GJpoapnV8SFfukcVBSfeCficPSGfubmSFDxo1kuHnLisriDvSnRRuL2Qrg5ggqHKNVpxR86QEC8w35uxmGoggxtQTPvfUu

// Export extended public key (xpub)
const xpub = account.toExtendedPublicKey()
console.log('Extended Public Key:', xpub)
// Example: xpub661MyMwAqRbcFkPHucMnrGNzDwb6teAX1RbKQmqtEF8kK3Z7LZ59qafCjB9eCLXVXqZP3nBaLRLr8u9kv9T5uZSHZkzhNuWExuoHrb8DM45
```

### Watch-Only Wallets with xpub

```typescript
import { HD } from '@bsv/sdk'

// In a watch-only wallet, you only have the xpub (no private keys)
const xpub = 'xpub661MyMwAqRbcFkPHucMnrGNzDwb6teAX1RbKQmqtEF8kK3Z7LZ59qafCjB9eCLXVXqZP3nBaLRLr8u9kv9T5uZSHZkzhNuWExuoHrb8DM45'

const accountPubKey = HD.fromExtendedPublicKey(xpub)

// Can derive child public keys (addresses to watch)
const firstAddress = accountPubKey.derivePath("m/0/0")
const secondAddress = accountPubKey.derivePath("m/0/1")

console.log('First address pubkey:', firstAddress.pubKey?.toHex())
console.log('Second address pubkey:', secondAddress.pubKey?.toHex())

// But cannot derive private keys!
console.log('Private key:', firstAddress.privKey) // undefined
```

## Building an HD Wallet Manager

```typescript
import { HD, PrivateKey, PublicKey } from '@bsv/sdk'

class HDWallet {
  private masterKey: HD
  private accountIndex: number

  constructor(mnemonic: string, accountIndex: number = 0) {
    this.masterKey = HD.fromMnemonic(mnemonic)
    this.accountIndex = accountIndex
  }

  /**
   * Get receiving address at specific index
   */
  getReceivingAddress(index: number): {
    privateKey: PrivateKey
    publicKey: PublicKey
    path: string
  } {
    const path = `m/44'/0'/${this.accountIndex}'/0/${index}`
    const derived = this.masterKey.derivePath(path)

    if (!derived.privKey || !derived.pubKey) {
      throw new Error('Failed to derive key')
    }

    return {
      privateKey: derived.privKey,
      publicKey: derived.pubKey,
      path
    }
  }

  /**
   * Get change address at specific index
   */
  getChangeAddress(index: number): {
    privateKey: PrivateKey
    publicKey: PublicKey
    path: string
  } {
    const path = `m/44'/0'/${this.accountIndex}'/1/${index}`
    const derived = this.masterKey.derivePath(path)

    if (!derived.privKey || !derived.pubKey) {
      throw new Error('Failed to derive key')
    }

    return {
      privateKey: derived.privKey,
      publicKey: derived.pubKey,
      path
    }
  }

  /**
   * Get account extended public key (for watch-only wallet)
   */
  getAccountXpub(): string {
    const account = this.masterKey.derivePath(`m/44'/0'/${this.accountIndex}'`)
    return account.toExtendedPublicKey()
  }

  /**
   * Get multiple addresses at once
   */
  getAddressRange(start: number, count: number): Array<{
    index: number
    privateKey: string
    publicKey: string
    path: string
  }> {
    const addresses = []

    for (let i = start; i < start + count; i++) {
      const addr = this.getReceivingAddress(i)
      addresses.push({
        index: i,
        privateKey: addr.privateKey.toWif(),
        publicKey: addr.publicKey.toHex(),
        path: addr.path
      })
    }

    return addresses
  }
}

// Usage
const wallet = new HDWallet(
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
)

// Get first receiving address
const addr0 = wallet.getReceivingAddress(0)
console.log('First address:', addr0.publicKey.toHex())
console.log('Derivation path:', addr0.path)

// Get multiple addresses for gap limit scanning
const addresses = wallet.getAddressRange(0, 20)
addresses.forEach(addr => {
  console.log(`${addr.path}: ${addr.publicKey}`)
})

// Export xpub for watch-only wallet
const xpub = wallet.getAccountXpub()
console.log('Account xpub:', xpub)
```

## Special Derivation Paths

Different Bitcoin applications use different derivation paths:

### Standard BIP44 (Payments)
```typescript
"m/44'/0'/0'/0/0"  // First receiving address
"m/44'/0'/0'/1/0"  // First change address
```

### BAP Identity (Bitcoin Attestation Protocol)
```typescript
"m/0'/236'/0'/0/0"  // Identity key
"m/0'/236'/0'/1/0"  // Signing key
```

### 1Sat Ordinals (Common convention)
```typescript
"m/44'/0'/0'/0/0"   // Payment address
"m/44'/0'/0'/1/0"   // Ordinals address (some wallets use this)
```

### Custom Application Paths
```typescript
"m/44'/0'/0'/2/0"   // App-specific keys
"m/purpose'/coin'/account'/branch/index"
```

## Hands-On Exercise

Create an HD wallet that generates addresses for different purposes:

```typescript
import { HD } from '@bsv/sdk'

/**
 * Exercise: Multi-Purpose HD Wallet
 *
 * Create a wallet that manages:
 * 1. Payment receiving addresses
 * 2. Change addresses
 * 3. Identity keys (BAP-style)
 * 4. Ordinals addresses
 */

class MultiPurposeWallet {
  private master: HD

  constructor(mnemonic: string) {
    this.master = HD.fromMnemonic(mnemonic)
  }

  // TODO: Implement these methods

  /**
   * Get payment address at index
   */
  getPaymentAddress(index: number) {
    // Derive m/44'/0'/0'/0/{index}
    const path = `m/44'/0'/0'/0/${index}`
    const key = this.master.derivePath(path)
    return {
      path,
      privateKey: key.privKey?.toWif(),
      publicKey: key.pubKey?.toHex()
    }
  }

  /**
   * Get identity key (BAP convention)
   */
  getIdentityKey() {
    // Derive m/0'/236'/0'/0/0
    const path = "m/0'/236'/0'/0/0"
    const key = this.master.derivePath(path)
    return {
      path,
      privateKey: key.privKey?.toWif(),
      publicKey: key.pubKey?.toHex()
    }
  }

  /**
   * Get ordinals address
   */
  getOrdinalsAddress(index: number) {
    // Derive m/44'/0'/0'/1/{index}
    const path = `m/44'/0'/0'/1/${index}`
    const key = this.master.derivePath(path)
    return {
      path,
      privateKey: key.privKey?.toWif(),
      publicKey: key.pubKey?.toHex()
    }
  }

  /**
   * Display wallet structure
   */
  displayStructure() {
    console.log('=== Wallet Structure ===\n')

    console.log('Payment Addresses:')
    for (let i = 0; i < 3; i++) {
      const addr = this.getPaymentAddress(i)
      console.log(`  ${addr.path}: ${addr.publicKey?.substring(0, 20)}...`)
    }

    console.log('\nIdentity Key:')
    const identity = this.getIdentityKey()
    console.log(`  ${identity.path}: ${identity.publicKey?.substring(0, 20)}...`)

    console.log('\nOrdinals Addresses:')
    for (let i = 0; i < 2; i++) {
      const addr = this.getOrdinalsAddress(i)
      console.log(`  ${addr.path}: ${addr.publicKey?.substring(0, 20)}...`)
    }
  }
}

// Test the wallet
const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const wallet = new MultiPurposeWallet(mnemonic)
wallet.displayStructure()
```

## Knowledge Check

**Question 1**: What does HD stand for in HD Wallet?
- A) High Definition
- B) Hierarchical Deterministic ✓
- C) Hard Drive
- D) Hashed Distribution

**Question 2**: What is the main benefit of HD wallets?
- A) Faster transactions
- B) Lower fees
- C) Single backup for all keys ✓
- D) Better encryption

**Question 3**: In BIP44 path m/44'/0'/0'/0/5, what does the 5 represent?
- A) Account index
- B) Coin type
- C) Change chain
- D) Address index ✓

**Question 4**: What's the difference between hardened and non-hardened derivation?
- A) Hardened uses 512-bit keys
- B) Hardened requires parent private key ✓
- C) Non-hardened is more secure
- D) There is no difference

**Question 5**: What can you derive from an extended public key (xpub)?
- A) Parent private key
- B) Child private keys
- C) Child public keys ✓
- D) Master seed

## Key Takeaways

1. **HD wallets** generate infinite keys from a single seed
2. **BIP32** defines the hierarchical derivation standard
3. **BIP44** provides a structured multi-account hierarchy
4. **Hardened derivation** (') provides isolation between branches
5. **Extended keys** (xprv/xpub) enable advanced wallet features
6. **Derivation paths** organize keys by purpose and account
7. **Watch-only wallets** use xpub to monitor without spending
8. **@bsv/sdk HD class** implements all BIP32/44 functionality

## Next Steps

In the next lesson, we'll learn about:
- **WIF format** - Wallet Import Format for private keys
- **Address types** - P2PKH, P2SH, and how to generate them
- **Base58Check encoding** - The encoding used for addresses
- **Address derivation** - From public keys to Bitcoin addresses

## Additional Resources

- [BIP32 Specification](https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki)
- [BIP44 Specification](https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki)
- [Interactive BIP32 Tool](https://iancoleman.io/bip39/)
- [@bsv/sdk HD Documentation](https://github.com/bitcoin-sv/ts-sdk)
- [Mastering Bitcoin: HD Wallets](https://github.com/bitcoinbook/bitcoinbook/blob/develop/ch05.asciidoc)

---

**Note**: Always use hardened derivation for account-level branches. This prevents a single leaked child key from compromising your entire account structure.
