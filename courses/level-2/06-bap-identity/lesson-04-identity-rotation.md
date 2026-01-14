# Lesson 6.4: Identity Rotation

## Learning Objectives

- Why identity rotation is necessary
- Creating rotation transactions
- Migrating from BIP32 to Type42 derivation
- Linking old and new identities cryptographically
- Maintaining attestation continuity
- Security considerations for key rotation

## Introduction

Identity rotation is the process of securely migrating from one set of cryptographic keys to another while maintaining your identity, reputation, and attestations. This is critical for:

- **Key compromise recovery**: If your keys are stolen or exposed
- **Cryptographic upgrades**: Migrating to better derivation methods
- **Security maintenance**: Regular key rotation as a best practice
- **Migration paths**: Moving from legacy systems to modern implementations

Unlike centralized systems where you can reset a password, blockchain identities are cryptographically bound to keys. Rotation solves this by creating a verifiable link from old to new identity.

## Why Identity Rotation Matters

### Key Compromise Scenarios

1. **Device loss**: Lost phone or laptop with keys
2. **Malware exposure**: Keys stolen by malicious software
3. **Social engineering**: Tricked into revealing keys
4. **Quantum threats**: Future cryptographic vulnerabilities
5. **Best practices**: Proactive security maintenance

### Without Rotation

If keys are compromised without rotation capability:
- ❌ Lose all reputation and attestations
- ❌ Must create new identity from scratch
- ❌ No proof connecting old and new identity
- ❌ Followers and connections lost
- ❌ Historical content attribution broken

### With Rotation

Rotation enables secure recovery:
- ✅ Maintain reputation and attestation history
- ✅ Cryptographic proof linking identities
- ✅ Followers automatically migrate
- ✅ Old identity marked as rotated
- ✅ Content attribution preserved

## Rotation Transaction Structure

### ID Transaction with Rotation

```
OP_RETURN
  1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT  // BAP prefix
  ID                                   // Action type
  <new_identity_key>                   // New identity key
  <new_root_address>                   // New root address
  <new_signing_address>                // New signing address
  <old_signing_address>                // OLD address (rotation marker)
  <signature>                          // Signed by OLD key
```

The critical difference: The signature is created with the **old signing key**, proving you control the old identity and approve the migration to the new one.

## Creating Rotation Transactions

### Step 1: Derive New Identity

```typescript
import { PrivateKey } from '@bsv/sdk'

// Your compromised/old master key
const oldMasterKey = PrivateKey.fromWif('L5EZ...')
const oldIdentity = deriveIdentitySigningKey(oldMasterKey, 0)

console.log('Old Identity:', oldIdentity.address)

// Generate new master key
const newMasterKey = PrivateKey.fromRandom()
const newIdentity = deriveIdentitySigningKey(newMasterKey, 0)

console.log('New Identity:', newIdentity.address)

// CRITICAL: Backup new master key securely!
console.log('New Master Key (BACKUP THIS):', newMasterKey.toWif())
```

### Step 2: Create Rotation Transaction

```typescript
import { Transaction, Script, OpCode, Hash, Utils } from '@bsv/sdk'

function createRotationTransaction(
  oldIdentity: BAPIdentity,
  newIdentity: BAPIdentity,
  paymentUtxo: any,
  paymentKey: PrivateKey
): Transaction {
  const BAP_PREFIX = '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT'

  // Build data to sign with OLD key
  const dataToSign = [
    BAP_PREFIX,
    'ID',
    newIdentity.identityKey,
    newIdentity.memberKey.toPublicKey().toAddress(), // New root address
    newIdentity.address, // New signing address
    oldIdentity.address  // Old signing address (rotation marker)
  ].join('|')

  // Sign with OLD key (proves ownership)
  const signature = oldIdentity.signingKey.sign(
    Hash.sha256(dataToSign, 'utf8')
  )

  // Build OP_RETURN script
  const bapScript = new Script()
    .writeOpCode(OpCode.OP_FALSE)
    .writeOpCode(OpCode.OP_RETURN)
    .writeBin(Buffer.from(BAP_PREFIX, 'utf8'))
    .writeBin(Buffer.from('ID', 'utf8'))
    .writeBin(Buffer.from(newIdentity.identityKey, 'utf8'))
    .writeBin(Buffer.from(
      newIdentity.memberKey.toPublicKey().toAddress(),
      'utf8'
    ))
    .writeBin(Buffer.from(newIdentity.address, 'utf8'))
    .writeBin(Buffer.from(oldIdentity.address, 'utf8')) // Rotation marker
    .writeBin(signature) // Signed by OLD key

  // Build transaction
  const tx = new Transaction()
  tx.addInput({
    sourceTransaction: paymentUtxo.tx,
    sourceOutputIndex: paymentUtxo.vout,
    unlockingScriptTemplate: new P2PKH().unlock(paymentKey)
  })

  tx.addOutput({
    lockingScript: bapScript,
    satoshis: 0
  })

  // Change output
  const changeScript = new P2PKH().lock(
    paymentKey.toPublicKey().toAddress()
  )
  tx.addOutput({
    lockingScript: changeScript,
    change: true
  })

  return tx
}

// Usage
const rotationTx = createRotationTransaction(
  oldIdentity,
  newIdentity,
  paymentUtxo,
  paymentKey
)

await rotationTx.sign()
await rotationTx.fee()
const result = await rotationTx.broadcast()

console.log('✅ Rotation transaction:', result.txid)
console.log('Old identity marked as rotated')
console.log('New identity active:', newIdentity.address)
```

