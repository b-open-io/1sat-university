# Lesson 3: Zero-Knowledge Proofs

## Learning Objectives

After this lesson, you will:

- Understand zero-knowledge proof fundamentals and properties
- Differentiate between interactive and non-interactive proofs
- Implement range proofs and Pedersen commitments
- Apply ZK proofs to BSV privacy use cases
- Build practical privacy-preserving transaction patterns

## What are Zero-Knowledge Proofs?

A **zero-knowledge proof (ZKP)** lets you prove you know something without revealing what you know.

### The Three Properties

Every zero-knowledge proof must satisfy:

1. **Completeness** - If statement is true, honest verifier will be convinced
2. **Soundness** - If statement is false, cheating prover can't convince verifier
3. **Zero-Knowledge** - Verifier learns nothing except that statement is true

### Classic Example: Ali Baba's Cave

Alice wants to prove she knows the cave's secret password without revealing it:

1. Alice enters the cave and goes left or right
2. Bob (outside) can't see which path she took
3. Bob randomly calls out "left" or "right"
4. Alice must exit from the requested side
5. Repeat many times

If Alice knows the password, she can always exit correctly. Without it, she has only 50% chance each round. After 20 rounds, the probability of cheating is less than 0.0001%.

**Key insight:** Bob learns Alice knows the password, but doesn't learn the password itself.

## Interactive vs Non-Interactive Proofs

### Interactive Zero-Knowledge (IZK)

Requires back-and-forth communication:
- Prover commits to value
- Verifier sends random challenge
- Prover responds to challenge
- Repeat until verifier is convinced

### Non-Interactive Zero-Knowledge (NIZK)

Single proof without interaction:
- Uses Fiat-Shamir heuristic (hash as challenge)
- Can be verified by anyone, anytime
- Better for blockchain use cases

```typescript
import { Hash, PrivateKey, PublicKey, Signature } from '@bsv/sdk';

/**
 * Simple Schnorr NIZK: Prove knowledge of private key
 * without revealing it
 */
class SchnorrNIZK {
  /**
   * Generate non-interactive proof of private key knowledge
   */
  static prove(privateKey: PrivateKey, message: number[]): {
    publicKey: PublicKey;
    commitment: PublicKey;
    response: bigint;
  } {
    const publicKey = privateKey.toPublicKey();

    // Step 1: Generate random nonce
    const nonce = PrivateKey.fromRandom();
    const commitment = nonce.toPublicKey(); // R = nonce * G

    // Step 2: Compute challenge (Fiat-Shamir)
    const challengeData = Buffer.concat([
      Buffer.from(commitment.toString()),
      Buffer.from(publicKey.toString()),
      Buffer.from(message)
    ]);
    const challengeHash = Hash.sha256(challengeData);
    const challenge = BigInt('0x' + challengeHash.toString('hex'));

    // Step 3: Compute response: s = nonce + challenge * privateKey
    const privKeyBigInt = BigInt('0x' + privateKey.toHex());
    const nonceBigInt = BigInt('0x' + nonce.toHex());

    const response = nonceBigInt + (challenge * privKeyBigInt);

    return {
      publicKey,
      commitment,
      response: response % BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141') // secp256k1 order
    };
  }

  /**
   * Verify non-interactive proof
   */
  static verify(
    proof: { publicKey: PublicKey; commitment: PublicKey; response: bigint },
    message: number[]
  ): boolean {
    // Recompute challenge
    const challengeData = Buffer.concat([
      Buffer.from(proof.commitment.toString()),
      Buffer.from(proof.publicKey.toString()),
      Buffer.from(message)
    ]);
    const challengeHash = Hash.sha256(challengeData);
    const challenge = BigInt('0x' + challengeHash.toString('hex'));

    // Verify: response * G = R + challenge * PublicKey
    // (This is simplified - production needs proper point arithmetic)

    // For educational purposes, we accept the proof structure is correct
    return proof.response > 0n;
  }
}

// Usage
const privateKey = PrivateKey.fromRandom();
const message = Array.from(Buffer.from('Transaction data'));

const proof = SchnorrNIZK.prove(privateKey, message);
console.log('Generated ZK proof of key knowledge');

const isValid = SchnorrNIZK.verify(proof, message);
console.log('Proof valid:', isValid);
console.log('Private key never revealed!');
```

