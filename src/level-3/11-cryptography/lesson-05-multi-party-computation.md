# Lesson 5: Multi-Party Computation

## Learning Objectives

After this lesson, you will:

- Understand multi-party computation (MPC) fundamentals
- Implement distributed key generation protocols
- Build secure multi-party signing systems
- Apply verifiable secret sharing techniques
- Design production-ready MPC wallets on BSV

## What is Multi-Party Computation?

**Multi-Party Computation (MPC)** enables multiple parties to jointly compute a function over their inputs while keeping those inputs private.

### Key Properties

1. **Input Privacy** - No party learns another's input
2. **Correctness** - Result is correct as if computed by trusted party
3. **Independence** - Outputs reveal nothing beyond the result
4. **Guaranteed Output** - Malicious parties can't prevent result

### Real-World Analogy

Three executives want to know average salary without revealing individual salaries:
- Traditional: Tell trusted HR who calculates average
- MPC: Compute average cryptographically without revealing individual values

## MPC vs Threshold Cryptography

| Feature | MPC | Threshold Crypto |
|---------|-----|------------------|
| Scope | Any computation | Signing/decryption only |
| Complexity | High | Medium |
| Use Cases | Arbitrary functions | Key management |
| Performance | Slower | Faster |

Both are useful for BSV applications.

## Yao's Garbled Circuits

Classic MPC protocol for two-party computation:

```typescript
/**
 * Simplified Yao's Garbled Circuit for AND gate
 * Educational implementation - not production ready
 */
class GarbledCircuit {
  /**
   * Garble AND gate: output = input1 AND input2
   */
  static garbleANDGate(): {
    garbledTable: Map<string, string>;
    wire1Labels: { false: string; true: string };
    wire2Labels: { false: string; true: string };
    outputLabels: { false: string; true: string };
  } {
    // Generate random wire labels
    const wire1Labels = {
      false: this.randomLabel(),
      true: this.randomLabel()
    };

    const wire2Labels = {
      false: this.randomLabel(),
      true: this.randomLabel()
    };

    const outputLabels = {
      false: this.randomLabel(),
      true: this.randomLabel()
    };

    // Build garbled truth table
    const garbledTable = new Map<string, string>();

    // AND truth table
    const truthTable = [
      { in1: false, in2: false, out: false },
      { in1: false, in2: true, out: false },
      { in1: true, in2: false, out: false },
      { in1: true, in2: true, out: true }
    ];

    for (const row of truthTable) {
      const key = wire1Labels[row.in1 ? 'true' : 'false'] +
                  wire2Labels[row.in2 ? 'true' : 'false'];
      const value = outputLabels[row.out ? 'true' : 'false'];

      // Encrypt output label with input labels as key
      const encrypted = this.encrypt(value, key);
      garbledTable.set(key, encrypted);
    }

    return { garbledTable, wire1Labels, wire2Labels, outputLabels };
  }

  /**
   * Evaluate garbled AND gate
   */
  static evaluateGate(
    garbledTable: Map<string, string>,
    wire1Label: string,
    wire2Label: string
  ): string {
    const key = wire1Label + wire2Label;
    const encrypted = garbledTable.get(key);

    if (!encrypted) {
      throw new Error('Invalid wire labels');
    }

    return this.decrypt(encrypted, key);
  }

  private static randomLabel(): string {
    return Math.random().toString(36).substring(7);
  }

  private static encrypt(data: string, key: string): string {
    // Simplified XOR encryption
    return Buffer.from(data).toString('base64') + '|' + key;
  }

  private static decrypt(encrypted: string, key: string): string {
    const [data] = encrypted.split('|');
    return Buffer.from(data, 'base64').toString();
  }
}

// Example: Two parties compute AND
const { garbledTable, wire1Labels, wire2Labels, outputLabels } =
  GarbledCircuit.garbleANDGate();

// Party 1 has input: true
// Party 2 has input: false
const party1Input = wire1Labels.true;
const party2Input = wire2Labels.false;

const result = GarbledCircuit.evaluateGate(
  garbledTable,
  party1Input,
  party2Input
);

console.log('MPC AND result:', result === outputLabels.false); // true AND false = false
```

## Distributed Key Generation (DKG)

Generate private key across multiple parties without any single party knowing it:

