# Lesson 4.2: Advanced Locking Patterns

## Introduction

While P2PKH handles most payments, Bitcoin Script's power lies in custom locking conditions. This lesson explores hash puzzles, timelocks, multi-signature requirements, and composite patterns that enable smart contracts, atomic swaps, escrow services, and more.

## Learning Objectives

- Build hash-locked contracts (HTLC)
- Implement time-based locks (CLTV and CSV)
- Create multi-signature scripts
- Design composite locking patterns
- Understand atomic swap mechanics
- Build practical escrow contracts

## Hash Time-Locked Contracts (HTLC)

### Basic Hash Lock

Hash locks require revealing a secret preimage to spend:

```typescript
import { Script, OP } from '@bsv/sdk'
import { sha256 } from '@bsv/sdk/primitives/Hash'

// Create hash lock
function createHashLock(secretHash: number[], pubKeyHash: number[]): Script {
  return new Script([
    // Verify secret preimage
    { op: OP.OP_SHA256 },
    { op: 32, data: secretHash },
    { op: OP.OP_EQUALVERIFY },

    // Standard P2PKH
    { op: OP.OP_DUP },
    { op: OP.OP_HASH160 },
    { op: 20, data: pubKeyHash },
    { op: OP.OP_EQUALVERIFY },
    { op: OP.OP_CHECKSIG }
  ])
}

// Usage
const secret = 'payment-secret-123'
const secretHash = Array.from(sha256(Buffer.from(secret)))
const recipientPubKeyHash = Array.from(recipientKey.toPublicKey().toHash())

const lockingScript = createHashLock(secretHash, recipientPubKeyHash)

// To spend, provide: <signature> <publicKey> <secret>
```

### Execution Flow

```typescript
/*
Unlocking Script: <signature> <publicKey> <secret>
Locking Script: OP_SHA256 <hash> OP_EQUALVERIFY OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG

Execution:
1. Stack: [signature, publicKey, secret]
2. OP_SHA256: [signature, publicKey, hash']
3. Push hash: [signature, publicKey, hash', hash]
4. OP_EQUALVERIFY: [signature, publicKey]  (fails if hashes don't match)
5. OP_DUP: [signature, publicKey, publicKey]
6. OP_HASH160: [signature, publicKey, pubKeyHash']
7. Push pubKeyHash: [signature, publicKey, pubKeyHash', pubKeyHash]
8. OP_EQUALVERIFY: [signature, publicKey]
9. OP_CHECKSIG: [true]
*/
```

### Hash Lock with Refund

Add a timeout for refunds:

```typescript
function createHashLockWithRefund(
  secretHash: number[],
  recipientPubKeyHash: number[],
  refundBlock: number,
  refundPubKeyHash: number[]
): Script {
  return new Script([
    { op: OP.OP_IF },
      // Hash lock path
      { op: OP.OP_SHA256 },
      { op: 32, data: secretHash },
      { op: OP.OP_EQUALVERIFY },
      { op: OP.OP_DUP },
      { op: OP.OP_HASH160 },
      { op: 20, data: recipientPubKeyHash },
    { op: OP.OP_ELSE },
      // Refund path (after timeout)
      ...encodeNumber(refundBlock),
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

// Spending paths:
// 1. With secret: <sig> <pubKey> <secret> OP_TRUE
// 2. After timeout: <sig> <pubKey> OP_FALSE (requires tx.lockTime >= refundBlock)
```

### Helper: Encode Numbers

```typescript
function encodeNumber(num: number): Array<{ op: number, data?: number[] }> {
  // Use OP_0 through OP_16 for small numbers
  if (num === 0) return [{ op: OP.OP_0 }]
  if (num >= 1 && num <= 16) return [{ op: OP.OP_1 + num - 1 }]
  if (num === -1) return [{ op: OP.OP_1NEGATE }]

  // Encode larger numbers as minimal bytes
  const negative = num < 0
  let value = Math.abs(num)
  const bytes: number[] = []

  while (value > 0) {
    bytes.unshift(value & 0xff)
    value = value >> 8
  }

  // Add sign bit if needed
  if (bytes[0] & 0x80) {
    bytes.unshift(negative ? 0x80 : 0x00)
  } else if (negative) {
    bytes[0] |= 0x80
  }

  return [{ op: bytes.length, data: bytes }]
}
```

## Time Locks

### Absolute Time Lock (CHECKLOCKTIMEVERIFY)

