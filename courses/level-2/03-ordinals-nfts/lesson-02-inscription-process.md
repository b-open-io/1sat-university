# Lesson 3.2: The Inscription Process

## Learning Objectives

- The technical process of creating inscriptions
- Using the wallet-native `inscribe` action and `1sat ordinals mint`
- How to structure inscription transactions properly
- Handling different content types and sizes
- UTXO management for ordinals

## Inscription Mechanics

Creating an ordinal inscription involves embedding data directly into a Bitcoin transaction output in a way that makes it trackable and transferable. The current path is `@1sat/actions`, which delegates funding and signing to a BRC-100 wallet. The `1sat` CLI exposes the same workflow for shell use.

## Understanding Inscription Structure

### The Ordinal Transaction Output

An ordinal inscription is created by constructing a special Bitcoin script that contains:

1. **Envelope markers** (`OP_0`, `OP_IF`, `OP_ENDIF`)
2. **Content type declaration** (MIME type)
3. **The actual content bytes** (the action decodes its base64 request field)
4. **Optional script suffixes**, such as MAP or SIGMA

```javascript
// Basic inscription structure
const inscriptionOutput = {
  satoshis: 1,
  script: {
    OP_0: true,
    OP_IF: true,
    ord: true,
    contentType: 'image/png',
    content: '<image-bytes>',
    OP_ENDIF: true
  }
};
```

### Why This Structure?

The `OP_0 ... OP_IF ... OP_ENDIF` pattern creates a script envelope that:
- Is valid Bitcoin script
- Doesn't execute the data section
- Can be parsed by ordinal indexers
- Allows the 1 satoshi to be tracked and transferred

## Current Wallet-Native Path

### Installation and CLI

```bash
bun add @1sat/actions
bun add -g @1sat/cli

1sat init
1sat ordinals mint --file ./art.svg --type image/svg+xml
1sat ordinals list
```

The CLI detects common MIME types when `--type` is omitted. It also keeps payment selection, change, signing, and broadcasting inside the configured wallet.

### Application API

`inscribe.execute` takes base64 content plus a MIME type. `map` is optional MAP metadata, `destination` can select an address or counterparty, and `signWithBAP` requests SIGMA authorship.

```typescript
import { createContext, inscribe } from '@1sat/actions'

const ctx = createContext(wallet, { chain: 'main' })

const result = await inscribe.execute(ctx, {
  base64Content: Buffer.from('Hello, 1Sat Ordinals!').toString('base64'),
  contentType: 'text/plain',
  map: {
    app: 'ordinal-course',
    type: 'post',
    name: 'First inscription'
  }
})

if (result.error) throw new Error(result.error)
console.log('Origin outpoint:', `${result.txid}_0`)
```

To send directly to a P2PKH address, add `destination: { address: recipientAddress }`. Omit `destination` to derive a wallet-owned output.

### File Content

```typescript
import { readFile } from 'node:fs/promises'
import { createContext, inscribe } from '@1sat/actions'

const bytes = await readFile('./my-image.png')
const result = await inscribe.execute(createContext(wallet), {
  base64Content: bytes.toString('base64'),
  contentType: 'image/png',
  map: { app: 'ordinal-course', type: 'art', name: 'My image' }
})

if (result.error) throw new Error(result.error)
```

The action rejects content larger than the SDK's configured inscription limit. Optimize content before calling the action and let the wallet calculate the actual transaction fee.

## Legacy `js-1sat-ord` Migration Reference

The rest of this lesson documents the older standalone-key workflow for readers maintaining existing applications. New code should use the wallet-native action or CLI above. These examples require manual UTXO and private-key handling and are not the primary course path.

### Installation

```bash
bun add js-1sat-ord @bsv/sdk
```

### Basic Imports

```typescript
import {
  createOrdinals,
  fetchPayUtxos,
  oneSatBroadcaster,
  type CreateOrdinalsConfig,
  type Utxo
} from 'js-1sat-ord';

import { PrivateKey } from '@bsv/sdk';
```