## 🔀 Migrating from BIP32 to Type42

### Why Migrate?

Type42 offers several advantages over BIP32:
- Simpler backup format (WIF vs xprv)
- Better privacy (no public derivation)
- More flexible invoice-based derivation
- Native to modern @bsv/sdk

### Migration Steps

#### Step 1: Extract Keys from BIP32

```typescript
import { HD, PrivateKey } from '@bsv/sdk'

// Your existing BIP32 identity
const hdKey = HD.fromString('xprv9s21ZrQH143K...')

// Derive current member key via BIP32
const memberPath = 'm/424150\'/0\'/0\'/0/0/0'
const memberHD = hdKey.derive(memberPath)
const oldMemberKey = memberHD.privKey

// Derive current signing key (uses Type42 even in BIP32 mode)
const oldSigningKey = oldMemberKey.deriveChild(
  memberHD.pubKey,
  '1-bap-identity'
)

const oldIdentity: BAPIdentity = {
  memberKey: oldMemberKey,
  signingKey: oldSigningKey,
  address: oldSigningKey.toPublicKey().toAddress(),
  identityIndex: 0
}

console.log('BIP32 Identity:', oldIdentity.address)
```

#### Step 2: Create Type42 Identity

```typescript
// Extract root private key from HD key
const newMasterKey = hdKey.privKey

// Derive Type42 identity from same root
const newIdentity = deriveIdentitySigningKey(newMasterKey, 0)

console.log('Type42 Identity:', newIdentity.address)

// These will be DIFFERENT addresses!
console.log('Addresses match:', oldIdentity.address === newIdentity.address)
// Output: false
```

#### Step 3: Create Migration Transaction

```typescript
// Create rotation linking BIP32 to Type42
const migrationTx = createRotationTransaction(
  oldIdentity,  // BIP32 identity
  newIdentity,  // Type42 identity
  paymentUtxo,
  paymentKey
)

await migrationTx.sign()
await migrationTx.fee()
const result = await migrationTx.broadcast()

console.log('✅ Migration complete:', result.txid)
console.log('BIP32 identity:', oldIdentity.address)
console.log('Type42 identity:', newIdentity.address)
```

### Complete Migration Script

```typescript
import { HD, PrivateKey } from '@bsv/sdk'
import { fetchPayUtxos } from 'js-1sat-ord'

async function migrateBIP32ToType42(
  xprv: string,
  identityIndex: number,
  paymentKey: PrivateKey
) {
  console.log('🔄 Starting BIP32 to Type42 migration...\n')

  // 1. Extract BIP32 identity
  const hdKey = HD.fromString(xprv)
  const memberPath = `m/424150'/0'/0'/0/0/${identityIndex}`
  const memberHD = hdKey.derive(memberPath)

  const oldIdentity: BAPIdentity = {
    memberKey: memberHD.privKey,
    signingKey: memberHD.privKey.deriveChild(
      memberHD.pubKey,
      '1-bap-identity'
    ),
    address: '',
    identityIndex
  }
  oldIdentity.address = oldIdentity.signingKey.toPublicKey().toAddress()

  console.log('📋 BIP32 Identity:')
  console.log('  Address:', oldIdentity.address)

  // 2. Create Type42 identity
  const newMasterKey = hdKey.privKey
  const newIdentity = deriveIdentitySigningKey(newMasterKey, identityIndex)

  console.log('\n✨ Type42 Identity:')
  console.log('  Address:', newIdentity.address)

  // 3. Fetch payment UTXO
  const paymentAddress = paymentKey.toPublicKey().toAddress()
  const utxos = await fetchPayUtxos(paymentAddress)

  if (utxos.length === 0) {
    throw new Error('No payment UTXOs available')
  }

  // 4. Create rotation transaction
  console.log('\n🔐 Creating rotation transaction...')
  const rotationTx = createRotationTransaction(
    oldIdentity,
    newIdentity,
    utxos[0],
    paymentKey
  )

  await rotationTx.sign()
  await rotationTx.fee()
  const result = await rotationTx.broadcast()

  console.log('\n✅ Migration Complete!')
  console.log('  Transaction:', result.txid)
  console.log('  Old identity marked as rotated')
  console.log('  New identity now active')
  console.log('\n⚠️  IMPORTANT: Backup new master key!')
  console.log('  Master Key:', newMasterKey.toWif())

  return {
    oldIdentity,
    newIdentity,
    txid: result.txid
  }
}