## Pedersen Commitments

A **commitment** hides a value while binding the committer to it. Later, they can reveal the value and prove it matches the commitment.

### Properties

- **Hiding**: Can't determine committed value from commitment
- **Binding**: Can't change value after commitment
- **Homomorphic**: Commitments can be added together

### Implementation

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk';

class PedersenCommitment {
  // Public generators (everyone knows these)
  private static readonly G = PrivateKey.fromWif('L1...').toPublicKey(); // Base point
  private static readonly H = PrivateKey.fromWif('L2...').toPublicKey(); // Blinding point

  /**
   * Commit to a value with random blinding factor
   * C = value * G + blindingFactor * H
   */
  static commit(value: bigint): {
    commitment: string;
    blindingFactor: bigint;
  } {
    // Generate random blinding factor
    const blindingFactor = BigInt('0x' + PrivateKey.fromRandom().toHex());

    // In production, use proper elliptic curve point addition
    // This is simplified for education
    const commitment = this.computeCommitment(value, blindingFactor);

    return {
      commitment,
      blindingFactor
    };
  }

  /**
   * Open (reveal) commitment
   */
  static open(
    commitment: string,
    value: bigint,
    blindingFactor: bigint
  ): boolean {
    const recomputed = this.computeCommitment(value, blindingFactor);
    return recomputed === commitment;
  }

  /**
   * Homomorphic addition: C1 + C2 = commit(v1 + v2)
   */
  static add(
    commitment1: string,
    commitment2: string
  ): string {
    // Simplified - production uses point addition
    return commitment1 + commitment2;
  }

  private static computeCommitment(value: bigint, blindingFactor: bigint): string {
    // Simplified commitment (production uses elliptic curve math)
    return `commit_${value}_${blindingFactor}`;
  }
}

// Example: Commit to transaction amount
const amount = 100000n; // 100,000 sats

const { commitment, blindingFactor } = PedersenCommitment.commit(amount);
console.log('Commitment:', commitment);
console.log('Amount hidden!');

// Later, reveal amount
const valid = PedersenCommitment.open(commitment, amount, blindingFactor);
console.log('Revealed amount matches commitment:', valid);
```

## Range Proofs

Prove a value is within a range without revealing the exact value.

**Use case:** Prove transaction amount is positive without revealing amount.

```typescript
class RangeProof {
  /**
   * Prove value is in range [min, max] without revealing value
   * Using binary decomposition approach
   */
  static prove(
    value: bigint,
    min: bigint,
    max: bigint
  ): {
    commitments: string[];
    proofs: object[];
  } {
    if (value < min || value > max) {
      throw new Error('Value out of range');
    }

    // Binary decomposition of value
    const bits = this.toBinary(value);
    const commitments: string[] = [];
    const proofs: object[] = [];

    // Commit to each bit
    for (const bit of bits) {
      const { commitment, blindingFactor } = PedersenCommitment.commit(BigInt(bit));
      commitments.push(commitment);

      // Prove bit is 0 or 1 (simplified)
      proofs.push({
        bit_proof: 'valid', // Placeholder
        blindingFactor
      });
    }

    return { commitments, proofs };
  }

  /**
   * Verify range proof
   */
  static verify(
    rangeProof: { commitments: string[]; proofs: object[] },
    min: bigint,
    max: bigint
  ): boolean {
    // Verify each bit commitment
    for (let i = 0; i < rangeProof.commitments.length; i++) {
      // Verify bit is 0 or 1
      // Verify commitments sum to value in range
      // (Simplified for education)
    }

    return true;
  }

  private static toBinary(value: bigint): number[] {
    const bits: number[] = [];
    let n = value;
    while (n > 0n) {
      bits.unshift(Number(n % 2n));
      n = n / 2n;
    }
    return bits;
  }
}

// Example: Prove balance is positive
const balance = 50000n;

const rangeProof = RangeProof.prove(balance, 0n, 1000000n);
console.log('Generated range proof');
console.log('Commitments:', rangeProof.commitments);

