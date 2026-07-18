# Lesson 3.3: Collections and Metadata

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

The parent is a normal one-satoshi inscription with MAP metadata. `mintCollection` emits these fields; nested MAP values are JSON strings on-chain:

```json
{
  "app": "cool-punks",
  "type": "ord",
  "name": "Cool Punks",
  "subType": "collection",
  "subTypeData": "{\"description\":\"10,000 unique punks on BSV\",\"quantity\":10000,\"rarityLabels\":[],\"traits\":{}}"
}
```

### Collection Item Inscription

Each item carries a binary parent reference and MAP metadata whose `subTypeData.collectionId` points to the parent's origin outpoint:

```json
{
  "app": "cool-punks",
  "type": "ord",
  "name": "Cool Punk #1",
  "subType": "collectionItem",
  "subTypeData": "{\"collectionId\":\"abc123def456..._0\",\"mintNumber\":1,\"rank\":234,\"rarityLabel\":\"rare\",\"traits\":[{\"name\":\"Background\",\"value\":\"Blue\"}]}"
}
```

## Bitcoin Schema Standards

### MAP (Magic Attribute Protocol)

MAP is used to attach structured metadata to Bitcoin transactions:

The collection actions build MAP internally. Collection parents use `type=ord`, `subType=collection`, and JSON-stringified `subTypeData`. Items use `subType=collectionItem` with their parent origin in `subTypeData.collectionId`.

### ORDFS References

ORDFS serves on-chain content by inscription outpoint. An item can also use an existing ORDFS reference as its directory default entry:

```typescript
// Reference another ordinal's content
const itemInput = {
  name: 'Cool Punk #1',
  collectionId: 'abc123def456..._0',
  ref: 'def456abc123..._0'
}
```

The action encodes this as `ord-fs/json` content and still adds the implemented collection parent and MAP metadata.

### SIGMA Protocol

The collection actions apply SIGMA authorship using the current BAP identity. Do not replace this with a generic message signature; SIGMA binds authorship to transaction inputs and the target output.

Both `mintCollection` and `mintCollectionItem` create a small wallet-owned anchor input and publish the final SIGMA-signed inscription. They therefore require the wallet-native path and reject an external funding provider.

They also require a published BAP identity because SIGMA resolves the wallet's current BAP signing key. Run `1sat identity create` before the collection examples if this wallet has no identity yet.

## Creating Collection Parent

### Step 1: Design Collection Metadata

```typescript
const collectionInput = {
  base64Content: collectionIcon.toString('base64'),
  contentType: 'image/png',
  name: 'Pixel Pandas',
  description: '5,000 unique pixel art pandas living on BSV',
  quantity: 5000,
  app: 'pixel-pandas',
  traits: {
    Background: {
      values: ['Blue', 'Green', 'Purple'],
      occurancePercentages: ['50', '35', '15']
    }
  },
  rarityLabels: [{ common: '0.50' }, { rare: '0.10' }]
}
```

### Step 2: Create Parent Inscription

```typescript
import {
  createContext,
  mintCollection,
  mintCollectionItem
} from '@1sat/actions'

const ctx = createContext(wallet, { chain: 'main' })
const collection = await mintCollection.execute(ctx, collectionInput)

if (collection.error) throw new Error(collection.error)
console.log('Collection parent:', collection.collectionId)
```

## Creating Collection Items

### Step 3: Define Item Metadata Structure

```typescript
interface CollectionItemDraft {
  name: string
  collectionId: string
  mintNumber: number
  rarityLabel?: string
  traits: Array<{
    name: string
    value: string
    rarityLabel?: string
    occurancePercentrage?: string
  }>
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
): CollectionItemDraft {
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
    collectionId,
    mintNumber: itemNumber,
    name: `Pixel Panda #${itemNumber}`,
    rarityLabel: rarityScore >= 20 ? 'rare' : 'common',
    traits: Object.entries(selectedTraits).map(([name, value]) => ({
      name,
      value
    }))
  };
}
```

### Step 5: Create Item with Image and Metadata

```typescript
async function createCollectionItem(
  collectionId: string,
  itemNumber: number,
  imageData: Buffer
) {
  const draft = generateRandomItem(collectionId, itemNumber)
  const result = await mintCollectionItem.execute(ctx, {
    ...draft,
    base64Content: imageData.toString('base64'),
    contentType: 'image/png',
    app: 'pixel-pandas'
  })

  if (result.error) throw new Error(result.error)
  return `${result.txid}_0`
}
```

## Combined Image + Metadata Approach

A collection item is already a single inscription containing the artwork, a binary parent field, and a MAP suffix. The action builds the exact on-chain shape; callers pass structured values instead of manually flattening MAP.

```typescript
const item = await mintCollectionItem.execute(ctx, {
  base64Content: pandaPng.toString('base64'),
  contentType: 'image/png',
  name: 'Pixel Panda #1',
  collectionId: collection.collectionId!,
  mintNumber: 1,
  rank: 234,
  rarityLabel: 'rare',
  traits: [
    { name: 'Background', value: 'Blue' },
    { name: 'Eyes', value: 'Laser', rarityLabel: 'rare' }
  ],
  app: 'pixel-pandas'
})

if (item.error) throw new Error(item.error)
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

`mintCollection` and `mintCollectionItem` apply SIGMA with the wallet's current BAP identity. A detached `PrivateKey.sign()` value is not a SIGMA signature and must not be presented as one. Consumers should parse and verify the SIGMA script suffix against the transaction and referenced input.

### Collection Verification

Verify both relationships encoded by the current action: the inscription parent field contains the collection outpoint in 36-byte form, and MAP has `subType=collectionItem` with the same value in `subTypeData.collectionId`. Then verify SIGMA authorship separately. Checking invented `p` or `op` JSON fields does not validate an implemented 1Sat collection.

## Hands-On Exercises

### Exercise 1: Design Your Collection

Create an input for the implemented collection action:

```typescript
// TODO: Define your collection
const myCollection = {
  base64Content: collectionIcon.toString('base64'),
  contentType: 'image/png',
  name: '',
  description: '',
  quantity: 10,
  traits: {},
  rarityLabels: [],
  app: 'my-app'
}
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

3. **What can an ORDFS reference provide to a collection item?**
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
2. **MAP collection metadata and the binary parent field** provide structure and discoverability
3. **Rarity is calculated based on trait frequency** across the collection
4. **Provenance is established through signatures** and verifiable on-chain data
5. **MAP protocol allows embedding metadata** directly in inscription transactions
6. **ORDFS references enable composition from existing on-chain content**
7. **Proper metadata structure** is essential for marketplace integration

## What's Next?

In the next lesson, we'll explore how to trade and transfer ordinals, including marketplace integration, listing creation, and purchase mechanics.

[→ Continue to Lesson 3.4: Trading and Transfers](./lesson-04-trading-transfers.md)

---

## Additional Resources

- [1Sat Ordinals Collection Spec](https://docs.1satordinals.com/collections)
- [MAP Protocol Documentation](https://bitcoinschema.org/map)
- [B:// Protocol Spec](https://b.map.sv/)
- [SIGMA Protocol Guide](https://sigmaidentity.com/docs)
- [NFT Metadata Standards](https://docs.opensea.io/docs/metadata-standards)

---

**Tip:** Start with a small test collection (10-20 items) to validate your metadata structure and trait system before minting a full collection.
