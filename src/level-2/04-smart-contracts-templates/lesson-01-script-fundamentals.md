# Lesson 4.1: Bitcoin Script Fundamentals

## Introduction

Bitcoin Script is the programming language that defines the conditions under which Bitcoin SV transactions can be spent. Unlike other blockchain platforms that use complex virtual machines, Bitcoin Script is intentionally simple, stack-based, and Turing-complete through transaction chains. Understanding Script is fundamental to building smart contracts on BSV.

## Learning Objectives

- Understand the stack-based execution model
- Master common opcodes and their usage
- Analyze P2PKH (Pay to Public Key Hash) scripts
- Explore P2SH (Pay to Script Hash) patterns
- Build and verify basic scripts
- Debug script execution step-by-step

## The Stack-Based Model

### How It Works

Bitcoin Script uses a stack data structure where operations push and pop values:

```
Stack: [empty]

OP_2        →  Stack: [2]
OP_3        →  Stack: [2, 3]
OP_ADD      →  Stack: [5]
OP_5        →  Stack: [5, 5]
OP_EQUAL    →  Stack: [1] (true)
```

### Script Execution Flow

1. **Unlocking Script** (scriptSig): Pushed to stack first
2. **Locking Script** (scriptPubKey): Executed after unlocking
3. **Validation**: Final stack top must be non-zero (true)

```typescript
import { Script, OP } from '@bsv/sdk'

// Simple script: 2 + 3 = 5
const script = new Script([
  { op: OP.OP_2 },
  { op: OP.OP_3 },
  { op: OP.OP_ADD },
  { op: OP.OP_5 },
  { op: OP.OP_EQUAL }
])

console.log('Script hex:', script.toHex())
// Executes: 2 3 OP_ADD 5 OP_EQUAL → true
```

### Stack Operations

```typescript
import { Script, OP } from '@bsv/sdk'

// Demonstrate stack operations
const stackDemo = new Script([
  // Push three values
  { op: OP.OP_1 },           // Stack: [1]
  { op: OP.OP_2 },           // Stack: [1, 2]
  { op: OP.OP_3 },           // Stack: [1, 2, 3]

  // OP_DUP duplicates top
  { op: OP.OP_DUP },         // Stack: [1, 2, 3, 3]

  // OP_SWAP swaps top two
  { op: OP.OP_SWAP },        // Stack: [1, 2, 3, 3]

  // OP_ROT rotates top three
  { op: OP.OP_ROT },         // Stack: [1, 3, 3, 2]

  // OP_DROP removes top
  { op: OP.OP_DROP },        // Stack: [1, 3, 3]

  // OP_2DROP removes top two
  { op: OP.OP_2DROP }        // Stack: [1]
])
```

## Essential Opcodes

### Constants

```typescript
// Pushing small numbers (0-16)
OP.OP_0          // Push empty byte array (false)
OP.OP_1 - OP.OP_16  // Push numbers 1-16

// Negative one
OP.OP_1NEGATE    // Push -1

// Push data
{ op: 5, data: [1, 2, 3, 4, 5] }  // Push 5 bytes
```

### Flow Control

```typescript
// Conditional execution
OP.OP_IF         // Execute if top of stack is true
OP.OP_ELSE       // Execute if condition was false
OP.OP_ENDIF      // End conditional block

OP.OP_VERIFY     // Fail if top of stack is false
OP.OP_RETURN     // Immediately fail (used for data)

// Example: Conditional script
const conditional = new Script([
  { op: OP.OP_1 },           // Condition: true
  { op: OP.OP_IF },
    { op: OP.OP_2 },         // Executes
  { op: OP.OP_ELSE },
    { op: OP.OP_3 },         // Skipped
  { op: OP.OP_ENDIF }
  // Stack: [2]
])
```

### Stack Manipulation

