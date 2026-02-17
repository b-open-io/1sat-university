# Lesson 2: Threshold Signatures

## Learning Objectives

After this lesson, you will:

- Understand threshold cryptography and t-of-n schemes
- Implement Shamir's Secret Sharing for key distribution
- Create multi-party signing protocols on BSV
- Build practical threshold wallets and escrow systems
- Handle key recovery and rotation scenarios

## What are Threshold Signatures?

**Threshold signatures** require a minimum number (threshold) of participants to cooperate before a transaction can be signed. This enables:

- **Shared custody** - No single person controls funds
- **Organizational security** - Require multiple executives to approve
- **Escrow systems** - Buyer, seller, and arbiter protection
- **Key backup** - Lose one key, still recover funds

### Notation

- **t-of-n scheme**: Require `t` out of `n` total participants
- Examples:
  - **2-of-3**: Any 2 of 3 parties can sign (common escrow)
  - **3-of-5**: Board requires 3 of 5 directors
  - **5-of-7**: High-security setup with redundancy

## Threshold vs Multi-Signature

| Feature | Threshold Signatures | Traditional Multi-sig |
|---------|---------------------|----------------------|
| On-chain footprint | Single signature | Multiple signatures |
| Privacy | High (looks like regular tx) | Low (reveals n parties) |
| Flexibility | Offline key shares | All keys must sign |
| Complexity | High (cryptography) | Low (straightforward) |

**Note:** BSV supports both. Use threshold for privacy/efficiency, multi-sig for simplicity.

## Shamir's Secret Sharing

The foundation of threshold cryptography. Split a secret into `n` shares where any `t` shares can reconstruct it.

### Mathematical Foundation

Given secret `S` and threshold `t`:
1. Create polynomial: `f(x) = S + a₁x + a₂x² + ... + aₜ₋₁xᵗ⁻¹`
2. Generate `n` shares: `(1, f(1)), (2, f(2)), ..., (n, f(n))`
3. Any `t` shares can reconstruct `S` using Lagrange interpolation

### Implementation

```typescript
import { PrivateKey } from '@bsv/sdk';

// Simple Shamir Secret Sharing implementation
class ShamirSecretSharing {
  private readonly prime: bigint = 2n ** 256n - 2n ** 32n - 977n; // Large prime

  /**
   * Split secret into n shares with threshold t
   */
  split(secret: bigint, threshold: number, numShares: number): bigint[][] {
    if (threshold > numShares) {
      throw new Error('Threshold cannot exceed number of shares');
    }

    // Generate random polynomial coefficients
    const coefficients: bigint[] = [secret];
    for (let i = 1; i < threshold; i++) {
      coefficients.push(this.randomBigInt());
    }

    // Evaluate polynomial at x = 1, 2, ..., numShares
    const shares: bigint[][] = [];
    for (let x = 1; x <= numShares; x++) {
      const y = this.evaluatePolynomial(coefficients, BigInt(x));
      shares.push([BigInt(x), y]);
    }

    return shares;
  }

  /**
   * Reconstruct secret from t or more shares
   */
  combine(shares: bigint[][]): bigint {
    if (shares.length === 0) {
      throw new Error('No shares provided');
    }

    // Lagrange interpolation at x = 0
    let secret = 0n;

    for (let i = 0; i < shares.length; i++) {
      const [xi, yi] = shares[i];
      let numerator = 1n;
      let denominator = 1n;

      for (let j = 0; j < shares.length; j++) {
        if (i === j) continue;
        const [xj] = shares[j];

        numerator = this.mod(numerator * (0n - xj));
        denominator = this.mod(denominator * (xi - xj));
      }

      const lagrange = this.mod(numerator * this.modInverse(denominator));
      secret = this.mod(secret + this.mod(yi * lagrange));
    }

    return secret;
  }

  private evaluatePolynomial(coefficients: bigint[], x: bigint): bigint {
    let result = 0n;
    let xPower = 1n;

    for (const coeff of coefficients) {
      result = this.mod(result + this.mod(coeff * xPower));
      xPower = this.mod(xPower * x);
    }

    return result;
  }

  private randomBigInt(): bigint {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    let num = 0n;
    for (const byte of bytes) {
      num = (num << 8n) | BigInt(byte);
    }
    return this.mod(num);
  }

  private mod(n: bigint): bigint {
    return ((n % this.prime) + this.prime) % this.prime;
  }

  private modInverse(a: bigint): bigint {
    // Extended Euclidean Algorithm
    let [old_r, r] = [a, this.prime];
    let [old_s, s] = [1n, 0n];

    while (r !== 0n) {
      const quotient = old_r / r;
      [old_r, r] = [r, old_r - quotient * r];
      [old_s, s] = [s, old_s - quotient * s];
    }

    return this.mod(old_s);
  }
}

// Usage
const sss = new ShamirSecretSharing();

// Split private key into 3 shares, require 2 to reconstruct
const privateKey = PrivateKey.fromRandom();
const secretBigInt = BigInt('0x' + privateKey.toHex());

const shares = sss.split(secretBigInt, 2, 3);
console.log('Generated 3 shares (2-of-3 scheme)');

// Distribute shares to different parties
const party1Share = shares[0];
const party2Share = shares[1];
const party3Share = shares[2];

// Later, combine any 2 shares to recover key
const recovered = sss.combine([party1Share, party2Share]);
const recoveredKey = PrivateKey.fromString(recovered.toString(16), 'hex');

console.log('Original key:', privateKey.toHex());
console.log('Recovered key:', recoveredKey.toHex());
console.log('Match:', privateKey.toHex() === recoveredKey.toHex());
```

