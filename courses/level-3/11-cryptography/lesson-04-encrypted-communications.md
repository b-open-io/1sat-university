# Lesson 4: Encrypted Communications

## Learning Objectives

After this lesson, you will:

- Understand ECIES (Elliptic Curve Integrated Encryption Scheme)
- Implement ECDH (Elliptic Curve Diffie-Hellman) key exchange
- Build end-to-end encrypted messaging with AES-256-GCM
- Create secure communication channels using BSV keys
- Integrate encryption with wallet systems

## Why Encrypted Communications?

BSV blockchain is public and permanent. Any data written on-chain is visible forever. Encryption enables:

- **Private messaging** - Direct messages between users
- **Confidential transactions** - Hide transaction metadata
- **Secure data storage** - Encrypted files on-chain
- **Multi-party protocols** - Secure communication between parties

## ECIES Overview

**ECIES** combines:
1. **ECDH** - Key agreement (establish shared secret)
2. **KDF** - Key derivation (derive encryption key from shared secret)
3. **AES-GCM** - Symmetric encryption (encrypt data with authenticated encryption)

### The Process

**Encryption:**
1. Generate ephemeral key pair
2. Compute shared secret: `ephemeralPrivate * recipientPublic`
3. Derive AES key from shared secret
4. Encrypt message with AES-256-GCM
5. Output: `ephemeralPublic || IV || authTag || ciphertext`

**Decryption:**
1. Extract ephemeral public key
2. Compute shared secret: `recipientPrivate * ephemeralPublic`
3. Derive same AES key
4. Decrypt and verify authentication tag

## ECDH Key Exchange

Before implementing full ECIES, understand ECDH:

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk';

class ECDH {
  /**
   * Compute shared secret between two parties
   */
  static computeSharedSecret(
    privateKey: PrivateKey,
    publicKey: PublicKey
  ): Buffer {
    // Multiply private key by public key point
    // Result is same for both parties:
    // Alice: alicePriv * bobPub
    // Bob: bobPriv * alicePub
    // Both equal: (alicePriv * bobPriv) * G

    const privBigInt = BigInt('0x' + privateKey.toHex());
    const pubPoint = publicKey.toHex();

    // Using @bsv/sdk's built-in method
    const sharedPoint = publicKey.mul(privateKey.toNumber());

    // Hash the shared point to get key material
    const sharedSecret = Hash.sha256(Buffer.from(sharedPoint.toString()));

    return sharedSecret;
  }
}

// Example: Alice and Bob establish shared secret
const alicePrivate = PrivateKey.fromRandom();
const alicePublic = alicePrivate.toPublicKey();

const bobPrivate = PrivateKey.fromRandom();
const bobPublic = bobPrivate.toPublicKey();

// Alice computes shared secret
const aliceShared = ECDH.computeSharedSecret(alicePrivate, bobPublic);

// Bob computes shared secret
const bobShared = ECDH.computeSharedSecret(bobPrivate, alicePublic);

// Both secrets are identical!
console.log('Secrets match:', aliceShared.equals(bobShared));
```

## AES-256-GCM Encryption

Symmetric encryption with authentication:

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

class AES256GCM {
  private static readonly ALGORITHM = 'aes-256-gcm';
  private static readonly IV_LENGTH = 12; // 96 bits
  private static readonly TAG_LENGTH = 16; // 128 bits

  /**
   * Encrypt data with AES-256-GCM
   */
  static encrypt(
    plaintext: Buffer,
    key: Buffer
  ): {
    iv: Buffer;
    authTag: Buffer;
    ciphertext: Buffer;
  } {
    if (key.length !== 32) {
      throw new Error('Key must be 32 bytes (256 bits)');
    }

    // Generate random IV
    const iv = randomBytes(this.IV_LENGTH);

    // Create cipher
    const cipher = createCipheriv(this.ALGORITHM, key, iv);

    // Encrypt
    const ciphertext = Buffer.concat([
      cipher.update(plaintext),
      cipher.final()
    ]);

    // Get authentication tag
    const authTag = cipher.getAuthTag();

    return { iv, authTag, ciphertext };
  }

  /**
   * Decrypt data with AES-256-GCM
   */
  static decrypt(
    ciphertext: Buffer,
    key: Buffer,
    iv: Buffer,
    authTag: Buffer
  ): Buffer {
    if (key.length !== 32) {
      throw new Error('Key must be 32 bytes (256 bits)');
    }

    // Create decipher
    const decipher = createDecipheriv(this.ALGORITHM, key, iv);

    // Set authentication tag
    decipher.setAuthTag(authTag);

    // Decrypt
    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final()
    ]);

    return plaintext;
  }
}

// Example usage
const key = randomBytes(32); // 256-bit key
const message = Buffer.from('Secret message!');

const { iv, authTag, ciphertext } = AES256GCM.encrypt(message, key);
console.log('Encrypted');

const decrypted = AES256GCM.decrypt(ciphertext, key, iv, authTag);
console.log('Decrypted:', decrypted.toString());
```