```typescript
// Most common stack operations
OP.OP_DUP        // Duplicate top item
OP.OP_2DUP       // Duplicate top two items
OP.OP_DROP       // Remove top item
OP.OP_2DROP      // Remove top two items
OP.OP_SWAP       // Swap top two items
OP.OP_ROT        // Rotate top three items
OP.OP_PICK       // Copy nth item to top
OP.OP_ROLL       // Move nth item to top
```

### Arithmetic

```typescript
// Basic math operations
OP.OP_ADD        // a + b
OP.OP_SUB        // a - b
OP.OP_MUL        // a * b (disabled in BTC, enabled in BSV)
OP.OP_DIV        // a / b (disabled in BTC, enabled in BSV)
OP.OP_MOD        // a % b

// Comparison
OP.OP_EQUAL      // a == b
OP.OP_EQUALVERIFY // a == b and fail if false
OP.OP_LESSTHAN   // a < b
OP.OP_GREATERTHAN // a > b

// Numeric operations
OP.OP_1ADD       // a + 1
OP.OP_1SUB       // a - 1
OP.OP_NEGATE     // -a
OP.OP_ABS        // |a|
OP.OP_MIN        // min(a, b)
OP.OP_MAX        // max(a, b)

// Example: Calculate (5 + 3) * 2
const mathScript = new Script([
  { op: OP.OP_5 },
  { op: OP.OP_3 },
  { op: OP.OP_ADD },       // 8
  { op: OP.OP_2 },
  { op: OP.OP_MUL }        // 16
])
```

### Cryptographic

```typescript
// Hash functions
OP.OP_RIPEMD160      // RIPEMD-160 hash
OP.OP_SHA1           // SHA-1 hash
OP.OP_SHA256         // SHA-256 hash
OP.OP_HASH160        // RIPEMD160(SHA256(x))
OP.OP_HASH256        // SHA256(SHA256(x))

// Signature checking
OP.OP_CHECKSIG       // Verify ECDSA signature
OP.OP_CHECKSIGVERIFY // Verify and fail if false
OP.OP_CHECKMULTISIG  // Verify M-of-N signatures

// Example: Hash verification
const hashScript = new Script([
  { op: 12, data: Buffer.from('Hello World') },
  { op: OP.OP_SHA256 },
  { op: 32, data: sha256(Buffer.from('Hello World')) },
  { op: OP.OP_EQUAL }
])
```

### Locktime

```typescript
// Time-based locks
OP.OP_CHECKLOCKTIMEVERIFY   // Verify transaction locktime
OP.OP_CHECKSEQUENCEVERIFY   // Verify input sequence

// Example: Lock until block 850000
const timelockScript = new Script([
  { op: 3, data: [0x50, 0xF7, 0x0C] }, // 850000 in little-endian
  { op: OP.OP_CHECKLOCKTIMEVERIFY },
  { op: OP.OP_DROP },
  // ... rest of script
])
```

## P2PKH: Pay to Public Key Hash

### Standard Payment Script

P2PKH is the most common script pattern:

```typescript
import { Script, OP, PrivateKey, P2PKH } from '@bsv/sdk'
import { sha256 } from '@bsv/sdk/primitives/Hash'

// Generate keys
const privateKey = PrivateKey.fromRandom()
const publicKey = privateKey.toPublicKey()
const pubKeyHash = publicKey.toHash()

// Locking Script (scriptPubKey)
const lockingScript = new Script([
  { op: OP.OP_DUP },
  { op: OP.OP_HASH160 },
  { op: 20, data: Array.from(pubKeyHash) },
  { op: OP.OP_EQUALVERIFY },
  { op: OP.OP_CHECKSIG }
])

console.log('P2PKH Locking Script:', lockingScript.toHex())
// 76a914{pubkeyhash}88ac
```

### Script Execution Step-by-Step

