# Workshop 3A: Simple Ordinal Creator

## Workshop Objectives

Use the current `1sat` CLI to create and inspect different inscription types, then call the same wallet-native flow from TypeScript. The workshop will:

- Create text inscriptions
- Create image inscriptions
- Handle metadata properly
- Calculate and display creation costs
- Verify successful inscription
- Track ordinal ownership

**Duration:** 2 hours

## Prerequisites

- Completed Lessons 3.1-3.3
- Basic Node.js/TypeScript knowledge
- BSV wallet with some funds (testnet recommended)
- Understanding of transaction structure

## Tools Required

- **Bun**
- **`@1sat/cli`** for wallet and ordinal commands
- **`@1sat/actions`** for the application extension
- **Command line interface**
- **Text editor**

## Current Workshop Path

Install and initialize the wallet-backed CLI:

```bash
bun add -g @1sat/cli
1sat init
1sat wallet address
1sat wallet balance
```

After funding the displayed address, mint two small files and inspect the wallet outputs:

```bash
1sat ordinals mint --file ./samples/hello.txt
1sat ordinals mint --file ./samples/card.html --type text/html
1sat ordinals list --json
```

Save an outpoint from `ordinals list`, then exercise the ownership flows appropriate for your wallet:

```bash
1sat ordinals transfer --outpoint <txid.vout> --to <address>
1sat ordinals sell --outpoint <txid.vout> --price 1000
1sat ordinals cancel --outpoint <listing-txid.vout>
```

For an application integration, use a BRC-100 wallet with the action API:

```typescript
import { createContext, inscribe } from '@1sat/actions'

const ctx = createContext(wallet, { chain: 'main' })
const result = await inscribe.execute(ctx, {
  base64Content: Buffer.from('Workshop inscription').toString('base64'),
  contentType: 'text/plain',
  map: { app: 'ordinal-workshop', type: 'demo', name: 'Workshop item' }
})

if (result.error) throw new Error(result.error)
console.log(`${result.txid}_0`)
```

Completion evidence is the CLI JSON output, the origin outpoint, and successful retrieval from `https://ordfs.network/<txid>_0`.

## Legacy Low-Level Appendix (Non-Runnable)

The material below is retained only to explain the older standalone-key architecture. It is not the workshop implementation path and is intentionally non-runnable. Migrated applications should replace it with the CLI or action flow above.

## Part 1: Project Setup (15 minutes)

### 1.1 Initialize Project

```bash
# Create project directory
mkdir ordinal-creator
cd ordinal-creator

# Initialize with Bun (or npm)
bun init -y

# Install dependencies
bun add js-1sat-ord @bsv/sdk chalk inquirer
bun add -D @types/node typescript
```

### 1.2 Project Structure

```
ordinal-creator/
├── src/
│   ├── cli.ts          # Main CLI interface
│   ├── ordinal.ts      # Ordinal creation logic
│   ├── wallet.ts       # Wallet management
│   └── utils.ts        # Helper functions
├── examples/
│   ├── sample.txt      # Sample text file
│   └── sample.png      # Sample image
├── config.json         # Configuration
└── package.json
```

### 1.3 Configuration File

Create `config.json`:

```json
{
  "network": "testnet",
  "apiUrl": "https://api.whatsonchain.com/v1/bsv/test",
  "feeRate": 0.5,
  "wallet": {
    "wif": "YOUR_TESTNET_WIF_HERE"
  }
}
```

## Part 2: Wallet Management (20 minutes)

### 2.1 Create Wallet Module

Create `src/wallet.ts`:

```typescript
import { PrivateKey, Transaction, P2PKH } from '@bsv/sdk';
import { readFileSync } from 'fs';

interface Config {
  network: string;
  apiUrl: string;
  feeRate: number;
  wallet: {
    wif: string;
  };
}

export class Wallet {
  private privateKey: PrivateKey;
  private config: Config;

  constructor() {
    this.config = JSON.parse(readFileSync('config.json', 'utf8'));
    this.privateKey = PrivateKey.fromWif(this.config.wallet.wif);
  }

  getAddress(): string {
    return this.privateKey.toAddress().toString();
  }

  getPrivateKey(): PrivateKey {
    return this.privateKey;
  }

  async getBalance(): Promise<number> {
    const address = this.getAddress();
    const response = await fetch(`${this.config.apiUrl}/address/${address}/balance`);
    const data = await response.json();
    return data.confirmed + data.unconfirmed;
  }

  async getUtxos(): Promise<any[]> {
    const address = this.getAddress();
    const response = await fetch(`${this.config.apiUrl}/address/${address}/unspent`);
    return await response.json();
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const response = await fetch(`${this.config.apiUrl}/tx`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txhex: rawTx })
    });
    
    if (!response.ok) {
      throw new Error(`Broadcast failed: ${await response.text()}`);
    }
    
    return await response.text();
  }
}
```

