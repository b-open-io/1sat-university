# Lesson 8.3: Transaction Templates in TypeScript SDK

## Introduction

Transaction templates in the BSV TypeScript SDK provide a powerful abstraction for creating reusable transaction patterns. Instead of manually constructing scripts every time, templates encapsulate the logic for both locking (spending conditions) and unlocking (signature generation) in clean, testable interfaces.

## Learning Objectives

- The ScriptTemplate interface design
- Using built-in templates (P2PKH, PushDrop)
- Creating custom templates for specific use cases
- Template composition patterns
- Proper error handling and validation

## The ScriptTemplate Interface

### Core Design

The `ScriptTemplate` interface defines a standard pattern:

```typescript
interface ScriptTemplate {
  // Creates locking script (spending conditions)
  lock: (...params: any[]) => LockingScript | Promise<LockingScript>
  
  // Creates unlocking script generator
  unlock: (...params: any[]) => ScriptTemplateUnlock
}

interface ScriptTemplateUnlock {
  // Generates signature for specific transaction
  sign: (tx: Transaction, inputIndex: number) => Promise<UnlockingScript>
  
  // Estimates unlocking script size for fee calculation
  estimateLength: () => Promise<number>
}
```

### Why This Pattern?

1. **Separation of Concerns**: Locking and unlocking logic are separate
2. **Reusability**: Templates can be used across different transactions
3. **Testability**: Each part can be tested independently
4. **Fee Estimation**: Accurate fee calculation before signing
5. **Type Safety**: TypeScript provides compile-time validation

## Built-in Templates

### P2PKH (Pay to Public Key Hash)

The most common template for standard Bitcoin payments:

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

// Create template instance
const p2pkh = new P2PKH()

// Example: Creating a locking script
const address = '1ExampleBitcoinAddressXXXXXXXXXXXX'
const lockingScript = p2pkh.lock(address)

console.log('Locking script:', lockingScript.toHex())
// Output: 76a914... (OP_DUP OP_HASH160 <pubkeyhash> OP_EQUALVERIFY OP_CHECKSIG)

// Example: Creating unlocking script
const privateKey = PrivateKey.fromWif('L1...')
const unlocker = p2pkh.unlock(
  privateKey,     // Private key for signing
  'all',          // Sign all outputs
  false           // Not anyone-can-pay
)

// Use in transaction
const tx = new Transaction()
// ... add inputs and outputs ...

// Sign specific input
const unlockingScript = await unlocker.sign(tx, 0)
const estimatedSize = await unlocker.estimateLength()

console.log('Unlocking script size:', estimatedSize) // ~108 bytes
```

### Advanced P2PKH Options

```typescript
// Different signature types
const unlockAll = p2pkh.unlock(privateKey, 'all')      // Sign all outputs
const unlockNone = p2pkh.unlock(privateKey, 'none')    // Sign no outputs
const unlockSingle = p2pkh.unlock(privateKey, 'single') // Sign only corresponding output

// Anyone-can-pay flag
const anyoneCanPay = p2pkh.unlock(
  privateKey,
  'all',
  true  // Anyone can add more inputs
)

// Specify source transaction details (for performance)
const optimized = p2pkh.unlock(
  privateKey,
  'all',
  false,
  1000,           // Source satoshis
  lockingScript   // Source locking script
)
```

### PushDrop Template

The PushDrop template combines data storage with payment:

```typescript
import { PushDrop, Utils } from '@bsv/sdk'

// Create PushDrop template with wallet
const pushDrop = new PushDrop(wallet, 'originator-id')
const protocolID: [2, string] = [2, 'pushdrop-example']
const keyID = 'message-123'
const counterparty = 'self'

// Data to embed
const data = [
  Utils.toArray('Hello', 'utf8'),
  Utils.toArray('World', 'utf8'),
  Utils.toArray(JSON.stringify({ type: 'message', id: 123 }), 'utf8')
]