// Usage
await migrateBIP32ToType42(
  'xprv9s21ZrQH143K...',
  0,
  paymentKey
)
```

## Verifying Rotation Transactions

### Rotation Verification

```typescript
interface RotationData {
  newIdentityKey: string
  newRootAddress: string
  newSigningAddress: string
  oldSigningAddress: string
  signature: Buffer
  txid: string
}

async function verifyRotation(rotation: RotationData): Promise<boolean> {
  const BAP_PREFIX = '1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT'

  // Reconstruct signed data
  const dataToSign = [
    BAP_PREFIX,
    'ID',
    rotation.newIdentityKey,
    rotation.newRootAddress,
    rotation.newSigningAddress,
    rotation.oldSigningAddress
  ].join('|')

  const messageHash = Hash.sha256(dataToSign, 'utf8')

  // Get public key from old signing address
  const oldPublicKey = PublicKey.fromString(/* derive from address */)

  // Verify signature was created by old key
  const isValid = oldPublicKey.verify(messageHash, rotation.signature)

  if (isValid) {
    console.log('✅ Rotation verified')
    console.log('  Old:', rotation.oldSigningAddress)
    console.log('  New:', rotation.newSigningAddress)
  } else {
    console.log('❌ Invalid rotation signature')
  }

  return isValid
}
```

### Query Rotation History

```typescript
async function getRotationHistory(identityAddress: string): Promise<any[]> {
  // Query Sigma Identity API for rotation transactions
  const response = await fetch(
    `https://api.sigmaidentity.com/api/v1/identity/get`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idKey: deriveIdentityKey(identityAddress)
      })
    }
  )

  const data = await response.json()
  return data.result.rotations || []
}

// Usage
const rotations = await getRotationHistory('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')

if (rotations.length > 0) {
  console.log('This identity has been rotated:')
  rotations.forEach((rot, idx) => {
    console.log(`  Rotation ${idx + 1}:`)
    console.log('    From:', rot.oldAddress)
    console.log('    To:', rot.newAddress)
    console.log('    Block:', rot.block)
  })
}
```

## 🔒 Security Considerations

### Rotation Best Practices

1. **Secure new key generation**:
```typescript
// Use strong randomness
const newMasterKey = PrivateKey.fromRandom()

// Or use hardware wallet / secure enclave
// Never reuse old compromised key material
```

2. **Backup before rotation**:
```typescript
import { encryptBackup } from 'bitcoin-backup'

// Backup new master key before broadcasting
const backup = await encryptBackup(
  { rootPk: newMasterKey.toWif(), label: 'Rotated Identity' },
  'strong-passphrase-here'
)

// Store backup securely before proceeding
fs.writeFileSync('identity-backup.bep', backup)

// Then create rotation transaction
```

3. **Verify rotation transaction**:
```typescript
// Always verify before broadcasting
const isValid = await verifyRotation(rotationData)
if (!isValid) {
  throw new Error('Rotation verification failed - DO NOT BROADCAST')
}
```

4. **Communicate rotation**:
```typescript
// After rotation, announce via ALIAS
await createALIASTransaction(
  newIdentity,
  'notice',
  `Identity rotated from ${oldIdentity.address} on ${new Date().toISOString()}`,
  paymentUtxo,
  paymentKey
)
```

### Avoiding Common Mistakes

1. **DON'T broadcast before backup**: Always backup new keys first
2. **DON'T reuse compromised keys**: Generate completely new master key
3. **DON'T rotate without payment UTXOs**: Ensure funds for transaction
4. **DON'T forget to update applications**: Update all services using old identity
5. **DON'T lose old keys immediately**: Keep temporarily for verification

## 🧪 Hands-On Exercise

### Exercise 1: Emergency Rotation Script

Create a script for emergency key rotation:

```typescript
// emergency-rotate.ts
import { PrivateKey } from '@bsv/sdk'
import { encryptBackup } from 'bitcoin-backup'