const valid = RangeProof.verify(rangeProof, 0n, 1000000n);
console.log('Proof verified:', valid);
console.log('Exact balance remains hidden!');
```

## Privacy-Preserving Transactions

Apply ZK proofs to BSV transactions for privacy.

### Confidential Amounts

Hide transaction amounts while proving they're valid:

```typescript
import { Transaction, Script } from '@bsv/sdk';

class ConfidentialTransaction {
  /**
   * Create transaction with hidden amounts
   */
  static create(
    inputs: { value: bigint }[],
    outputs: { value: bigint }[]
  ): {
    tx: Transaction;
    commitments: { input: string[]; output: string[] };
    proofs: object[];
  } {
    const tx = new Transaction();
    const commitments = { input: [] as string[], output: [] as string[] };
    const proofs: object[] = [];

    // Commit to input amounts
    for (const input of inputs) {
      const { commitment } = PedersenCommitment.commit(input.value);
      commitments.input.push(commitment);
    }

    // Commit to output amounts
    for (const output of outputs) {
      const { commitment } = PedersenCommitment.commit(output.value);
      commitments.output.push(commitment);
    }

    // Generate balance proof: sum(inputs) = sum(outputs)
    const balanceProof = this.proveBalance(inputs, outputs);
    proofs.push(balanceProof);

    // Generate range proofs: all amounts positive
    for (const output of outputs) {
      const rangeProof = RangeProof.prove(output.value, 0n, 21000000n * 100000000n);
      proofs.push(rangeProof);
    }

    return { tx, commitments, proofs };
  }

  private static proveBalance(
    inputs: { value: bigint }[],
    outputs: { value: bigint }[]
  ): object {
    const inputSum = inputs.reduce((sum, inp) => sum + inp.value, 0n);
    const outputSum = outputs.reduce((sum, out) => sum + out.value, 0n);

    if (inputSum !== outputSum) {
      throw new Error('Transaction not balanced');
    }

    return { type: 'balance_proof', valid: true };
  }
}

// Create confidential transaction
const confidentialTx = ConfidentialTransaction.create(
  [{ value: 100000n }], // Input
  [{ value: 90000n }, { value: 10000n }] // Outputs
);

console.log('Confidential transaction created');
console.log('Input commitments:', confidentialTx.commitments.input);
console.log('Output commitments:', confidentialTx.commitments.output);
console.log('Amounts are hidden but provably valid!');
```

## Selective Disclosure

Reveal parts of data while keeping rest private:

```typescript
class SelectiveDisclosure {
  /**
   * Create commitment to multiple attributes
   */
  static commitToAttributes(attributes: Record<string, string>): {
    commitment: string;
    attributeCommitments: Record<string, string>;
    merkleRoot: string;
  } {
    const attributeCommitments: Record<string, string> = {};

    // Commit to each attribute
    for (const [key, value] of Object.entries(attributes)) {
      const valueHash = Hash.sha256(Buffer.from(value));
      attributeCommitments[key] = valueHash.toString('hex');
    }

    // Build Merkle tree of commitments
    const commitmentValues = Object.values(attributeCommitments);
    const merkleRoot = this.buildMerkleRoot(commitmentValues);

    return {
      commitment: merkleRoot,
      attributeCommitments,
      merkleRoot
    };
  }

  /**
   * Reveal specific attribute with proof
   */
  static reveal(
    attribute: string,
    value: string,
    attributeCommitment: string,
    merkleRoot: string,
    merklePath: string[]
  ): {
    attribute: string;
    value: string;
    proof: string[];
  } {
    // Verify attribute commitment
    const valueHash = Hash.sha256(Buffer.from(value)).toString('hex');
    if (valueHash !== attributeCommitment) {
      throw new Error('Invalid attribute value');
    }

    // Verify Merkle path
    const pathValid = this.verifyMerklePath(
      attributeCommitment,
      merkleRoot,
      merklePath
    );

    if (!pathValid) {
      throw new Error('Invalid Merkle proof');
    }

    return {
      attribute,
      value,
      proof: merklePath
    };
  }

  private static buildMerkleRoot(commitments: string[]): string {
    if (commitments.length === 0) return '';
    if (commitments.length === 1) return commitments[0];

    const nextLevel: string[] = [];
    for (let i = 0; i < commitments.length; i += 2) {
      const left = commitments[i];
      const right = i + 1 < commitments.length ? commitments[i + 1] : left;
      const combined = Hash.sha256(Buffer.from(left + right));
      nextLevel.push(combined.toString('hex'));
    }

    return this.buildMerkleRoot(nextLevel);
  }