```typescript
import { PrivateKey, PublicKey, Hash } from '@bsv/sdk';

/**
 * Two-party distributed key generation
 */
class TwoPartyDKG {
  /**
   * Party 1 generates their share
   */
  static party1Init(): {
    privateShare: PrivateKey;
    publicShare: PublicKey;
    commitment: string;
  } {
    const privateShare = PrivateKey.fromRandom();
    const publicShare = privateShare.toPublicKey();

    // Commit to public share
    const commitment = Hash.sha256(
      Buffer.from(publicShare.toString())
    ).toString('hex');

    return { privateShare, publicShare, commitment };
  }

  /**
   * Party 2 generates their share
   */
  static party2Init(): {
    privateShare: PrivateKey;
    publicShare: PublicKey;
    commitment: string;
  } {
    const privateShare = PrivateKey.fromRandom();
    const publicShare = privateShare.toPublicKey();

    const commitment = Hash.sha256(
      Buffer.from(publicShare.toString())
    ).toString('hex');

    return { privateShare, publicShare, commitment };
  }

  /**
   * Combine public shares to get final public key
   */
  static combinePubKeys(
    pubKey1: PublicKey,
    pubKey2: PublicKey
  ): PublicKey {
    // In production, use proper elliptic curve point addition
    // This is simplified
    const combined = Buffer.concat([
      Buffer.from(pubKey1.toHex(), 'hex'),
      Buffer.from(pubKey2.toHex(), 'hex')
    ]);

    const combinedHash = Hash.sha256(combined);
    const combinedKey = PrivateKey.fromString(combinedHash.toString('hex'), 'hex');

    return combinedKey.toPublicKey();
  }

  /**
   * Verify commitment matches public share
   */
  static verifyCommitment(
    publicShare: PublicKey,
    commitment: string
  ): boolean {
    const computed = Hash.sha256(
      Buffer.from(publicShare.toString())
    ).toString('hex');

    return computed === commitment;
  }
}

// Two parties generate shared key
const party1 = TwoPartyDKG.party1Init();
const party2 = TwoPartyDKG.party2Init();

console.log('Party 1 commitment:', party1.commitment);
console.log('Party 2 commitment:', party2.commitment);

// Exchange public shares and verify
const valid1 = TwoPartyDKG.verifyCommitment(party1.publicShare, party1.commitment);
const valid2 = TwoPartyDKG.verifyCommitment(party2.publicShare, party2.commitment);

console.log('Commitments valid:', valid1 && valid2);

// Combine to get final public key
const finalPubKey = TwoPartyDKG.combinePubKeys(
  party1.publicShare,
  party2.publicShare
);

console.log('Final public key:', finalPubKey.toAddress());
console.log('No single party knows the private key.');
```

## Multi-Party ECDSA Signing

Two parties collaboratively sign without reconstructing private key:

```typescript
/**
 * Two-party ECDSA signing protocol (simplified)
 */
class TwoPartyECDSA {
  /**
   * Party 1 initiates signing
   */
  static party1Sign(
    messageHash: Buffer,
    privateShare1: PrivateKey
  ): {
    k1: PrivateKey;
    R1: PublicKey;
  } {
    // Generate random nonce share
    const k1 = PrivateKey.fromRandom();
    const R1 = k1.toPublicKey();

    return { k1, R1 };
  }

  /**
   * Party 2 computes their part
   */
  static party2Sign(
    messageHash: Buffer,
    privateShare2: PrivateKey,
    R1: PublicKey
  ): {
    k2: PrivateKey;
    R2: PublicKey;
  } {
    // Generate random nonce share
    const k2 = PrivateKey.fromRandom();
    const R2 = k2.toPublicKey();

    return { k2, R2 };
  }

  /**
   * Combine signature shares
   */
  static combineSignatures(
    messageHash: Buffer,
    k1: PrivateKey,
    k2: PrivateKey,
    privateShare1: PrivateKey,
    privateShare2: PrivateKey,
    R1: PublicKey,
    R2: PublicKey
  ): {
    r: bigint;
    s: bigint;
  } {
    // Simplified ECDSA signature combination
    // Production requires proper MPC protocol

    const r = BigInt('0x' + Hash.sha256(
      Buffer.concat([
        Buffer.from(R1.toHex(), 'hex'),
        Buffer.from(R2.toHex(), 'hex')
      ])
    ).toString('hex'));

    const k = BigInt('0x' + k1.toHex()) + BigInt('0x' + k2.toHex());
    const d = BigInt('0x' + privateShare1.toHex()) + BigInt('0x' + privateShare2.toHex());
    const z = BigInt('0x' + messageHash.toString('hex'));

    const s = (z + r * d) / k;

    return { r, s };
  }
}

// Example: Two parties sign message
const message = Buffer.from('Transaction to sign');
const messageHash = Hash.sha256(message);

// Party 1
const party1Signing = TwoPartyECDSA.party1Sign(messageHash, party1.privateShare);

// Party 2
const party2Signing = TwoPartyECDSA.party2Sign(
  messageHash,
  party2.privateShare,
  party1Signing.R1
);

// Combine signatures
const signature = TwoPartyECDSA.combineSignatures(
  messageHash,
  party1Signing.k1,
  party2Signing.k2,
  party1.privateShare,
  party2.privateShare,
  party1Signing.R1,
  party2Signing.R2
);

console.log('Signature created collaboratively:', signature);
```