Lock funds until a specific block height or timestamp:

```typescript
import { Script, OP } from '@bsv/sdk'

function createTimeLock(
  lockTime: number,
  pubKeyHash: number[]
): Script {
  return new Script([
    // Check lock time
    ...encodeNumber(lockTime),
    { op: OP.OP_CHECKLOCKTIMEVERIFY },
    { op: OP.OP_DROP },

    // Standard P2PKH
    { op: OP.OP_DUP },
    { op: OP.OP_HASH160 },
    { op: 20, data: pubKeyHash },
    { op: OP.OP_EQUALVERIFY },
    { op: OP.OP_CHECKSIG }
  ])
}

// Lock until block 850000
const futureLock = createTimeLock(850000, recipientPubKeyHash)

// Lock until timestamp (Unix time)
const timestampLock = createTimeLock(1735689600, recipientPubKeyHash) // Jan 1, 2025

// To spend, set tx.lockTime >= lockTime and provide: <sig> <pubKey>
```

### CLTV Rules

```typescript
/*
OP_CHECKLOCKTIMEVERIFY (CLTV) rules:

1. If top stack value < 500000000: interpreted as block height
   - tx.lockTime must be >= stack value
   - Current block must be >= tx.lockTime

2. If top stack value >= 500000000: interpreted as Unix timestamp
   - tx.lockTime must be >= stack value
   - Current time must be >= tx.lockTime

3. tx.lockTime and stack value must be same type (both height OR both timestamp)

4. Input sequence must be < 0xffffffff (not final)

5. Stack value must be >= 0
*/
```

### Relative Time Lock (CHECKSEQUENCEVERIFY)

Lock relative to when the UTXO was mined:

```typescript
function createRelativeTimeLock(
  sequenceValue: number,
  pubKeyHash: number[]
): Script {
  return new Script([
    // Check sequence
    ...encodeNumber(sequenceValue),
    { op: OP.OP_CHECKSEQUENCEVERIFY },
    { op: OP.OP_DROP },

    // Standard P2PKH
    { op: OP.OP_DUP },
    { op: OP.OP_HASH160 },
    { op: 20, data: pubKeyHash },
    { op: OP.OP_EQUALVERIFY },
    { op: OP.OP_CHECKSIG }
  ])
}

// Lock for 144 blocks (~24 hours)
const relativeLock = createRelativeTimeLock(144, recipientPubKeyHash)

// Lock for 7 days (in 512-second intervals)
const timeLock = createRelativeTimeLock(
  (7 * 24 * 60 * 60 / 512) | (1 << 22), // Set time flag
  recipientPubKeyHash
)

// To spend, set input.sequence = sequenceValue and provide: <sig> <pubKey>
```

### CSV Rules

```typescript
/*
OP_CHECKSEQUENCEVERIFY (CSV) rules:

1. If bit 22 is NOT set: interpreted as block count
   - Blocks since UTXO mined >= sequence value

2. If bit 22 IS set: interpreted as time units (512 seconds each)
   - Time since UTXO mined >= sequence value * 512 seconds

3. Bit 31 (disable flag) must NOT be set in both values

4. Sequence value in stack and tx.input[].sequence must match types

5. Used for payment channels and state channels
*/
```

## Multi-Signature Scripts

### Standard Multisig (M-of-N)

```typescript
function createMultiSig(
  requiredSigs: number,
  publicKeys: number[][],
  totalKeys?: number
): Script {
  const n = totalKeys || publicKeys.length

  if (requiredSigs > n) {
    throw new Error('Required signatures cannot exceed total keys')
  }

  if (n > 16) {
    throw new Error('Maximum 16 public keys supported')
  }

  return new Script([
    // Push M (required signatures)
    { op: OP.OP_1 + requiredSigs - 1 },

    // Push all public keys
    ...publicKeys.map(pk => ({ op: pk.length, data: pk })),

    // Push N (total keys)
    { op: OP.OP_1 + n - 1 },

    // Check M-of-N signatures
    { op: OP.OP_CHECKMULTISIG }
  ])
}

// 2-of-3 multisig
const multiSig = createMultiSig(2, [pubKey1, pubKey2, pubKey3])

// To spend, provide: OP_0 <sig1> <sig2>
// Note: OP_0 required due to CHECKMULTISIG bug
```

### Optimized Multisig

Reduce transaction size with P2SH:

```typescript
import { sha256, ripemd160 } from '@bsv/sdk/primitives/Hash'

function createP2SHMultiSig(
  requiredSigs: number,
  publicKeys: number[][]
): { p2shScript: Script, redeemScript: Script } {
  // Create redeem script
  const redeemScript = createMultiSig(requiredSigs, publicKeys)

  // Hash redeem script
  const scriptHash = ripemd160(sha256(redeemScript.toArray()))

  // Create P2SH locking script
  const p2shScript = new Script([
    { op: OP.OP_HASH160 },
    { op: 20, data: Array.from(scriptHash) },
    { op: OP.OP_EQUAL }
  ])

  return { p2shScript, redeemScript }
}

// Usage
const { p2shScript, redeemScript } = createP2SHMultiSig(2, [pubKey1, pubKey2, pubKey3])

// Unlocking: OP_0 <sig1> <sig2> <redeemScript>
```

### Weighted Multisig

Different keys have different voting weights:

```typescript
function createWeightedMultiSig(
  requiredWeight: number,
  publicKeys: number[][],
  weights: number[]
): Script {
  if (publicKeys.length !== weights.length) {
    throw new Error('Public keys and weights arrays must match')
  }

  const script: any[] = []

  // For each signature provided, add its weight
  for (let i = publicKeys.length - 1; i >= 0; i--) {
    if (i < publicKeys.length - 1) {
      script.push({ op: OP.OP_SWAP })
    }

    // Check signature
    script.push(
      { op: publicKeys[i].length, data: publicKeys[i] },
      { op: OP.OP_CHECKSIG },
      { op: OP.OP_IF },
        ...encodeNumber(weights[i]),
        { op: OP.OP_ADD },
      { op: OP.OP_ENDIF }
    )
  }

  // Check total weight meets requirement
  script.push(
    ...encodeNumber(requiredWeight),
    { op: OP.OP_GREATERTHANOREQUAL }
  )

  return new Script(script)
}

// Example: Admin has weight 5, users have weight 1 each
// Require total weight >= 5
const weightedSig = createWeightedMultiSig(
  5,
  [adminPubKey, user1PubKey, user2PubKey, user3PubKey],
  [5, 1, 1, 1]
)

// Admin alone OR any 5 users can spend
```

## Escrow Contracts

### Basic Escrow (2-of-3)

Buyer, seller, and arbiter:

```typescript
function createEscrow(
  buyerPubKey: number[],
  sellerPubKey: number[],
  arbiterPubKey: number[]
): Script {
  return createMultiSig(2, [buyerPubKey, sellerPubKey, arbiterPubKey])
}

/*
Spending scenarios:
1. Buyer + Seller agree: Both sign (happy path)
2. Buyer + Arbiter: Refund dispute
3. Seller + Arbiter: Release funds dispute
*/
```

### Time-Limited Escrow

Automatic refund after timeout:

```typescript
function createTimedEscrow(
  buyerPubKey: number[],
  sellerPubKey: number[],
  arbiterPubKey: number[],
  refundBlock: number,
  buyerPubKeyHash: number[]
): Script {
  return new Script([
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
      ...encodeNumber(refundBlock),
      { op: OP.OP_CHECKLOCKTIMEVERIFY },
      { op: OP.OP_DROP },
      { op: OP.OP_DUP },
      { op: OP.OP_HASH160 },
      { op: 20, data: buyerPubKeyHash },
      { op: OP.OP_EQUALVERIFY },
      { op: OP.OP_CHECKSIG },
    { op: OP.OP_ENDIF }
  ])
}

// Spending:
// 1. Before timeout: OP_0 <sig1> <sig2> OP_TRUE
// 2. After timeout: <buyerSig> <buyerPubKey> OP_FALSE
```

## Atomic Swaps

### Cross-Chain Atomic Swap

Exchange coins between chains atomically:

```typescript
function createAtomicSwapLock(
  secretHash: number[],
  recipientPubKeyHash: number[],
  refundBlock: number,
  refundPubKeyHash: number[]
): Script {
  return new Script([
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
      ...encodeNumber(refundBlock),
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

/*
Atomic swap protocol:

1. Alice generates secret S
2. Alice creates hash H = SHA256(S)
3. Alice locks BSV with H, refund in 48h
4. Bob creates matching lock on other chain with same H, refund in 24h
5. Alice claims Bob's coins by revealing S
6. Bob sees S in Alice's transaction
7. Bob uses S to claim Alice's BSV
8. If Alice doesn't claim, both refund after timeout
*/
```