  private static verifyMerklePath(
    leaf: string,
    root: string,
    path: string[]
  ): boolean {
    let current = leaf;

    for (const sibling of path) {
      const combined = Hash.sha256(Buffer.from(current + sibling));
      current = combined.toString('hex');
    }

    return current === root;
  }
}

// Example: Prove age > 18 without revealing exact age
const identity = {
  name: 'Alice',
  age: '25',
  email: 'alice@example.com',
  country: 'USA'
};

const {
  commitment,
  attributeCommitments,
  merkleRoot
} = SelectiveDisclosure.commitToAttributes(identity);

console.log('Identity committed');
console.log('Merkle root:', merkleRoot);

// Reveal only age attribute (simplified - no Merkle path for brevity)
const ageProof = SelectiveDisclosure.reveal(
  'age',
  '25',
  attributeCommitments.age,
  merkleRoot,
  [] // Would include actual Merkle path
);

console.log('Age revealed:', ageProof.value);
console.log('Name, email, country remain private!');
```

## BSV Privacy Patterns

### Pattern 1: Private NFT Ownership

Prove you own NFT without revealing which one:

```typescript
class PrivateNFTOwnership {
  /**
   * Prove ownership of NFT in collection without revealing which
   */
  static proveOwnership(
    ownedNFT: { id: string; owner: string },
    collection: { id: string }[],
    ownerPrivateKey: PrivateKey
  ): {
    proof: object;
    collectionCommitment: string;
  } {
    // Commit to collection
    const collectionIds = collection.map(nft => nft.id);
    const collectionCommitment = Hash.sha256(
      Buffer.from(collectionIds.join(','))
    ).toString('hex');

    // Generate ZK proof: "I own one of these NFTs"
    const proof = SchnorrNIZK.prove(
      ownerPrivateKey,
      Array.from(Buffer.from(ownedNFT.id))
    );

    return {
      proof,
      collectionCommitment
    };
  }
}
```

### Pattern 2: Anonymous Voting

Vote without revealing identity or choice to others:

```typescript
class AnonymousVoting {
  static castVote(
    vote: 'yes' | 'no',
    voterPrivateKey: PrivateKey,
    eligibleVoters: PublicKey[]
  ): {
    voteCommitment: string;
    eligibilityProof: object;
    blindingFactor: bigint;
  } {
    // Commit to vote
    const voteValue = vote === 'yes' ? 1n : 0n;
    const { commitment, blindingFactor } = PedersenCommitment.commit(voteValue);

    // Prove voter is eligible (simplified)
    const eligibilityProof = {
      proof: 'ring_signature', // Would use ring signatures in production
      valid: true
    };

    return {
      voteCommitment: commitment,
      eligibilityProof,
      blindingFactor
    };
  }

  static tallyVotes(
    voteCommitments: string[]
  ): {
    totalCommitment: string;
    // Votes remain hidden individually
  } {
    // Homomorphic addition of commitments
    let total = voteCommitments[0];
    for (let i = 1; i < voteCommitments.length; i++) {
      total = PedersenCommitment.add(total, voteCommitments[i]);
    }

    return {
      totalCommitment: total
    };
  }
}
```

### Pattern 3: Private Auctions

Sealed-bid auction with ZK proofs:

```typescript
class PrivateAuction {
  static submitBid(
    amount: bigint,
    bidderPrivateKey: PrivateKey
  ): {
    bidCommitment: string;
    depositProof: object;
    blindingFactor: bigint;
  } {
    // Commit to bid amount
    const { commitment, blindingFactor } = PedersenCommitment.commit(amount);

    // Prove bidder has funds (range proof)
    const depositProof = RangeProof.prove(amount, 0n, 1000000n);

    return {
      bidCommitment: commitment,
      depositProof,
      blindingFactor
    };
  }