### Key Types

```typescript
// UTXO structure (must use base64 script)
interface Utxo {
  satoshis: number;
  txid: string;
  vout: number;
  script: string;  // base64 encoded locking script
}

// Inscription definition
interface Inscription {
  dataB64: string;        // base64 encoded content
  contentType: string;    // MIME type
}

// Destination for ordinal
interface Destination {
  address: string;
  inscription: Inscription;
}
```

## Legacy: Creating an Inscription

### Step 1: Prepare Your Keys and Address

```typescript
import { PrivateKey } from '@bsv/sdk';

// Payment key (for transaction fees)
const paymentWif = 'YOUR_PAYMENT_WIF_HERE';
const paymentPk = PrivateKey.fromWif(paymentWif);
const paymentAddress = paymentPk.toAddress().toString();

// Ordinal key (for receiving the inscription)
const ordinalWif = 'YOUR_ORDINAL_WIF_HERE';
const ordinalPk = PrivateKey.fromWif(ordinalWif);
const ordinalAddress = ordinalPk.toAddress().toString();
```

**Important**: Always use separate keys for payments and ordinals. This prevents accidental spending of your ordinals.

### Step 2: Fetch Payment UTXOs

```typescript
import { fetchPayUtxos } from 'js-1sat-ord';

// Fetch UTXOs for the payment address
const payUtxos = await fetchPayUtxos(paymentAddress);

if (payUtxos.length === 0) {
  throw new Error('No UTXOs available for payment');
}

console.log(`Found ${payUtxos.length} payment UTXOs`);
console.log(`Total balance: ${payUtxos.reduce((sum, u) => sum + u.satoshis, 0)} satoshis`);
```

**Note**: The fetchPayUtxos function returns UTXOs with scripts already base64 encoded, which is required by js-1sat-ord.

### Step 3: Prepare Inscription Content

```typescript
// Text inscription
const textContent = "Hello, 1Sat Ordinals!";
const textInscription = {
  dataB64: Buffer.from(textContent).toString('base64'),
  contentType: 'text/plain'
};

// Image inscription
import { readFileSync } from 'fs';

const imageData = readFileSync('./my-image.png');
const imageInscription = {
  dataB64: imageData.toString('base64'),
  contentType: 'image/png'
};

// HTML inscription
const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100vh;
      margin: 0;
      font-family: Arial, sans-serif;
    }
    .card {
      background: white;
      padding: 2rem;
      border-radius: 10px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.3);
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>Interactive Ordinal</h1>
    <p>This HTML lives on the blockchain!</p>
    <button onclick="alert('Hello from BSV!')">Click Me</button>
  </div>
</body>
</html>
`;

const htmlInscription = {
  dataB64: Buffer.from(htmlContent).toString('base64'),
  contentType: 'text/html'
};
```

### Step 4: Create the Inscription

```typescript
import { createOrdinals, oneSatBroadcaster } from 'js-1sat-ord';

// Configure the inscription creation
const config: CreateOrdinalsConfig = {
  utxos: [payUtxos[0]],  // Use first UTXO for payment
  destinations: [{
    address: ordinalAddress,
    inscription: textInscription
  }],
  paymentPk,
  satsPerKb: 50  // Fee rate (optional, defaults vary)
};

// Create the ordinal transaction
const { tx, spentOutpoints, payChange } = await createOrdinals(config);

console.log('Transaction created');
console.log('Estimated size:', tx.toHex().length / 2, 'bytes');
const changeSatoshis = payChange?.satoshis ?? 0;
console.log('Fee:', payUtxos[0].satoshis - changeSatoshis - 1, 'satoshis');

// Broadcast the transaction
const broadcastResult = await tx.broadcast(oneSatBroadcaster());

