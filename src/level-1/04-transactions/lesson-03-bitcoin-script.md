# Lesson 4.3: Bitcoin Script

## Overview

Bitcoin Script is a stack-based scripting language that defines the conditions for spending Bitcoin. Unlike general-purpose programming languages, Bitcoin Script is intentionally limited to ensure security and validation efficiency. Understanding Script is required for working with transactions, creating smart contracts, and building advanced Bitcoin applications.

This lesson covers how Bitcoin Script works, common opcodes, and building custom scripts using @bsv/sdk.

## Learning Objectives

This lesson covers:
- The stack-based execution model
- Common Bitcoin Script opcodes
- P2PKH script execution
- Creating custom scripts with @bsv/sdk
- Validating script execution
- Building OP_RETURN data scripts
- Script limitations and security

## Estimated Time: 2-2.5 hours

## Stack-Based Execution

Bitcoin Script operates like a Reverse Polish Notation (RPN) calculator using a stack.

### Stack Operations

```
Initial stack: []

PUSH 2        Stack: [2]
PUSH 3        Stack: [2, 3]
OP_ADD        Stack: [5]
PUSH 10       Stack: [5, 10]
OP_LESSTHAN   Stack: [1]  (true, 5 < 10)
```

**Key Concepts:**
- Data is pushed onto the stack
- Opcodes pop items from the stack, perform operations, push results
- Script succeeds if top stack item is true (non-zero) at the end
- Script fails if top stack item is false (zero) or stack is empty

## Common Opcodes

### Stack Manipulation

```typescript
import { Script, OP } from '@bsv/sdk'

const script = new Script()

// OP_DUP - Duplicates top stack item
script.writeOpCode(OP.OP_DUP)
// Input:  [x]
// Output: [x, x]

// OP_DROP - Removes top stack item
script.writeOpCode(OP.OP_DROP)
// Input:  [x, y]
// Output: [x]

// OP_SWAP - Swaps top two items
script.writeOpCode(OP.OP_SWAP)
// Input:  [x, y]
// Output: [y, x]

// OP_ROT - Rotates top three items
script.writeOpCode(OP.OP_ROT)
// Input:  [x, y, z]
// Output: [y, z, x]
```

### Arithmetic Opcodes

```typescript
import { Script, OP } from '@bsv/sdk'

const script = new Script()

// OP_ADD - Adds top two items
script.writeOpCode(OP.OP_ADD)
// Input:  [a, b]
// Output: [a + b]

// OP_SUB - Subtracts top from second
script.writeOpCode(OP.OP_SUB)
// Input:  [a, b]
// Output: [a - b]

// OP_MUL - Multiplies top two items (re-enabled in BSV)
script.writeOpCode(OP.OP_MUL)
// Input:  [a, b]
// Output: [a * b]

// OP_DIV - Divides second by top (re-enabled in BSV)
script.writeOpCode(OP.OP_DIV)
// Input:  [a, b]
// Output: [a / b]
```

### Comparison Opcodes

```typescript
import { Script, OP } from '@bsv/sdk'

const script = new Script()

// OP_EQUAL - Checks if top two items are equal
script.writeOpCode(OP.OP_EQUAL)
// Input:  [a, b]
// Output: [1] if a == b, [0] otherwise

// OP_EQUALVERIFY - OP_EQUAL followed by OP_VERIFY
script.writeOpCode(OP.OP_EQUALVERIFY)
// Fails transaction if top two items not equal

// OP_LESSTHAN - Checks if second < top
script.writeOpCode(OP.OP_LESSTHAN)
// Input:  [a, b]
// Output: [1] if a < b, [0] otherwise

// OP_GREATERTHAN - Checks if second > top
script.writeOpCode(OP.OP_GREATERTHAN)
// Input:  [a, b]
// Output: [1] if a > b, [0] otherwise
```

### Cryptographic Opcodes

```typescript
import { Script, OP } from '@bsv/sdk'

const script = new Script()

// OP_HASH160 - SHA256 then RIPEMD160
script.writeOpCode(OP.OP_HASH160)
// Input:  [data]
// Output: [RIPEMD160(SHA256(data))]

// OP_SHA256 - SHA256 hash
script.writeOpCode(OP.OP_SHA256)
// Input:  [data]
// Output: [SHA256(data)]

// OP_CHECKSIG - Verifies signature
script.writeOpCode(OP.OP_CHECKSIG)
// Input:  [signature, publicKey]
// Output: [1] if valid, [0] otherwise

// OP_CHECKMULTISIG - Verifies multiple signatures
script.writeOpCode(OP.OP_CHECKMULTISIG)
// Complex multi-signature verification
```

### Control Flow Opcodes