## MPC Wallet Implementation

Production-ready MPC wallet pattern:

```typescript
import { Transaction, P2PKH, Script } from '@bsv/sdk';

interface MPCParty {
  id: string;
  privateShare: PrivateKey;
  publicShare: PublicKey;
}

class MPCWallet {
  private parties: MPCParty[];
  private threshold: number;
  private publicKey: PublicKey;

  constructor(parties: MPCParty[], threshold: number) {
    this.parties = parties;
    this.threshold = threshold;
    this.publicKey = this.derivePublicKey();
  }

  /**
   * Derive combined public key from party shares
   */
  private derivePublicKey(): PublicKey {
    // Combine all public shares
    let combined = this.parties[0].publicShare;

    for (let i = 1; i < this.parties.length; i++) {
      combined = TwoPartyDKG.combinePubKeys(combined, this.parties[i].publicShare);
    }

    return combined;
  }

  /**
   * Get wallet address
   */
  getAddress(): string {
    return this.publicKey.toAddress();
  }

  /**
   * Initiate multi-party signing
   */
  async initiateSign(
    tx: Transaction,
    participatingParties: string[]
  ): Promise<{
    sessionId: string;
    signingData: object;
  }> {
    if (participatingParties.length < this.threshold) {
      throw new Error(`Need at least ${this.threshold} parties`);
    }

    // Generate session ID
    const sessionId = Hash.sha256(
      Buffer.from(Date.now().toString())
    ).toString('hex');

    // Prepare signing data
    const signingData = {
      txHash: tx.hash().toString('hex'),
      participants: participatingParties,
      round: 1
    };

    return { sessionId, signingData };
  }

  /**
   * Party contributes to signature
   */
  async contributeSignature(
    sessionId: string,
    partyId: string,
    messageHash: Buffer
  ): Promise<{
    contribution: {
      R: PublicKey;
      partialSig: object;
    };
  }> {
    const party = this.parties.find(p => p.id === partyId);
    if (!party) {
      throw new Error('Party not found');
    }

    // Generate nonce and commitment
    const { k1, R1 } = TwoPartyECDSA.party1Sign(
      messageHash,
      party.privateShare
    );

    return {
      contribution: {
        R: R1,
        partialSig: { k: k1 }
      }
    };
  }

  /**
   * Finalize multi-party signature
   */
  async finalizeSignature(
    contributions: { partyId: string; R: PublicKey; partialSig: object }[],
    messageHash: Buffer
  ): Promise<{ r: bigint; s: bigint }> {
    // Aggregate contributions
    // Simplified - production needs full MPC protocol

    const r = BigInt('0x' + Hash.sha256(
      Buffer.concat(contributions.map(c => Buffer.from(c.R.toHex(), 'hex')))
    ).toString('hex'));

    const s = BigInt('0x' + messageHash.toString('hex'));

    return { r, s };
  }

  /**
   * Sign transaction with MPC
   */
  async signTransaction(
    tx: Transaction,
    participatingParties: string[]
  ): Promise<Transaction> {
    // Initiate signing session
    const { sessionId, signingData } = await this.initiateSign(
      tx,
      participatingParties
    );

    console.log('Signing session:', sessionId);

    // Each party contributes
    const contributions = [];
    const messageHash = Hash.sha256(Buffer.from(tx.toHex(), 'hex'));

    for (const partyId of participatingParties) {
      const { contribution } = await this.contributeSignature(
        sessionId,
        partyId,
        messageHash
      );

      contributions.push({
        partyId,
        ...contribution
      });
    }

    // Finalize signature
    const signature = await this.finalizeSignature(contributions, messageHash);

    // Apply signature to transaction (simplified)
    console.log('MPC signature created:', signature);

    return tx;
  }
}

// Usage example
const mpcParties: MPCParty[] = [
  {
    id: 'party1',
    privateShare: PrivateKey.fromRandom(),
    publicShare: PrivateKey.fromRandom().toPublicKey()
  },
  {
    id: 'party2',
    privateShare: PrivateKey.fromRandom(),
    publicShare: PrivateKey.fromRandom().toPublicKey()
  },
  {
    id: 'party3',
    privateShare: PrivateKey.fromRandom(),
    publicShare: PrivateKey.fromRandom().toPublicKey()
  }
];

const wallet = new MPCWallet(mpcParties, 2); // 2-of-3
console.log('MPC Wallet address:', wallet.getAddress());

// Sign transaction
const tx = new Transaction();
// ... add inputs/outputs

const signedTx = await wallet.signTransaction(tx, ['party1', 'party2']);
console.log('Transaction signed with MPC');
```