### 2.2 Create Utils Module

Create `src/utils.ts`:

```typescript
import chalk from 'chalk';
import { readFileSync, existsSync } from 'fs';

export function log(message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') {
  const colors = {
    info: chalk.blue,
    success: chalk.green,
    error: chalk.red,
    warning: chalk.yellow
  };
  
  console.log(colors[type](`[${type.toUpperCase()}] ${message}`));
}

export function formatSatoshis(satoshis: number): string {
  return `${(satoshis / 100000000).toFixed(8)} BSV`;
}

export function loadFile(filepath: string): Buffer {
  if (!existsSync(filepath)) {
    throw new Error(`File not found: ${filepath}`);
  }
  return readFileSync(filepath);
}

export function getContentType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  const contentTypes: Record<string, string> = {
    'txt': 'text/plain',
    'html': 'text/html',
    'json': 'application/json',
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'gif': 'image/gif',
    'svg': 'image/svg+xml'
  };
  
  return contentTypes[ext || ''] || 'application/octet-stream';
}

export function calculateInscriptionCost(dataSize: number, feeRate: number = 0.5): number {
  // Estimate transaction size (simplified)
  const baseTxSize = 150; // Base transaction overhead
  const scriptSize = dataSize + 50; // Data + script overhead
  const totalSize = baseTxSize + scriptSize;
  
  return Math.ceil(totalSize * feeRate);
}
```

## Part 3: Ordinal Creation Logic (30 minutes)

### 3.1 Create Ordinal Module

Create `src/ordinal.ts`:

```typescript
import { Transaction, P2PKH, Script, OP } from '@bsv/sdk';
import { Wallet } from './wallet.js';
import { log, formatSatoshis, calculateInscriptionCost } from './utils.js';

export interface InscriptionData {
  contentType: string;
  content: Buffer;
  metadata?: Record<string, any>;
}

export class OrdinalCreator {
  private wallet: Wallet;

  constructor(wallet: Wallet) {
    this.wallet = wallet;
  }

  async createInscription(data: InscriptionData): Promise<string> {
    log('Creating ordinal inscription...', 'info');
    
    // Get UTXOs
    const utxos = await this.wallet.getUtxos();
    if (utxos.length === 0) {
      throw new Error('No UTXOs available');
    }

    // Calculate costs
    const inscriptionCost = calculateInscriptionCost(data.content.length);
    const totalCost = inscriptionCost + 1; // +1 satoshi for the ordinal
    
    log(`Estimated cost: ${formatSatoshis(totalCost)}`, 'info');

    // Build inscription script
    const inscriptionScript = this.buildInscriptionScript(data);
    
    // Create transaction
    const tx = new Transaction();
    
    // Add input (we'll use the first UTXO)
    const utxo = utxos[0];
    tx.addInput({
      sourceTransaction: utxo.tx_hash,
      sourceOutputIndex: utxo.tx_pos,
      unlockingScriptTemplate: new P2PKH().unlock(this.wallet.getPrivateKey())
    });

    // Add ordinal output (1 satoshi with inscription)
    tx.addOutput({
      lockingScript: inscriptionScript,
      satoshis: 1
    });

    // Add change output if needed
    const inputValue = utxo.value;
    const change = inputValue - totalCost;
    
    if (change > 0) {
      tx.addOutput({
        lockingScript: new P2PKH().lock(this.wallet.getAddress()),
        satoshis: change
      });
    }

    // Sign and broadcast
    await tx.sign();
    const rawTx = tx.toHex();
    
    log('Broadcasting transaction...', 'info');
    const txid = await this.wallet.broadcastTransaction(rawTx);
    
    log(`Ordinal created! TXID: ${txid}`, 'success');
    log(`Ordinal ID: ${txid}_0`, 'success');
    
    return txid;
  }

  private buildInscriptionScript(data: InscriptionData): Script {
    const script = new Script();
    
    // Start inscription
    script.writeOpCode(OP.OP_FALSE);
    script.writeOpCode(OP.OP_IF);
    
    // Protocol identifier
    script.writeBin(Buffer.from('ord'));
    
    // Content type
    script.writeBin(Buffer.from([1])); // Push 1 byte
    script.writeBin(Buffer.from(data.contentType));
    
    // Content
    script.writeBin(Buffer.from([0])); // Push 0 (start content)
    script.writeBin(data.content);
    
    // Metadata (optional)
    if (data.metadata) {
      script.writeBin(Buffer.from([5])); // Push 5 (metadata marker)
      script.writeBin(Buffer.from(JSON.stringify(data.metadata)));
    }
    
    // End inscription
    script.writeOpCode(OP.OP_ENDIF);
    
    return script;
  }

  async createTextInscription(text: string): Promise<string> {
    const data: InscriptionData = {
      contentType: 'text/plain',
      content: Buffer.from(text, 'utf8')
    };
    
    return this.createInscription(data);
  }

  async createImageInscription(imageBuffer: Buffer, contentType: string): Promise<string> {
    const data: InscriptionData = {
      contentType,
      content: imageBuffer
    };
    
    return this.createInscription(data);
  }

  async createCollectionItem(
    content: Buffer, 
    contentType: string, 
    collectionId: string,
    attributes: Record<string, any>
  ): Promise<string> {
    const metadata = {
      collection: collectionId,
      attributes,
      timestamp: Date.now()
    };

    const data: InscriptionData = {
      contentType,
      content,
      metadata
    };
    
    return this.createInscription(data);
  }
}
```