// Create locking script with embedded data
const lockingScript = await pushDrop.lock(
  data,
  protocolID,        // [security level, protocol name]
  keyID,             // Key identifier
  counterparty,      // 'self', 'anyone', or a counterparty public key
  true,              // For self
  true,              // Include signatures
  'after'            // Put the public-key lock after the data
)

// Create unlocker
const unlocker = pushDrop.unlock(
  protocolID,
  keyID,
  counterparty,
  'all',             // Sign outputs
  false              // Not anyone-can-pay
)

// The resulting script structure:
// <data1> <data2> <data3> <signature> OP_2DROP OP_2DROP <pubkey> OP_CHECKSIG
```

## Creating Custom Templates

### Example: Hash-locked Contract

Let's create a template for hash-locked payments:

```typescript
import { 
  ScriptTemplate, 
  LockingScript, 
  UnlockingScript, 
  OP, 
  Transaction,
  PrivateKey,
  TransactionSignature
} from '@bsv/sdk'
import { sha256 } from '@bsv/sdk/primitives/Hash'

class HashLock implements ScriptTemplate {
  /**
   * Creates a hash-locked script
   * @param secretHash - SHA256 hash of the secret
   * @param publicKeyHash - Recipient's public key hash
   * @param timeoutBlock - Block height timeout
   * @param refundPubKeyHash - Refund recipient's public key hash
   */
  lock(
    secretHash: number[],
    publicKeyHash: number[],
    timeoutBlock: number,
    refundPubKeyHash: number[]
  ): LockingScript {
    // Validate inputs
    if (secretHash.length !== 32) {
      throw new Error('Secret hash must be 32 bytes')
    }
    if (publicKeyHash.length !== 20) {
      throw new Error('Public key hash must be 20 bytes')
    }
    if (refundPubKeyHash.length !== 20) {
      throw new Error('Refund public key hash must be 20 bytes')
    }
    if (timeoutBlock < 0 || timeoutBlock > 500000000) {
      throw new Error('Invalid timeout block')
    }

    // Build script: 
    // OP_IF
    //   OP_SHA256 <secretHash> OP_EQUALVERIFY
    //   OP_DUP OP_HASH160 <publicKeyHash> OP_EQUALVERIFY OP_CHECKSIG
    // OP_ELSE
    //   <timeoutBlock> OP_CHECKLOCKTIMEVERIFY OP_DROP
    //   OP_DUP OP_HASH160 <refundPubKeyHash> OP_EQUALVERIFY OP_CHECKSIG
    // OP_ENDIF

    return new LockingScript([
      { op: OP.OP_IF },
      
      // Hash check branch
      { op: OP.OP_SHA256 },
      { op: secretHash.length, data: secretHash },
      { op: OP.OP_EQUALVERIFY },
      { op: OP.OP_DUP },
      { op: OP.OP_HASH160 },
      { op: publicKeyHash.length, data: publicKeyHash },
      { op: OP.OP_EQUALVERIFY },
      { op: OP.OP_CHECKSIG },
      
      { op: OP.OP_ELSE },
      
      // Timeout refund branch
      ...this.encodeNumber(timeoutBlock),
      { op: OP.OP_CHECKLOCKTIMEVERIFY },
      { op: OP.OP_DROP },
      { op: OP.OP_DUP },
      { op: OP.OP_HASH160 },
      { op: refundPubKeyHash.length, data: refundPubKeyHash },
      { op: OP.OP_EQUALVERIFY },
      { op: OP.OP_CHECKSIG },
      
      { op: OP.OP_ENDIF }
    ])
  }