```typescript
// Unlocking Script (scriptSig): <signature> <publicKey>
// Locking Script: OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG

/*
1. Initial Stack:
   [<signature>, <publicKey>]

2. OP_DUP:
   [<signature>, <publicKey>, <publicKey>]

3. OP_HASH160:
   [<signature>, <publicKey>, <pubKeyHash'>]

4. <pubKeyHash> pushed:
   [<signature>, <publicKey>, <pubKeyHash'>, <pubKeyHash>]

5. OP_EQUALVERIFY:
   - Checks pubKeyHash' == pubKeyHash
   - Removes both if true, fails if false
   [<signature>, <publicKey>]

6. OP_CHECKSIG:
   - Verifies signature against publicKey
   - Leaves true/false on stack
   [<true>]

7. Success if stack top is true
*/
```

### Using P2PKH Template

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

// Create P2PKH template
const p2pkh = new P2PKH()

// Lock to address
const address = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'
const lockingScript = p2pkh.lock(address)

// Create transaction with P2PKH output
const tx = new Transaction()
tx.addOutput({
  lockingScript,
  satoshis: 100000
})

// Later: Spend the output
const spendingTx = new Transaction()
const privateKey = PrivateKey.fromWif('L1...')

spendingTx.addInput({
  sourceTransaction: tx,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: p2pkh.unlock(privateKey)
})

await spendingTx.sign()
```

## P2SH: Pay to Script Hash

### Script Hash Pattern

P2SH allows paying to a hash of a script, with the actual script revealed when spending:

```typescript
import { Script, OP } from '@bsv/sdk'
import { sha256, ripemd160 } from '@bsv/sdk/primitives/Hash'

// Create a redeem script (e.g., 2-of-3 multisig)
const redeemScript = new Script([
  { op: OP.OP_2 },
  { op: 33, data: publicKey1.encode(true) },
  { op: 33, data: publicKey2.encode(true) },
  { op: 33, data: publicKey3.encode(true) },
  { op: OP.OP_3 },
  { op: OP.OP_CHECKMULTISIG }
])

// Hash the redeem script
const scriptHash = ripemd160(sha256(redeemScript.toArray()))

// P2SH Locking Script
const p2shLocking = new Script([
  { op: OP.OP_HASH160 },
  { op: 20, data: Array.from(scriptHash) },
  { op: OP.OP_EQUAL }
])

console.log('P2SH Address:', toBase58Check(scriptHash, '05'))
```

### P2SH Unlocking

```typescript
// Unlocking Script: <signatures...> <redeemScript>
// The redeem script is revealed when spending

/*
Execution:
1. Push signatures and redeem script to stack
2. Execute P2SH locking script:
   - OP_HASH160: Hash the redeem script
   - Check hash matches
3. If hash matches, execute redeem script
4. Redeem script validates signatures
*/

// Example unlocking script
const unlockingScript = new Script([
  { op: OP.OP_0 },  // Dummy value for CHECKMULTISIG bug
  { op: signature1.length, data: signature1 },
  { op: signature2.length, data: signature2 },
  { op: redeemScript.toArray().length, data: redeemScript.toArray() }
])
```

## Building Custom Scripts

### Example 1: Simple Math Puzzle

```typescript
// Lock: Provide two numbers that multiply to 42
const mathLockingScript = new Script([
  { op: OP.OP_MUL },
  { op: OP.OP_42 },  // Push 42
  { op: OP.OP_EQUAL }
])

// Unlock: Provide 6 and 7
const mathUnlockingScript = new Script([
  { op: OP.OP_6 },
  { op: OP.OP_7 }
])

// Execution:
// Stack: [6, 7]
// OP_MUL: [42]
// Push 42: [42, 42]
// OP_EQUAL: [true]
```

### Example 2: Hash Puzzle

```typescript
import { sha256 } from '@bsv/sdk/primitives/Hash'

// Secret preimage
const preimage = Buffer.from('satoshi')
const hash = sha256(preimage)

// Locking Script: Verify SHA256 preimage
const hashLockingScript = new Script([
  { op: OP.OP_SHA256 },
  { op: 32, data: Array.from(hash) },
  { op: OP.OP_EQUAL }
])

// Unlocking Script: Provide preimage
const hashUnlockingScript = new Script([
  { op: preimage.length, data: Array.from(preimage) }
])