if (broadcastResult.status === 'success') {
  console.log('Ordinal created!');
  console.log('TXID:', broadcastResult.txid);
  console.log('Ordinal ID:', `${broadcastResult.txid}_0`);
  console.log('View at: https://1satordinals.com/inscription/${broadcastResult.txid}_0');
} else {
  console.error('Broadcast failed:', broadcastResult.message);
}
```

## Legacy: Creating Multiple Inscriptions in One Transaction

You can create multiple ordinals in a single transaction for efficiency:

```typescript
const config: CreateOrdinalsConfig = {
  utxos: payUtxos,  // May need multiple UTXOs for larger batches
  destinations: [
    {
      address: ordinalAddress,
      inscription: {
        dataB64: Buffer.from('Ordinal #1').toString('base64'),
        contentType: 'text/plain'
      }
    },
    {
      address: ordinalAddress,
      inscription: {
        dataB64: Buffer.from('Ordinal #2').toString('base64'),
        contentType: 'text/plain'
      }
    },
    {
      address: ordinalAddress,
      inscription: {
        dataB64: Buffer.from('Ordinal #3').toString('base64'),
        contentType: 'text/plain'
      }
    }
  ],
  paymentPk
};

const { tx } = await createOrdinals(config);
const result = await tx.broadcast(oneSatBroadcaster());

// Each destination creates a new output, numbered sequentially
// Ordinal IDs: txid_0, txid_1, txid_2
```

## Advanced Inscription Techniques

### Large File Handling

For files larger than a few MB, consider chunking or optimization:

```typescript
import { readFileSync } from 'fs';
import sharp from 'sharp'; // Image processing library

// Optimize image before inscription
async function createOptimizedImageInscription(imagePath: string) {
  // Read and optimize image
  const optimizedImage = await sharp(imagePath)
    .resize(1024, 1024, { fit: 'inside' })  // Max 1024px
    .png({ quality: 80 })                     // Compress
    .toBuffer();

  const sizeKB = optimizedImage.length / 1024;
  console.log(`Optimized size: ${sizeKB.toFixed(2)} KB`);

  // Estimate cost
  const estimatedFee = Math.ceil(((optimizedImage.length + 150) / 1000) * 50);
  console.log(`Estimated fee: ${estimatedFee} satoshis`);

  // Create inscription
  const inscription = {
    dataB64: optimizedImage.toString('base64'),
    contentType: 'image/png'
  };

  const config: CreateOrdinalsConfig = {
    utxos: await fetchPayUtxos(paymentAddress),
    destinations: [{ address: ordinalAddress, inscription }],
    paymentPk
  };

  const { tx } = await createOrdinals(config);
  return await tx.broadcast(oneSatBroadcaster());
}
```

### JSON Metadata Inscriptions

Store structured data on-chain:

```typescript
const metadata = {
  name: 'Cool NFT #1',
  description: 'First in the collection',
  attributes: [
    { trait_type: 'Background', value: 'Blue' },
    { trait_type: 'Eyes', value: 'Laser' },
    { trait_type: 'Rarity', value: 'Rare' }
  ],
  collection: 'Cool Collection',
  creator: 'Alice',
  timestamp: Date.now()
};

const metadataInscription = {
  dataB64: Buffer.from(JSON.stringify(metadata, null, 2)).toString('base64'),
  contentType: 'application/json'
};
```

### SVG Inscriptions

Vector graphics are perfect for on-chain storage:

```typescript
const svgContent = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <defs>
    <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#667eea;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#764ba2;stop-opacity:1" />
    </linearGradient>
  </defs>
  <circle cx="100" cy="100" r="80" fill="url(#grad1)" />
  <text x="100" y="110" text-anchor="middle" fill="white" font-size="24" font-weight="bold">
    1SAT
  </text>
</svg>
`;

const svgInscription = {
  dataB64: Buffer.from(svgContent).toString('base64'),
  contentType: 'image/svg+xml'
};
```

## Cost Calculation and Optimization

### Estimating Inscription Costs