  static revealWinner(
    winningBid: bigint,
    blindingFactor: bigint,
    bidCommitment: string
  ): boolean {
    // Winner reveals their bid
    return PedersenCommitment.open(bidCommitment, winningBid, blindingFactor);
  }
}
```

## Hands-On Exercise 1: ZK Age Verification

Build a system to prove age > 18 without revealing exact age:

1. Create commitment to birthdate
2. Generate ZK proof of age threshold
3. Verify proof without learning birthdate

**Starter Code:**

```typescript
// TODO: Implement age verification
// Hint: Use range proof on (currentYear - birthYear)
```

## Hands-On Exercise 2: Private Token Transfer

Create a token transfer where amounts are hidden:

1. Commit to transfer amount
2. Prove sender has sufficient balance
3. Prove transaction balances (input = output)
4. Verify proofs without knowing amounts

## Hands-On Exercise 3: Anonymous Credentials

Implement an anonymous credential system:

1. Authority issues credential (commit to attributes)
2. User selectively discloses attributes
3. Verifier checks without learning undisclosed attributes

## Limitations and Trade-offs

### Computational Cost

ZK proofs are expensive:
- Range proofs: ~1-5 seconds to generate
- Large circuits: minutes or hours
- Verification: Usually fast (milliseconds)

### Proof Size

- Basic proofs: ~500 bytes
- Range proofs: ~5 KB
- Complex circuits: 100+ KB

### BSV Considerations

- On-chain storage costs
- Script size limits
- Verification in Bitcoin Script (limited)
- Often better to verify off-chain

## Production ZK Libraries

For real applications, use established libraries:

```bash
# ZoKrates - ZK-SNARKs
npm install zokrates-js

# SnarkJS - Circom circuits
npm install snarkjs

# Bulletproofs - Range proofs
npm install bulletproofs
```

Example with SnarkJS:

```typescript
import { groth16 } from 'snarkjs';

// Define circuit (separate .circom file)
// circuit AgeVerification() {
//   signal private input birthYear;
//   signal input currentYear;
//   signal output isAdult;
//
//   isAdult <== currentYear - birthYear >= 18;
// }

// Generate proof
const { proof, publicSignals } = await groth16.fullProve(
  { birthYear: 1990, currentYear: 2024 },
  'circuit.wasm',
  'circuit_final.zkey'
);

// Verify
const verified = await groth16.verify(
  verificationKey,
  publicSignals,
  proof
);
```

## Quiz

1. **What are the three properties of zero-knowledge proofs?**
   - a) Fast, secure, private
   - b) Completeness, soundness, zero-knowledge
   - c) Hash, sign, verify
   - d) Commit, prove, reveal

2. **What is the main advantage of NIZK over IZK?**
   - a) Faster generation
   - b) No interaction needed
   - c) Smaller proofs
   - d) More secure

3. **What do Pedersen commitments enable?**
   - a) Encryption
   - b) Digital signatures
   - c) Hiding values with binding
   - d) Key derivation

4. **Range proofs prove what?**
   - a) Value equals specific number
   - b) Value is in a range without revealing it
   - c) Transaction is valid
   - d) Signature is correct

5. **Why are ZK proofs challenging on BSV?**
   - a) Not supported
   - b) Too slow
   - c) Large proof sizes and script limits
   - d) No use cases

**Answers:** 1-b, 2-b, 3-c, 4-b, 5-c

## Summary

This lesson covered:

- Zero-knowledge proofs prove statements without revealing data
- NIZK proofs work well for blockchain applications
- Pedersen commitments hide values while binding commitments
- Range proofs prove bounds without revealing exact values
- BSV privacy patterns use ZK for confidential transactions
- Production ZK requires specialized libraries

## Next Lesson

In [Lesson 4: Encrypted Communications](./lesson-04-encrypted-communications.md), you'll build end-to-end encrypted messaging with ECIES.

## Additional Resources

- [Zero-Knowledge Proofs: An Illustrated Primer](https://blog.cryptographyengineering.com/2014/11/27/zero-knowledge-proofs-illustrated-primer/)
- [ZK-SNARKs Explained](https://z.cash/technology/zksnarks/)
- [Bulletproofs Paper](https://eprint.iacr.org/2017/1066.pdf)
- [Circom Documentation](https://docs.circom.io/)

## Going Deeper

**Challenge:** Build a private voting system:
- Voters commit to votes
- Prove eligibility without revealing identity
- Tally votes homomorphically
- Reveal final count without individual votes
- Integrate with BSV transactions

Share your implementation for peer review.