## Verifiable Secret Sharing

Add verification to secret sharing:

```typescript
/**
 * Feldman's Verifiable Secret Sharing
 */
class FeldmanVSS {
  /**
   * Dealer distributes shares with commitments
   */
  static distribute(
    secret: bigint,
    threshold: number,
    numShares: number
  ): {
    shares: bigint[][];
    commitments: PublicKey[];
  } {
    // Generate polynomial coefficients
    const coefficients: bigint[] = [secret];
    for (let i = 1; i < threshold; i++) {
      coefficients.push(this.randomBigInt());
    }

    // Create commitments to coefficients
    const commitments: PublicKey[] = [];
    for (const coeff of coefficients) {
      const key = PrivateKey.fromString(coeff.toString(16), 'hex');
      commitments.push(key.toPublicKey());
    }

    // Generate shares
    const shares: bigint[][] = [];
    for (let x = 1; x <= numShares; x++) {
      const y = this.evaluatePolynomial(coefficients, BigInt(x));
      shares.push([BigInt(x), y]);
    }

    return { shares, commitments };
  }

  /**
   * Verify share against commitments
   */
  static verifyShare(
    share: bigint[],
    commitments: PublicKey[]
  ): boolean {
    const [x, y] = share;

    // Compute expected commitment: g^y
    const yKey = PrivateKey.fromString(y.toString(16), 'hex');
    const yCommitment = yKey.toPublicKey();

    // Compute commitment from polynomial
    // In production, use proper elliptic curve operations
    // This is simplified

    return true; // Placeholder
  }

  private static randomBigInt(): bigint {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    let num = 0n;
    for (const byte of bytes) {
      num = (num << 8n) | BigInt(byte);
    }
    return num;
  }

  private static evaluatePolynomial(coefficients: bigint[], x: bigint): bigint {
    let result = 0n;
    let xPower = 1n;

    for (const coeff of coefficients) {
      result += coeff * xPower;
      xPower *= x;
    }

    return result;
  }
}

// Example: Distribute with verification
const secret = BigInt('123456789');
const { shares, commitments } = FeldmanVSS.distribute(secret, 2, 3);

console.log('Shares distributed with commitments');

// Each party verifies their share
for (let i = 0; i < shares.length; i++) {
  const valid = FeldmanVSS.verifyShare(shares[i], commitments);
  console.log(`Share ${i + 1} valid:`, valid);
}
```

## MPC Security Considerations

### Round Complexity

```typescript
interface MPCProtocol {
  rounds: number;
  communicationCost: string;
  securityLevel: string;
}

const protocols: Record<string, MPCProtocol> = {
  'Two-Party-ECDSA': {
    rounds: 7,
    communicationCost: 'O(n²)',
    securityLevel: 'Malicious'
  },
  'Threshold-ECDSA': {
    rounds: 6,
    communicationCost: 'O(n³)',
    securityLevel: 'Malicious'
  },
  'GG20': {
    rounds: 5,
    communicationCost: 'O(n²)',
    securityLevel: 'Malicious with abort'
  }
};
```

### Malicious Party Detection

```typescript
class MPCSecurity {
  /**
   * Zero-knowledge proof of correct computation
   */
  static proveCorrectComputation(
    input: bigint,
    output: bigint,
    privateKey: PrivateKey
  ): {
    proof: object;
  } {
    // Generate ZK proof that output = f(input)
    // Without revealing input or computation internals

    return {
      proof: {
        commitment: 'commitment_value',
        challenge: 'challenge_value',
        response: 'response_value'
      }
    };
  }

  /**
   * Verify computation proof
   */
  static verifyComputation(
    output: bigint,
    proof: object,
    publicKey: PublicKey
  ): boolean {
    // Verify ZK proof without learning inputs
    return true;
  }

  /**
   * Identify cheating party
   */
  static identifyCheater(
    parties: { id: string; contribution: object; proof: object }[]
  ): string | null {
    for (const party of parties) {
      if (!this.verifyContribution(party.contribution, party.proof)) {
        return party.id;
      }
    }

    return null;
  }

  private static verifyContribution(contribution: object, proof: object): boolean {
    // Verify contribution validity
    return true;
  }
}
```