## Threshold Wallet Implementation

Build a practical 2-of-3 threshold wallet:

```typescript
import { PrivateKey, PublicKey, Transaction, P2PKH, Script } from '@bsv/sdk';

interface ThresholdWallet {
  threshold: number;
  totalShares: number;
  shares: Map<number, bigint[]>; // Share ID -> [x, y]
  publicKey?: PublicKey;
}

class ThresholdWalletManager {
  private sss = new ShamirSecretSharing();

  /**
   * Create new threshold wallet
   */
  createWallet(threshold: number, totalShares: number): {
    wallet: ThresholdWallet;
    shares: { id: number; share: bigint[] }[];
  } {
    // Generate master private key
    const masterKey = PrivateKey.fromRandom();
    const secretBigInt = BigInt('0x' + masterKey.toHex());

    // Split into shares
    const shareData = this.sss.split(secretBigInt, threshold, totalShares);

    // Create wallet object
    const wallet: ThresholdWallet = {
      threshold,
      totalShares,
      shares: new Map(),
      publicKey: masterKey.toPublicKey()
    };

    // Package shares for distribution
    const shares = shareData.map((share, index) => ({
      id: index + 1,
      share: share
    }));

    return { wallet, shares };
  }

  /**
   * Add share to wallet (from participant)
   */
  addShare(wallet: ThresholdWallet, id: number, share: bigint[]): void {
    wallet.shares.set(id, share);
  }

  /**
   * Check if wallet can sign (has threshold shares)
   */
  canSign(wallet: ThresholdWallet): boolean {
    return wallet.shares.size >= wallet.threshold;
  }

  /**
   * Recover private key from available shares
   */
  recoverPrivateKey(wallet: ThresholdWallet): PrivateKey {
    if (!this.canSign(wallet)) {
      throw new Error(`Need ${wallet.threshold} shares, have ${wallet.shares.size}`);
    }

    // Combine any threshold number of shares
    const sharesArray = Array.from(wallet.shares.values()).slice(0, wallet.threshold);
    const secretBigInt = this.sss.combine(sharesArray);

    return PrivateKey.fromString(secretBigInt.toString(16), 'hex');
  }

  /**
   * Sign transaction with threshold wallet
   */
  signTransaction(
    wallet: ThresholdWallet,
    tx: Transaction
  ): Transaction {
    const privateKey = this.recoverPrivateKey(wallet);
    tx.sign(privateKey);
    return tx;
  }

  /**
   * Get wallet address
   */
  getAddress(wallet: ThresholdWallet): string {
    if (!wallet.publicKey) {
      throw new Error('Wallet public key not available');
    }
    return wallet.publicKey.toAddress();
  }
}

// Example usage
const manager = new ThresholdWalletManager();

// Create 2-of-3 wallet
const { wallet, shares } = manager.createWallet(2, 3);
console.log('Wallet address:', manager.getAddress(wallet));

// Distribute shares
console.log('\nDistribute these shares:');
console.log('Party 1:', shares[0]);
console.log('Party 2:', shares[1]);
console.log('Party 3:', shares[2]);

// Later, collect shares from 2 parties
manager.addShare(wallet, shares[0].id, shares[0].share);
manager.addShare(wallet, shares[2].id, shares[2].share);

console.log('\nCan sign?', manager.canSign(wallet)); // true

// Build transaction
const tx = new Transaction();
// ... add inputs/outputs

// Sign with threshold wallet
const signedTx = manager.signTransaction(wallet, tx);
console.log('Transaction signed!');
```

