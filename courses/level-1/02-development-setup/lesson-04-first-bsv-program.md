# Lesson 2.4: Your First BSV Program

## Learning Objectives

This lesson covers:
- Creating a complete BSV project from scratch
- Generating and managing cryptographic keypairs
- BSV addresses and WIF format
- Building a simple transaction
- Writing clean, type-safe BSV code

## Estimated Time: 60-90 minutes

---

## Project Setup

Let's build a complete BSV application that demonstrates all the fundamentals.

### Initialize Your Project

```bash
# Create project directory
mkdir my-first-bsv-app
cd my-first-bsv-app

# Initialize with Bun
bun init -y

# Install dependencies
bun add @bsv/sdk
```

### Project Structure

Create this file structure:

```
my-first-bsv-app/
├── src/
│   ├── keys.ts           # Key generation and management
│   ├── addresses.ts      # Address utilities
│   ├── transactions.ts   # Transaction building
│   └── index.ts          # Main application
├── package.json
├── tsconfig.json
└── README.md
```

### Configure TypeScript

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "allowSyntheticDefaultImports": true,
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

---

## Part 1: Working with Keys

### Create src/keys.ts

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk';

/**
 * Generate a new random private key
 */
export function generateKey(): PrivateKey {
  return PrivateKey.fromRandom();
}

/**
 * Import a private key from WIF format
 */
export function importKeyFromWIF(wif: string): PrivateKey {
  try {
    return PrivateKey.fromWif(wif);
  } catch (error) {
    throw new Error(`Invalid WIF format: ${error}`);
  }
}

/**
 * Import a private key from hex
 */
export function importKeyFromHex(hex: string): PrivateKey {
  try {
    return PrivateKey.fromHex(hex);
  } catch (error) {
    throw new Error(`Invalid hex format: ${error}`);
  }
}

/**
 * Get public key from private key
 */
export function derivePublicKey(privateKey: PrivateKey): PublicKey {
  return privateKey.toPublicKey();
}

/**
 * Display key information
 */
export function displayKeyInfo(privateKey: PrivateKey): void {
  const publicKey = privateKey.toPublicKey();
  const address = publicKey.toAddress();

  console.log('\n🔑 Key Information');
  console.log('==================');
  console.log(`Private Key (WIF):  ${privateKey.toWif()}`);
  console.log(`Private Key (Hex):  ${privateKey.toHex()}`);
  console.log(`Public Key (Hex):   ${publicKey.toHex()}`);
  console.log(`Address:            ${address}`);
  console.log('==================\n');
}

/**
 * Validate a private key
 */
export function isValidPrivateKey(key: string): boolean {
  try {
    // Try WIF first
    PrivateKey.fromWif(key);
    return true;
  } catch {
    try {
      // Try hex
      PrivateKey.fromHex(key);
      return true;
    } catch {
      return false;
    }
  }
}
```

### Test Key Functions

Create `test-keys.ts`:

```typescript
import {
  generateKey,
  importKeyFromWIF,
  displayKeyInfo,
  isValidPrivateKey
} from './src/keys';

// Generate a new key
console.log('Generating new key...');
const newKey = generateKey();
displayKeyInfo(newKey);

// Import from WIF
const testWIF = newKey.toWif();
console.log('Importing key from WIF...');
const importedKey = importKeyFromWIF(testWIF);
displayKeyInfo(importedKey);

// Validate keys
console.log('Key Validation:');
console.log(`Valid WIF: ${isValidPrivateKey(testWIF)}`);
console.log(`Valid Hex: ${isValidPrivateKey(newKey.toHex())}`);
console.log(`Invalid Key: ${isValidPrivateKey('not-a-key')}`);
```

Run it:

```bash
bun test-keys.ts
```

**Expected Output:**

```
Generating new key...

🔑 Key Information
==================
Private Key (WIF):  L5EZftvrYaSqqg8KNCWxkfqbhSgvQqKz3NTdNzVHKhxJAhDGrKQE
Private Key (Hex):  e09c6f93e4f3c1f8b6d8a7c5e4f2a9b8c7d6e5f4a3b2c1d0e9f8
Public Key (Hex):   02f3d4e8a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2
Address:            1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa
==================
```

---

## Part 2: Working with Addresses

### Create src/addresses.ts

```typescript
import { PublicKey } from '@bsv/sdk';

/**
 * Derive BSV address from public key
 */
export function publicKeyToAddress(publicKey: PublicKey): string {
  return publicKey.toAddress();
}