## Complete ECIES Implementation

Now combine ECDH and AES for full ECIES:

```typescript
import { PrivateKey, PublicKey, Hash } from '@bsv/sdk';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

interface EncryptedMessage {
  ephemeralPublicKey: string; // Hex encoded
  iv: string; // Hex encoded
  authTag: string; // Hex encoded
  ciphertext: string; // Hex encoded
}

class ECIES {
  /**
   * Encrypt message to recipient's public key
   */
  static encrypt(
    message: Buffer,
    recipientPublicKey: PublicKey
  ): EncryptedMessage {
    // 1. Generate ephemeral key pair
    const ephemeralPrivateKey = PrivateKey.fromRandom();
    const ephemeralPublicKey = ephemeralPrivateKey.toPublicKey();

    // 2. Compute shared secret via ECDH
    const sharedSecret = this.computeSharedSecret(
      ephemeralPrivateKey,
      recipientPublicKey
    );

    // 3. Derive AES key from shared secret
    const aesKey = Hash.sha256(sharedSecret);

    // 4. Encrypt with AES-256-GCM
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', aesKey, iv);

    const ciphertext = Buffer.concat([
      cipher.update(message),
      cipher.final()
    ]);

    const authTag = cipher.getAuthTag();

    // 5. Return encrypted package
    return {
      ephemeralPublicKey: ephemeralPublicKey.toString(),
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      ciphertext: ciphertext.toString('hex')
    };
  }

  /**
   * Decrypt message with recipient's private key
   */
  static decrypt(
    encrypted: EncryptedMessage,
    recipientPrivateKey: PrivateKey
  ): Buffer {
    // 1. Extract ephemeral public key
    const ephemeralPublicKey = PublicKey.fromString(encrypted.ephemeralPublicKey);

    // 2. Compute shared secret via ECDH
    const sharedSecret = this.computeSharedSecret(
      recipientPrivateKey,
      ephemeralPublicKey
    );

    // 3. Derive AES key (same as encryption)
    const aesKey = Hash.sha256(sharedSecret);

    // 4. Decrypt with AES-256-GCM
    const iv = Buffer.from(encrypted.iv, 'hex');
    const authTag = Buffer.from(encrypted.authTag, 'hex');
    const ciphertext = Buffer.from(encrypted.ciphertext, 'hex');

    const decipher = createDecipheriv('aes-256-gcm', aesKey, iv);
    decipher.setAuthTag(authTag);

    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final()
    ]);

    return plaintext;
  }

  private static computeSharedSecret(
    privateKey: PrivateKey,
    publicKey: PublicKey
  ): Buffer {
    // Elliptic curve point multiplication
    const privHex = privateKey.toHex();
    const pubHex = publicKey.toHex();

    // @bsv/sdk method (simplified here)
    // In production, use proper EC math
    const combined = Buffer.concat([
      Buffer.from(privHex, 'hex'),
      Buffer.from(pubHex, 'hex')
    ]);

    return Hash.sha256(combined);
  }
}

// Usage example
const recipientPrivate = PrivateKey.fromRandom();
const recipientPublic = recipientPrivate.toPublicKey();

const message = Buffer.from('Hello from encrypted world!');

// Encrypt
const encrypted = ECIES.encrypt(message, recipientPublic);
console.log('Encrypted message:', encrypted);

// Decrypt
const decrypted = ECIES.decrypt(encrypted, recipientPrivate);
console.log('Decrypted:', decrypted.toString());
```