### Same-Chain Token Swap

Swap BSV20 tokens atomically:

```typescript
function createTokenSwapContract(
  token1Hash: number[],
  token2Hash: number[],
  party1PubKeyHash: number[],
  party2PubKeyHash: number[],
  timeout: number
): Script {
  return new Script([
    // Verify both tokens present in transaction
    { op: OP.OP_DUP },
    { op: OP.OP_HASH256 },
    { op: 32, data: token1Hash },
    { op: OP.OP_EQUALVERIFY },

    { op: OP.OP_SWAP },
    { op: OP.OP_HASH256 },
    { op: 32, data: token2Hash },
    { op: OP.OP_EQUALVERIFY },

    // Verify both parties signed
    { op: OP.OP_2 },
    { op: 20, data: party1PubKeyHash },
    { op: 20, data: party2PubKeyHash },
    { op: OP.OP_2 },
    { op: OP.OP_CHECKMULTISIG }
  ])
}
```

## Composite Patterns

### Multi-Path Scripts

Multiple ways to unlock:

```typescript
function createMultiPathLock(
  adminPubKeyHash: number[],
  secretHash: number[],
  multisigPubKeys: number[][],
  timeout: number
): Script {
  return new Script([
    // Path 1: Admin key (immediate)
    { op: OP.OP_DUP },
    { op: OP.OP_HASH160 },
    { op: 20, data: adminPubKeyHash },
    { op: OP.OP_EQUAL },
    { op: OP.OP_IF },
      { op: OP.OP_CHECKSIG },
    { op: OP.OP_ELSE },
      // Path 2: Secret + 2-of-3 multisig
      { op: OP.OP_SHA256 },
      { op: 32, data: secretHash },
      { op: OP.OP_EQUALVERIFY },
      { op: OP.OP_2 },
      ...multisigPubKeys.map(pk => ({ op: pk.length, data: pk })),
      { op: OP.OP_3 },
      { op: OP.OP_CHECKMULTISIG },
    { op: OP.OP_ENDIF }
  ])
}

// Unlocking paths:
// 1. <adminSig> <adminPubKey>
// 2. OP_0 <sig1> <sig2> <secret>
```

### State Machine Contract

Track state transitions:

```typescript
interface State {
  stateId: number
  data: Buffer
  allowedTransitions: number[]
}

function createStateMachine(
  currentState: State,
  ownerPubKeyHash: number[]
): Script {
  return new Script([
    // Verify owner signature
    { op: OP.OP_DUP },
    { op: OP.OP_HASH160 },
    { op: 20, data: ownerPubKeyHash },
    { op: OP.OP_EQUALVERIFY },
    { op: OP.OP_CHECKSIG },
    { op: OP.OP_VERIFY },

    // Verify state transition
    { op: OP.OP_DUP },
    ...encodeNumber(currentState.stateId),
    { op: OP.OP_EQUAL },
    { op: OP.OP_VERIFY },

    // Check allowed next states
    ...currentState.allowedTransitions.map(nextState => [
      { op: OP.OP_DUP },
      ...encodeNumber(nextState),
      { op: OP.OP_EQUAL },
      { op: OP.OP_IF },
        { op: OP.OP_TRUE },
        { op: OP.OP_RETURN },
      { op: OP.OP_ENDIF }
    ]).flat(),

    { op: OP.OP_FALSE }
  ])
}

// Example: Workflow states
// 0: Draft → [1]
// 1: Pending → [2, 3]
// 2: Approved → [4]
// 3: Rejected → [0]
// 4: Complete → []
```

## Advanced Patterns

### Oracle Contract

Verify data from trusted oracle:

```typescript
function createOracleContract(
  oraclePubKey: number[],
  dataHash: number[],
  recipientPubKeyHash: number[]
): Script {
  return new Script([
    // Verify oracle signature on data
    { op: OP.OP_OVER },
    { op: OP.OP_SHA256 },
    { op: 32, data: dataHash },
    { op: OP.OP_EQUALVERIFY },

    { op: oraclePubKey.length, data: oraclePubKey },
    { op: OP.OP_CHECKSIG },
    { op: OP.OP_VERIFY },

    // Standard recipient check
    { op: OP.OP_DUP },
    { op: OP.OP_HASH160 },
    { op: 20, data: recipientPubKeyHash },
    { op: OP.OP_EQUALVERIFY },
    { op: OP.OP_CHECKSIG }
  ])
}

// Unlocking: <recipientSig> <recipientPubKey> <data> <oracleSig>
```

