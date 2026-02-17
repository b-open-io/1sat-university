# Lesson 4.4: Signing Transactions

## Overview

Transaction signing is the cryptographic process that proves ownership of Bitcoin and authorizes spending. Understanding how signatures work, the different SIGHASH types, and proper signing procedures is required for secure Bitcoin development.

This lesson covers how to sign transactions correctly, work with SIGHASH flags, implement multi-signature transactions, and handle signature validation using @bsv/sdk.

## Learning Objectives

This lesson covers:
- The transaction signing process
- SIGHASH types and their use cases
- Signing transactions with @bsv/sdk
- Multi-signature workflows
- Validating signatures correctly
- Signature malleability
- Signature grinding for vanity addresses

## Estimated Time: 2-2.5 hours

## Transaction Signing Process

Signing a Bitcoin transaction involves:

1. **Select SIGHASH type** - Determines what gets signed
2. **Serialize transaction data** - Create preimage for signing
3. **Hash the preimage** - Double SHA256
4. **Sign with private key** - ECDSA signature
5. **Append SIGHASH byte** - Add flag to signature
6. **Insert into unlocking script** - Complete the scriptSig

### Basic Signing with @bsv/sdk

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')

const tx = new Transaction()
  .from(utxos)
  .to(recipientAddress, 50000)
  .change(changeAddress)
  .sign(privateKey) // Signs all inputs

console.log('Transaction signed:', tx.id('hex'))
console.log('Input 0 has signature:', tx.inputs[0].unlockingScript.chunks.length > 0)
```

## SIGHASH Types

SIGHASH flags determine which parts of the transaction are signed. This enables advanced transaction patterns and partial signing.

### SIGHASH_ALL (0x01)

**Default and most common.** Signs all inputs and outputs.

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')

// SIGHASH_ALL is the default
const tx = new Transaction()
  .from(utxos)
  .to(recipientAddress, 50000)
  .change(changeAddress)
  .sign(privateKey)

// Signature covers:
// - All inputs
// - All outputs
// - Transaction version and locktime
```

**Use Case:** Standard payments where the entire transaction is finalized.

### SIGHASH_ALL | SIGHASH_FORKID (0x41)

**BSV default.** SIGHASH_ALL with replay protection.

```typescript
import { Transaction, PrivateKey, SigHash } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')

const tx = new Transaction()
  .from(utxos)
  .to(recipientAddress, 50000)
  .change(changeAddress)

// Explicitly set SIGHASH_ALL | SIGHASH_FORKID
// (This is the default in @bsv/sdk)
const sigHashType = SigHash.ALL | SigHash.FORKID

tx.sign(privateKey)

// All BSV transactions should use FORKID flag
```

**Use Case:** All standard BSV transactions (provides replay protection).

### SIGHASH_NONE (0x02)

Signs all inputs but **no outputs**. Anyone can change where the funds go.

```typescript
import { Transaction, PrivateKey, SigHash } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')

const tx = new Transaction()
  .from(utxos)
  // No outputs yet - will be added later

// Sign with SIGHASH_NONE
// Note: @bsv/sdk may require custom implementation for non-standard SIGHASH
```

**Use Case:** Blank check - signer authorizes spending inputs but doesn't specify outputs. Others can add outputs later.

**Warning:** Dangerous - anyone can redirect funds. Use with extreme caution.

### SIGHASH_SINGLE (0x03)

Signs all inputs and **only the output at the same index**.

```typescript
import { Transaction, PrivateKey, SigHash } from '@bsv/sdk'

const privateKey = PrivateKey.fromWif('L5EYT...')

const tx = new Transaction()
  .from(utxos) // Input 0
  .to(recipientAddress, 50000) // Output 0 (will be signed)
  .to(otherAddress, 30000) // Output 1 (not signed)

// Signature for input 0 covers only output 0
// Output 1 can be modified by others
```

**Use Case:** Crowdfunding - multiple parties contribute inputs, each committed to their own output. Additional outputs can be added.

### SIGHASH_ANYONECANPAY (0x80)

Modifier flag that signs **only the current input** (not all inputs).

**SIGHASH_ALL | ANYONECANPAY:**

```typescript
import { Transaction, PrivateKey, SigHash } from '@bsv/sdk'

// Signs only one input but all outputs
const sigHashType = SigHash.ALL | SigHash.ANYONECANPAY | SigHash.FORKID

// Use case: Crowdfunding
// Each contributor signs their input + the beneficiary output
// More inputs can be added by others
```

**SIGHASH_NONE | ANYONECANPAY:**

