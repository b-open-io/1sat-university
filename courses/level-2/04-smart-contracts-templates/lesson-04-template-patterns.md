# Lesson 4.4: Common Template Patterns

## Introduction

Now that you understand Script fundamentals and locking patterns, this lesson focuses on production-ready template implementations. We'll build reusable templates for escrow, atomic swaps, payment channels, and protocol-specific patterns like AIP, MAP, and SIGMA signing.

## Learning Objectives

- Build production-ready template classes
- Implement escrow contract templates
- Create atomic swap templates
- Design payment channel templates
- Integrate protocol templates (AIP, MAP, SIGMA)
- Handle edge cases and errors
- Optimize for transaction size and fees

## Template Architecture

### Base Template Pattern

```typescript
import {
  ScriptTemplate,
  LockingScript,
  UnlockingScript,
  Transaction,
  PrivateKey,
  TransactionSignature,
  OP
} from '@bsv/sdk'
import { sha256 } from '@bsv/sdk/primitives/Hash'

// Base class for all custom templates
abstract class BaseTemplate implements ScriptTemplate {
  abstract lock(...params: any[]): LockingScript

  abstract unlock(...params: any[]): {
    sign: (tx: Transaction, inputIndex: number) => Promise<UnlockingScript>
    estimateLength: () => Promise<number>
  }

  // Helper: Create transaction signature
  protected async createSignature(
    tx: Transaction,
    inputIndex: number,
    privateKey: PrivateKey,
    scope: number = TransactionSignature.SIGHASH_ALL | TransactionSignature.SIGHASH_FORKID
  ): Promise<number[]> {
    const input = tx.inputs[inputIndex]

    if (!input.sourceTransaction) {
      throw new Error('Source transaction required for signing')
    }

    const sourceTXID = input.sourceTransaction.id('hex')
    const sourceOutput = input.sourceTransaction.outputs[input.sourceOutputIndex]

    const preimage = TransactionSignature.format({
      sourceTXID,
      sourceOutputIndex: input.sourceOutputIndex,
      sourceSatoshis: sourceOutput.satoshis,
      transactionVersion: tx.version,
      otherInputs: tx.inputs.filter((_, i) => i !== inputIndex),
      inputIndex,
      outputs: tx.outputs,
      inputSequence: input.sequence,
      subscript: sourceOutput.lockingScript,
      lockTime: tx.lockTime,
      scope
    })

    const rawSig = privateKey.sign(sha256(preimage))
    const sig = new TransactionSignature(rawSig.r, rawSig.s, scope)

    return sig.toChecksigFormat()
  }

  // Helper: Encode number for script
  protected encodeNumber(num: number): Array<{ op: number, data?: number[] }> {
    if (num === 0) return [{ op: OP.OP_0 }]
    if (num >= 1 && num <= 16) return [{ op: OP.OP_1 + num - 1 }]
    if (num === -1) return [{ op: OP.OP_1NEGATE }]

    const negative = num < 0
    let value = Math.abs(num)
    const bytes: number[] = []

    while (value > 0) {
      bytes.unshift(value & 0xff)
      value = value >> 8
    }

    if (bytes[0] & 0x80) {
      bytes.unshift(negative ? 0x80 : 0x00)
    } else if (negative) {
      bytes[0] |= 0x80
    }

    return [{ op: bytes.length, data: bytes }]
  }

  // Helper: Validate address
  protected validateAddress(address: string): void {
    if (!/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address)) {
      throw new Error(`Invalid address format: ${address}`)
    }
  }

  // Helper: Validate public key hash
  protected validatePubKeyHash(hash: number[]): void {
    if (hash.length !== 20) {
      throw new Error('Public key hash must be 20 bytes')
    }
  }

  // Helper: Validate secret hash
  protected validateSecretHash(hash: number[]): void {
    if (hash.length !== 32) {
      throw new Error('Secret hash must be 32 bytes (SHA256)')
    }
  }
}
```

## Escrow Template

### 2-of-3 Escrow with Timeout