```typescript
import { Script, OP } from '@bsv/sdk'

const script = new Script()

// OP_IF - Conditional execution
script.writeOpCode(OP.OP_IF)
// If top stack item is true, execute following opcodes

// OP_ELSE - Alternative branch
script.writeOpCode(OP.OP_ELSE)
// Execute if OP_IF condition was false

// OP_ENDIF - End conditional
script.writeOpCode(OP.OP_ENDIF)
// Marks end of OP_IF/OP_ELSE block

// OP_VERIFY - Fail if top stack item is false
script.writeOpCode(OP.OP_VERIFY)
// Removes top item and fails if it was false

// OP_RETURN - Marks output as unspendable (data storage)
script.writeOpCode(OP.OP_RETURN)
// Transaction succeeds but output can't be spent
```

### Constant Opcodes

```typescript
import { Script, OP } from '@bsv/sdk'

const script = new Script()

// OP_FALSE / OP_0 - Pushes empty array (false)
script.writeOpCode(OP.OP_FALSE)
// Stack: [[]]

// OP_TRUE / OP_1 - Pushes 1
script.writeOpCode(OP.OP_TRUE)
// Stack: [1]

// OP_1 through OP_16 - Push numbers 1-16
script.writeOpCode(OP.OP_2)  // Pushes 2
script.writeOpCode(OP.OP_16) // Pushes 16
```

## P2PKH Script Breakdown

Pay to Public Key Hash (P2PKH) is the most common script type.

### Locking Script (scriptPubKey)

```
OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG
```

**Creating with @bsv/sdk:**

```typescript
import { P2PKH, PrivateKey } from '@bsv/sdk'

const privateKey = PrivateKey.fromRandom()
const address = privateKey.toAddress()

const p2pkh = new P2PKH()
const lockingScript = p2pkh.lock(address)

console.log('Locking script:', lockingScript.toHex())
```

### Unlocking Script (scriptSig)

```
<signature> <publicKey>
```

**Creating with @bsv/sdk:**

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')
const sourceTransaction = Transaction.fromHex('01000000...')

const tx = new Transaction()
tx.addInput({
  sourceTransaction,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(privateKey)
})
tx.addP2PKHOutput(recipientAddress, amount)
tx.addOutput({
  lockingScript: new P2PKH().lock(changeAddress),
  change: true
})

await tx.fee()
await tx.sign()

// Unlocking scripts are now populated
console.log('Input unlocking script:', tx.inputs[0].unlockingScript?.toHex())
```

### P2PKH Execution Flow

Let's trace execution step-by-step:

```
Combined Script: <signature> <publicKey> OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG

Step 1: Push signature
Stack: [signature]

Step 2: Push publicKey
Stack: [signature, publicKey]

Step 3: OP_DUP (duplicate publicKey)
Stack: [signature, publicKey, publicKey]

Step 4: OP_HASH160 (hash top item)
Stack: [signature, publicKey, hash(publicKey)]

Step 5: Push pubKeyHash from locking script
Stack: [signature, publicKey, hash(publicKey), pubKeyHash]

Step 6: OP_EQUALVERIFY (check hashes match, fail if not)
Stack: [signature, publicKey]

Step 7: OP_CHECKSIG (verify signature with publicKey)
Stack: [1] (if valid signature)

Result: Script succeeds if top stack = 1
```

## Creating Custom Scripts

### Simple Math Script

```typescript
import { Script, OP } from '@bsv/sdk'

// Script: 2 + 3 = 5
const script = new Script()
  .writeOpCode(OP.OP_2)
  .writeOpCode(OP.OP_3)
  .writeOpCode(OP.OP_ADD)
  .writeOpCode(OP.OP_5)
  .writeOpCode(OP.OP_EQUAL)

console.log('Script hex:', script.toHex())

// Execution:
// Stack: []
// OP_2    -> [2]
// OP_3    -> [2, 3]
// OP_ADD  -> [5]
// OP_5    -> [5, 5]
// OP_EQUAL -> [1] (true)
```

### Hash Lock Script

A script that requires knowing a preimage of a hash.

```typescript
import { Hash, Script, OP, Utils } from '@bsv/sdk'

// Secret preimage
const secret = Utils.toArray('my-secret-password', 'utf8')
const secretHash = Hash.hash160(secret)

// Locking script: OP_HASH160 <hash> OP_EQUAL
const lockingScript = new Script()
  .writeOpCode(OP.OP_HASH160)
  .writeBin(secretHash)
  .writeOpCode(OP.OP_EQUAL)

// Unlocking script: <preimage>
const unlockingScript = new Script()
  .writeBin(secret)

// Execution:
// Stack: []
// <secret>     -> [secret]
// OP_HASH160   -> [hash160(secret)]
// <secretHash> -> [hash160(secret), secretHash]
// OP_EQUAL     -> [1] (if hashes match)
```

### Multisig Script (2-of-3)

Requires 2 of 3 signatures to spend.

```typescript
import { Script, OP, PrivateKey } from '@bsv/sdk'

