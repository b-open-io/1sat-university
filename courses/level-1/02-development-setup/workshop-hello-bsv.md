# Workshop: "Hello BSV" Message to Blockchain

## Workshop Objectives

This workshop covers:
- Setting up a complete BSV project from scratch
- Generating and managing cryptographic keys
- Creating a transaction with embedded data
- Broadcasting your first message to the BSV blockchain
- Verifying your transaction on WhatsOnChain
- Reading data back from the blockchain

## Estimated Time: 2 hours

## Prerequisites

- Completed Lessons 2.1 through 2.5
- Bun installed and configured
- VS Code or Cursor set up
- Basic understanding of transactions
- A small amount of BSV (~$0.10 worth) for transaction fees

---

## Part 1: Project Setup (15 minutes)

### Step 1: Create Project Directory

```bash
mkdir hello-bsv-workshop
cd hello-bsv-workshop
```

### Step 2: Initialize Project

```bash
# Initialize with Bun
bun init -y

# Install dependencies
bun add @bsv/sdk
```

### Step 3: Configure TypeScript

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
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"]
}
```

### Step 4: Create Project Structure

```bash
mkdir src
touch src/index.ts
touch src/keys.ts
touch src/transaction.ts
touch src/broadcast.ts
```

Your structure should look like:

```
hello-bsv-workshop/
├── src/
│   ├── index.ts
│   ├── keys.ts
│   ├── transaction.ts
│   └── broadcast.ts
├── package.json
└── tsconfig.json
```

---

## Part 2: Key Management (20 minutes)

### Step 1: Create Key Manager

Create `src/keys.ts`:

```typescript
import { PrivateKey } from '@bsv/sdk';
import { writeFile, readFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';

interface KeyStore {
  wif: string;
  address: string;
  publicKey: string;
  createdAt: string;
}

export class KeyManager {
  private static KEY_DIR = '.keys';
  private static KEY_FILE = '.keys/workshop.json';

  /**
   * Generate a new key or load existing
   */
  static async getOrCreateKey(): Promise<PrivateKey> {
    if (existsSync(this.KEY_FILE)) {
      console.log(' Loading existing key...');
      return await this.loadKey();
    } else {
      console.log(' Generating new key...');
      return await this.createAndSaveKey();
    }
  }

  /**
   * Create and save a new key
   */
  private static async createAndSaveKey(): Promise<PrivateKey> {
    const privateKey = PrivateKey.fromRandom();
    const publicKey = privateKey.toPublicKey();
    const address = publicKey.toAddress();

    const keyStore: KeyStore = {
      wif: privateKey.toWif(),
      address,
      publicKey: publicKey.toDER('hex'),
      createdAt: new Date().toISOString()
    };

    // Create directory if it doesn't exist
    if (!existsSync(this.KEY_DIR)) {
      await mkdir(this.KEY_DIR);
    }

    // Save key
    await writeFile(this.KEY_FILE, JSON.stringify(keyStore, null, 2));

    console.log(' Key saved to', this.KEY_FILE);
    this.displayKeyInfo(privateKey);

    return privateKey;
  }

  /**
   * Load existing key
   */
  private static async loadKey(): Promise<PrivateKey> {
    const data = await readFile(this.KEY_FILE, 'utf-8');
    const keyStore: KeyStore = JSON.parse(data);
    const privateKey = PrivateKey.fromWif(keyStore.wif);

    this.displayKeyInfo(privateKey);

    return privateKey;
  }

  /**
   * Display key information
   */
  private static displayKeyInfo(privateKey: PrivateKey): void {
    const publicKey = privateKey.toPublicKey();
    const address = publicKey.toAddress();

    console.log('\n╔════════════════════════════════════════╗');
    console.log('║          Key Information               ║');
    console.log('╚════════════════════════════════════════╝');
    console.log(`Address: ${address}`);
    console.log(`Public Key: ${publicKey.toDER('hex').slice(0, 20)}...`);
    console.log('═══════════════════════════════════════════\n');
  }

  /**
   * Get funding instructions
   */
  static displayFundingInstructions(address: string): void {
    console.log('\n Funding Instructions');
    console.log('═══════════════════════');
    console.log('To broadcast transactions, you need to fund this address:');
    console.log(`\n  ${address}\n`);
    console.log('Options to get BSV:');
    console.log('1. Use a faucet (testnet): https://faucet.bitcoincloud.net/');
    console.log('2. Transfer from an exchange (mainnet)');
    console.log('3. Use HandCash or other BSV wallet');
    console.log('\nAmount needed: ~0.001 BSV (~$0.05)');
    console.log('═══════════════════════\n');
  }
}
```

### Step 2: Test Key Manager

Create `test-keys.ts` in the root:

```typescript
import { KeyManager } from './src/keys';

async function main() {
  const privateKey = await KeyManager.getOrCreateKey();
  const address = privateKey.toPublicKey().toAddress();

  KeyManager.displayFundingInstructions(address);

  console.log('\n Key manager working correctly!');
  console.log('  Remember to fund your address before continuing!\n');
}

main();
```

Run it:

```bash
bun test-keys.ts
```

**Important:** Fund the displayed address with a small amount of BSV before continuing!

---

## Part 3: Fetch UTXOs (20 minutes)

### Step 1: Create UTXO Fetcher

Create `src/utxos.ts`:

```typescript
import { Transaction } from '@bsv/sdk';

export interface UTXO {
  sourceTransaction: Transaction;
  sourceOutputIndex: number;
  satoshis: number;
}

export class UTXOManager {
  /**
   * Fetch UTXOs from WhatsOnChain
   */
  static async fetchUTXOs(address: string): Promise<UTXO[]> {
    const url = `https://api.whatsonchain.com/v1/bsv/main/address/${address}/unspent`;

    try {
      console.log(' Fetching UTXOs...');

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error('Invalid API response');
      }

      const utxos: UTXO[] = await Promise.all(data.map(async (item: any) => {
        const txResponse = await fetch(
          `https://api.whatsonchain.com/v1/bsv/main/tx/${item.tx_hash}/hex`
        );
        if (!txResponse.ok) {
          throw new Error(`Could not load source transaction ${item.tx_hash}`);
        }

        return {
          sourceTransaction: Transaction.fromHex(await txResponse.text()),
          sourceOutputIndex: item.tx_pos,
          satoshis: item.value
        };
      }));

      console.log(` Found ${utxos.length} UTXOs`);

      return utxos;
    } catch (error) {
      console.error(' Failed to fetch UTXOs:', error);
      throw error;
    }
  }

  /**
   * Display UTXO summary
   */
  static displayUTXOs(utxos: UTXO[]): void {
    if (utxos.length === 0) {
      console.log('\n  No UTXOs found. Please fund your address first!\n');
      return;
    }

    const totalSatoshis = utxos.reduce((sum, utxo) => sum + utxo.satoshis, 0);

    console.log('\n Available UTXOs');
    console.log('═════════════════');

    for (const utxo of utxos) {
      console.log(
        `  ${utxo.sourceTransaction.id('hex').slice(0, 16)}...` +
        `:${utxo.sourceOutputIndex}  ${utxo.satoshis} sats`
      );
    }

    console.log('─────────────────');
    console.log(`Total: ${totalSatoshis} satoshis (${(totalSatoshis / 100000000).toFixed(8)} BSV)`);
    console.log('═════════════════\n');
  }

  /**
   * Select UTXOs for a transaction
   */
  static selectUTXOs(
    utxos: UTXO[],
    targetAmount: number,
    feeAmount: number = 250
  ): UTXO[] {
    const needed = targetAmount + feeAmount;
    const selected: UTXO[] = [];
    let total = 0;

    // Sort by value (largest first) for efficiency
    const sorted = [...utxos].sort((a, b) => b.satoshis - a.satoshis);

    for (const utxo of sorted) {
      selected.push(utxo);
      total += utxo.satoshis;

      if (total >= needed) {
        break;
      }
    }

    if (total < needed) {
      throw new Error(
        `Insufficient funds: need ${needed} sats, have ${total} sats`
      );
    }

    return selected;
  }
}
```

### Step 2: Test UTXO Fetcher

Create `test-utxos.ts`:

```typescript
import { KeyManager } from './src/keys';
import { UTXOManager } from './src/utxos';