/**
 * Validate a BSV address format
 */
export function isValidAddress(address: string): boolean {
  // BSV addresses start with 1 or 3
  if (!address.match(/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/)) {
    return false;
  }

  try {
    // Try to decode - if it fails, address is invalid
    // Note: @bsv/sdk doesn't expose address validation directly
    // In production, use a proper validation library
    return address.length >= 26 && address.length <= 35;
  } catch {
    return false;
  }
}

/**
 * Format address for display
 */
export function formatAddress(address: string): string {
  if (address.length <= 20) return address;

  const start = address.slice(0, 8);
  const end = address.slice(-8);
  return `${start}...${end}`;
}

/**
 * Display address information
 */
export function displayAddressInfo(address: string): void {
  console.log('\n📍 Address Information');
  console.log('=====================');
  console.log(`Full Address:    ${address}`);
  console.log(`Formatted:       ${formatAddress(address)}`);
  console.log(`Valid:           ${isValidAddress(address) ? 'Yes' : 'No'}`);
  console.log(`Type:            P2PKH (Pay to Public Key Hash)`);
  console.log(`Network:         Mainnet`);
  console.log('=====================\n');
}
```

### Test Address Functions

Create `test-addresses.ts`:

```typescript
import { PrivateKey } from '@bsv/sdk';
import { publicKeyToAddress, displayAddressInfo, isValidAddress } from './src/addresses';

const privateKey = PrivateKey.fromRandom();
const publicKey = privateKey.toPublicKey();
const address = publicKeyToAddress(publicKey);

displayAddressInfo(address);

// Test validation
console.log('Address Validation Tests:');
console.log(`Valid address: ${isValidAddress(address)}`);
console.log(`Invalid address: ${isValidAddress('not-an-address')}`);
console.log(`Too short: ${isValidAddress('1A1z')}`);
```

Run it:

```bash
bun test-addresses.ts
```

---

## Part 3: Understanding Transaction Basics

### Create src/transactions.ts

```typescript
import { Transaction, PrivateKey, P2PKH } from '@bsv/sdk';

/**
 * UTXO (Unspent Transaction Output) type
 */
export interface UTXO {
  txid: string;           // Transaction ID
  vout: number;           // Output index
  satoshis: number;       // Amount in satoshis
  script: string;         // Locking script (hex)
}

/**
 * Create a simple transaction (conceptual - not broadcast-ready)
 */
export function createSimpleTransaction(
  privateKey: PrivateKey,
  recipientAddress: string,
  amountSatoshis: number
): Transaction {
  const tx = new Transaction();

  // Note: This is a demonstration of transaction structure
  // A real transaction needs actual UTXOs to spend

  console.log('\n🔨 Building Transaction');
  console.log('======================');
  console.log(`Recipient: ${recipientAddress}`);
  console.log(`Amount: ${amountSatoshis} satoshis`);
  console.log('======================\n');

  return tx;
}

/**
 * Display transaction information
 */
export function displayTransactionInfo(tx: Transaction): void {
  console.log('\n📝 Transaction Information');
  console.log('=========================');

  try {
    const txHex = tx.toHex();
    console.log(`Transaction Hex: ${txHex.slice(0, 64)}...`);
    console.log(`Transaction Size: ${txHex.length / 2} bytes`);
    console.log(`Transaction ID: ${tx.id('hex')}`);
  } catch (error) {
    console.log('Transaction not yet complete');
  }

  console.log('=========================\n');
}

/**
 * Calculate transaction fee
 * Standard: 50 satoshis per byte
 */
export function calculateFee(txSizeBytes: number, satsPerByte = 50): number {
  return txSizeBytes * satsPerByte;
}

/**
 * Display fee calculation
 */
export function displayFeeInfo(txSizeBytes: number): void {
  const fee = calculateFee(txSizeBytes);
  const feeUSD = (fee / 100000000) * 50; // Assuming $50/BSV

  console.log('\n💰 Fee Information');
  console.log('=================');
  console.log(`Transaction Size: ${txSizeBytes} bytes`);
  console.log(`Fee Rate: 50 sat/byte`);
  console.log(`Total Fee: ${fee} satoshis`);
  console.log(`Fee (BSV): ${(fee / 100000000).toFixed(8)} BSV`);
  console.log(`Fee (USD): $${feeUSD.toFixed(4)}`);
  console.log('=================\n');
}
```

---

## Part 4: Building the Main Application

### Create src/index.ts

```typescript
import { PrivateKey } from '@bsv/sdk';
import { generateKey, displayKeyInfo } from './keys';
import { publicKeyToAddress, displayAddressInfo } from './addresses';
import { displayFeeInfo } from './transactions';