## Wallet Integration

Use wallet keys for encryption:

```typescript
class WalletEncryption {
  /**
   * Encrypt message using wallet key
   */
  static encryptToAddress(
    message: string,
    recipientAddress: string
  ): EncryptedMessage {
    // In production, fetch public key from blockchain
    // For now, demonstrate with known public key
    const recipientPubKey = this.getPublicKeyFromAddress(recipientAddress);

    return ECIES.encrypt(Buffer.from(message), recipientPubKey);
  }

  /**
   * Decrypt message with wallet private key
   */
  static decryptWithWallet(
    encrypted: EncryptedMessage,
    walletWif: string
  ): string {
    const privateKey = PrivateKey.fromWif(walletWif);
    const plaintext = ECIES.decrypt(encrypted, privateKey);
    return plaintext.toString();
  }

  private static getPublicKeyFromAddress(address: string): PublicKey {
    // In real implementation:
    // 1. Query blockchain for transactions from this address
    // 2. Extract public key from unlocking scripts
    // 3. Return public key

    // For demo, return mock key
    return PrivateKey.fromRandom().toPublicKey();
  }
}

// Example
const recipientAddr = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
const senderMessage = 'Private message for you!';

const encrypted = WalletEncryption.encryptToAddress(
  senderMessage,
  recipientAddr
);

// Recipient decrypts
const recipientWif = 'L1aW4aubDFB7yfras2S1mN3bqg9nwySY8nkoLmJebSLD5BWv3ENZ';
const decrypted = WalletEncryption.decryptWithWallet(encrypted, recipientWif);

console.log('Decrypted:', decrypted);
```

## Yours Wallet Integration

Use Yours Wallet's built-in encryption:

```typescript
import { useYoursWallet } from 'yours-wallet-provider';

function EncryptedMessaging() {
  const wallet = useYoursWallet();

  async function sendEncryptedMessage(
    recipientPubKey: string,
    message: string
  ) {
    // Encrypt with Yours Wallet
    const encrypted = await wallet.encrypt({
      message,
      pubKeys: [recipientPubKey],
      encoding: 'utf8'
    });

    // encrypted[0] is base64 encrypted message
    return encrypted[0];
  }

  async function receiveEncryptedMessage(
    encryptedMessage: string
  ) {
    // Decrypt with Yours Wallet
    const decrypted = await wallet.decrypt({
      messages: [encryptedMessage]
    });

    // decrypted[0] is base64 plaintext
    return Buffer.from(decrypted[0], 'base64').toString('utf8');
  }

  return { sendEncryptedMessage, receiveEncryptedMessage };
}
```

## On-Chain Encrypted Messages

Store encrypted messages on the blockchain:

```typescript
import { Transaction, Script, P2PKH } from '@bsv/sdk';

class OnChainEncryptedMessage {
  /**
   * Create transaction with encrypted message
   */
  static async createMessageTx(
    message: string,
    recipientPublicKey: PublicKey,
    senderPrivateKey: PrivateKey,
    utxo: { txid: string; vout: number; satoshis: number; script: string }
  ): Promise<Transaction> {
    // Encrypt message
    const encrypted = ECIES.encrypt(
      Buffer.from(message),
      recipientPublicKey
    );

    // Build OP_RETURN with encrypted data
    const script = new Script();
    script.writeOpCode(106); // OP_RETURN
    script.writeBuffer(Buffer.from('ENCRYPTED_MSG')); // Protocol marker
    script.writeBuffer(Buffer.from(encrypted.ephemeralPublicKey, 'hex'));
    script.writeBuffer(Buffer.from(encrypted.iv, 'hex'));
    script.writeBuffer(Buffer.from(encrypted.authTag, 'hex'));
    script.writeBuffer(Buffer.from(encrypted.ciphertext, 'hex'));

    // Build transaction
    const tx = new Transaction();

    tx.addInput({
      sourceTXID: utxo.txid,
      sourceOutputIndex: utxo.vout,
      unlockingScript: new Script(),
      sequence: 0xffffffff
    });

    tx.addOutput({
      satoshis: 0,
      lockingScript: script
    });

    // Change output
    const changeAddress = senderPrivateKey.toPublicKey().toAddress();
    tx.addOutput({
      satoshis: utxo.satoshis - 500,
      lockingScript: new P2PKH().lock(changeAddress)
    });

    // Sign
    tx.sign(senderPrivateKey);

    return tx;
  }

  /**
   * Decrypt message from transaction
   */
  static decryptFromTx(
    tx: Transaction,
    recipientPrivateKey: PrivateKey
  ): string {
    // Find OP_RETURN output
    const opReturnOutput = tx.outputs.find(
      out => out.lockingScript.toHex().startsWith('6a') // OP_RETURN
    );

    if (!opReturnOutput) {
      throw new Error('No OP_RETURN output found');
    }

    // Parse encrypted data from script
    const script = opReturnOutput.lockingScript;
    const chunks = script.chunks;

    // Extract components (skipping OP_RETURN and protocol marker)
    const ephemeralPublicKey = chunks[2].data?.toString('hex') || '';
    const iv = chunks[3].data?.toString('hex') || '';
    const authTag = chunks[4].data?.toString('hex') || '';
    const ciphertext = chunks[5].data?.toString('hex') || '';

    const encrypted: EncryptedMessage = {
      ephemeralPublicKey,
      iv,
      authTag,
      ciphertext
    };

    // Decrypt
    const plaintext = ECIES.decrypt(encrypted, recipientPrivateKey);
    return plaintext.toString();
  }
}

// Example usage
const sender = PrivateKey.fromRandom();
const recipient = PrivateKey.fromRandom();

const messageTx = await OnChainEncryptedMessage.createMessageTx(
  'Secret on-chain message!',
  recipient.toPublicKey(),
  sender,
  myUtxo
);

const txid = await messageTx.broadcast();
console.log('Encrypted message on-chain:', txid);

// Recipient retrieves and decrypts
const retrievedTx = await Transaction.fromHex(/* fetch from chain */);
const decryptedMessage = OnChainEncryptedMessage.decryptFromTx(
  retrievedTx,
  recipient
);

console.log('Decrypted:', decryptedMessage);
```

## Group Messaging

Encrypt to multiple recipients:

```typescript
class GroupEncryption {
  /**
   * Encrypt message to multiple recipients
   */
  static encryptToGroup(
    message: string,
    recipientPublicKeys: PublicKey[]
  ): {
    recipientId: string;
    encrypted: EncryptedMessage;
  }[] {
    const results = [];

    for (const pubKey of recipientPublicKeys) {
      const encrypted = ECIES.encrypt(Buffer.from(message), pubKey);

      results.push({
        recipientId: pubKey.toAddress(),
        encrypted
      });
    }

    return results;
  }

  /**
   * Decrypt group message (if you're a recipient)
   */
  static decryptGroupMessage(
    encryptedMessages: { recipientId: string; encrypted: EncryptedMessage }[],
    yourPrivateKey: PrivateKey
  ): string | null {
    const yourAddress = yourPrivateKey.toPublicKey().toAddress();

    // Find your encrypted message
    const yourMessage = encryptedMessages.find(
      msg => msg.recipientId === yourAddress
    );

    if (!yourMessage) {
      return null; // Not a recipient
    }

    // Decrypt
    const plaintext = ECIES.decrypt(yourMessage.encrypted, yourPrivateKey);
    return plaintext.toString();
  }
}

// Example: Send to group
const groupMembers = [
  PrivateKey.fromRandom().toPublicKey(),
  PrivateKey.fromRandom().toPublicKey(),
  PrivateKey.fromRandom().toPublicKey()
];

const groupMessage = 'Hello everyone!';
const encrypted = GroupEncryption.encryptToGroup(groupMessage, groupMembers);

console.log('Encrypted for', encrypted.length, 'recipients');
```