async function main() {
  const privateKey = await KeyManager.getOrCreateKey();
  const address = privateKey.toPublicKey().toAddress();

  const utxos = await UTXOManager.fetchUTXOs(address);
  UTXOManager.displayUTXOs(utxos);

  if (utxos.length === 0) {
    KeyManager.displayFundingInstructions(address);
  } else {
    console.log(' UTXOs fetched successfully!\n');
  }
}

main();
```

Run it:

```bash
bun test-utxos.ts
```

---

## Part 4: Create "Hello BSV" Transaction (30 minutes)

### Step 1: Create Transaction Builder

Create `src/transaction.ts`:

```typescript
import {
  OP,
  P2PKH,
  PrivateKey,
  SatoshisPerKilobyte,
  Script,
  Transaction,
  Utils
} from '@bsv/sdk';
import type { UTXO } from './utxos';

export class TransactionBuilder {
  /**
   * Create a transaction with embedded data (OP_RETURN)
   */
  static async createDataTransaction(
    privateKey: PrivateKey,
    utxos: UTXO[],
    message: string,
    changeAddress: string
  ): Promise<Transaction> {
    console.log('\n Building transaction...');

    const tx = new Transaction();
    // Add inputs
    for (const utxo of utxos) {
      tx.addInput({
        sourceTransaction: utxo.sourceTransaction,
        sourceOutputIndex: utxo.sourceOutputIndex,
        unlockingScriptTemplate: new P2PKH().unlock(privateKey),
        sequence: 0xffffffff
      });

      console.log(`   Added input: ${utxo.satoshis} sats`);
    }

    // Create OP_RETURN output with message
    const dataScript = new Script();
    dataScript.writeOpCode(OP.OP_FALSE); // OP_0
    dataScript.writeOpCode(OP.OP_RETURN);
    dataScript.writeBin(Utils.toArray(message, 'utf8'));

    tx.addOutput({
      satoshis: 0,
      lockingScript: dataScript
    });

    console.log(`   Added OP_RETURN: "${message}"`);

    const changeLockingScript = new P2PKH().lock(changeAddress);

    tx.addOutput({
      lockingScript: changeLockingScript,
      change: true
    });

    // Calculate change at 50 satoshis per kilobyte, then sign.
    await tx.fee(new SatoshisPerKilobyte(50));
    console.log('  Signing transaction...');
    await tx.sign();
    console.log(`   Fee: ${tx.getFee()} sats`);

    console.log(' Transaction built and signed!\n');

    return tx;
  }