## Escrow System: 2-of-3 Multi-Party

Classic escrow: buyer, seller, arbiter. Any 2 can release funds.

```typescript
interface EscrowParty {
  name: string;
  share: bigint[];
  publicKey: PublicKey;
}

class EscrowSystem {
  private walletManager = new ThresholdWalletManager();

  /**
   * Create escrow between buyer, seller, arbiter
   */
  createEscrow(
    buyerPubKey: PublicKey,
    sellerPubKey: PublicKey,
    arbiterPubKey: PublicKey
  ): {
    escrowAddress: string;
    buyerShare: EscrowParty;
    sellerShare: EscrowParty;
    arbiterShare: EscrowParty;
  } {
    // Create 2-of-3 wallet
    const { wallet, shares } = this.walletManager.createWallet(2, 3);

    return {
      escrowAddress: this.walletManager.getAddress(wallet),
      buyerShare: {
        name: 'buyer',
        share: shares[0].share,
        publicKey: buyerPubKey
      },
      sellerShare: {
        name: 'seller',
        share: shares[1].share,
        publicKey: sellerPubKey
      },
      arbiterShare: {
        name: 'arbiter',
        share: shares[2].share,
        publicKey: arbiterPubKey
      }
    };
  }

  /**
   * Release escrow funds (requires 2 parties)
   */
  releaseEscrow(
    shares: { id: number; share: bigint[] }[],
    recipientAddress: string,
    escrowUtxo: { txid: string; vout: number; satoshis: number }
  ): Transaction {
    if (shares.length < 2) {
      throw new Error('Need 2 parties to release escrow');
    }

    // Reconstruct wallet
    const wallet: ThresholdWallet = {
      threshold: 2,
      totalShares: 3,
      shares: new Map()
    };

    for (const { id, share } of shares) {
      this.walletManager.addShare(wallet, id, share);
    }

    // Build release transaction
    const tx = new Transaction();
    tx.addInput({
      sourceTXID: escrowUtxo.txid,
      sourceOutputIndex: escrowUtxo.vout,
      sequence: 0xffffffff
    });

    tx.addOutput({
      satoshis: escrowUtxo.satoshis - 500, // minus fee
      lockingScript: new Script().fromAddress(recipientAddress)
    });

    // Sign with threshold
    return this.walletManager.signTransaction(wallet, tx);
  }
}

// Usage example
const escrow = new EscrowSystem();

const buyerKey = PrivateKey.fromRandom().toPublicKey();
const sellerKey = PrivateKey.fromRandom().toPublicKey();
const arbiterKey = PrivateKey.fromRandom().toPublicKey();

const {
  escrowAddress,
  buyerShare,
  sellerShare,
  arbiterShare
} = escrow.createEscrow(buyerKey, sellerKey, arbiterKey);

console.log('Escrow address:', escrowAddress);
console.log('Send funds to this address');

// Later: Buyer and seller agree, release funds
const releaseTx = escrow.releaseEscrow(
  [
    { id: 1, share: buyerShare.share },
    { id: 2, share: sellerShare.share }
  ],
  sellerKey.toAddress(),
  { txid: 'abc123...', vout: 0, satoshis: 100000 }
);

console.log('Escrow released to seller');
```

## Distributed Key Generation (DKG)

Generate threshold keys without any single party knowing the full key:

```typescript
/**
 * Simplified DKG for educational purposes
 * Production systems should use formal DKG protocols
 */
class DistributedKeyGeneration {
  /**
   * Each party generates their polynomial and commitments
   */
  generatePartyPolynomial(
    partyId: number,
    threshold: number
  ): {
    coefficients: bigint[];
    commitments: PublicKey[];
  } {
    const sss = new ShamirSecretSharing();
    const coefficients: bigint[] = [];

    // Generate random coefficients
    for (let i = 0; i < threshold; i++) {
      coefficients.push(sss['randomBigInt']());
    }

    // Create public commitments (g^coefficient)
    const commitments = coefficients.map(coeff => {
      const key = PrivateKey.fromString(coeff.toString(16), 'hex');
      return key.toPublicKey();
    });

    return { coefficients, commitments };
  }

  /**
   * Party computes shares for all other parties
   */
  computeSharesForParties(
    coefficients: bigint[],
    numParties: number
  ): bigint[][] {
    const sss = new ShamirSecretSharing();
    const shares: bigint[][] = [];

    for (let partyId = 1; partyId <= numParties; partyId++) {
      const share = sss['evaluatePolynomial'](coefficients, BigInt(partyId));
      shares.push([BigInt(partyId), share]);
    }

    return shares;
  }

  /**
   * Each party aggregates shares received from all parties
   */
  aggregateReceivedShares(receivedShares: bigint[]): bigint {
    const sss = new ShamirSecretSharing();
    let aggregated = 0n;

    for (const share of receivedShares) {
      aggregated = sss['mod'](aggregated + share);
    }

    return aggregated;
  }
}

// Example: 3 parties generate 2-of-3 threshold key
const dkg = new DistributedKeyGeneration();
const threshold = 2;
const numParties = 3;

// Each party generates polynomial
const party1Poly = dkg.generatePartyPolynomial(1, threshold);
const party2Poly = dkg.generatePartyPolynomial(2, threshold);
const party3Poly = dkg.generatePartyPolynomial(3, threshold);

// Each party computes shares for others
const party1Shares = dkg.computeSharesForParties(party1Poly.coefficients, numParties);
const party2Shares = dkg.computeSharesForParties(party2Poly.coefficients, numParties);
const party3Shares = dkg.computeSharesForParties(party3Poly.coefficients, numParties);

// Party 1 receives shares from all parties (including self)
const party1Final = dkg.aggregateReceivedShares([
  party1Shares[0][1], // From party 1
  party2Shares[0][1], // From party 2
  party3Shares[0][1]  // From party 3
]);

console.log('Party 1 final share:', party1Final);
console.log('No single party knows the full private key!');
```

## Proactive Secret Sharing (Key Rotation)

Refresh shares without changing the secret:

```typescript
class ProactiveSecretSharing {
  private sss = new ShamirSecretSharing();

  /**
   * Generate refresh shares (sum to zero)
   */
  generateRefreshShares(threshold: number, numShares: number): bigint[][] {
    // Create polynomial with zero constant term
    const coefficients: bigint[] = [0n];
    for (let i = 1; i < threshold; i++) {
      coefficients.push(this.sss['randomBigInt']());
    }

    // Generate shares
    const shares: bigint[][] = [];
    for (let x = 1; x <= numShares; x++) {
      const y = this.sss['evaluatePolynomial'](coefficients, BigInt(x));
      shares.push([BigInt(x), y]);
    }

    return shares;
  }

  /**
   * Add refresh share to existing share
   */
  refreshShare(oldShare: bigint[], refreshShare: bigint[]): bigint[] {
    return [
      oldShare[0], // x stays the same
      this.sss['mod'](oldShare[1] + refreshShare[1]) // y' = y + refresh
    ];
  }
}

// Usage: Rotate shares every month
const pss = new ProactiveSecretSharing();

// Generate refresh shares
const refreshShares = pss.generateRefreshShares(2, 3);

// Each party updates their share
const oldParty1Share = shares[0].share;
const newParty1Share = pss.refreshShare(oldParty1Share, refreshShares[0]);

console.log('Share rotated - old share is now invalid');
console.log('Secret remains the same, but shares have changed');
```

## Hands-On Exercise 1: Simple Threshold Wallet