## Part 4: CLI Interface (30 minutes)

### 4.1 Create CLI Module

Create `src/cli.ts`:

```typescript
import inquirer from 'inquirer';
import { Wallet } from './wallet.js';
import { OrdinalCreator } from './ordinal.js';
import { log, formatSatoshis, loadFile, getContentType } from './utils.js';

export class CLI {
  private wallet: Wallet;
  private creator: OrdinalCreator;

  constructor() {
    this.wallet = new Wallet();
    this.creator = new OrdinalCreator(this.wallet);
  }

  async start() {
    console.clear();
    console.log(`
 1Sat Ordinal Creator CLI\n`);
    
    // Show wallet info
    await this.showWalletInfo();
    
    // Main menu
    await this.mainMenu();
  }

  private async showWalletInfo() {
    const address = this.wallet.getAddress();
    const balance = await this.wallet.getBalance();
    
    log(`Address: ${address}`, 'info');
    log(`Balance: ${formatSatoshis(balance)}`, 'info');
    console.log();
  }

  private async mainMenu() {
    const choices = [
      'Create Text Inscription',
      'Create Image Inscription', 
      'Create Collection Item',
      'Check Balance',
      'Exit'
    ];

    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'What would you like to do?',
        choices
      }
    ]);

    switch (action) {
      case 'Create Text Inscription':
        await this.createTextInscription();
        break;
      case 'Create Image Inscription':
        await this.createImageInscription();
        break;
      case 'Create Collection Item':
        await this.createCollectionItem();
        break;
      case 'Check Balance':
        await this.showWalletInfo();
        break;
      case 'Exit':
        log('Goodbye!', 'success');
        return;
    }

    // Return to main menu
    await this.mainMenu();
  }

  private async createTextInscription() {
    const { text } = await inquirer.prompt([
      {
        type: 'input',
        name: 'text',
        message: 'Enter text to inscribe:',
        validate: (input) => input.length > 0 || 'Text cannot be empty'
      }
    ]);

    try {
      const txid = await this.creator.createTextInscription(text);
      log(`View your ordinal at: https://1satordinals.com/inscription/${txid}_0`, 'success');
    } catch (error) {
      log(`Error: ${error.message}`, 'error');
    }
  }

  private async createImageInscription() {
    const { filepath } = await inquirer.prompt([
      {
        type: 'input',
        name: 'filepath',
        message: 'Enter path to image file:',
        validate: (input) => {
          try {
            loadFile(input);
            return true;
          } catch {
            return 'File not found or cannot be read';
          }
        }
      }
    ]);

    try {
      const imageBuffer = loadFile(filepath);
      const contentType = getContentType(filepath);
      
      log(`File size: ${imageBuffer.length} bytes`, 'info');
      log(`Content type: ${contentType}`, 'info');
      
      const { confirm } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'confirm',
          message: 'Proceed with inscription?'
        }
      ]);

      if (confirm) {
        const txid = await this.creator.createImageInscription(imageBuffer, contentType);
        log(`View your ordinal at: https://1satordinals.com/inscription/${txid}_0`, 'success');
      }
    } catch (error) {
      log(`Error: ${error.message}`, 'error');
    }
  }

  private async createCollectionItem() {
    const questions = [
      {
        type: 'input',
        name: 'filepath',
        message: 'Enter path to content file:'
      },
      {
        type: 'input',
        name: 'collectionId',
        message: 'Enter collection ID:'
      },
      {
        type: 'input',
        name: 'name',
        message: 'Enter item name:'
      },
      {
        type: 'input',
        name: 'description',
        message: 'Enter description:'
      }
    ];

    const answers = await inquirer.prompt(questions);

    try {
      const contentBuffer = loadFile(answers.filepath);
      const contentType = getContentType(answers.filepath);
      
      const attributes = {
        name: answers.name,
        description: answers.description
      };

      const txid = await this.creator.createCollectionItem(
        contentBuffer,
        contentType,
        answers.collectionId,
        attributes
      );
      
      log(`Collection item created! View at: https://1satordinals.com/inscription/${txid}_0`, 'success');
    } catch (error) {
      log(`Error: ${error.message}`, 'error');
    }
  }
}