async function emergencyRotate(
  compromisedMasterWif: string,
  identityIndex: number,
  paymentKey: PrivateKey,
  backupPassphrase: string
) {
  console.log('🚨 EMERGENCY IDENTITY ROTATION\n')

  // 1. Derive compromised identity
  const oldMasterKey = PrivateKey.fromWif(compromisedMasterWif)
  const oldIdentity = deriveIdentitySigningKey(oldMasterKey, identityIndex)

  console.log('Compromised identity:', oldIdentity.address)

  // 2. Generate new secure identity
  console.log('\n🔐 Generating new secure identity...')
  const newMasterKey = PrivateKey.fromRandom()
  const newIdentity = deriveIdentitySigningKey(newMasterKey, identityIndex)

  console.log('New identity:', newIdentity.address)

  // 3. Backup new master key
  console.log('\n💾 Creating encrypted backup...')
  const backup = await encryptBackup(
    {
      rootPk: newMasterKey.toWif(),
      label: `Emergency Rotation ${new Date().toISOString()}`
    },
    backupPassphrase
  )

  const backupFilename = `rotation-backup-${Date.now()}.bep`
  fs.writeFileSync(backupFilename, backup)
  console.log('Backup saved:', backupFilename)

  // 4. Create and broadcast rotation
  console.log('\n📡 Broadcasting rotation transaction...')
  const utxos = await fetchPayUtxos(paymentKey.toPublicKey().toAddress())

  const rotationTx = createRotationTransaction(
    oldIdentity,
    newIdentity,
    utxos[0],
    paymentKey
  )

  await rotationTx.sign()
  await rotationTx.fee()
  const result = await rotationTx.broadcast()

  console.log('\n✅ ROTATION COMPLETE')
  console.log('Transaction:', result.txid)
  console.log('Backup file:', backupFilename)
  console.log('\n⚠️  NEXT STEPS:')
  console.log('1. Store backup file securely')
  console.log('2. Update all applications with new identity')
  console.log('3. Notify followers of rotation')
  console.log('4. Destroy compromised keys securely')

  return { newMasterKey, newIdentity, txid: result.txid }
}

// Usage (in emergency)
await emergencyRotate(
  'L5EZ...', // Compromised master key
  0,
  paymentKey,
  'new-strong-passphrase'
)
```

### Exercise 2: Rotation Checker

Check if an identity has been rotated:

```typescript
// check-rotation.ts
async function checkIfRotated(identityAddress: string) {
  const rotations = await getRotationHistory(identityAddress)

  if (rotations.length === 0) {
    console.log('✅ Identity has never been rotated')
    return { rotated: false }
  }

  console.log('⚠️  Identity has been rotated')
  console.log('Rotation history:')

  rotations.forEach((rot, idx) => {
    console.log(`\nRotation ${idx + 1}:`)
    console.log('  Date:', new Date(rot.timestamp * 1000).toISOString())
    console.log('  Old Address:', rot.oldAddress)
    console.log('  New Address:', rot.newAddress)
    console.log('  Transaction:', rot.txid)
  })

  const latestRotation = rotations[rotations.length - 1]
  console.log('\n📍 Current active identity:', latestRotation.newAddress)

  return {
    rotated: true,
    currentAddress: latestRotation.newAddress,
    rotationCount: rotations.length
  }
}

await checkIfRotated('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')
```

## Rotation Checklist

Before rotating identity:
- [ ] Generate new master key with strong randomness
- [ ] Create encrypted backup of new key
- [ ] Store backup in secure location (not on device)
- [ ] Test new key derivation works correctly
- [ ] Verify payment UTXOs available
- [ ] Document old identity address

During rotation:
- [ ] Create rotation transaction with old key signature
- [ ] Verify rotation data before broadcasting
- [ ] Broadcast rotation transaction
- [ ] Wait for confirmation (1+ blocks)
- [ ] Verify rotation appears in indexers

After rotation:
- [ ] Update all applications with new identity
- [ ] Create ALIAS announcement of rotation
- [ ] Notify followers and connections
- [ ] Test new identity in applications
- [ ] Securely destroy old compromised keys

## Quiz Questions

1. What is the key difference between a normal ID transaction and a rotation?
2. Why must the rotation signature be created with the OLD key?
3. What happens to attestations after rotation?
4. Can you rotate back to a previous identity?
5. What are the risks of rotating without proper backup?
6. How do applications detect rotated identities?
7. What is the purpose of the rotation marker field?

## Next Steps

In the next lesson, we'll explore building social graphs with BAP - using attestations to create networks of connections, followers, and trust relationships.

You'll learn:
- Follow/unfollow patterns
- Mutual connections
- Social graph queries
- Privacy considerations

## Additional Resources

- [BAP Rotation Spec](https://github.com/BitcoinSchema/bap/blob/master/PROTOCOL.md#identity-rotation)
- [Key Rotation Best Practices](https://en.wikipedia.org/wiki/Key_rotation)
- [bitcoin-backup Documentation](https://github.com/bitcoin-sv/ts-sdk/tree/master/packages/bitcoin-backup)

---

**Key Takeaway:** Identity rotation is important for long-term security. Plan for rotation from the start by using proper backup practices and understanding the migration process.