### Merkle Tree Verification

Verify membership in large set:

```typescript
function createMerkleProofLock(
  merkleRoot: number[],
  pubKeyHash: number[]
): Script {
  return new Script([
    // Stack starts with: <leaf> <proof1> <proof2> ... <proofN>

    // Hash leaf
    { op: OP.OP_SHA256 },

    // Verify each proof element
    // (Loop unrolled for fixed depth)
    { op: OP.OP_SWAP },
    { op: OP.OP_CAT },
    { op: OP.OP_SHA256 },

    { op: OP.OP_SWAP },
    { op: OP.OP_CAT },
    { op: OP.OP_SHA256 },

    // Verify matches root
    { op: 32, data: merkleRoot },
    { op: OP.OP_EQUALVERIFY },

    // Standard P2PKH
    { op: OP.OP_DUP },
    { op: OP.OP_HASH160 },
    { op: 20, data: pubKeyHash },
    { op: OP.OP_EQUALVERIFY },
    { op: OP.OP_CHECKSIG }
  ])
}

// Use for: Whitelists, airdrops, voting eligibility
```

## Hands-On Exercises

### Exercise 1: Payment Channel

Create a bidirectional payment channel with:
- Initial funding by both parties
- State updates signed by both
- Timeout refund for each party
- Final settlement

```typescript
// Your implementation here
function createPaymentChannel(
  party1PubKey: number[],
  party2PubKey: number[],
  sequenceDelay: number
): Script {
  // TODO: Implement
}
```

### Exercise 2: Crowdfunding Contract

Create a crowdfunding contract that:
- Accepts multiple contributions
- Releases to recipient if goal met by deadline
- Refunds contributors if goal not met

```typescript
// Your implementation here
function createCrowdfund(
  goalAmount: number,
  deadline: number,
  recipientPubKeyHash: number[]
): Script {
  // TODO: Implement
}
```

### Exercise 3: Auction Contract

Create an auction that:
- Accepts bids above minimum
- Locks highest bid
- Allows outbid bidders to reclaim
- Settles to highest bidder after end time

```typescript
// Your implementation here
function createAuction(
  minBid: number,
  endBlock: number,
  sellerPubKeyHash: number[]
): Script {
  // TODO: Implement
}
```

## Quiz

1. What does CHECKLOCKTIMEVERIFY verify?
   a) Transaction size
   b) Signature validity
   c) Lock time constraint
   d) Hash preimage

2. How many signatures does 2-of-3 multisig require?
   a) 1
   b) 2
   c) 3
   d) 6

3. What is the purpose of OP_0 in CHECKMULTISIG?
   a) Initialize stack
   b) Work around off-by-one bug
   c) Set signature count
   d) Clear errors

4. In atomic swaps, why does Bob's timeout come before Alice's?
   a) Random choice
   b) Prevents Bob from stealing
   c) Ensures Alice has time to claim after Bob
   d) Required by protocol

5. What does CSV measure time relative to?
   a) Block genesis
   b) UTXO mining time
   c) Current timestamp
   d) Previous block

## Key Takeaways

1. **Hash locks enable conditional payments** based on secret knowledge
2. **Time locks allow time-based conditions** (absolute and relative)
3. **Multisig enables shared control** and escrow scenarios
4. **Composite patterns combine multiple conditions** for complex logic
5. **Atomic swaps are trustless** cross-chain exchanges
6. **Proper timeout ordering** prevents race conditions
7. **State machines track contract progression** through defined states

## What's Next

In the next lesson, we'll build reusable ScriptTemplate implementations using the @bsv/sdk patterns and the ts-templates repository.

[→ Continue to Lesson 4.3: TypeScript Templates](./lesson-03-ts-templates.md)

---

## Additional Resources

- [BIP 65: CHECKLOCKTIMEVERIFY](https://github.com/bitcoin/bips/blob/master/bip-0065.mediawiki)
- [BIP 112: CHECKSEQUENCEVERIFY](https://github.com/bitcoin/bips/blob/master/bip-0112.mediawiki)
- [Atomic Swap Protocol](https://en.bitcoin.it/wiki/Atomic_swap)
- [Payment Channels](https://wiki.bitcoinsv.io/index.php/Payment_channels)