// Generate 3 key pairs
const keys = [
  PrivateKey.fromRandom(),
  PrivateKey.fromRandom(),
  PrivateKey.fromRandom()
]

const publicKeys = keys.map(k => k.toPublicKey())

// Locking script: 2 <pubKey1> <pubKey2> <pubKey3> 3 OP_CHECKMULTISIG
const lockingScript = new Script()
  .writeOpCode(OP.OP_2) // Require 2 signatures
  .writeBin(publicKeys[0].toDER())
  .writeBin(publicKeys[1].toDER())
  .writeBin(publicKeys[2].toDER())
  .writeOpCode(OP.OP_3) // Out of 3 public keys
  .writeOpCode(OP.OP_CHECKMULTISIG)

// Unlocking script: OP_0 <sig1> <sig2>
// (OP_0 is a bug workaround in CHECKMULTISIG)
```

### OP_RETURN Data Script

Store arbitrary data on-chain.

```typescript
import { Script, OP, Utils } from '@bsv/sdk'

// Single data push
const data = Utils.toArray('Hello, BSV!', 'utf8')
const script = new Script()
  .writeOpCode(OP.OP_FALSE)
  .writeOpCode(OP.OP_RETURN)
  .writeBin(data)

// Multiple data pushes (protocol data)
const protocolScript = new Script()
  .writeOpCode(OP.OP_FALSE)
  .writeOpCode(OP.OP_RETURN)
  .writeBin(Utils.toArray('1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5', 'utf8'))
  .writeBin(Utils.toArray('SET', 'utf8'))
  .writeBin(Utils.toArray('app', 'utf8'))
  .writeBin(Utils.toArray('my-app', 'utf8'))
  .writeBin(Utils.toArray('type', 'utf8'))
  .writeBin(Utils.toArray('post', 'utf8'))

console.log('OP_RETURN script:', protocolScript.toHex())
```

## Hands-On Exercise

### Exercise 1: Script Execution Tracer

Build a tool to trace script execution step-by-step.

```typescript
import { Script, OP } from '@bsv/sdk'

function traceExecution(script: Script) {
  console.log('=== Script Execution Trace ===')
  console.log('Script hex:', script.toHex())

  // This is a simplified version
  // Real implementation would need a proper stack interpreter

  const opcodes = script.chunks
  const stack: any[] = []

  console.log('\nExecution:')
  console.log('Initial stack:', JSON.stringify(stack))

  for (let i = 0; i < opcodes.length; i++) {
    const chunk = opcodes[i]

    if (chunk.op === undefined) {
      // Data push
      stack.push(chunk.data)
      console.log(`Step ${i + 1}: PUSH DATA`)
    } else {
      // Opcode
      const opName = Object.keys(OP).find(
        key => OP[key as keyof typeof OP] === chunk.op
      )
      console.log(`Step ${i + 1}: ${opName}`)
    }

    console.log('  Stack:', JSON.stringify(stack.map(s => s?.toString('hex') || 'null')))
  }

  console.log('\nFinal stack:', JSON.stringify(stack))
  console.log('Result:', stack.length > 0 && stack[stack.length - 1] ? 'SUCCESS' : 'FAIL')
}

// Test with a simple script
const testScript = new Script()
  .writeOpCode(OP.OP_2)
  .writeOpCode(OP.OP_3)
  .writeOpCode(OP.OP_ADD)

traceExecution(testScript)
```

### Exercise 2: Hash Puzzle

Create a hash puzzle that requires knowing a secret.

```typescript
import { Hash, Script, OP, Utils } from '@bsv/sdk'

function createHashPuzzle(secret: string) {
  const secretBuffer = Utils.toArray(secret, 'utf8')
  const secretHash = Hash.hash160(secretBuffer)

  // Locking script
  const lockingScript = new Script()
    .writeOpCode(OP.OP_HASH160)
    .writeBin(secretHash)
    .writeOpCode(OP.OP_EQUAL)

  console.log('Hash puzzle created')
  console.log('Secret hash:', Utils.toHex(secretHash))
  console.log('Locking script:', lockingScript.toHex())

  return { lockingScript, secretHash }
}

function createHashPuzzleSolution(secret: string) {
  const secretBuffer = Utils.toArray(secret, 'utf8')

  // Unlocking script
  const unlockingScript = new Script()
    .writeBin(secretBuffer)

  console.log('Solution created')
  console.log('Unlocking script:', unlockingScript.toHex())

  return unlockingScript
}

// Create puzzle
const secret = 'bitcoin-sv-rocks'
const { lockingScript } = createHashPuzzle(secret)