```typescript
// Signs only one input, no outputs
const sigHashType = SigHash.NONE | SigHash.ANYONECANPAY | SigHash.FORKID

// Use case: Donation
// Signer commits their input, others decide outputs
```

**SIGHASH_SINGLE | ANYONECANPAY:**

```typescript
// Signs only one input and corresponding output
const sigHashType = SigHash.SINGLE | SigHash.ANYONECANPAY | SigHash.FORKID

// Use case: Atomic swaps
// Each party signs their input and their output
```

### SIGHASH Summary Table

| Type | Signs Inputs | Signs Outputs | Use Case |
|------|-------------|---------------|----------|
| ALL | All | All | Standard payments |
| NONE | All | None | Blank check |
| SINGLE | All | Corresponding | Crowdfunding |
| ALL + ANYONECANPAY | One | All | Crowdfunding (beneficiary) |
| NONE + ANYONECANPAY | One | None | Donation (complete freedom) |
| SINGLE + ANYONECANPAY | One | Corresponding | Atomic swaps |

## Signing Transactions

### Single Input Signing

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

async function signSingleInput() {
  const privateKey = PrivateKey.fromWif('L5EYT...')
  const address = privateKey.toAddress()

  // Fetch UTXOs
  const utxos = await fetchUtxos(address)

  // Create transaction
  const tx = new Transaction()
    .from([utxos[0]]) // Single UTXO
    .to('1RecipientAddress...', 50000)
    .change(address)
    .sign(privateKey)

  console.log('Transaction signed')
  console.log('TXID:', tx.id('hex'))
  console.log('Signature in input 0:', tx.inputs[0].unlockingScript.toHex())

  return tx
}

signSingleInput()
```

### Multiple Input Signing

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

async function signMultipleInputs() {
  const privateKey = PrivateKey.fromWif('L5EYT...')
  const address = privateKey.toAddress()

  const utxos = await fetchUtxos(address)

  const tx = new Transaction()
    .from(utxos) // Multiple UTXOs
    .to('1RecipientAddress...', 100000)
    .change(address)
    .sign(privateKey) // Signs all inputs with same key

  console.log(`Signed ${tx.inputs.length} inputs`)

  // Verify all inputs are signed
  tx.inputs.forEach((input, i) => {
    const hasSig = input.unlockingScript.chunks.length > 0
    console.log(`Input ${i} signed:`, hasSig)
  })

  return tx
}

signMultipleInputs()
```

### Different Keys for Different Inputs

```typescript
import { Transaction, PrivateKey, P2PKH } from '@bsv/sdk'

async function signWithMultipleKeys() {
  const key1 = PrivateKey.fromWif('L5EYT...')
  const key2 = PrivateKey.fromWif('K9ABC...')

  const utxo1 = {
    txid: 'abc123...',
    vout: 0,
    satoshis: 50000,
    script: new P2PKH().lock(key1.toAddress()).toBase64()
  }

  const utxo2 = {
    txid: 'def456...',
    vout: 0,
    satoshis: 50000,
    script: new P2PKH().lock(key2.toAddress()).toBase64()
  }

  const tx = new Transaction()
    .from([utxo1, utxo2])
    .to('1RecipientAddress...', 90000)
    .change(key1.toAddress())

  // Sign inputs individually
  // Input 0 with key1
  await tx.sign(key1)

  // Input 1 with key2
  await tx.sign(key2)

  console.log('Transaction signed with multiple keys')

  return tx
}

signWithMultipleKeys()
```

## Multi-Signature Transactions

Multi-signature (multisig) requires multiple signatures to spend.

### 2-of-2 Multisig

```typescript
import { Transaction, PrivateKey, Script, OpCode } from '@bsv/sdk'

// Create 2-of-2 multisig
const key1 = PrivateKey.fromRandom()
const key2 = PrivateKey.fromRandom()

const pubKey1 = key1.toPublicKey()
const pubKey2 = key2.toPublicKey()

// Locking script: 2 <pubKey1> <pubKey2> 2 OP_CHECKMULTISIG
const lockingScript = new Script()
  .writeOpCode(OpCode.OP_2)
  .writeBuffer(pubKey1.toDER())
  .writeBuffer(pubKey2.toDER())
  .writeOpCode(OpCode.OP_2)
  .writeOpCode(OpCode.OP_CHECKMULTISIG)

// To spend, need both signatures
// Unlocking script: OP_0 <sig1> <sig2>
// (OP_0 is a workaround for CHECKMULTISIG bug)

console.log('2-of-2 multisig script created')
console.log('Requires both signatures to spend')
```

### 2-of-3 Multisig