// Execution:
// Stack: [preimage]
// OP_SHA256: [hash']
// Push hash: [hash', hash]
// OP_EQUAL: [true]
```

### Example 3: Multi-condition Script

```typescript
// Lock: Require signature OR knowledge of secret
const multiConditionScript = new Script([
  // Check if unlocking with signature
  { op: OP.OP_DUP },
  { op: OP.OP_SIZE },
  { op: OP.OP_64 },  // Signature is ~64 bytes
  { op: OP.OP_GREATERTHAN },
  { op: OP.OP_IF },
    // Signature path
    { op: OP.OP_DUP },
    { op: OP.OP_HASH160 },
    { op: 20, data: Array.from(pubKeyHash) },
    { op: OP.OP_EQUALVERIFY },
    { op: OP.OP_CHECKSIG },
  { op: OP.OP_ELSE },
    // Secret path
    { op: OP.OP_SHA256 },
    { op: 32, data: Array.from(secretHash) },
    { op: OP.OP_EQUAL },
  { op: OP.OP_ENDIF }
])

// Can unlock with either:
// 1. <signature> <publicKey>
// 2. <secret preimage>
```

## Script Verification

### Manual Verification

```typescript
import { Script, Transaction } from '@bsv/sdk'

// Verify script execution
function verifyScript(
  unlockingScript: Script,
  lockingScript: Script,
  tx?: Transaction,
  inputIndex?: number
): boolean {
  try {
    // Combine scripts
    const combinedScript = new Script([
      ...unlockingScript.chunks,
      ...lockingScript.chunks
    ])

    // Execute (simplified - actual implementation more complex)
    const result = executeScript(combinedScript, tx, inputIndex)

    // Check final stack state
    return result.length > 0 && result[result.length - 1] !== 0
  } catch (error) {
    console.error('Script verification failed:', error.message)
    return false
  }
}
```

### Transaction Verification

```typescript
import { Transaction } from '@bsv/sdk'

// Verify complete transaction
const tx = new Transaction()
// ... build transaction ...

try {
  const isValid = tx.verify()
  console.log('Transaction valid:', isValid)
} catch (error) {
  console.error('Transaction verification failed:', error.message)
}

// Verify specific input
try {
  const inputValid = tx.verify('sourceTransaction', 0)
  console.log('Input 0 valid:', inputValid)
} catch (error) {
  console.error('Input verification failed:', error.message)
}
```

## Script Limits and Constraints

### Size Limits

```typescript
// Maximum script sizes (BSV)
const MAX_SCRIPT_SIZE = 100_000_000  // ~100MB (no practical limit)
const MAX_SCRIPT_ELEMENT_SIZE = 100_000_000
const MAX_OPS_PER_SCRIPT = 500  // After Genesis upgrade

// BTC has 10KB limit (BSV removes this)
const BTC_MAX_SCRIPT_SIZE = 10_000  // Legacy limit
```

### Stack Limits

```typescript
// Stack depth limits
const MAX_STACK_SIZE = 10_000  // Maximum items on stack
const MAX_STACK_ITEM_SIZE = 100_000_000  // Per item

// Check script doesn't exceed limits
function validateScriptLimits(script: Script): boolean {
  const chunks = script.chunks

  if (chunks.length > MAX_OPS_PER_SCRIPT) {
    throw new Error('Too many operations')
  }

  for (const chunk of chunks) {
    if (chunk.data && chunk.data.length > MAX_STACK_ITEM_SIZE) {
      throw new Error('Stack item too large')
    }
  }

  return true
}
```

## Debugging Scripts

### Step-by-Step Execution

```typescript
// Debug script execution
class ScriptDebugger {
  private stack: any[] = []
  private altStack: any[] = []

  execute(script: Script): void {
    console.log('Initial Stack:', this.stack)

    for (let i = 0; i < script.chunks.length; i++) {
      const chunk = script.chunks[i]

      console.log(`Step ${i + 1}: ${this.opcodeToString(chunk.op)}`)

      this.executeChunk(chunk)

      console.log('Stack:', this.stack)
      console.log('---')
    }

    console.log('Final Stack:', this.stack)
    console.log('Result:', this.stack.length > 0 && this.stack[this.stack.length - 1] !== 0)
  }