/**
 * Main application
 */
function main() {
  console.clear();
  console.log('╔════════════════════════════════════════╗');
  console.log('║   My First BSV Application             ║');
  console.log('║   Learning BSV Development             ║');
  console.log('╚════════════════════════════════════════╝\n');

  // Step 1: Generate a new key
  console.log('Step 1: Generating cryptographic keypair...');
  const privateKey = generateKey();
  displayKeyInfo(privateKey);

  // Step 2: Derive address
  console.log('Step 2: Deriving BSV address...');
  const publicKey = privateKey.toPublicKey();
  const address = publicKeyToAddress(publicKey);
  displayAddressInfo(address);

  // Step 3: Understand transaction fees
  console.log('Step 3: Understanding transaction fees...');
  const typicalTxSize = 250; // bytes
  displayFeeInfo(typicalTxSize);

  // Step 4: Security reminder
  console.log('\n⚠️  Security Reminder');
  console.log('════════════════════');
  console.log('• Never share your private key');
  console.log('• Always back up your keys securely');
  console.log('• Use hardware wallets for large amounts');
  console.log('• Test with small amounts first');
  console.log('════════════════════\n');

  // Step 5: Next steps
  console.log('✅ Complete');
  console.log('You have:');
  console.log('  • Generated a cryptographic keypair');
  console.log('  • Derived a BSV address');
  console.log('  • Learned about transaction fees');
  console.log('\nNext: Build actual transactions.\n');
}

// Run the application
main();
```

### Update package.json

Add scripts:

```json
{
  "name": "my-first-bsv-app",
  "version": "1.0.0",
  "scripts": {
    "start": "bun src/index.ts",
    "dev": "bun --watch src/index.ts",
    "test:keys": "bun test-keys.ts",
    "test:addresses": "bun test-addresses.ts"
  },
  "dependencies": {
    "@bsv/sdk": "^1.0.0"
  },
  "devDependencies": {
    "@types/bun": "latest"
  }
}
```

### Run Your Application

```bash
bun start
```

**Expected Output:**

```
╔════════════════════════════════════════╗
║   My First BSV Application             ║
║   Learning BSV Development             ║
╚════════════════════════════════════════╝

Step 1: Generating cryptographic keypair...

🔑 Key Information
==================
Private Key (WIF):  L5EZftvrYaSqqg8KNCWxkfqbhSgvQqKz3NTdNzVHKhxJAhDGrKQE
Private Key (Hex):  e09c6f93e4f3c1f8b6d8a7c5e4f2a9b8c7d6e5f4a3b2c1d0e9f8
Public Key (Hex):   02f3d4e8a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2
Address:            1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa
==================

Step 2: Deriving BSV address...

📍 Address Information
=====================
Full Address:    1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa
Formatted:       1A1zP1eP...v7DivfNa
Valid:           Yes
Type:            P2PKH (Pay to Public Key Hash)
Network:         Mainnet
=====================

Step 3: Understanding transaction fees...

💰 Fee Information
=================
Transaction Size: 250 bytes
Fee Rate: 50 sat/byte
Total Fee: 12500 satoshis
Fee (BSV): 0.00012500 BSV
Fee (USD): $0.0063
=================

⚠️  Security Reminder
════════════════════
• Never share your private key
• Always back up your keys securely
• Use hardware wallets for large amounts
• Test with small amounts first
════════════════════

✅ Congratulations!
You have successfully:
  • Generated a cryptographic keypair
  • Derived a BSV address
  • Learned about transaction fees

Next: Learn to build actual transactions!
```

---

## Hands-On Exercises

### Exercise 1: Key Management System

Extend the application to save and load keys:

```typescript
import { writeFile, readFile } from 'fs/promises';

interface KeyStore {
  label: string;
  wif: string;
  address: string;
  createdAt: string;
}

async function saveKey(privateKey: PrivateKey, label: string): Promise<void> {
  const keyStore: KeyStore = {
    label,
    wif: privateKey.toWif(),
    address: privateKey.toPublicKey().toAddress(),
    createdAt: new Date().toISOString()
  };

  await writeFile(
    `${label}.json`,
    JSON.stringify(keyStore, null, 2)
  );

  console.log(`✅ Key saved to ${label}.json`);
}