```typescript
function estimateInscriptionCost(
  contentSize: number,
  feeRate: number = 50  // satoshis per KB
): number {
  // Base transaction overhead
  const baseTxSize = 150;  // bytes

  // Script overhead for inscription
  const scriptOverhead = 50;  // bytes

  // Total size
  const totalSize = baseTxSize + scriptOverhead + contentSize;

  // Calculate fee
  const fee = Math.ceil((totalSize / 1000) * feeRate);

  // Add 1 satoshi for the ordinal output
  return fee + 1;
}

// Example usage
const imageSize = 50000;  // 50KB
const estimatedCost = estimateInscriptionCost(imageSize);
console.log(`Estimated cost: ${estimatedCost} satoshis (${estimatedCost / 100000000} BSV)`);
```

### Batching for Efficiency

Batching multiple inscriptions in one transaction saves on overhead:

```typescript
async function batchCreateInscriptions(
  texts: string[],
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  const destinations = texts.map(text => ({
    address: ordinalAddress,
    inscription: {
      dataB64: Buffer.from(text).toString('base64'),
      contentType: 'text/plain'
    }
  }));

  const config: CreateOrdinalsConfig = {
    utxos: await fetchPayUtxos(paymentPk.toAddress().toString()),
    destinations,
    paymentPk
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  return {
    txid: result.txid,
    ordinalIds: destinations.map((_, idx) => `${result.txid}_${idx}`)
  };
}

// Create 10 inscriptions in one transaction
const texts = Array.from({ length: 10 }, (_, i) => `Ordinal #${i + 1}`);
const result = await batchCreateInscriptions(texts, ordinalAddress, paymentPk);
console.log('Created ordinals:', result.ordinalIds);
```

## Error Handling and Validation

### Comprehensive Error Handling

```typescript
async function safeCreateInscription(
  content: string,
  contentType: string,
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  try {
    // Validate content size
    const contentSize = Buffer.from(content).length;
    if (contentSize > 10000000) {  // 10MB limit
      throw new Error(`Content too large: ${contentSize} bytes`);
    }

    // Fetch UTXOs
    const paymentAddress = paymentPk.toAddress().toString();
    const payUtxos = await fetchPayUtxos(paymentAddress);

    if (payUtxos.length === 0) {
      throw new Error('No payment UTXOs available');
    }

    // Calculate required balance
    const estimatedCost = estimateInscriptionCost(contentSize);
    const totalBalance = payUtxos.reduce((sum, u) => sum + u.satoshis, 0);

    if (totalBalance < estimatedCost) {
      throw new Error(
        `Insufficient balance: have ${totalBalance}, need ${estimatedCost}`
      );
    }

    // Create inscription
    const inscription = {
      dataB64: Buffer.from(content).toString('base64'),
      contentType
    };

    const config: CreateOrdinalsConfig = {
      utxos: payUtxos,
      destinations: [{ address: ordinalAddress, inscription }],
      paymentPk
    };

    const { tx } = await createOrdinals(config);
    const result = await tx.broadcast(oneSatBroadcaster());

    if (result.status !== 'success') {
      throw new Error(`Broadcast failed: ${result.message}`);
    }

    return {
      success: true,
      txid: result.txid,
      ordinalId: `${result.txid}_0`
    };

  } catch (error) {
    console.error('Inscription creation failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}
```

## Verifying Inscriptions

### Check Transaction Status

```typescript
async function verifyInscription(txid: string): Promise<boolean> {
  try {
    // Check with WhatsOnChain
    const response = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/tx/${txid}`
    );

    if (!response.ok) {
      console.log('Transaction not yet confirmed');
      return false;
    }

    const txData = await response.json();
    console.log('Transaction confirmed in block:', txData.blockheight);
    console.log('Confirmations:', txData.confirmations);

    return true;
  } catch (error) {
    console.error('Verification failed:', error);
    return false;
  }
}

// Wait for confirmation
async function waitForConfirmation(txid: string, maxWait: number = 60000) {
  const startTime = Date.now();

  while (Date.now() - startTime < maxWait) {
    if (await verifyInscription(txid)) {
      return true;
    }

    console.log('Waiting for confirmation...');
    await new Promise(resolve => setTimeout(resolve, 5000));  // Check every 5s
  }

  throw new Error('Transaction not confirmed within timeout');
}
```

## Hands-On Exercises

### Exercise 1: Create a Text Inscription

Create a simple text inscription with your name and timestamp:

```typescript
const myInscription = {
  dataB64: Buffer.from(`
Created by: [Your Name]
Date: ${new Date().toISOString()}
Message: My first 1Sat Ordinal!
  `.trim()).toString('base64'),
  contentType: 'text/plain'
};

// TODO: Complete the inscription creation
```

### Exercise 2: Create an HTML Business Card

Create an interactive HTML business card as an ordinal:

```html
<!DOCTYPE html>
<html>
<head>
  <style>
    /* TODO: Add your styling */
  </style>
</head>
<body>
  <div class="card">
    <h1>Your Name</h1>
    <p>Your Title</p>
    <!-- TODO: Add contact info and interactivity -->
  </div>
</body>
</html>
```

### Exercise 3: Batch Create a Series

Create a series of 5 numbered inscriptions in one transaction:

```typescript
// TODO: Create inscriptions numbered 1-5
// Each should include:
// - Number in series
// - Timestamp
// - Your creator signature
```

## Quiz Questions

1. **What is the purpose of the OP_FALSE...OP_IF...OP_ENDIF structure in ordinal inscriptions?**
   - a) To execute the inscription data
   - b) To mark data as valid but non-executing
   - c) To compress the data
   - d) To encrypt the content

2. **Why should you use separate keys for payments and ordinals?**
   - a) It's faster
   - b) It's required by the protocol
   - c) To prevent accidentally spending ordinals
   - d) To save on fees