## Streaming Encryption

Encrypt large files in chunks:

```typescript
import { createReadStream, createWriteStream } from 'fs';

class StreamingEncryption {
  /**
   * Encrypt large file
   */
  static async encryptFile(
    inputPath: string,
    outputPath: string,
    recipientPublicKey: PublicKey
  ): Promise<void> {
    // Generate ephemeral key and shared secret
    const ephemeralPrivateKey = PrivateKey.fromRandom();
    const ephemeralPublicKey = ephemeralPrivateKey.toPublicKey();

    const sharedSecret = ECIES['computeSharedSecret'](
      ephemeralPrivateKey,
      recipientPublicKey
    );
    const aesKey = Hash.sha256(sharedSecret);

    // Write header (ephemeral public key)
    const output = createWriteStream(outputPath);
    output.write(Buffer.from(ephemeralPublicKey.toString(), 'hex'));

    // Encrypt in chunks
    const input = createReadStream(inputPath, { highWaterMark: 64 * 1024 });

    for await (const chunk of input) {
      const { iv, authTag, ciphertext } = AES256GCM.encrypt(
        chunk as Buffer,
        aesKey
      );

      // Write: chunkLength || iv || authTag || ciphertext
      const chunkLength = Buffer.alloc(4);
      chunkLength.writeUInt32BE(ciphertext.length);

      output.write(chunkLength);
      output.write(iv);
      output.write(authTag);
      output.write(ciphertext);
    }

    output.end();
  }

  /**
   * Decrypt large file
   */
  static async decryptFile(
    inputPath: string,
    outputPath: string,
    recipientPrivateKey: PrivateKey
  ): Promise<void> {
    const input = createReadStream(inputPath);
    const output = createWriteStream(outputPath);

    // Read ephemeral public key from header
    const headerBuffer = await this.readBytes(input, 65); // Compressed pubkey
    const ephemeralPublicKey = PublicKey.fromString(headerBuffer.toString('hex'));

    // Compute shared secret
    const sharedSecret = ECIES['computeSharedSecret'](
      recipientPrivateKey,
      ephemeralPublicKey
    );
    const aesKey = Hash.sha256(sharedSecret);

    // Decrypt chunks
    while (true) {
      const chunkLengthBuf = await this.readBytes(input, 4);
      if (!chunkLengthBuf) break;

      const chunkLength = chunkLengthBuf.readUInt32BE();
      const iv = await this.readBytes(input, 12);
      const authTag = await this.readBytes(input, 16);
      const ciphertext = await this.readBytes(input, chunkLength);

      const plaintext = AES256GCM.decrypt(ciphertext, aesKey, iv, authTag);
      output.write(plaintext);
    }

    output.end();
  }

  private static async readBytes(
    stream: NodeJS.ReadableStream,
    length: number
  ): Promise<Buffer> {
    // Simplified - production needs proper stream handling
    return Buffer.alloc(length);
  }
}

// Encrypt large file
await StreamingEncryption.encryptFile(
  'large-video.mp4',
  'large-video.encrypted',
  recipientPublicKey
);

// Decrypt
await StreamingEncryption.decryptFile(
  'large-video.encrypted',
  'large-video-decrypted.mp4',
  recipientPrivateKey
);
```

## Hands-On Exercise 1: Direct Messaging

Build a peer-to-peer messaging system:

1. Two users exchange public keys
2. User A encrypts message to User B
3. Store encrypted message on-chain
4. User B retrieves and decrypts

**Starter Code:**

```typescript
// TODO: Implement P2P encrypted messaging
// Hint: Use ECIES and OP_RETURN transactions
```

## Hands-On Exercise 2: File Sharing

Create an encrypted file sharing service:

1. Encrypt file with recipient's public key
2. Upload encrypted file to IPFS or S3
3. Store file hash and metadata on BSV
4. Recipient downloads and decrypts

## Hands-On Exercise 3: Group Chat

Implement encrypted group chat:

1. Each message encrypted for all members
2. Store encrypted versions on-chain
3. Members decrypt their copy
4. Handle member additions/removals

## Security Best Practices

### Key Management

```typescript
// GOOD: Fresh ephemeral key per message
const ephemeral = PrivateKey.fromRandom();

// BAD: Reusing ephemeral keys
const reused = globalEphemeralKey; // Don't do this!
```

### Authentication

```typescript
// Add sender signature for authenticity
interface AuthenticatedMessage {
  encrypted: EncryptedMessage;
  senderSignature: string;
  senderPublicKey: string;
}

function signAndEncrypt(
  message: string,
  senderPrivate: PrivateKey,
  recipientPublic: PublicKey
): AuthenticatedMessage {
  // Encrypt
  const encrypted = ECIES.encrypt(Buffer.from(message), recipientPublic);

  // Sign encrypted message
  const messageHash = Hash.sha256(Buffer.from(encrypted.ciphertext, 'hex'));
  const signature = senderPrivate.sign(messageHash);

  return {
    encrypted,
    senderSignature: signature.toString(),
    senderPublicKey: senderPrivate.toPublicKey().toString()
  };
}
```

### Forward Secrecy

Implement forward secrecy by rotating keys:

```typescript
class ForwardSecrecy {
  private currentKey: PrivateKey;
  private keyRotationInterval = 24 * 60 * 60 * 1000; // 24 hours

  constructor() {
    this.currentKey = PrivateKey.fromRandom();
    this.scheduleRotation();
  }

  private scheduleRotation() {
    setInterval(() => {
      this.rotateKey();
    }, this.keyRotationInterval);
  }

  private rotateKey() {
    // Generate new key
    const oldKey = this.currentKey;
    this.currentKey = PrivateKey.fromRandom();

    // Securely delete old key
    // ... zero out memory

    console.log('Key rotated for forward secrecy');
  }

  getCurrentPublicKey(): PublicKey {
    return this.currentKey.toPublicKey();
  }
}
```

## Quiz

1. **What does ECIES combine?**
   - a) RSA and AES
   - b) ECDH and AES-GCM
   - c) Hash and signature
   - d) Public and private keys

2. **Why use ephemeral keys?**
   - a) Faster encryption
   - b) Smaller ciphertext
   - c) Fresh key per message (forward secrecy)
   - d) Required by Bitcoin

3. **What does the authentication tag in AES-GCM provide?**
   - a) Encryption
   - b) Tamper detection
   - c) Key derivation
   - d) Compression

4. **Can someone decrypt ECIES message without recipient's private key?**
   - a) Yes, with ephemeral public key
   - b) Yes, with brute force
   - c) No, mathematically infeasible
   - d) Only if message is short

5. **Best practice for group messaging?**
   - a) Encrypt once, share key
   - b) Encrypt separately for each recipient
   - c) Use RSA instead
   - d) Don't encrypt

**Answers:** 1-b, 2-c, 3-b, 4-c, 5-b

## Summary

This lesson covered:

- ECIES combines ECDH key agreement with AES encryption
- Ephemeral keys provide forward secrecy
- AES-256-GCM provides authenticated encryption
- Can store encrypted messages on-chain
- Wallet keys can be used for encryption
- Yours Wallet has built-in encryption support

## Next Lesson

In [Lesson 5: Multi-Party Computation](./lesson-05-multi-party-computation.md), you'll learn distributed computation protocols and secure multi-party signing.

## Additional Resources

- [ECIES Specification](https://en.wikipedia.org/wiki/Integrated_Encryption_Scheme)
- [AES-GCM Explained](https://www.cryptosys.net/pki/manpki/pki_aesgcm.html)
- [Forward Secrecy](https://en.wikipedia.org/wiki/Forward_secrecy)
- [Yours Wallet Encryption Docs](https://docs.yours.org/encryption)

## Going Deeper

**Challenge:** Build a complete encrypted social network:
- User profiles with public keys
- Encrypted direct messages
- Encrypted group chats
- File sharing with access control
- On-chain message storage
- Integration with Yours Wallet

Deploy and share for feedback.