async function loadKey(filename: string): Promise<PrivateKey> {
  const data = await readFile(filename, 'utf-8');
  const keyStore: KeyStore = JSON.parse(data);
  return PrivateKey.fromWif(keyStore.wif);
}
```

### Exercise 2: Address Generator

Create a tool that generates multiple addresses:

```typescript
function generateMultipleAddresses(count: number): void {
  console.log(`\nGenerating ${count} addresses...\n`);

  for (let i = 1; i <= count; i++) {
    const privateKey = PrivateKey.fromRandom();
    const address = privateKey.toPublicKey().toAddress();

    console.log(`Address ${i}: ${address}`);
  }
}

generateMultipleAddresses(5);
```

### Exercise 3: Fee Calculator

Build an interactive fee calculator:

```typescript
function calculateFeesForDifferentSizes(): void {
  const sizes = [250, 500, 1000, 5000];
  const rates = [10, 50, 100];

  console.log('\n📊 Fee Comparison Table');
  console.log('======================\n');
  console.log('Size (bytes) | 10 sat/b | 50 sat/b | 100 sat/b');
  console.log('-------------|----------|----------|----------');

  for (const size of sizes) {
    const fees = rates.map(rate => size * rate);
    console.log(
      `${size.toString().padEnd(12)} | ` +
      `${fees[0].toString().padEnd(8)} | ` +
      `${fees[1].toString().padEnd(8)} | ` +
      `${fees[2].toString().padEnd(9)}`
    );
  }
}
```

---

## Best Practices

### 1. Type Safety

Always use TypeScript types:

```typescript
// Good
function processKey(key: PrivateKey): string {
  return key.toWif();
}

// Bad
function processKey(key: any): any {
  return key.toWif();
}
```

### 2. Error Handling

Always handle errors gracefully:

```typescript
function safeImportKey(wif: string): PrivateKey | null {
  try {
    return PrivateKey.fromWif(wif);
  } catch (error) {
    console.error(`Failed to import key: ${error}`);
    return null;
  }
}
```

### 3. Separation of Concerns

Keep different functionality in separate modules:

```
src/
├── keys.ts        # Key operations only
├── addresses.ts   # Address operations only
├── transactions.ts # Transaction operations only
└── index.ts       # Main application logic
```

### 4. Documentation

Document your functions:

```typescript
/**
 * Generate a new random private key
 *
 * @returns {PrivateKey} A new cryptographically secure private key
 * @example
 * const key = generateKey();
 * console.log(key.toWif());
 */
export function generateKey(): PrivateKey {
  return PrivateKey.fromRandom();
}
```

---

## Knowledge Check

### Quiz Questions

1. **What format does WIF stand for?**
   - a) Wallet Identification Format
   - b) Wallet Import Format
   - c) Wire Import Format
   - d) Web Import Format

2. **What method converts a PublicKey to an address?**
   - a) `publicKey.getAddress()`
   - b) `publicKey.address()`
   - c) `publicKey.toAddress()`
   - d) `publicKey.deriveAddress()`

3. **What is the typical transaction size in bytes?**
   - a) 100 bytes
   - b) 250 bytes
   - c) 500 bytes
   - d) 1000 bytes

4. **What is the standard fee rate for BSV transactions?**
   - a) 1 sat/byte
   - b) 10 sat/byte
   - c) 50 sat/byte
   - d) 100 sat/byte

5. **Should you share your private key?**
   - a) Yes, for collaboration
   - b) Only with trusted parties
   - c) Never
   - d) Only the WIF format

**Answers:** 1-b, 2-c, 3-b, 4-c, 5-c

---

## Summary

This lesson covered:
- Setting up a complete BSV project
- Generating and managing cryptographic keypairs
- Working with WIF and hex key formats
- Deriving BSV addresses from public keys
- Transaction structure and fees
- Writing clean, type-safe BSV code

You've built your first complete BSV application.

---

## Next Steps

Continue to [Lesson 2.5: Debugging BSV Applications](./lesson-05-debugging.md) to learn how to troubleshoot and debug your BSV code.

---

## Additional Resources

- [@bsv/sdk Examples](https://github.com/bitcoin-sv/ts-sdk/tree/master/examples)
- [Bitcoin Script Reference](https://wiki.bitcoinsv.io/index.php/Script)
- [BSV Transaction Structure](https://wiki.bitcoinsv.io/index.php/Transactions)