```typescript
import { Script, OP } from '@bsv/sdk'

class EscrowTemplate extends BaseTemplate {
  /**
   * Creates 2-of-3 escrow with buyer auto-refund timeout
   * @param buyerPubKey - Buyer's public key
   * @param sellerPubKey - Seller's public key
   * @param arbiterPubKey - Arbiter's public key
   * @param refundBlock - Block height for auto-refund (0 = no timeout)
   * @param buyerPubKeyHash - Buyer's pubkey hash for refund path
   */
  lock(
    buyerPubKey: number[],
    sellerPubKey: number[],
    arbiterPubKey: number[],
    refundBlock: number = 0,
    buyerPubKeyHash?: number[]
  ): LockingScript {
    // Validate inputs
    if (buyerPubKey.length !== 33) throw new Error('Invalid buyer public key')
    if (sellerPubKey.length !== 33) throw new Error('Invalid seller public key')
    if (arbiterPubKey.length !== 33) throw new Error('Invalid arbiter public key')

    if (refundBlock > 0) {
      if (refundBlock < 0 || refundBlock > 500000000) {
        throw new Error('Invalid refund block height')
      }
      if (!buyerPubKeyHash) {
        throw new Error('Buyer pubkey hash required for refund path')
      }
      this.validatePubKeyHash(buyerPubKeyHash)
    }

    const script: any[] = []

    if (refundBlock > 0 && buyerPubKeyHash) {
      // With timeout refund
      script.push(
        { op: OP.OP_IF },
          // 2-of-3 multisig path
          { op: OP.OP_2 },
          { op: buyerPubKey.length, data: buyerPubKey },
          { op: sellerPubKey.length, data: sellerPubKey },
          { op: arbiterPubKey.length, data: arbiterPubKey },
          { op: OP.OP_3 },
          { op: OP.OP_CHECKMULTISIG },
        { op: OP.OP_ELSE },
          // Auto-refund after timeout
          ...this.encodeNumber(refundBlock),
          { op: OP.OP_CHECKLOCKTIMEVERIFY },
          { op: OP.OP_DROP },
          { op: OP.OP_DUP },
          { op: OP.OP_HASH160 },
          { op: 20, data: buyerPubKeyHash },
          { op: OP.OP_EQUALVERIFY },
          { op: OP.OP_CHECKSIG },
        { op: OP.OP_ENDIF }
      )
    } else {
      // Simple 2-of-3 multisig
      script.push(
        { op: OP.OP_2 },
        { op: buyerPubKey.length, data: buyerPubKey },
        { op: sellerPubKey.length, data: sellerPubKey },
        { op: arbiterPubKey.length, data: arbiterPubKey },
        { op: OP.OP_3 },
        { op: OP.OP_CHECKMULTISIG }
      )
    }

    return new LockingScript(script)
  }

  /**
   * Creates unlocking script for escrow
   * @param privateKeys - Array of 2 private keys for multisig, or 1 for refund
   * @param useRefund - Use timeout refund path
   */
  unlock(
    privateKeys: PrivateKey[],
    useRefund: boolean = false
  ): {
    sign: (tx: Transaction, inputIndex: number) => Promise<UnlockingScript>
    estimateLength: () => Promise<number>
  } {
    if (useRefund) {
      if (privateKeys.length !== 1) {
        throw new Error('Refund path requires exactly 1 private key')
      }
    } else {
      if (privateKeys.length !== 2) {
        throw new Error('Multisig path requires exactly 2 private keys')
      }
    }

    return {
      sign: async (tx: Transaction, inputIndex: number) => {
        if (useRefund) {
          // Refund path: <sig> <pubkey> OP_FALSE
          const sig = await this.createSignature(tx, inputIndex, privateKeys[0])
          const pubKey = privateKeys[0].toPublicKey().encode(true) as number[]

          return new UnlockingScript([
            { op: sig.length, data: sig },
            { op: pubKey.length, data: pubKey },
            { op: OP.OP_FALSE }
          ])
        } else {
          // Multisig path: OP_0 <sig1> <sig2> OP_TRUE
          const sig1 = await this.createSignature(tx, inputIndex, privateKeys[0])
          const sig2 = await this.createSignature(tx, inputIndex, privateKeys[1])

          return new UnlockingScript([
            { op: OP.OP_0 },  // CHECKMULTISIG bug
            { op: sig1.length, data: sig1 },
            { op: sig2.length, data: sig2 },
            { op: OP.OP_TRUE }
          ])
        }
      },

      estimateLength: async () => {
        return useRefund ? 110 : 150  // Approximate unlocking script size
      }
    }
  }
}

// Usage example
const escrow = new EscrowTemplate()

// Create escrow with 30-day timeout
const lockingScript = escrow.lock(
  buyerKey.toPublicKey().encode(true) as number[],
  sellerKey.toPublicKey().encode(true) as number[],
  arbiterKey.toPublicKey().encode(true) as number[],
  850000,  // Refund block
  Array.from(buyerKey.toPublicKey().toHash())
)

// Buyer + Seller release funds
const releaseUnlocker = escrow.unlock([buyerKey, sellerKey], false)

// Buyer claims refund after timeout
const refundUnlocker = escrow.unlock([buyerKey], true)
```

