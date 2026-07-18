# Lesson 1: Sigma Protocol Basics

## Learning Objectives

After this lesson, you will:

- Understand what Sigma Protocol is and why it's important
- Distinguish BSM, BRC-77, AIP, and SIGMA by what each one signs
- Create transaction-bound signatures using `sigma-protocol`
- Verify Sigma signatures on BSV transactions
- Implement multi-signature outputs for dual authentication

## What is Sigma Protocol?

Sigma Protocol creates **transaction-bound signatures** that prove you controlled specific UTXOs at the time of signing. Unlike traditional message signing, Sigma signatures are cryptographically bound to:

1. The transaction inputs (UTXOs being spent)
2. The output data being signed (usually OP_RETURN content)
3. The specific output index and signature instance

This creates **replay protection** - the signature can't be copied to another transaction or output.

### Real-World Use Cases

- **1Sat Ordinals** - Prove ownership when creating inscriptions
- **BSocial** - Authenticate social media posts
- **Identity Systems** - Link actions to specific UTXOs
- **Marketplace Listings** - Prove you own the NFT you're listing

## Four Different Signing Tools

| Tool | What it signs | Typical use |
|------|---------------|-------------|
| **BSM** | An arbitrary message using Bitcoin Signed Message framing | Public message proof |
| **BRC-77** | A derived-key message envelope; in this course, an HTTP auth-token payload | Request authentication |
| **AIP** | OP_RETURN protocol bytes with the `15Pci...` identity suffix | Author identity for published data |
| **SIGMA** | Output data plus a referenced transaction input | Transaction-bound script authorship |

The installed `sigma-protocol` package exposes only `Algorithm.BSM`. BRC-77 is
not an alternative enum value accepted by `Sigma.sign()`.

## Installation

```bash
bun add sigma-protocol @bsv/sdk
```

## Basic Sigma Signing

Let's sign OP_RETURN data in a transaction:

```typescript
import { Sigma, Algorithm } from 'sigma-protocol';
import { Transaction, PrivateKey, P2PKH, Script, Utils } from '@bsv/sdk';

// Create a transaction with OP_RETURN data
const privateKey = PrivateKey.fromWif('L1...');
const address = privateKey.toPublicKey().toAddress();

const tx = new Transaction();
tx.addInput({
  sourceTXID: 'abc123...',
  sourceOutputIndex: 0,
  unlockingScript: new Script(),
  sequence: 0xffffffff
});

// Add OP_RETURN with data
const dataScript = new Script();
dataScript.writeOpCode(106); // OP_RETURN
dataScript.writeBin(Utils.toArray('Hello from Sigma!', 'utf8'));

tx.addOutput({
  satoshis: 0,
  lockingScript: dataScript
});

// Add change output
tx.addOutput({
  satoshis: 50000,
  lockingScript: new P2PKH().lock(address)
});

// Create Sigma instance and sign
const targetVout = 0; // OP_RETURN output index
const sigmaInstance = 0; // First signature
const refVin = 0; // Input proving ownership

const sigma = new Sigma(tx, targetVout, sigmaInstance, refVin);

// Sign with BSM (default)
const { signedTx } = sigma.sign(privateKey);
console.log('Transaction signed with Sigma!');

// Broadcast signedTx...
```

### What Just Happened?

1. **Created transaction** with input and OP_RETURN output
2. **Initialized Sigma** pointing to output 0, signature instance 0, input 0
3. **Signed** - Sigma calculated hashes and added signature to OP_RETURN
4. **Result** - Transaction now contains verifiable proof of UTXO ownership

## Verifying Sigma Signatures

```typescript
import { Sigma } from 'sigma-protocol';
import { Transaction } from '@bsv/sdk';

// Parse transaction from hex or network
const tx = Transaction.fromHex('0100000001...');

// Create Sigma instance for verification
const sigma = new Sigma(tx, 0, 0); // vout 0, instance 0

// Verify
const isValid = sigma.verify();

if (isValid) {
  console.log('Signature valid!');
  console.log('Signer address:', sigma.sig?.address);
  console.log('Signed input:', sigma.sig?.vin);
} else {
  console.log('Invalid signature');
}
```

## BRC-77 HTTP Authentication

BRC-77 belongs outside the `Sigma` class. The current actions package builds an
HTTP auth token from the request path, timestamp, and optional body hash:

```typescript
import { getAuthToken } from '@1sat/actions'

const result = await getAuthToken.execute(ctx, {
  requestPath: '/v1/orders?status=open',
  body: JSON.stringify({ side: 'buy' })
})

if (result.error) throw new Error(result.error)
console.log(result.authToken)
```

Use counterparty encryption separately when a recipient-only payload is
required; that is not a private SIGMA verification mode.

## Multi-Signature Outputs

Multiple parties can sign the same output:

```typescript
// Platform signs with BSM
const platformKey = PrivateKey.fromWif('L1...');
const sigma1 = new Sigma(tx, 0, 0); // Instance 0
const { signedTx: tx1 } = sigma1.sign(platformKey, Algorithm.BSM);

// User adds another SIGMA/BSM signature (same output, different instance)
const userKey = PrivateKey.fromWif('K1...');
const sigma2 = new Sigma(tx1, 0, 1); // Instance 1
const { signedTx: finalTx } = sigma2.sign(userKey);

// Verify both signatures
const verifySigma = new Sigma(finalTx, 0);

verifySigma.setSigmaInstance(0); // Check platform
console.log('Platform valid:', verifySigma.verify());

verifySigma.setSigmaInstance(1); // Check user
console.log('User valid:', verifySigma.verify());
```

### Use Case: Dual Authentication

A social media platform wants both:
1. Platform verification (prevent spam)
2. User authentication (prove ownership)

Both signatures in one transaction output!

## Advanced: Manual Hash Calculation

For remote signing or hardware wallets, calculate hashes separately:

```typescript
import { Hash } from '@bsv/sdk';

// Calculate input hash (UTXO being spent)
const outpoint = Buffer.concat([
  Buffer.from(prevTxid, 'hex').reverse(),
  Buffer.alloc(4)
]);
outpoint.writeUInt32LE(prevVout, 32);

const inputHash = Hash.sha256(outpoint);

// Calculate data hash (OP_RETURN content)
const scriptData = Buffer.from('Hello from Sigma!');
const dataHash = Hash.sha256(scriptData);

// Sign remotely
// ... send hashes to signing device
// ... receive signature back

// Wallet-backed applications should reuse the current action helper.
import { applySigma } from '@1sat/actions'

const signedLockingScript = await applySigma(
  ctx,
  lockingScript,
  { txid: prevTxid, vout: prevVout },
  0,
  0
)
```

## Practical Example: BSocial Post

The following non-runnable construction sketch shows where SIGMA is applied;
production code must also provide the source transaction and an input unlocking
template before fee calculation, signing, and broadcast:

```typescript
import { Sigma } from 'sigma-protocol';
import { Transaction, PrivateKey, Script, Utils } from '@bsv/sdk';

async function createBSocialPost(
  postContent: string,
  userPrivateKey: PrivateKey,
  utxo: { txid: string; vout: number; satoshis: number }
) {
  const tx = new Transaction();

  // Add input
  tx.addInput({
    sourceTXID: utxo.txid,
    sourceOutputIndex: utxo.vout,
    sequence: 0xffffffff
  });

  // Build MAP protocol output
  const mapScript = new Script();
  mapScript.writeOpCode(106); // OP_RETURN
  mapScript.writeBin(Utils.toArray('1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5'));
  mapScript.writeBin(Utils.toArray('SET'));
  mapScript.writeBin(Utils.toArray('app'));
  mapScript.writeBin(Utils.toArray('1sat-university'));
  mapScript.writeBin(Utils.toArray('type'));
  mapScript.writeBin(Utils.toArray('post'));
  mapScript.writeBin(Utils.toArray('content'));
  mapScript.writeBin(Utils.toArray(postContent));

  tx.addOutput({
    satoshis: 0,
    lockingScript: mapScript
  });

  // Add change
  const changeAddress = userPrivateKey.toPublicKey().toAddress();
  tx.addOutput({
    satoshis: utxo.satoshis - 500, // 500 sats fee
    lockingScript: new Script().fromAddress(changeAddress)
  });

  // Sign with Sigma
  const sigma = new Sigma(tx, 0, 0, 0);
  const { signedTx } = sigma.sign(userPrivateKey);

  // Sign inputs
  signedTx.sign(userPrivateKey);

  return signedTx;
}

// Usage
const post = await createBSocialPost(
  'Learning Sigma Protocol at 1Sat University!',
  myPrivateKey,
  myUtxo
);

const txid = await post.broadcast();
console.log('Post published:', txid);
```

## Hands-On Exercise 1: Basic Sigma