  /**
   * Display transaction summary
   */
  static displayTransaction(tx: Transaction): void {
    console.log('\n Transaction Summary');
    console.log('═════════════════════');
    console.log(`Transaction ID: ${tx.id('hex')}`);
    console.log(`Size: ${tx.toHex().length / 2} bytes`);
    console.log(`Inputs: ${tx.inputs.length}`);
    console.log(`Outputs: ${tx.outputs.length}`);
    console.log('═════════════════════\n');
  }
}
```

### Step 2: Test Transaction Builder

Create `test-transaction.ts`:

```typescript
import { KeyManager } from './src/keys';
import { UTXOManager } from './src/utxos';
import { TransactionBuilder } from './src/transaction';

async function main() {
  const privateKey = await KeyManager.getOrCreateKey();
  const address = privateKey.toPublicKey().toAddress();

  const utxos = await UTXOManager.fetchUTXOs(address);

  if (utxos.length === 0) {
    console.log(' No UTXOs available. Fund your address first!');
    return;
  }

  UTXOManager.displayUTXOs(utxos);

  // Select UTXOs (just need enough for fee)
  const selectedUTXOs = UTXOManager.selectUTXOs(utxos, 0, 25);

  // Create transaction
  const message = 'Hello BSV! This is my first transaction.';
  const tx = await TransactionBuilder.createDataTransaction(
    privateKey,
    selectedUTXOs,
    message,
    address
  );

  TransactionBuilder.displayTransaction(tx);

  console.log(' Transaction created (not broadcast yet)\n');
  console.log('Transaction Hex:');
  console.log(tx.toHex());
}

main();
```

Run it:

```bash
bun test-transaction.ts
```

---

## Part 5: Broadcast to Blockchain (15 minutes)

### Step 1: Create Broadcaster

Create `src/broadcast.ts`:

```typescript
import type { Transaction } from '@bsv/sdk';