3. **What encoding does the current `inscribe` action accept for inscription content?**
   - a) Hexadecimal
   - b) Base64
   - c) UTF-8
   - d) Binary

4. **How many satoshis does a typical ordinal inscription output contain?**
   - a) 0
   - b) 1
   - c) 546
   - d) 1000

5. **What is the main advantage of batching multiple inscriptions?**
   - a) Faster confirmation
   - b) Reduced transaction overhead
   - c) Better security
   - d) Easier to track

## Key Takeaways

1. **Ordinal inscriptions use a specific Bitcoin script structure** that marks data as valid but non-executing
2. **`@1sat/actions` is the primary application API** and works through a BRC-100 wallet
3. **The `inscribe` request carries base64 content** plus its MIME type
4. **Wallet-native actions avoid exposing application-managed payment and ordinal private keys**
5. **Batching inscriptions** in single transactions reduces overhead and costs
6. **Proper error handling** prevents loss of funds and failed inscriptions
7. **Content optimization** reduces costs and improves efficiency

## What's Next?

In the next lesson, we'll explore how to create collections, implement proper metadata schemas, and build relationships between ordinals using parent-child references and collection structures.

[→ Continue to Lesson 3.3: Collections and Metadata](./lesson-03-collections-metadata.md)

---

## Additional Resources

- [`@1sat/actions`](https://www.npmjs.com/package/@1sat/actions)
- [`@1sat/cli`](https://www.npmjs.com/package/@1sat/cli)
- [`js-1sat-ord`](https://www.npmjs.com/package/js-1sat-ord) (legacy migration reference)
- [1Sat Ordinals Protocol Spec](https://docs.1satordinals.com/protocol-specification)
- [WhatsOnChain API](https://developers.whatsonchain.com/)
- [Content Type Reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Basics_of_HTTP/MIME_types)

---

**Tip:** Always test with small files first to understand costs and timing. Once comfortable, scale up to larger and more complex inscriptions.