```typescript
import { Script, OpCode, PrivateKey } from '@bsv/sdk'

// Create 2-of-3 multisig
const keys = [
  PrivateKey.fromRandom(),
  PrivateKey.fromRandom(),
  PrivateKey.fromRandom()
]

const pubKeys = keys.map(k => k.toPublicKey())

// Locking script: 2 <pubKey1> <pubKey2> <pubKey3> 3 OP_CHECKMULTISIG
const lockingScript = new Script()
  .writeOpCode(OpCode.OP_2) // Require 2 signatures
  .writeBuffer(pubKeys[0].toDER())
  .writeBuffer(pubKeys[1].toDER())
  .writeBuffer(pubKeys[2].toDER())
  .writeOpCode(OpCode.OP_3) // Out of 3 keys
  .writeOpCode(OpCode.OP_CHECKMULTISIG)

// To spend, need any 2 signatures
// Example: sig from key1 and key3
console.log('2-of-3 multisig script created')
console.log('Any 2 of 3 signatures can spend')
```

## Signature Validation

### Verify Signature Manually

```typescript
import { Transaction, PrivateKey, PublicKey, Signature } from '@bsv/sdk'

function verifySignature(
  tx: Transaction,
  inputIndex: number,
  signature: Signature,
  publicKey: PublicKey
): boolean {
  // Get the preimage for signing
  const preimage = tx.inputs[inputIndex].getSignaturePreimage()

  // Verify signature
  const isValid = signature.verify(preimage, publicKey)

  console.log('Signature valid:', isValid)
  return isValid
}
```

### Validate Transaction Signatures

```typescript
import { Transaction } from '@bsv/sdk'

async function validateTransaction(tx: Transaction): Promise<boolean> {
  // Check all inputs have signatures
  for (let i = 0; i < tx.inputs.length; i++) {
    const input = tx.inputs[i]

    if (!input.unlockingScript || input.unlockingScript.chunks.length === 0) {
      console.log(`Input ${i} not signed`)
      return false
    }
  }

  // In real implementation, would verify each signature
  // against the corresponding locking script

  console.log('All inputs signed')
  return true
}
```

## Hands-On Exercise

### Exercise 1: Sign a Payment Transaction

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

async function createAndSignPayment() {
  // Setup
  const privateKey = PrivateKey.fromWif('your-wif-here')
  const myAddress = privateKey.toAddress()
  const recipientAddress = '1RecipientAddress...'

  // Fetch UTXOs
  const response = await fetch(
    `https://api.whatsonchain.com/v1/bsv/main/address/${myAddress}/unspent`
  )
  const utxos = await response.json()

  // Create transaction
  const tx = new Transaction()
    .from(utxos)
    .to(recipientAddress, 10000) // Send 10,000 satoshis
    .change(myAddress)

  console.log('Transaction created (unsigned)')
  console.log('Inputs:', tx.inputs.length)
  console.log('Outputs:', tx.outputs.length)

  // Sign transaction
  tx.sign(privateKey)

  console.log('Transaction signed')
  console.log('TXID:', tx.id('hex'))

  // Verify signatures
  tx.inputs.forEach((input, i) => {
    console.log(`Input ${i} signature:`, input.unlockingScript.toHex().substring(0, 20) + '...')
  })

  return tx
}

createAndSignPayment()
```

### Exercise 2: Multi-Input Transaction

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

async function signMultiInputTransaction() {
  const privateKey = PrivateKey.fromWif('your-wif-here')
  const myAddress = privateKey.toAddress()

  // Fetch multiple UTXOs
  const utxos = await fetchUtxos(myAddress)

  console.log(`Found ${utxos.length} UTXOs`)

  // Create transaction using multiple inputs
  const tx = new Transaction()
    .from(utxos.slice(0, 3)) // Use first 3 UTXOs
    .to('1RecipientAddress...', 50000)
    .change(myAddress)
    .sign(privateKey)

  console.log('Multi-input transaction signed')
  console.log('Inputs:', tx.inputs.length)

  // Calculate total input value
  const totalInput = utxos.slice(0, 3).reduce((sum, u) => sum + u.satoshis, 0)
  const totalOutput = tx.outputs.reduce((sum, o) => sum + (o.satoshis || 0), 0)
  const fee = totalInput - totalOutput

  console.log('Total input:', totalInput)
  console.log('Total output:', totalOutput)
  console.log('Fee:', fee)

  return tx
}

signMultiInputTransaction()
```

### Exercise 3: Signature Verification

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk'