export class Broadcaster {
  /**
   * Broadcast transaction to WhatsOnChain
   */
  static async broadcast(tx: Transaction): Promise<string> {
    const url = 'https://api.whatsonchain.com/v1/bsv/main/tx/raw';
    const txHex = tx.toHex();

    console.log('\n Broadcasting transaction...');

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ txhex: txHex })
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Broadcast failed: ${error}`);
      }

      const txid = await response.text();

      console.log(' Transaction broadcast successfully!');
      console.log(`Transaction ID: ${txid.replace(/"/g, '')}`);

      return txid.replace(/"/g, '');
    } catch (error) {
      console.error(' Broadcast failed:', error);
      throw error;
    }
  }

  /**
   * Display success message with links
   */
  static displaySuccess(txid: string): void {
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║      SUCCESS!                      ║');
    console.log('╚════════════════════════════════════════╝\n');

    console.log('Your "Hello BSV" message is on the blockchain!');
    console.log('\nView your transaction:');
    console.log(`https://whatsonchain.com/tx/${txid}\n`);

    console.log('What you did:');
    console.log('  - Generated cryptographic keys');
    console.log('  - Built a Bitcoin transaction');
    console.log('  - Embedded data on the blockchain');
    console.log('  - Broadcast to the BSV network\n');
  }
}
```

---

## Part 6: Complete Application (20 minutes)

### Create the Main Application

Edit `src/index.ts`:

```typescript
import { KeyManager } from './keys';
import { UTXOManager } from './utxos';
import { TransactionBuilder } from './transaction';
import { Broadcaster } from './broadcast';

async function main() {
  console.clear();
  console.log('╔════════════════════════════════════════╗');
  console.log('║   Hello BSV Workshop                   ║');
  console.log('║   Your First Transaction               ║');
  console.log('╚════════════════════════════════════════╝\n');

  try {
    // Step 1: Get or create keys
    console.log('Step 1: Key Management');
    console.log('─────────────────────');
    const privateKey = await KeyManager.getOrCreateKey();
    const address = privateKey.toPublicKey().toAddress();

    // Step 2: Fetch UTXOs
    console.log('\nStep 2: Fetch UTXOs');
    console.log('─────────────────────');
    const utxos = await UTXOManager.fetchUTXOs(address);

    if (utxos.length === 0) {
      KeyManager.displayFundingInstructions(address);
      console.log(' Cannot continue without funding. Exiting.\n');
      return;
    }

    UTXOManager.displayUTXOs(utxos);

    // Step 3: Build transaction
    console.log('Step 3: Build Transaction');
    console.log('─────────────────────');

    const message = process.argv[2] || 'Hello BSV! Greetings from 1Sat University.';
    console.log(`Message: "${message}"\n`);

    const selectedUTXOs = UTXOManager.selectUTXOs(utxos, 0, 12500);
    const tx = await TransactionBuilder.createDataTransaction(
      privateKey,
      selectedUTXOs,
      message,
      address
    );

    TransactionBuilder.displayTransaction(tx);

    // Step 4: Broadcast
    console.log('Step 4: Broadcast Transaction');
    console.log('─────────────────────');

    const txid = await Broadcaster.broadcast(tx);

    Broadcaster.displaySuccess(txid);
  } catch (error) {
    console.error('\n Error:', error);
    console.error('\nPlease check:');
    console.error('  • Your address is funded');
    console.error('  • You have internet connection');
    console.error('  • API endpoints are accessible\n');
  }
}

main();
```

### Update package.json

Add scripts:

```json
{
  "name": "hello-bsv-workshop",
  "version": "1.0.0",
  "scripts": {
    "start": "bun src/index.ts",
    "hello": "bun src/index.ts",
    "custom": "bun src/index.ts"
  },
  "dependencies": {
    "@bsv/sdk": "^1.0.0"
  }
}
```

### Run Your Complete Application

```bash
# Default message
bun start

# Custom message
bun start "My custom message to the blockchain!"
```

---

## Part 7: Verify Your Transaction (10 minutes)

### Check on WhatsOnChain

1. Copy the transaction ID from the output
2. Visit: `https://whatsonchain.com/tx/YOUR_TXID`
3. Look for the OP_RETURN output
4. You should see your message in the transaction!

### Create Verification Script

Create `verify.ts`:

```typescript
async function verifyTransaction(txid: string) {
  const url = `https://api.whatsonchain.com/v1/bsv/main/tx/${txid}`;

  const response = await fetch(url);
  const data = await response.json();

  console.log('\n Transaction Details');
  console.log('═══════════════════');
  console.log(`TxID: ${data.txid}`);
  console.log(`Confirmations: ${data.confirmations || 'Unconfirmed'}`);
  console.log(`Block: ${data.blockheight || 'Pending'}`);

  // Find OP_RETURN output
  for (const output of data.vout) {
    const asm = output.scriptPubKey.asm;

    if (asm.startsWith('0 OP_RETURN')) {
      const hex = asm.split(' ')[2];
      const message = Buffer.from(hex, 'hex').toString('utf-8');

      console.log('\n Your Message:');
      console.log(`"${message}"`);
    }
  }

  console.log('═══════════════════\n');
}

// Usage: bun verify.ts <txid>
const txid = process.argv[2];

if (!txid) {
  console.log('Usage: bun verify.ts <txid>');
} else {
  verifyTransaction(txid);
}
```

Run it:

```bash
bun verify.ts YOUR_TRANSACTION_ID
```

---

## Challenge Tasks

### Challenge 1: Multiple Messages

Modify the application to send multiple messages in a single transaction:

```typescript
const messages = [
  'Hello BSV!',
  'This is message 2',
  'This is message 3'
];

for (const msg of messages) {
  const dataScript = new Script();
  dataScript.writeOpCode(OP.OP_FALSE);
  dataScript.writeOpCode(OP.OP_RETURN);
  dataScript.writeBin(Utils.toArray(msg, 'utf8'));

  tx.addOutput({
    satoshis: 0,
    lockingScript: dataScript
  });
}
```

### Challenge 2: JSON Data

Store structured JSON data on the blockchain:

```typescript
const data = {
  app: '1Sat University',
  workshop: 'Hello BSV',
  timestamp: new Date().toISOString(),
  student: 'Your Name'
};

const dataScript = new Script();
dataScript.writeOpCode(OP.OP_FALSE);
dataScript.writeOpCode(OP.OP_RETURN);
dataScript.writeBin(Utils.toArray(JSON.stringify(data), 'utf8'));
```

### Challenge 3: File Upload

Upload a small image or file to the blockchain:

```typescript
import { readFile } from 'fs/promises';

const fileData = await readFile('image.png');
const dataScript = new Script();
dataScript.writeOpCode(OP.OP_FALSE);
dataScript.writeOpCode(OP.OP_RETURN);
dataScript.writeBin([...fileData]);
```

---

## Workshop Completion Checklist

- [ ] Project set up with Bun and @bsv/sdk
- [ ] Key manager created and working
- [ ] Address funded with small amount of BSV
- [ ] UTXOs fetched successfully
- [ ] Transaction built with OP_RETURN data
- [ ] Transaction broadcast to mainnet
- [ ] Transaction verified on WhatsOnChain
- [ ] Message visible in blockchain explorer
- [ ] Completed at least one challenge task

---

## Troubleshooting

### No UTXOs Found

**Problem:** `fetchUTXOs()` returns empty array.

**Solution:**
1. Verify your address on WhatsOnChain
2. Confirm BSV was sent and confirmed
3. Wait for 1 confirmation (usually 10 minutes)

### Broadcast Failed

**Problem:** `broadcast()` returns error.

**Solution:**
1. Check transaction is properly signed
2. Verify sufficient funds for fee
3. Check API endpoint is accessible
4. Try broadcasting manually on WhatsOnChain

### Transaction Size Too Large

**Problem:** Message too large for single transaction.

**Solution:**
- Keep messages under 100 KB
- Use multiple transactions for larger data
- Consider using IPFS/Arweave for large files

---

## Summary

You've completed the "Hello BSV" workshop. You now know how to:

- Set up a BSV development project
- Manage cryptographic keys securely
- Fetch and manage UTXOs
- Build transactions with embedded data
- Broadcast transactions to the blockchain
- Verify transactions on blockchain explorers

This is the foundation for all BSV development.

---

## What's Next?

- Complete the Module 2 Assessment
- Move on to Module 3: Key Management
- Explore more complex transaction types
- Build your own BSV application