## Atomic Swap Template

### Cross-Chain HTLC

```typescript
class AtomicSwapTemplate extends BaseTemplate {
  /**
   * Creates hash time-locked contract for atomic swaps
   * @param secretHash - SHA256 hash of secret preimage
   * @param recipientPubKeyHash - Recipient's pubkey hash
   * @param refundBlock - Block height for refund timeout
   * @param refundPubKeyHash - Refund recipient's pubkey hash
   */
  lock(
    secretHash: number[],
    recipientPubKeyHash: number[],
    refundBlock: number,
    refundPubKeyHash: number[]
  ): LockingScript {
    this.validateSecretHash(secretHash)
    this.validatePubKeyHash(recipientPubKeyHash)
    this.validatePubKeyHash(refundPubKeyHash)

    if (refundBlock < 0 || refundBlock > 500000000) {
      throw new Error('Invalid refund block')
    }

    return new LockingScript([
      { op: OP.OP_IF },
        // Success path: reveal secret
        { op: OP.OP_SHA256 },
        { op: 32, data: secretHash },
        { op: OP.OP_EQUALVERIFY },
        { op: OP.OP_DUP },
        { op: OP.OP_HASH160 },
        { op: 20, data: recipientPubKeyHash },
      { op: OP.OP_ELSE },
        // Refund path: after timeout
        ...this.encodeNumber(refundBlock),
        { op: OP.OP_CHECKLOCKTIMEVERIFY },
        { op: OP.OP_DROP },
        { op: OP.OP_DUP },
        { op: OP.OP_HASH160 },
        { op: 20, data: refundPubKeyHash },
      { op: OP.OP_ENDIF },
      { op: OP.OP_EQUALVERIFY },
      { op: OP.OP_CHECKSIG }
    ])
  }

  /**
   * Creates unlocking script
   * @param privateKey - Private key for signing
   * @param secret - Secret preimage (for success path)
   * @param useRefund - Use refund path instead
   */
  unlock(
    privateKey: PrivateKey,
    secret?: string,
    useRefund: boolean = false
  ): {
    sign: (tx: Transaction, inputIndex: number) => Promise<UnlockingScript>
    estimateLength: () => Promise<number>
  } {
    if (!useRefund && !secret) {
      throw new Error('Secret required for success path')
    }

    return {
      sign: async (tx: Transaction, inputIndex: number) => {
        const signature = await this.createSignature(tx, inputIndex, privateKey)
        const publicKey = privateKey.toPublicKey().encode(true) as number[]

        if (useRefund) {
          // Refund path: <sig> <pubKey> OP_FALSE
          return new UnlockingScript([
            { op: signature.length, data: signature },
            { op: publicKey.length, data: publicKey },
            { op: OP.OP_FALSE }
          ])
        } else {
          // Success path: <sig> <pubKey> <secret> OP_TRUE
          const secretBytes = Buffer.from(secret!, 'utf8')

          return new UnlockingScript([
            { op: signature.length, data: signature },
            { op: publicKey.length, data: publicKey },
            { op: secretBytes.length, data: Array.from(secretBytes) },
            { op: OP.OP_TRUE }
          ])
        }
      },

      estimateLength: async () => {
        const baseSize = 73 + 33 + 4  // sig + pubkey + ops
        return useRefund ? baseSize : baseSize + (secret?.length || 32)
      }
    }
  }
}

// Atomic swap protocol example
async function performAtomicSwap() {
  const swap = new AtomicSwapTemplate()

  // Step 1: Alice generates secret
  const secret = 'atomic-swap-secret-' + Date.now()
  const secretHash = Array.from(sha256(Buffer.from(secret)))

  // Step 2: Alice locks BSV (48 hour timeout)
  const aliceLock = swap.lock(
    secretHash,
    Array.from(bobKey.toPublicKey().toHash()),
    currentBlock + 288,  // ~48 hours
    Array.from(aliceKey.toPublicKey().toHash())
  )

  // Step 3: Bob creates matching lock on other chain (24 hour timeout)
  const bobLock = swap.lock(
    secretHash,  // Same hash!
    Array.from(aliceKey.toPublicKey().toHash()),
    currentBlock + 144,  // ~24 hours
    Array.from(bobKey.toPublicKey().toHash())
  )

  // Step 4: Alice claims Bob's coins (reveals secret)
  const aliceUnlocker = swap.unlock(aliceKey, secret, false)
  const aliceClaimTx = await buildClaimTransaction(bobLock, aliceUnlocker)
  await aliceClaimTx.broadcast()

  // Step 5: Bob sees secret in Alice's transaction
  const revealedSecret = extractSecretFromTx(aliceClaimTx)

  // Step 6: Bob uses secret to claim Alice's BSV
  const bobUnlocker = swap.unlock(bobKey, revealedSecret, false)
  const bobClaimTx = await buildClaimTransaction(aliceLock, bobUnlocker)
  await bobClaimTx.broadcast()

  console.log('Atomic swap complete!')
}
```