  private executeChunk(chunk: any): void {
    if (chunk.data) {
      this.stack.push(chunk.data)
    } else {
      this.executeOpcode(chunk.op)
    }
  }

  private executeOpcode(op: number): void {
    switch (op) {
      case OP.OP_DUP:
        const top = this.stack[this.stack.length - 1]
        this.stack.push(top)
        break

      case OP.OP_ADD:
        const b = this.stack.pop()
        const a = this.stack.pop()
        this.stack.push(a + b)
        break

      // ... implement other opcodes
    }
  }

  private opcodeToString(op: number): string {
    // Map opcode number to name
    const opcodeNames = {
      [OP.OP_DUP]: 'OP_DUP',
      [OP.OP_HASH160]: 'OP_HASH160',
      // ... etc
    }
    return opcodeNames[op] || `OP_${op}`
  }
}

// Usage
const debugger = new ScriptDebugger()
debugger.execute(myScript)
```

## Hands-On Exercises

### Exercise 1: Basic Stack Operations

Create a script that:
1. Pushes 5, 3, 2 to the stack
2. Multiplies the top two (3 * 2 = 6)
3. Adds the result to 5 (5 + 6 = 11)
4. Verifies the result equals 11

```typescript
// Your solution here
const exercise1 = new Script([
  // TODO: Implement
])
```

### Exercise 2: Hash Preimage

Create a locking script that requires:
1. A preimage that hashes to a specific SHA256 value
2. A signature from a specific public key

Both conditions must be satisfied.

```typescript
// Your solution here
function createHashAndSigLock(hash: number[], pubKeyHash: number[]): Script {
  // TODO: Implement
}
```

### Exercise 3: Time-locked Payment

Create a script that allows spending only after block 850000.

```typescript
// Your solution here
function createTimeLock(targetBlock: number, recipientPubKeyHash: number[]): Script {
  // TODO: Implement
}
```

## Quiz

Test your understanding:

1. What happens if a script leaves an empty stack?
   a) Transaction is valid
   b) Transaction fails
   c) Depends on the opcode
   d) Bitcoin consensus rules decide

2. In P2PKH, what does OP_HASH160 do?
   a) SHA256 only
   b) RIPEMD160 only
   c) SHA256 then RIPEMD160
   d) SHA256 twice

3. What is the purpose of OP_VERIFY?
   a) Push true to stack
   b) Fail if top of stack is false
   c) Duplicate top of stack
   d) Check signature

4. How does P2SH differ from P2PKH?
   a) Uses different hash function
   b) Locks to script hash instead of pubkey hash
   c) Requires multiple signatures
   d) Cannot be spent

5. What is the maximum script size on BSV?
   a) 10KB
   b) 100KB
   c) 1MB
   d) Practically unlimited (100MB+)

## Key Takeaways

1. Bitcoin Script is **stack-based** and deterministic
2. Scripts execute **unlocking then locking** operations
3. **P2PKH is the standard** payment pattern
4. **P2SH enables complex** spending conditions
5. BSV has **removed script size limits** for scalability
6. Proper **validation is essential** for security
7. Understanding **opcode execution** helps debug issues

## What's Next

In the next lesson, we'll explore advanced locking patterns including hash puzzles, timelocks, and custom spending conditions.

[→ Continue to Lesson 4.2: Advanced Locking Patterns](./lesson-02-locking-patterns.md)

---

## Additional Resources

- [Bitcoin Script Wiki](https://wiki.bitcoinsv.io/index.php/Script) - Complete opcode reference
- [Script Playground](https://bitcoinscript.dev/) - Interactive script testing
- [BSV Script Docs](https://docs.bsvblockchain.org/script) - Official documentation
- [Opcodes Reference](https://wiki.bitcoinsv.io/index.php/Opcodes_used_in_Bitcoin_Script) - Detailed opcode list