  /**
   * Creates unlocker for hash-locked payment
   * @param privateKey - Private key for signing
   * @param secret - Secret value (for immediate unlock)
   * @param useRefund - Use timeout refund instead of secret
   */
  unlock(
    privateKey: PrivateKey,
    secret?: string,
    useRefund: boolean = false
  ): {
    sign: (tx: Transaction, inputIndex: number) => Promise<UnlockingScript>
    estimateLength: () => Promise<number>
  } {
    return {
      sign: async (tx: Transaction, inputIndex: number) => {
        // Get transaction signature
        const signature = await this.createSignature(tx, inputIndex, privateKey)
        const publicKey = privateKey.toPublicKey().encode(true) as number[]
        
        if (useRefund) {
          // Timeout refund path: <signature> <publicKey> OP_FALSE
          return new UnlockingScript([
            { op: signature.length, data: signature },
            { op: publicKey.length, data: publicKey },
            { op: OP.OP_FALSE }
          ])
        } else {
          // Secret reveal path: <signature> <publicKey> <secret> OP_TRUE
          if (!secret) {
            throw new Error('Secret required for immediate unlock')
          }
          
          const secretBytes = Buffer.from(secret, 'utf8')
          
          return new UnlockingScript([
            { op: signature.length, data: signature },
            { op: publicKey.length, data: publicKey },
            { op: secretBytes.length, data: Array.from(secretBytes) },
            { op: OP.OP_TRUE }
          ])
        }
      },
      
      estimateLength: async () => {
        // Signature (73) + PubKey (33) + Secret/Flag (32) + Ops (4) = ~142 bytes
        return useRefund ? 110 : 142
      }
    }
  }

  // Helper methods
  private encodeNumber(num: number): Array<{ op: number, data?: number[] }> {
    if (num === 0) return [{ op: OP.OP_0 }]
    if (num >= 1 && num <= 16) return [{ op: OP.OP_1 + num - 1 }]
    
    // Encode as minimal bytes
    const bytes: number[] = []
    let value = num
    while (value > 0) {
      bytes.unshift(value & 0xff)
      value = value >> 8
    }
    
    return [{ op: bytes.length, data: bytes }]
  }

  private async createSignature(
    tx: Transaction,
    inputIndex: number,
    privateKey: PrivateKey
  ): Promise<number[]> {
    const input = tx.inputs[inputIndex]
    
    if (!input.sourceTransaction) {
      throw new Error('Source transaction required')
    }
    
    const sourceTXID = input.sourceTransaction.id('hex')
    const sourceSatoshis = input.sourceTransaction.outputs[input.sourceOutputIndex].satoshis
    const lockingScript = input.sourceTransaction.outputs[input.sourceOutputIndex].lockingScript
    
    const preimage = TransactionSignature.format({
      sourceTXID,
      sourceOutputIndex: input.sourceOutputIndex,
      sourceSatoshis,
      transactionVersion: tx.version,
      otherInputs: tx.inputs.filter((_, i) => i !== inputIndex),
      inputIndex,
      outputs: tx.outputs,
      inputSequence: input.sequence,
      subscript: lockingScript,
      lockTime: tx.lockTime,
      scope: TransactionSignature.SIGHASH_ALL | TransactionSignature.SIGHASH_FORKID
    })
    
    const rawSignature = privateKey.sign(sha256(preimage))
    const sig = new TransactionSignature(
      rawSignature.r,
      rawSignature.s,
      TransactionSignature.SIGHASH_ALL | TransactionSignature.SIGHASH_FORKID
    )
    
    return sig.toChecksigFormat()
  }
}
```

### Using the Custom Template

```typescript
// Create hash-lock template
const hashLock = new HashLock()

// Setup parameters
const secret = 'my-secret-password'
const secretHash = Array.from(sha256(Buffer.from(secret)))
const recipientPubKeyHash = Array.from(fromBase58Check('1RecipientAddress...').data)
const refundPubKeyHash = Array.from(fromBase58Check('1RefundAddress...').data)
const timeoutBlock = 750000 // Block height for timeout

// Create locking script
const lockingScript = hashLock.lock(
  secretHash,
  recipientPubKeyHash,
  timeoutBlock,
  refundPubKeyHash
)

// Create transaction with hash-locked output
const tx = new Transaction()
tx.addOutput({
  lockingScript,
  satoshis: 100000 // 0.001 BSV
})