## Payment Channel Template

### Bidirectional Payment Channel

```typescript
class PaymentChannelTemplate extends BaseTemplate {
  /**
   * Creates bidirectional payment channel
   * @param party1PubKey - Party 1's public key
   * @param party2PubKey - Party 2's public key
   * @param sequenceDelay - Relative locktime for dispute period
   */
  lock(
    party1PubKey: number[],
    party2PubKey: number[],
    sequenceDelay: number
  ): LockingScript {
    if (party1PubKey.length !== 33) throw new Error('Invalid party 1 key')
    if (party2PubKey.length !== 33) throw new Error('Invalid party 2 key')
    if (sequenceDelay < 1 || sequenceDelay > 0xffff) {
      throw new Error('Invalid sequence delay')
    }

    return new LockingScript([
      { op: OP.OP_IF },
        // Cooperative close: both parties agree
        { op: OP.OP_2 },
        { op: party1PubKey.length, data: party1PubKey },
        { op: party2PubKey.length, data: party2PubKey },
        { op: OP.OP_2 },
        { op: OP.OP_CHECKMULTISIG },
      { op: OP.OP_ELSE },
        // Unilateral close: one party with delay
        ...this.encodeNumber(sequenceDelay),
        { op: OP.OP_CHECKSEQUENCEVERIFY },
        { op: OP.OP_DROP },
        { op: OP.OP_DUP },
        { op: OP.OP_HASH160 },
        // Accept either party's key
        { op: OP.OP_DUP },
        { op: 20, data: Array.from(party1PubKey.slice(0, 20)) },
        { op: OP.OP_EQUAL },
        { op: OP.OP_SWAP },
        { op: 20, data: Array.from(party2PubKey.slice(0, 20)) },
        { op: OP.OP_EQUAL },
        { op: OP.OP_OR },
        { op: OP.OP_VERIFY },
        { op: OP.OP_CHECKSIG },
      { op: OP.OP_ENDIF }
    ])
  }

  /**
   * Creates unlocking script
   * @param privateKeys - 2 keys for cooperative, or 1 for unilateral
   * @param cooperative - Use cooperative close
   */
  unlock(
    privateKeys: PrivateKey[],
    cooperative: boolean = true
  ): {
    sign: (tx: Transaction, inputIndex: number) => Promise<UnlockingScript>
    estimateLength: () => Promise<number>
  } {
    if (cooperative && privateKeys.length !== 2) {
      throw new Error('Cooperative close requires 2 private keys')
    }
    if (!cooperative && privateKeys.length !== 1) {
      throw new Error('Unilateral close requires 1 private key')
    }

    return {
      sign: async (tx: Transaction, inputIndex: number) => {
        if (cooperative) {
          // Cooperative: OP_0 <sig1> <sig2> OP_TRUE
          const sig1 = await this.createSignature(tx, inputIndex, privateKeys[0])
          const sig2 = await this.createSignature(tx, inputIndex, privateKeys[1])

          return new UnlockingScript([
            { op: OP.OP_0 },
            { op: sig1.length, data: sig1 },
            { op: sig2.length, data: sig2 },
            { op: OP.OP_TRUE }
          ])
        } else {
          // Unilateral: <sig> <pubKey> OP_FALSE
          const sig = await this.createSignature(tx, inputIndex, privateKeys[0])
          const pubKey = privateKeys[0].toPublicKey().encode(true) as number[]

          return new UnlockingScript([
            { op: sig.length, data: sig },
            { op: pubKey.length, data: pubKey },
            { op: OP.OP_FALSE }
          ])
        }
      },

      estimateLength: async () => {
        return cooperative ? 150 : 110
      }
    }
  }
}

// Usage: Lightning-style payment channel
const channel = new PaymentChannelTemplate()

// Create channel with 144 block dispute period (~24 hours)
const channelLock = channel.lock(
  aliceKey.toPublicKey().encode(true) as number[],
  bobKey.toPublicKey().encode(true) as number[],
  144
)

// Cooperative close (instant)
const cooperativeClose = channel.unlock([aliceKey, bobKey], true)

// Unilateral close (with delay)
const unilateralClose = channel.unlock([aliceKey], false)
```