Create a 3-of-5 threshold wallet:
1. Generate 5 shares
2. Store them in separate files
3. Build a transaction requiring 3 shares to sign
4. Test recovery with different combinations

**Starter Code:**

```typescript
// TODO: Create wallet with threshold=3, totalShares=5
// TODO: Save shares to share1.json, share2.json, etc.
// TODO: Load any 3 shares and sign a transaction
```

## Hands-On Exercise 2: Escrow Dispute

Implement a dispute resolution scenario:
1. Create 2-of-3 escrow (buyer, seller, arbiter)
2. Buyer claims item not received
3. Arbiter investigates and sides with buyer
4. Release funds back to buyer (arbiter + buyer shares)

## Hands-On Exercise 3: Corporate Treasury

Build a corporate treasury requiring 3-of-5 board members:
1. Generate shares for 5 executives
2. Implement spending policy (max amount per day)
3. Require 3 signatures for large withdrawals
4. Demonstrate key rotation when executive leaves

## Security Considerations

### Share Storage
- **Never** store shares together
- Use hardware security modules (HSMs) for high value
- Encrypt shares at rest
- Use geographic distribution

### Communication Security
- Use encrypted channels for share distribution
- Verify participant identities before sharing
- Implement timeout mechanisms
- Log all share operations

### Common Attacks
1. **Share theft** - Steal t shares to compromise system
2. **Denial of service** - Block access to threshold shares
3. **Rogue participants** - Malicious parties collude
4. **Side channel** - Extract secret from computation

### Mitigations
```typescript
// Add authentication to shares
interface AuthenticatedShare {
  share: bigint[];
  signature: string; // Signed by party's key
  timestamp: number;
  partyId: string;
}

// Verify share authenticity
function verifyShare(authShare: AuthenticatedShare, pubKey: PublicKey): boolean {
  const message = JSON.stringify({
    share: authShare.share,
    timestamp: authShare.timestamp,
    partyId: authShare.partyId
  });

  // Verify signature
  // ... implementation
  return true;
}
```

## Quiz

1. **In a 3-of-5 threshold scheme, how many shares are needed to recover the secret?**
   - a) 3
   - b) 5
   - c) Either 3 or 5
   - d) All 5

2. **What is the main advantage of threshold signatures over multi-sig?**
   - a) Easier to implement
   - b) Better privacy (single signature on-chain)
   - c) More secure
   - d) Faster transaction confirmation

3. **What does Shamir's Secret Sharing use to split secrets?**
   - a) XOR operations
   - b) Hash functions
   - c) Polynomial interpolation
   - d) RSA encryption

4. **In DKG, does any single party know the full private key?**
   - a) Yes, the first party
   - b) Yes, all parties
   - c) No, it's generated distributedly
   - d) Only the master node

5. **What happens during proactive share refresh?**
   - a) The secret changes
   - b) Shares change but secret stays same
   - c) Number of shares increases
   - d) Threshold changes

**Answers:** 1-a, 2-b, 3-c, 4-c, 5-b

## Summary

This lesson covered:

- Threshold cryptography enables shared control over funds
- Shamir's Secret Sharing splits keys into shares
- 2-of-3 escrow is the most common pattern
- Distributed key generation prevents single points of failure
- Proactive secret sharing enables key rotation
- Threshold signatures provide privacy and efficiency

## Next Lesson

In [Lesson 3: Zero-Knowledge Proofs](./lesson-03-zero-knowledge.md), you'll explore privacy-preserving cryptography and ZK proof systems.

## Additional Resources

- [Shamir's Secret Sharing Paper](https://web.mit.edu/6.857/OldStuff/Fall03/ref/Shamir-HowToShareASecret.pdf)
- [Threshold Signatures Explained](https://www.binance.com/en/research/analysis/threshold-signatures-explained)
- [MPC Wallet Security](https://www.fireblocks.com/what-is-mpc/)

## Going Deeper

**Challenge:** Build a complete DAO treasury system:
- 7-of-10 threshold for major decisions
- 3-of-10 for routine operations
- Automated share rotation every quarter
- Integration with multi-sig fallback
- Governance proposal system

Share your implementation for feedback.
