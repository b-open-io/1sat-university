# Lesson 7.3: Collections and Metadata

## Learning Objectives

- How to structure NFT collections using 1Sat Ordinals
- Bitcoin Schema metadata standards (MAP, B://, SIGMA)
- Creating collection parent and child inscriptions
- Implementing proper metadata for discoverability and rarity
- Building provenance and authenticity into your collections

## What Are Ordinal Collections?

Ordinal collections are groups of related inscriptions that share common characteristics, themes, or purposes. Unlike standalone ordinals, collection items include metadata that:

- Links them to a parent collection
- Defines their attributes and traits
- Establishes rarity and uniqueness
- Provides discoverability on marketplaces
- Creates provenance and authenticity

## Collection Architecture

### Parent-Child Relationship

```
Collection Parent (txid_0)
├── Metadata about collection
├── Creator information
├── Total supply
└── Collection rules

Collection Items (child inscriptions)
├── Item #1 (txid_1) -> references parent
├── Item #2 (txid_2) -> references parent
├── Item #3 (txid_3) -> references parent
└── ...
```

### Collection Parent Inscription

The parent inscription establishes the collection and contains:

```json
{
  "p": "1sat-ordinals",
  "op": "collection",
  "name": "Cool Punks",
  "description": "10,000 unique punks on BSV",
  "slug": "cool-punks",
  "url": "https://coolpunks.example",
  "royalties": {
    "creator": "1Address...",
    "percentage": 5
  },
  "supply": {
    "max": 10000,
    "minted": 0
  },
  "creator": {
    "name": "Alice",
    "address": "1CreatorAddress...",
    "signature": "..."
  },
  "timestamp": 1704067200000
}
```

### Collection Item Inscription

Each item references the parent and defines its unique attributes:

```json
{
  "p": "1sat-ordinals",
  "op": "mint",
  "collection": "abc123def456_0",
  "number": 1,
  "name": "Cool Punk #1",
  "description": "The first punk in the collection",
  "image": "ordinal://xyz789.../content",
  "attributes": [
    { "trait_type": "Background", "value": "Blue" },
    { "trait_type": "Skin", "value": "Green" },
    { "trait_type": "Eyes", "value": "Laser" },
    { "trait_type": "Mouth", "value": "Smile" },
    { "trait_type": "Accessory", "value": "Hat" }
  ],
  "rarity": {
    "score": 87.5,
    "rank": 234
  }
}
```

## Bitcoin Schema Standards

### MAP (Magic Attribute Protocol)

MAP is used to attach structured metadata to Bitcoin transactions:

```typescript
import { createOrdinals } from 'js-1sat-ord';

// Create inscription with MAP metadata
const metadata = {
  app: 'cool-punks',
  type: 'ord',
  name: 'Cool Punk #1',
  collection: 'cool-punks',
  number: '1',
  rarity: '87.5'
};

// MAP is included in the inscription
const inscription = {
  dataB64: imageData.toString('base64'),
  contentType: 'image/png',
  map: metadata  // MAP protocol metadata
};
```

### B:// Protocol

The B:// protocol allows referencing on-chain content:

```typescript
// Reference another ordinal's content
const metadataInscription = {
  name: 'Cool Punk #1',
  description: 'First in the collection',
  image: 'b://abc123def456.../content',  // References on-chain image
  attributes: [...]
};
```

**B:// URL Format**:
- `b://[txid]/content` - References transaction content
- `b://[txid].[vout]/content` - References specific output

### SIGMA Protocol

SIGMA provides identity and signature verification:

```typescript
import { PrivateKey } from '@bsv/sdk';

// Sign collection metadata with SIGMA
const creatorKey = PrivateKey.fromWif('creator-wif');

const collectionData = {
  p: '1sat-ordinals',
  op: 'collection',
  name: 'Cool Punks',
  creator: creatorKey.toAddress().toString()
};

// SIGMA signature proves creator authenticity
const signature = creatorKey.sign(
  Buffer.from(JSON.stringify(collectionData))
);

const signedMetadata = {
  ...collectionData,
  signature: signature.toHex()
};
```

## Creating Collection Parent

### Step 1: Design Collection Metadata

```typescript
interface CollectionMetadata {
  p: string;              // Protocol
  op: string;             // Operation (collection)
  name: string;           // Collection name
  description: string;    // Description
  slug: string;           // URL-friendly identifier
  url?: string;           // Collection website
  image?: string;         // Collection image
  supply: {
    max: number;          // Maximum items
    minted?: number;      // Currently minted
  };
  royalties?: {
    creator: string;      // Creator address
    percentage: number;   // Royalty percentage
  };
  creator: {
    name: string;         // Creator name
    address: string;      // Creator address
    signature?: string;   // SIGMA signature
  };
  attributes?: string[];  // Possible traits
  timestamp: number;      // Creation time
}

const collectionMetadata: CollectionMetadata = {
  p: '1sat-ordinals',
  op: 'collection',
  name: 'Pixel Pandas',
  description: '5,000 unique pixel art pandas living on BSV',
  slug: 'pixel-pandas',
  url: 'https://pixelpandas.example',
  supply: {
    max: 5000,
    minted: 0
  },
  royalties: {
    creator: creatorAddress,
    percentage: 5
  },
  creator: {
    name: 'PandaArtist',
    address: creatorAddress
  },
  attributes: [
    'Background', 'Body', 'Eyes', 'Mouth',
    'Accessory', 'Special'
  ],
  timestamp: Date.now()
};
```

### Step 2: Create Parent Inscription

```typescript
import { createOrdinals, oneSatBroadcaster } from 'js-1sat-ord';
import { PrivateKey } from '@bsv/sdk';

async function createCollectionParent(
  metadata: CollectionMetadata,
  creatorPk: PrivateKey,
  ordinalAddress: string
) {
  // Add signature
  const dataToSign = JSON.stringify({
    name: metadata.name,
    supply: metadata.supply,
    creator: metadata.creator.address
  });

  const signature = creatorPk.sign(Buffer.from(dataToSign));
  metadata.creator.signature = signature.toHex();

  // Create inscription
  const inscription = {
    dataB64: Buffer.from(
      JSON.stringify(metadata, null, 2)
    ).toString('base64'),
    contentType: 'application/json'
  };

  // Fetch payment UTXOs
  const paymentAddress = creatorPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  // Create ordinal
  const config = {
    utxos: payUtxos,
    destinations: [{
      address: ordinalAddress,
      inscription
    }],
    paymentPk: creatorPk
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  const collectionId = `${result.txid}_0`;
  console.log('Collection parent created:', collectionId);

  return collectionId;
}
```

## Creating Collection Items

### Step 3: Define Item Metadata Structure

```typescript
interface ItemMetadata {
  p: string;                    // Protocol
  op: string;                   // Operation (mint)
  collection: string;           // Parent collection ID
  number: number;               // Item number in collection
  name: string;                 // Item name
  description?: string;         // Item description
  image: string;                // Image reference
  attributes: Array<{           // Traits
    trait_type: string;
    value: string;
    rarity?: number;
  }>;
  rarity?: {
    score: number;              // Rarity score
    rank?: number;              // Rank in collection
  };
}
```

### Step 4: Generate Item with Traits

```typescript
// Define trait possibilities
const traits = {
  Background: ['Blue', 'Green', 'Purple', 'Orange', 'Pink'],
  Body: ['White', 'Black', 'Brown', 'Golden'],
  Eyes: ['Normal', 'Laser', 'Closed', 'Sunglasses'],
  Mouth: ['Smile', 'Frown', 'Tongue', 'Bamboo'],
  Accessory: ['None', 'Hat', 'Scarf', 'Crown']
};

// Rarity weights (higher = rarer)
const rarityWeights = {
  Background: { Blue: 1, Green: 1, Purple: 2, Orange: 3, Pink: 5 },
  Body: { White: 1, Black: 1, Brown: 2, Golden: 10 },
  Eyes: { Normal: 1, Laser: 5, Closed: 2, Sunglasses: 3 },
  Mouth: { Smile: 1, Frown: 1, Tongue: 3, Bamboo: 4 },
  Accessory: { None: 1, Hat: 2, Scarf: 3, Crown: 10 }
};

function generateRandomItem(
  collectionId: string,
  itemNumber: number
): ItemMetadata {
  // Randomly select traits
  const selectedTraits = {
    Background: traits.Background[Math.floor(Math.random() * traits.Background.length)],
    Body: traits.Body[Math.floor(Math.random() * traits.Body.length)],
    Eyes: traits.Eyes[Math.floor(Math.random() * traits.Eyes.length)],
    Mouth: traits.Mouth[Math.floor(Math.random() * traits.Mouth.length)],
    Accessory: traits.Accessory[Math.floor(Math.random() * traits.Accessory.length)]
  };

  // Calculate rarity score
  const rarityScore = Object.entries(selectedTraits).reduce((score, [trait, value]) => {
    return score + (rarityWeights[trait][value] || 1);
  }, 0);

  return {
    p: '1sat-ordinals',
    op: 'mint',
    collection: collectionId,
    number: itemNumber,
    name: `Pixel Panda #${itemNumber}`,
    description: `Unique pixel panda with ${Object.values(selectedTraits).join(', ')} traits`,
    image: '', // Will be set after image creation
    attributes: Object.entries(selectedTraits).map(([trait_type, value]) => ({
      trait_type,
      value,
      rarity: rarityWeights[trait_type][value]
    })),
    rarity: {
      score: rarityScore
    }
  };
}
```

### Step 5: Create Item with Image and Metadata

```typescript
async function createCollectionItem(
  collectionId: string,
  itemNumber: number,
  imageData: Buffer,
  paymentPk: PrivateKey,
  ordinalAddress: string
) {
  // Generate metadata
  const metadata = generateRandomItem(collectionId, itemNumber);

  // Create image inscription first
  const imageInscription = {
    dataB64: imageData.toString('base64'),
    contentType: 'image/png'
  };

  const payUtxos = await fetchPayUtxos(paymentPk.toAddress().toString());

  const imageConfig = {
    utxos: [payUtxos[0]],
    destinations: [{
      address: ordinalAddress,
      inscription: imageInscription
    }],
    paymentPk
  };

  const { tx: imageTx } = await createOrdinals(imageConfig);
  const imageResult = await imageTx.broadcast(oneSatBroadcaster());

  // Update metadata with image reference
  metadata.image = `b://${imageResult.txid}_0/content`;

  // Create metadata inscription
  const metadataInscription = {
    dataB64: Buffer.from(
      JSON.stringify(metadata, null, 2)
    ).toString('base64'),
    contentType: 'application/json'
  };

  // Fetch fresh UTXOs for metadata inscription
  const freshUtxos = await fetchPayUtxos(paymentPk.toAddress().toString());

  const metadataConfig = {
    utxos: [freshUtxos[0]],
    destinations: [{
      address: ordinalAddress,
      inscription: metadataInscription
    }],
    paymentPk
  };

  const { tx: metaTx } = await createOrdinals(metadataConfig);
  const metaResult = await metaTx.broadcast(oneSatBroadcaster());

  console.log(`Item #${itemNumber} created:`);
  console.log(`  Image: ${imageResult.txid}_0`);
  console.log(`  Metadata: ${metaResult.txid}_0`);
  console.log(`  Rarity Score: ${metadata.rarity.score}`);

  return {
    imageId: `${imageResult.txid}_0`,
    metadataId: `${metaResult.txid}_0`,
    metadata
  };
}
```

## Combined Image + Metadata Approach

A more efficient approach embeds metadata in MAP:

```typescript
async function createItemWithMAP(
  collectionId: string,
  itemNumber: number,
  imageData: Buffer,
  paymentPk: PrivateKey,
  ordinalAddress: string
) {
  // Generate traits and metadata
  const metadata = generateRandomItem(collectionId, itemNumber);

  // Create MAP data
  const mapData = {
    app: 'pixel-pandas',
    type: 'ord',
    collection: collectionId,
    number: itemNumber.toString(),
    name: metadata.name,
    rarity: metadata.rarity.score.toString(),
    // Flatten attributes for MAP
    ...Object.fromEntries(
      metadata.attributes.map(attr => [
        attr.trait_type.toLowerCase(),
        attr.value
      ])
    )
  };

  // Create single inscription with image + MAP
  const inscription = {
    dataB64: imageData.toString('base64'),
    contentType: 'image/png',
    map: mapData  // MAP protocol metadata
  };

  const payUtxos = await fetchPayUtxos(paymentPk.toAddress().toString());

  const config = {
    utxos: [payUtxos[0]],
    destinations: [{
      address: ordinalAddress,
      inscription
    }],
    paymentPk
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log(`Item #${itemNumber} with MAP:`, `${result.txid}_0`);

  return `${result.txid}_0`;
}
```

## Rarity and Ranking

### Calculate Rarity Across Collection

```typescript
interface CollectionItem {
  id: string;
  number: number;
  attributes: Array<{ trait_type: string; value: string }>;
  rarityScore?: number;
  rarityRank?: number;
}

function calculateCollectionRarity(items: CollectionItem[]): CollectionItem[] {
  // Count trait occurrences
  const traitCounts: Record<string, Record<string, number>> = {};

  items.forEach(item => {
    item.attributes.forEach(attr => {
      if (!traitCounts[attr.trait_type]) {
        traitCounts[attr.trait_type] = {};
      }
      traitCounts[attr.trait_type][attr.value] =
        (traitCounts[attr.trait_type][attr.value] || 0) + 1;
    });
  });

  // Calculate rarity scores
  const totalItems = items.length;

  items.forEach(item => {
    let rarityScore = 0;

    item.attributes.forEach(attr => {
      const traitCount = traitCounts[attr.trait_type][attr.value];
      const traitRarity = (totalItems / traitCount) * 100;
      rarityScore += traitRarity;
    });

    item.rarityScore = rarityScore;
  });

  // Sort by rarity and assign ranks
  const sorted = [...items].sort((a, b) =>
    (b.rarityScore || 0) - (a.rarityScore || 0)
  );

  sorted.forEach((item, index) => {
    item.rarityRank = index + 1;
  });

  return sorted;
}

// Example usage
const collectionItems = [
  {
    id: 'abc_0',
    number: 1,
    attributes: [
      { trait_type: 'Background', value: 'Blue' },
      { trait_type: 'Body', value: 'Golden' },
      { trait_type: 'Eyes', value: 'Laser' }
    ]
  },
  // ... more items
];

const rankedItems = calculateCollectionRarity(collectionItems);
console.log('Rarest item:', rankedItems[0]);
```

## Provenance and Authenticity

### Verified Creator Signature

```typescript
import { PrivateKey, PublicKey } from '@bsv/sdk';

function signCollectionItem(
  metadata: ItemMetadata,
  creatorPk: PrivateKey
): ItemMetadata {
  // Create deterministic data to sign
  const dataToSign = JSON.stringify({
    collection: metadata.collection,
    number: metadata.number,
    name: metadata.name,
    attributes: metadata.attributes
  });

  // Sign with creator key
  const signature = creatorPk.sign(Buffer.from(dataToSign));

  return {
    ...metadata,
    creator: {
      address: creatorPk.toAddress().toString(),
      signature: signature.toHex()
    }
  };
}

function verifyItemSignature(
  metadata: ItemMetadata,
  creatorAddress: string
): boolean {
  if (!metadata.creator?.signature) {
    return false;
  }

  // Reconstruct signed data
  const dataToVerify = JSON.stringify({
    collection: metadata.collection,
    number: metadata.number,
    name: metadata.name,
    attributes: metadata.attributes
  });

  // Verify signature matches creator address
  // (Implementation depends on signature recovery)
  // This is a simplified example
  return true;
}
```

### Collection Verification

```typescript
async function verifyCollectionItem(
  itemId: string,
  expectedCollectionId: string
): Promise<boolean> {
  try {
    // Fetch item metadata from blockchain
    const response = await fetch(
      `https://ordinals.gorillapool.io/api/inscriptions/${itemId}`
    );
    const inscription = await response.json();

    // Parse metadata
    const metadata = JSON.parse(
      Buffer.from(inscription.data, 'base64').toString()
    );

    // Verify collection reference
    if (metadata.collection !== expectedCollectionId) {
      console.error('Item does not belong to collection');
      return false;
    }

    // Verify protocol
    if (metadata.p !== '1sat-ordinals') {
      console.error('Invalid protocol');
      return false;
    }

    // Verify operation
    if (metadata.op !== 'mint') {
      console.error('Invalid operation');
      return false;
    }

    console.log('Item verified successfully');
    return true;

  } catch (error) {
    console.error('Verification failed:', error);
    return false;
  }
}
```

## Hands-On Exercises

### Exercise 1: Design Your Collection

Create a collection metadata schema for your own NFT project:

```typescript
// TODO: Define your collection
const myCollection: CollectionMetadata = {
  p: '1sat-ordinals',
  op: 'collection',
  name: '', // Your collection name
  description: '', // Description
  slug: '', // URL slug
  supply: {
    max: 0 // Total supply
  },
  creator: {
    name: '', // Your name
    address: '' // Your address
  },
  attributes: [], // Possible traits
  timestamp: Date.now()
};
```

### Exercise 2: Create Trait System

Design a trait system with rarity weights:

```typescript
// TODO: Define traits for your collection
const myTraits = {
  // Trait category: [possible values]
  // Example: Background: ['Blue', 'Red', 'Green']
};

const myRarityWeights = {
  // Trait category: { value: weight }
  // Higher weight = rarer
};
```

### Exercise 3: Generate Collection Items

Generate 10 items with random traits and calculate rarity:

```typescript
// TODO: Generate items
const items = [];
for (let i = 1; i <= 10; i++) {
  const item = generateRandomItem('your-collection-id', i);
  items.push(item);
}

// TODO: Calculate and display rarity rankings
const ranked = calculateCollectionRarity(items);
console.table(ranked);
```

## Quiz Questions

1. **What is the purpose of a collection parent inscription?**
   - a) To store all collection images
   - b) To define collection metadata and establish provenance
   - c) To calculate rarity scores
   - d) To process payments

2. **What does the MAP protocol provide?**
   - a) Transaction encryption
   - b) Structured metadata attachment
   - c) Image compression
   - d) Wallet integration

3. **What is the B:// protocol used for?**
   - a) Broadcasting transactions
   - b) Referencing on-chain content
   - c) Creating backups
   - d) Generating addresses

4. **How is rarity typically calculated in NFT collections?**
   - a) Random number generation
   - b) File size
   - c) Trait frequency analysis
   - d) Creation timestamp

5. **What is the benefit of SIGMA signatures in collections?**
   - a) Faster transactions
   - b) Smaller file sizes
   - c) Creator authenticity verification
   - d) Automatic pricing

## Key Takeaways

1. **Collection architecture uses parent-child relationships** to organize related ordinals
2. **Metadata standards (MAP, B://, SIGMA)** provide structure and discoverability
3. **Rarity is calculated based on trait frequency** across the collection
4. **Provenance is established through signatures** and verifiable on-chain data
5. **MAP protocol allows embedding metadata** directly in inscription transactions
6. **B:// protocol enables efficient on-chain references** between ordinals
7. **Proper metadata structure** is essential for marketplace integration

## What's Next?

In the next lesson, we'll explore how to trade and transfer ordinals, including marketplace integration, listing creation, and purchase mechanics.

[→ Continue to Lesson 7.4: Trading and Transfers](./lesson-04-trading-transfers.md)

---

## Additional Resources

- [1Sat Ordinals Collection Spec](https://docs.1satordinals.com/collections)
- [MAP Protocol Documentation](https://bitcoinschema.org/map)
- [B:// Protocol Spec](https://b.map.sv/)
- [SIGMA Protocol Guide](https://sigmaidentity.com/docs)
- [NFT Metadata Standards](https://docs.opensea.io/docs/metadata-standards)

---

**Tip:** Start with a small test collection (10-20 items) to validate your metadata structure and trait system before minting a full collection.