async function verifyTransactionSignatures() {
  const privateKey = PrivateKey.fromWif('your-wif-here')
  const myAddress = privateKey.toAddress()

  const utxos = await fetchUtxos(myAddress)

  const tx = new Transaction()
    .from(utxos)
    .to('1RecipientAddress...', 10000)
    .change(myAddress)
    .sign(privateKey)

  console.log('=== Signature Verification ===')

  // Check each input
  for (let i = 0; i < tx.inputs.length; i++) {
    const input = tx.inputs[i]
    const hasSig = input.unlockingScript.chunks.length > 0

    console.log(`Input ${i}:`)
    console.log('  Has signature:', hasSig)

    if (hasSig) {
      const sigHex = input.unlockingScript.chunks[0].data?.toString('hex') || ''
      console.log('  Signature:', sigHex.substring(0, 20) + '...')

      // Extract SIGHASH byte (last byte of signature)
      const sigHashByte = sigHex.substring(sigHex.length - 2)
      console.log('  SIGHASH type:', '0x' + sigHashByte)
    }
  }

  return tx
}

verifyTransactionSignatures()
```

### Exercise 4: Create Multisig UTXO

```typescript
import { Transaction, PrivateKey, Script, OpCode, P2PKH } from '@bsv/sdk'

async function createMultisigOutput() {
  // Create 2-of-2 multisig between two keys
  const key1 = PrivateKey.fromWif('your-wif-1')
  const key2 = PrivateKey.fromWif('your-wif-2')

  const pubKey1 = key1.toPublicKey()
  const pubKey2 = key2.toPublicKey()

  // Create multisig locking script
  const multisigScript = new Script()
    .writeOpCode(OpCode.OP_2)
    .writeBuffer(pubKey1.toDER())
    .writeBuffer(pubKey2.toDER())
    .writeOpCode(OpCode.OP_2)
    .writeOpCode(OpCode.OP_CHECKMULTISIG)

  // Fund the multisig output
  const utxos = await fetchUtxos(key1.toAddress())

  const tx = new Transaction()
    .from(utxos)
    .addOutput({
      satoshis: 100000,
      lockingScript: multisigScript
    })
    .change(key1.toAddress())
    .sign(key1)

  console.log('Multisig UTXO created')
  console.log('Requires both signatures to spend')
  console.log('TXID:', tx.id('hex'))
  console.log('Output index: 0')

  return tx
}

createMultisigOutput()
```

## Knowledge Check

Test your understanding:

1. **What does SIGHASH_ALL sign?**
   - All inputs and all outputs

2. **What is the default SIGHASH type in BSV?**
   - SIGHASH_ALL | SIGHASH_FORKID (0x41)

3. **What does SIGHASH_ANYONECANPAY do?**
   - Signs only one input instead of all inputs

4. **Why use SIGHASH_SINGLE?**
   - Crowdfunding where each input is tied to specific output

5. **What is the purpose of SIGHASH_FORKID?**
   - Replay protection between chains

6. **How many signatures does 2-of-3 multisig require?**
   - 2 signatures from any of the 3 keys

7. **Where is the signature placed in a P2PKH transaction?**
   - In the unlocking script (scriptSig) of the input

8. **What is signature malleability?**
   - Ability to modify signature while keeping it valid

9. **Can you change outputs after signing with SIGHASH_ALL?**
   - No, SIGHASH_ALL commits to all outputs

10. **What is the purpose of OP_0 in multisig unlocking scripts?**
    - Workaround for off-by-one bug in OP_CHECKMULTISIG

## Summary

This lesson covered:
- Transaction signing proves ownership and authorizes spending
- SIGHASH types determine what parts of the transaction are signed
- SIGHASH_ALL | SIGHASH_FORKID is the BSV default
- Different SIGHASH types enable advanced patterns like crowdfunding
- Multi-signature transactions require multiple signatures to spend
- @bsv/sdk .sign() method handles signature creation automatically

## Next Steps

In the next lesson:
- How to calculate transaction fees
- Broadcasting transactions to the BSV network
- SPV validation and merkle proofs
- Transaction confirmation monitoring

Continue to [Lesson 4.5: Broadcasting and Fees →](./lesson-05-broadcasting-fees.md)

## Additional Resources

- [SIGHASH Flags](https://wiki.bitcoinsv.io/index.php/SIGHASH_flags)
- [Transaction Signatures](https://wiki.bitcoinsv.io/index.php/Elliptic_Curve_Digital_Signature_Algorithm)
- [Multi-Signature Transactions](https://wiki.bitcoinsv.io/index.php/Multi-signature)
- [@bsv/sdk Signature Class](https://github.com/bitcoin-sv/ts-sdk)