// Later: Unlock with secret (immediate)
const recipientKey = PrivateKey.fromWif('L1...')
const immediateUnlocker = hashLock.unlock(recipientKey, secret, false)
const unlockingScript = await immediateUnlocker.sign(spendingTx, 0)

// Or: Unlock with timeout (refund)
const refundKey = PrivateKey.fromWif('L2...')
const refundUnlocker = hashLock.unlock(refundKey, undefined, true)
const refundUnlockingScript = await refundUnlocker.sign(refundTx, 0)
```

## Template Composition

### Combining Templates

You can combine multiple templates for complex behaviors. This is non-runnable
composition pseudocode because the multisig helper methods are application-specific;
the `PushDrop` calls use the real SDK argument order.

```typescript
class MultiSigWithData implements ScriptTemplate {
  private p2pkh = new P2PKH()
  private pushDrop: PushDrop
  
  constructor(wallet: any, originator: string) {
    this.pushDrop = new PushDrop(wallet, originator)
  }
  
  async lock(
    requiredSigs: number,
    publicKeys: string[],
    data: Buffer[]
  ): Promise<LockingScript> {
    // First create data storage script
    const dataScript = await this.pushDrop.lock(
      data.map(field => Array.from(field)),
      [2, 'multisig-with-data'],
      'shared-record',
      'self',
      true,
      true,
      'after'
    )
    
    // Then create multi-sig requirements
    const msScript = this.createMultiSigScript(requiredSigs, publicKeys)
    
    // Combine them
    return this.combineScripts(dataScript, msScript)
  }
  
  unlock(
    privateKeys: PrivateKey[],
    protocolID: [2, string],
    keyID: string,
    counterparty: string
  ): ScriptTemplateUnlock {
    const pushDropUnlocker = this.pushDrop.unlock(
      protocolID,
      keyID,
      counterparty,
      'all',
      false
    )
    // Implementation combining both unlock patterns
    return {
      sign: async (tx, inputIndex) => {
        // Create multi-sig unlocking
        const msUnlock = await this.createMultiSigUnlock(tx, inputIndex, privateKeys)
        
        // Create data unlocking
        const dataUnlock = await pushDropUnlocker.sign(tx, inputIndex)
        
        // Combine unlocking scripts
        return this.combineUnlockingScripts(msUnlock, dataUnlock)
      },
      
      estimateLength: async () => {
        const msLength = await this.estimateMultiSigLength(privateKeys.length)
        const dataLength = await pushDropUnlocker.estimateLength()
        return msLength + dataLength
      }
    }
  }
}
```

## Error Handling Best Practices

### Input Validation

```typescript
class SecureTemplate implements ScriptTemplate {
  lock(address: string, amount: number): LockingScript {
    // Validate address format
    if (!this.isValidAddress(address)) {
      throw new Error(`Invalid address format: ${address}`)
    }
    
    // Validate amount range
    if (amount <= 0 || amount > 21000000 * 100000000) {
      throw new Error(`Invalid amount: ${amount}`)
    }
    
    // Validate against dust limit
    if (amount < 546) {
      throw new Error(`Amount below dust limit: ${amount}`)
    }
    
    return this.createLockingScript(address, amount)
  }
  