// Create solution
const unlockingScript = createHashPuzzleSolution(secret)

console.log('\nTo spend this output, you need to know the secret!')
```

### Exercise 3: Time-Locked Script

Create a script that can only be spent after a certain time.

```typescript
import { Script, OP, Utils } from '@bsv/sdk'

function createTimeLock(unlockTime: number, pubKeyHash: number[]) {
  // Locking script: <time> OP_CHECKLOCKTIMEVERIFY OP_DROP <P2PKH>
  const lockingScript = new Script()
    .writeNumber(unlockTime)
    .writeOpCode(OP.OP_CHECKLOCKTIMEVERIFY)
    .writeOpCode(OP.OP_DROP)
    .writeOpCode(OP.OP_DUP)
    .writeOpCode(OP.OP_HASH160)
    .writeBin(pubKeyHash)
    .writeOpCode(OP.OP_EQUALVERIFY)
    .writeOpCode(OP.OP_CHECKSIG)

  console.log('Time-locked script created')
  console.log('Unlock time:', unlockTime)
  console.log('Locking script:', lockingScript.toHex())

  return lockingScript
}

// Create time lock for block 800,000
const unlockBlock = 800000
const pubKeyHash = Utils.toArray('00112233445566778899aabbccddeeff00112233', 'hex')
const timeLockScript = createTimeLock(unlockBlock, pubKeyHash)
```

### Exercise 4: OP_RETURN Data Parser

Parse data from OP_RETURN outputs.

```typescript
import { Script, OP, Utils } from '@bsv/sdk'

function parseOpReturn(script: Script): string[] {
  const chunks = script.chunks
  const data: string[] = []

  // Check if it's an OP_RETURN script
  if (chunks.length < 2) {
    throw new Error('Not an OP_RETURN script')
  }

  // First should be OP_FALSE (OP_0)
  // Second should be OP_RETURN
  if (chunks[1].op !== OP.OP_RETURN) {
    throw new Error('Not an OP_RETURN script')
  }

  // Extract data pushes after OP_RETURN
  for (let i = 2; i < chunks.length; i++) {
    const chunk = chunks[i]
    if (chunk.data) {
      data.push(Utils.encode(chunk.data, 'utf8') as string)
    }
  }

  return data
}

// Test with OP_RETURN script
const opReturnScript = new Script()
  .writeOpCode(OP.OP_FALSE)
  .writeOpCode(OP.OP_RETURN)
  .writeBin(Utils.toArray('Hello', 'utf8'))
  .writeBin(Utils.toArray('World', 'utf8'))

const parsed = parseOpReturn(opReturnScript)
console.log('Parsed data:', parsed) // ['Hello', 'World']
```

## Knowledge Check

Test your understanding:

1. **What type of execution model does Bitcoin Script use?**
   - Stack-based (like RPN calculator)

2. **What does OP_DUP do?**
   - Duplicates the top stack item

3. **What does OP_HASH160 do?**
   - SHA256 followed by RIPEMD160

4. **What are the components of a P2PKH locking script?**
   - OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG

5. **What does OP_RETURN do?**
   - Marks output as unspendable (for data storage)

6. **Can OP_RETURN outputs be spent?**
   - No, they are provably unspendable

7. **What does OP_CHECKSIG verify?**
   - Signature against public key and transaction data

8. **What is the purpose of OP_EQUALVERIFY?**
   - Check equality and fail transaction if not equal

9. **How does OP_IF work?**
   - Conditional execution based on top stack item

10. **What opcodes were re-enabled in BSV?**
    - OP_MUL, OP_DIV, and other original Bitcoin opcodes

## Summary

This lesson covered:
- Bitcoin Script is a stack-based language for defining spending conditions
- Common opcodes manipulate the stack, perform arithmetic, and verify signatures
- P2PKH scripts use OP_DUP, OP_HASH160, OP_EQUALVERIFY, and OP_CHECKSIG
- OP_RETURN enables data storage on-chain
- @bsv/sdk provides Script class for building custom scripts
- Script execution can be traced step-by-step for debugging

## Next Steps

In the next lesson:
- How to sign transactions with private keys
- SIGHASH types and their use cases
- Multi-signature transaction signing
- Signature validation and security

Continue to [Lesson 4.4: Signing Transactions →](./lesson-04-signing-transactions.md)

## Additional Resources

- [Bitcoin Script Language](https://wiki.bitcoinsv.io/index.php/Script)
- [Opcodes Reference](https://wiki.bitcoinsv.io/index.php/Opcodes_used_in_Bitcoin_Script)
- [Script Examples](https://wiki.bitcoinsv.io/index.php/Script_examples)
- [@bsv/sdk Script Class](https://github.com/bitcoin-sv/ts-sdk)