## Protocol Templates

### AIP (Author Identity Protocol)

```typescript
class AIPTemplate extends BaseTemplate {
  /**
   * Creates AIP signature template
   * @param identityKey - Identity private key
   * @param algorithm - Signature algorithm (default: BITCOIN_ECDSA)
   * @param address - Signing address
   */
  async createAIPSignature(
    data: Buffer[],
    identityKey: PrivateKey,
    algorithm: string = 'BITCOIN_ECDSA',
    address?: string
  ): Promise<{
    algorithm: string
    address: string
    signature: string
    indexes: number[]
  }> {
    // Use identity address if not provided
    const signingAddress = address || identityKey.toAddress()

    // Concatenate all data fields
    const dataToSign = Buffer.concat(data)

    // Create signature
    const signature = identityKey.sign(sha256(dataToSign))
    const sigHex = signature.toDER()

    // AIP uses specific indexes for signed fields
    const indexes = data.map((_, i) => i)

    return {
      algorithm,
      address: signingAddress,
      signature: sigHex,
      indexes
    }
  }

  /**
   * Builds AIP protocol output
   */
  buildAIPOutput(
    data: Buffer[],
    signature: {
      algorithm: string
      address: string
      signature: string
      indexes: number[]
    }
  ): Script {
    return new Script([
      { op: OP.OP_FALSE },
      { op: OP.OP_RETURN },
      // AIP prefix
      { op: Buffer.from('15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva').length,
        data: Array.from(Buffer.from('15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva')) },
      // Signature
      { op: Buffer.from(signature.signature).length,
        data: Array.from(Buffer.from(signature.signature)) },
      // Algorithm
      { op: Buffer.from(signature.algorithm).length,
        data: Array.from(Buffer.from(signature.algorithm)) },
      // Address
      { op: Buffer.from(signature.address).length,
        data: Array.from(Buffer.from(signature.address)) },
      // Indexes
      { op: Buffer.from(JSON.stringify(signature.indexes)).length,
        data: Array.from(Buffer.from(JSON.stringify(signature.indexes))) }
    ])
  }

  lock(): LockingScript {
    throw new Error('AIP is OP_RETURN only, no locking script')
  }

  unlock(): any {
    throw new Error('AIP outputs cannot be spent')
  }
}
```