  unlock(privateKey: PrivateKey): ScriptTemplateUnlock {
    // Validate private key
    if (!privateKey) {
      throw new Error('Private key is required')
    }
    
    // Validate key format
    try {
      privateKey.toPublicKey()
    } catch (error) {
      throw new Error(`Invalid private key: ${error.message}`)
    }
    
    return {
      sign: async (tx, inputIndex) => {
        // Validate transaction
        if (!tx || tx.inputs.length === 0) {
          throw new Error('Invalid transaction')
        }
        
        // Validate input index
        if (inputIndex < 0 || inputIndex >= tx.inputs.length) {
          throw new Error(`Invalid input index: ${inputIndex}`)
        }
        
        return this.createUnlockingScript(tx, inputIndex, privateKey)
      },
      
      estimateLength: async () => 108
    }
  }
}
```

### Error Recovery

```typescript
class RobustTemplate implements ScriptTemplate {
  async unlock(privateKey: PrivateKey): Promise<ScriptTemplateUnlock> {
    return {
      sign: async (tx: Transaction, inputIndex: number) => {
        let attempts = 0
        const maxAttempts = 3
        
        while (attempts < maxAttempts) {
          try {
            return await this.attemptSigning(tx, inputIndex, privateKey)
          } catch (error) {
            attempts++
            
            if (attempts >= maxAttempts) {
              throw new Error(`Signing failed after ${maxAttempts} attempts: ${error.message}`)
            }
            
            // Wait and retry
            await new Promise(resolve => setTimeout(resolve, 100 * attempts))
          }
        }
        
        throw new Error('Unexpected signing failure')
      },
      
      estimateLength: async () => {
        try {
          return await this.calculateLength()
        } catch (error) {
          // Return conservative estimate on error
          console.warn('Length estimation failed, using conservative estimate:', error.message)
          return 200
        }
      }
    }
  }
}
```

## Testing Templates

### Unit Testing

```typescript
import { describe, it, expect } from 'bun:test'
import { HashLock } from './HashLock'
import { PrivateKey, Transaction } from '@bsv/sdk'
import { sha256 } from '@bsv/sdk/primitives/Hash'

describe('HashLock Template', () => {
  const template = new HashLock()
  const secret = 'test-secret'
  const secretHash = Array.from(sha256(Buffer.from(secret)))
  const recipientKey = PrivateKey.fromRandom()
  const refundKey = PrivateKey.fromRandom()
  
  it('should create valid locking script', () => {
    const lockingScript = template.lock(
      secretHash,
      Array.from(recipientKey.toPublicKey().toHash()),
      750000,
      Array.from(refundKey.toPublicKey().toHash())
    )
    
    expect(lockingScript).toBeDefined()
    expect(lockingScript.toHex()).toMatch(/^63/) // Starts with OP_IF
  })
  
  it('should unlock with correct secret', async () => {
    const unlocker = template.unlock(recipientKey, secret, false)
    
    // Create mock transaction
    const tx = new Transaction()
    // ... setup transaction ...
    
    const unlockingScript = await unlocker.sign(tx, 0)
    expect(unlockingScript).toBeDefined()
    
    const estimatedLength = await unlocker.estimateLength()
    expect(estimatedLength).toBeGreaterThan(100)
  })
  
  it('should handle timeout refund', async () => {
    const refundUnlocker = template.unlock(refundKey, undefined, true)
    
    const tx = new Transaction()
    tx.lockTime = 750001 // After timeout
    
    const unlockingScript = await refundUnlocker.sign(tx, 0)
    expect(unlockingScript).toBeDefined()
  })
  
  it('should reject invalid parameters', () => {
    expect(() => {
      template.lock(
        [1, 2, 3], // Invalid hash length
        Array.from(recipientKey.toPublicKey().toHash()),
        750000,
        Array.from(refundKey.toPublicKey().toHash())
      )
    }).toThrow('Secret hash must be 32 bytes')
  })
})
```

### Integration Testing

```typescript
describe('Template Integration', () => {
  it('should work end-to-end', async () => {
    const template = new HashLock()
    const secret = 'integration-test-secret'
    const secretHash = Array.from(sha256(Buffer.from(secret)))
    
    // Create funding transaction
    const fundingTx = new Transaction()
    const lockingScript = template.lock(
      secretHash,
      recipientPubKeyHash,
      750000,
      refundPubKeyHash
    )
    
    fundingTx.addOutput({
      lockingScript,
      satoshis: 100000
    })
    
    // Create spending transaction
    const spendingTx = new Transaction()
    spendingTx.addInput({
      sourceTransaction: fundingTx,
      sourceOutputIndex: 0,
      unlockingScriptTemplate: template.unlock(recipientKey, secret, false)
    })
    
    spendingTx.addOutput({
      lockingScript: new P2PKH().lock(recipientKey.toAddress()),
      satoshis: 99500 // Minus fee
    })
    
    // Sign and verify
    await spendingTx.sign()
    expect(spendingTx.verify()).toBe(true)
  })
})
```

## Performance Optimization

### Script Size Optimization

```typescript
class OptimizedTemplate implements ScriptTemplate {
  lock(params: any[]): LockingScript {
    // Use minimal opcodes
    const ops = this.minimizeOpcodes(params)
    
    // Combine operations where possible
    const optimized = this.combineOperations(ops)
    
    // Validate final size
    if (optimized.length > 10000) {
      throw new Error(`Script too large: ${optimized.length} bytes`)
    }
    
    return new LockingScript(optimized)
  }
  