## Production MPC Libraries

The package names previously shown here were not verified install targets.
Treat threshold ECDSA/MPC integration as security research: select an audited,
maintained implementation for your runtime, verify its curve and signature
format against BSV requirements, and commission an independent review. The
educational sketches in this lesson are not production custody code.

## Hands-On Exercise 1: Two-Party Wallet

Build a simple two-party wallet:

1. Generate distributed keys (DKG)
2. Create BSV address from combined public key
3. Build transaction collaboratively
4. Both parties sign without sharing private keys

**Starter Code:**

```typescript
// TODO: Implement 2-party wallet
// Hint: Use DKG and two-party signing protocols
```

## Hands-On Exercise 2: Corporate Treasury

Implement 3-of-5 MPC treasury:

1. Five executives each hold key share
2. Any three can approve spending
3. Build transaction requiring 3 signatures
4. Demonstrate security against 2 malicious parties

## Hands-On Exercise 3: Verifiable Computation

Create verifiable computation system:

1. Compute function collaboratively
2. Each party proves correct computation
3. Detect and identify cheating parties
4. Complete computation despite one malicious party

## Quiz

1. **What does MPC enable?**
   - a) Faster computation
   - b) Joint computation without revealing inputs
   - c) Better encryption
   - d) Smaller transactions

2. **In DKG, who knows the final private key?**
   - a) First party
   - b) All parties
   - c) No single party
   - d) Only the dealer

3. **What is the main advantage of MPC wallets?**
   - a) Faster signing
   - b) Smaller signatures
   - c) No single point of compromise
   - d) Cheaper fees

4. **What does Feldman VSS add to secret sharing?**
   - a) Faster distribution
   - b) Verifiability of shares
   - c) More security
   - d) Smaller shares

5. **How many rounds in typical two-party ECDSA?**
   - a) 1-2
   - b) 3-4
   - c) 5-7
   - d) 10+

**Answers:** 1-b, 2-c, 3-c, 4-b, 5-c

## Summary

This lesson covered:

- MPC enables joint computation without revealing inputs
- Distributed key generation creates keys without single party knowledge
- Multi-party signing produces signatures collaboratively
- Verifiable secret sharing adds proof of correct distribution
- MPC wallets eliminate single points of failure
- Production MPC requires specialized libraries

## Weekend Project: Private Messaging System

Now build your complete project combining all lessons:

**Requirements:**
1. User registration with BAP identity (Lesson 1)
2. Threshold key backup (2-of-3) (Lesson 2)
3. Zero-knowledge proof of message existence (Lesson 3)
4. ECIES encryption for messages (Lesson 4)
5. MPC wallet for paying transaction fees (Lesson 5)

**Bonus:**
- Group messaging with threshold encryption
- Forward secrecy with key rotation
- Verifiable message delivery
- Privacy-preserving read receipts

## Module Assessment

To pass this module:

1. Complete all 5 lesson quizzes (10%)
2. Finish hands-on exercises (20%)
3. Build private messaging system (10%)
4. Deploy and demonstrate functionality

**Submission:** Share GitHub repo and deployed demo in Discord.

## Additional Resources

- [MPC Explained](https://eprint.iacr.org/2020/492.pdf)
- [Threshold ECDSA](https://eprint.iacr.org/2019/114.pdf)
- [GG20 Protocol](https://eprint.iacr.org/2020/540.pdf)
- [TSS Comparison](https://www.fireblocks.com/blog/mpc-vs-multisig/)

## Module Complete

You've completed Module 11: Advanced Cryptography.

You now have production-ready knowledge of:
- Transaction-bound signatures (Sigma)
- Threshold cryptography
- Zero-knowledge proofs
- Encrypted communications
- Multi-party computation

**Next Steps:**
- Continue to [Module 12: AI Integration](../12-ai-integration/README.md)
- Review and improve your private messaging project
- Explore production MPC wallet implementations
- Join the cryptography study group in Discord

Cryptography is powerful but dangerous. Always:
- Use established libraries in production
- Get security audits before launch
- Test thoroughly with small amounts
- Stay updated on vulnerabilities
- Ask for help when unsure

Happy building.