// Start CLI if run directly
if (import.meta.main) {
  const cli = new CLI();
  cli.start().catch(console.error);
}
```

### 4.2 Update package.json

Add to your `package.json`:

```json
{
  "type": "module",
  "scripts": {
    "start": "bun run src/cli.ts",
    "build": "tsc"
  },
  "bin": {
    "ordinal-creator": "./src/cli.ts"
  }
}
```

## Part 5: Testing and Verification (25 minutes)

### 5.1 Create Sample Files

Create `examples/sample.txt`:
```
Hello from 1Sat University! 

This is my first ordinal inscription created during the workshop.

Timestamp: $(date)
```

Create `examples/sample.html`:
```html
<!DOCTYPE html>
<html>
<head>
    <style>
        body {
            background: linear-gradient(45deg, #667eea 0%, #764ba2 100%);
            color: white;
            font-family: Arial, sans-serif;
            text-align: center;
            padding: 50px;
        }
        .ordinal {
            border: 2px solid white;
            border-radius: 10px;
            padding: 20px;
            margin: 20px;
            animation: glow 2s ease-in-out infinite alternate;
        }
        @keyframes glow {
            from { box-shadow: 0 0 10px white; }
            to { box-shadow: 0 0 20px white, 0 0 30px white; }
        }
    </style>
</head>
<body>
    <div class="ordinal">
        <h1> 1Sat University</h1>
        <p>Interactive HTML Ordinal</p>
        <button onclick="alert('Hello from the blockchain!')">Click Me!</button>
    </div>
</body>
</html>
```

### 5.2 Test the Tool

```bash
# Run the CLI
bun run start

# Test each function:
# 1. Create text inscription
# 2. Create image inscription (use a small PNG)
# 3. Check balance
```

### 5.3 Verification Steps

1. **Check Transaction**: Use WhatsOnChain to verify the transaction
2. **View Ordinal**: Visit 1satordinals.com to see your inscription
3. **Verify Content**: Ensure the content displays correctly
4. **Check Metadata**: Verify any metadata is properly stored

## Part 6: Enhancements (Optional - 20 minutes)

### 6.1 Add Progress Tracking

```typescript
// Add to utils.ts
export function showProgress(message: string) {
  process.stdout.write(`${message}... `);
}

export function progressComplete() {
  console.log(chalk.green(''));
}
```

### 6.2 Add Cost Estimation

```typescript
// Add to CLI before creating inscriptions
async function confirmEstimatedCost(content: Uint8Array): Promise<boolean> {
  const estimatedCost = calculateInscriptionCost(content.length);
  log(`Estimated cost: ${formatSatoshis(estimatedCost)}`, 'warning');

  const { proceed } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'proceed',
      message: 'Proceed with this cost?'
    }
  ]);

  return proceed;
}
```

### 6.3 Add Batch Operations

```typescript
// Add batch creation for collections
async function createBatchInscriptions(files: string[], collectionId: string) {
  for (const file of files) {
    try {
      log(`Processing ${file}...`, 'info');
      // Create inscription logic
      await new Promise(resolve => setTimeout(resolve, 1000)); // Rate limiting
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      log(`Failed to process ${file}: ${message}`, 'error');
    }
  }
}
```

## Workshop Completion Checklist

- [ ] Set up project with proper dependencies
- [ ] Implement wallet management
- [ ] Create ordinal inscription logic
- [ ] Build interactive CLI interface
- [ ] Test text inscription creation
- [ ] Test image inscription creation
- [ ] Verify inscriptions on blockchain
- [ ] View ordinals on marketplace
- [ ] Understand cost calculation
- [ ] Successfully create at least 3 different ordinals

## Bonus Challenges

1. **Add HTML Validation**: Validate HTML content before inscription
2. **Implement Rarity Tracking**: Calculate and display rarity scores
3. **Add Collection Management**: Track and organize collections
4. **Create GUI Version**: Build a web interface for the tool
5. **Add Batch Processing**: Handle multiple files at once

## Deliverables

1. **Working CLI Tool**: Complete ordinal creator
2. **Created Ordinals**: At least 3 test inscriptions
3. **Documentation**: README explaining how to use your tool
4. **Test Report**: Document of what you created and learned

## What's Next

You now have a working ordinal creator. The next workshop builds on this to create an NFT collection generator that can:

- Generate art programmatically
- Create consistent metadata schemas
- Batch mint entire collections
- Handle trait distributions and rarity

---

You've built a tool that can create 1Sat Ordinals. This is the foundation for understanding how ordinal marketplaces, collection generators, and other BSV NFT tools work under the hood.