  private minimizeOpcodes(params: any[]): any[] {
    return params.map(param => {
      if (typeof param === 'number') {
        // Use OP_0 through OP_16 for small numbers
        if (param === 0) return { op: OP.OP_0 }
        if (param >= 1 && param <= 16) return { op: OP.OP_1 + param - 1 }
      }
      return param
    })
  }
}
```

### Caching and Memoization

```typescript
class CachedTemplate implements ScriptTemplate {
  private lockingScriptCache = new Map<string, LockingScript>()
  private estimationCache = new Map<string, number>()
  
  lock(...params: any[]): LockingScript {
    const cacheKey = this.createCacheKey(params)
    
    if (this.lockingScriptCache.has(cacheKey)) {
      return this.lockingScriptCache.get(cacheKey)!
    }
    
    const script = this.createLockingScript(params)
    this.lockingScriptCache.set(cacheKey, script)
    
    return script
  }
  
  unlock(privateKey: PrivateKey): ScriptTemplateUnlock {
    return {
      sign: async (tx, inputIndex) => {
        return this.createUnlockingScript(tx, inputIndex, privateKey)
      },
      
      estimateLength: async () => {
        const cacheKey = privateKey.toPublicKey().toString()
        
        if (this.estimationCache.has(cacheKey)) {
          return this.estimationCache.get(cacheKey)!
        }
        
        const estimation = await this.calculateLength(privateKey)
        this.estimationCache.set(cacheKey, estimation)
        
        return estimation
      }
    }
  }
}
```

## Key Takeaways

1. **Templates provide clean abstractions** for complex script patterns
2. **Separation of lock/unlock logic** improves code organization
3. **Built-in templates handle common cases** like P2PKH and PushDrop
4. **Custom templates enable specialized functionality** like hash locks
5. **Proper validation and error handling** are essential for production use
6. **Testing at multiple levels** ensures template reliability
7. **Performance optimization** can significantly reduce transaction costs

## Check Your Understanding

1. What are the two main methods required by the ScriptTemplate interface?
2. How does the P2PKH template handle different signature types?
3. What is the purpose of the estimateLength function?
4. How would you combine multiple templates for complex functionality?
5. What validation should be performed in template implementations?

## What's Next?

In the next lesson, we'll explore transaction templates in the Go SDK, learning how the patterns differ and when to use each language's approach.

[→ Continue to Lesson 8.4: Transaction Templates in Go SDK](./lesson-04-go-templates.md)

---

## Additional Resources

- [BSV TypeScript SDK Documentation](https://docs.bsvblockchain.org/)
- [Script Template Examples](https://github.com/bitcoin-sv/ts-sdk/tree/master/src/script/templates)
- [Bitcoin Script Reference](https://wiki.bitcoinsv.io/index.php/Script)
- [Transaction Signing Process](https://wiki.bitcoinsv.io/index.php/SIGHASH_flags)

---

**Tip:** Start with the built-in templates and gradually build more complex ones. Understanding the script execution model deeply will help you create more efficient and secure templates.