Create a program that:

1. Creates a transaction with OP_RETURN containing your name
2. Signs it with Sigma using BSM algorithm
3. Verifies the signature
4. Outputs the signer's address

**Starter Code:**

```typescript
import { Sigma, Algorithm } from 'sigma-protocol';
import { Transaction, PrivateKey, Script } from '@bsv/sdk';

const privateKey = PrivateKey.fromRandom();
const tx = new Transaction();

// TODO: Add input with dummy UTXID
// TODO: Add OP_RETURN with your name
// TODO: Create Sigma instance and sign
// TODO: Verify and print results
```

## Hands-On Exercise 2: Dual Signatures

Build a marketplace listing that requires:
1. Seller signature (proving NFT ownership)
2. Platform signature (preventing fraud)

Both signatures must be on the same OP_RETURN output.

## Hands-On Exercise 3: Compare the Four Layers

For one application, identify which payload would use BSM, BRC-77, AIP, or
SIGMA. Implement a BRC-77 HTTP auth token separately from the SIGMA-signed
transaction output and explain why the two signatures are not interchangeable.

## Common Pitfalls

### 1. Wrong Output Index
```typescript
// BAD - Wrong targetVout
const sigma = new Sigma(tx, 1, 0, 0); // Should be 0 for OP_RETURN

// GOOD
const sigma = new Sigma(tx, 0, 0, 0); // Correct OP_RETURN index
```

### 2. Signing After Broadcasting
```typescript
// BAD - Can't sign after broadcast
const txid = await tx.broadcast();
sigma.sign(privateKey); // ERROR!

// GOOD - Sign first
const { signedTx } = sigma.sign(privateKey);
signedTx.sign(privateKey); // Sign inputs
const txid = await signedTx.broadcast();
```

### 3. Forgetting Input Signatures
```typescript
// BAD - Sigma signature alone isn't enough
const { signedTx } = sigma.sign(privateKey);
await signedTx.broadcast(); // Will fail - inputs not signed!

// GOOD - Sign inputs too
const { signedTx } = sigma.sign(privateKey);
signedTx.sign(privateKey); // Sign inputs
await signedTx.broadcast(); // Success!
```

## Quiz

1. **What makes Sigma signatures transaction-bound?**
   - a) They're stored on-chain
   - b) They hash specific UTXOs and output data
   - c) They use special algorithms
   - d) They require multiple signers

2. **Which algorithm value does the installed `sigma-protocol` package expose?**
   - a) `Algorithm.BSM`
   - b) A BRC-77 algorithm enum
   - c) `Algorithm.AIP`
   - d) All three

3. **What is the `refVin` parameter?**
   - a) The output being signed
   - b) The input proving ownership
   - c) The signature algorithm
   - d) The transaction version

4. **Can multiple signatures exist on the same output?**
   - a) No, only one signature per output
   - b) Yes, using different sigma instances
   - c) Only with BSM algorithm
   - d) Only with special transaction types

5. **Which mechanism appends author identity to OP_RETURN protocol data?**
   - a) BSM
   - b) BRC-77
   - c) AIP
   - d) SIGMA

**Answers:** 1-b, 2-a, 3-b, 4-b, 5-c

## Summary

This lesson covered:

- Sigma Protocol creates transaction-bound signatures with replay protection
- BSM, BRC-77, AIP, and SIGMA sign different payloads for different purposes
- `sigma-protocol` uses BSM internally; BRC-77 is not a SIGMA algorithm option
- Multi-signature outputs enable dual authentication scenarios
- Verification is straightforward with the `sigma-protocol` library
- Sigma powers 1Sat Ordinals, BSocial, and many BSV applications

## Next Lesson

In [Lesson 2: Threshold Signatures](./lesson-02-threshold-signatures.md), you'll learn how to split signing authority across multiple parties using threshold cryptography.

## Additional Resources

- [sigma-protocol GitHub](https://github.com/bitcoin-sv/sigma-protocol)
- [BRC-77 Specification](https://brc.dev/77)
- [Sigma Advanced Patterns](/references/sigma-advanced.md)
- [BSocial Protocol Docs](https://docs.sigmaidentity.com)

## Going Deeper

**Challenge:** Build a complete BSocial client that:
- Creates posts with Sigma signatures
- Verifies signatures from other users
- Supports both public and private posts
- Integrates with https://api.sigmaidentity.com

Share your implementation in Discord for feedback.