### MAP (Magic Attribute Protocol)

```typescript
class MAPTemplate extends BaseTemplate {
  /**
   * Creates MAP metadata output
   * @param attributes - Key-value pairs for metadata
   */
  buildMAPOutput(attributes: Record<string, string>): Script {
    const chunks: any[] = [
      { op: OP.OP_FALSE },
      { op: OP.OP_RETURN },
      // MAP prefix
      { op: 3, data: [0x31, 0x53, 0x45, 0x54] }, // "1SET"
      // APP prefix (optional)
      { op: 3, data: [0x61, 0x70, 0x70] }, // "app"
      { op: Buffer.from('1sat-university').length,
        data: Array.from(Buffer.from('1sat-university')) }
    ]

    // Add each attribute as key-value pair
    for (const [key, value] of Object.entries(attributes)) {
      chunks.push(
        { op: Buffer.from(key).length, data: Array.from(Buffer.from(key)) },
        { op: Buffer.from(value).length, data: Array.from(Buffer.from(value)) }
      )
    }

    return new Script(chunks)
  }

  /**
   * Common MAP patterns
   */
  buildPostMAP(content: string, type: string = 'post'): Script {
    return this.buildMAPOutput({
      type,
      content,
      timestamp: Date.now().toString()
    })
  }

  buildFileMAP(fileName: string, fileType: string, fileSize: number): Script {
    return this.buildMAPOutput({
      type: 'file',
      name: fileName,
      filetype: fileType,
      size: fileSize.toString()
    })
  }

  lock(): LockingScript {
    throw new Error('MAP is OP_RETURN only, no locking script')
  }

  unlock(): any {
    throw new Error('MAP outputs cannot be spent')
  }
}
```

### SIGMA Protocol

```typescript
class SIGMATemplate extends BaseTemplate {
  /**
   * Creates SIGMA signature for ordinals
   * @param ordinalKey - Ordinal private key (for signing)
   * @param data - Data to sign
   */
  async createSIGMASignature(
    data: Buffer[],
    ordinalKey: PrivateKey
  ): Promise<{
    address: string
    signature: string
    vin: number
  }> {
    const dataToSign = Buffer.concat(data)
    const signature = ordinalKey.sign(sha256(dataToSign))

    return {
      address: ordinalKey.toAddress(),
      signature: signature.toDER(),
      vin: 0  // Input index being signed
    }
  }

  /**
   * Builds SIGMA protocol output (similar to AIP but for ordinals)
   */
  buildSIGMAOutput(
    data: Buffer[],
    signature: {
      address: string
      signature: string
      vin: number
    }
  ): Script {
    return new Script([
      { op: OP.OP_FALSE },
      { op: OP.OP_RETURN },
      // SIGMA prefix (using ORD address)
      { op: Buffer.from('1SIGMAXXXXXXXXXXXXXXXXXXXXXXXcm8x').length,
        data: Array.from(Buffer.from('1SIGMAXXXXXXXXXXXXXXXXXXXXXXXcm8x')) },
      // Signature
      { op: Buffer.from(signature.signature).length,
        data: Array.from(Buffer.from(signature.signature)) },
      // Address
      { op: Buffer.from(signature.address).length,
        data: Array.from(Buffer.from(signature.address)) },
      // VIN
      { op: 1, data: [signature.vin] }
    ])
  }

  lock(): LockingScript {
    throw new Error('SIGMA is OP_RETURN only, no locking script')
  }

  unlock(): any {
    throw new Error('SIGMA outputs cannot be spent')
  }
}
```

## Combined Template: Signed Escrow

Combining escrow with AIP signatures:

```typescript
class SignedEscrowTemplate extends BaseTemplate {
  private escrow = new EscrowTemplate()
  private aip = new AIPTemplate()

  async createSignedEscrow(
    buyerKey: PrivateKey,
    sellerKey: PrivateKey,
    arbiterKey: PrivateKey,
    identityKey: PrivateKey,
    escrowDetails: {
      itemDescription: string
      price: number
      terms: string
    }
  ): Promise<{ lockingScript: LockingScript, metadataOutput: Script }> {
    // Create escrow locking script
    const lockingScript = this.escrow.lock(
      buyerKey.toPublicKey().encode(true) as number[],
      sellerKey.toPublicKey().encode(true) as number[],
      arbiterKey.toPublicKey().encode(true) as number[]
    )

    // Create AIP signature for escrow metadata
    const metadataFields = [
      Buffer.from(escrowDetails.itemDescription),
      Buffer.from(escrowDetails.price.toString()),
      Buffer.from(escrowDetails.terms),
      Buffer.from(lockingScript.toHex())
    ]

    const signature = await this.aip.createAIPSignature(
      metadataFields,
      identityKey
    )

    const metadataOutput = this.aip.buildAIPOutput(metadataFields, signature)

    return { lockingScript, metadataOutput }
  }

  lock(): LockingScript {
    throw new Error('Use createSignedEscrow instead')
  }

  unlock(
    privateKeys: PrivateKey[],
    useRefund: boolean = false
  ): {
    sign: (tx: Transaction, inputIndex: number) => Promise<UnlockingScript>
    estimateLength: () => Promise<number>
  } {
    return this.escrow.unlock(privateKeys, useRefund)
  }
}
```

## Hands-On Exercises

### Exercise 1: Timed Release Escrow

Create an escrow template with staged releases:
- 30% on acceptance
- 30% after 30 days
- 40% after 60 days

```typescript
// Your implementation
class StagedEscrowTemplate extends BaseTemplate {
  // TODO: Implement
}
```

### Exercise 2: Multi-Asset Swap

Create a template for swapping BSV + Token A for BSV + Token B atomically.

```typescript
// Your implementation
class MultiAssetSwapTemplate extends BaseTemplate {
  // TODO: Implement
}
```

### Exercise 3: Reputation-Weighted Escrow

Create an escrow where arbiter weight depends on reputation score stored on-chain.

```typescript
// Your implementation
class ReputationEscrowTemplate extends BaseTemplate {
  // TODO: Implement
}
```

## Quiz

1. What is the benefit of using template classes?
   a) Faster execution
   b) Reusability and testing
   c) Smaller script size
   d) Lower fees

2. In atomic swaps, why must Bob's timeout be shorter than Alice's?
   a) Random convention
   b) Prevents Alice from stealing after revealing secret
   c) Bitcoin protocol requirement
   d) Reduces transaction fees

3. What does AIP provide?
   a) Payment routing
   b) Author identity signatures
   c) Automatic refunds
   d) Fee optimization

4. In payment channels, what does CSV enable?
   a) Immediate settlement
   b) Dispute resolution period
   c) Fee reduction
   d) Multi-party channels

5. What is MAP used for?
   a) Transaction routing
   b) Metadata attributes
   c) Multi-signatures
   d) Time locks

## Key Takeaways

1. **Template classes encapsulate reusable patterns** with clean interfaces
2. **Escrow enables trustless commerce** with arbiter fallback
3. **Atomic swaps allow cross-chain trading** without intermediaries
4. **Payment channels enable instant micro-payments** with final settlement
5. **Protocol templates (AIP, MAP, SIGMA) add metadata** and identity
6. **Composition combines templates** for advanced functionality
7. **Proper validation prevents runtime errors** and lost funds

## What's Next

In the next lesson, we'll cover testing strategies, security reviews, and deployment best practices for production templates.

[→ Continue to Lesson 4.5: Testing and Deployment](./lesson-05-testing-deployment.md)

---

## Additional Resources

- [ts-templates Repository](https://github.com/bitcoin-sv/ts-templates) - Reference implementations
- [AIP Specification](https://github.com/BitcoinFiles/AUTHOR_IDENTITY_PROTOCOL) - Author identity protocol
- [MAP Specification](https://github.com/rohenaz/MAP) - Magic attribute protocol
- [Lightning Network Paper](https://lightning.network/lightning-network-paper.pdf) - Payment channel concepts
