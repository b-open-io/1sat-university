# Lesson 10.3: NFT Standards (1Sat Ordinals + MAP)

## What are NFTs on Bitcoin?

Non-Fungible Tokens (NFTs) are unique digital assets where each token has
distinct properties and value. On 1Sat, an NFT is an ordinal inscription held
in a 1-satoshi UTXO. MAP metadata with `subType: "collection"` and
`subType: "collectionItem"` links collection parents and items. BSV21 is a
separate fungible token protocol.

## Learning Objectives

After this lesson, you will:
- Understand the ordinal inscription and MAP collection model
- Create NFT collections with metadata
- Mint individual NFTs with images and attributes
- Manage collection metadata and provenance
- Implement royalties and ownership tracking
- Build NFT galleries and explorers

## Ordinal Collection Structure

### Collection Deployment

An NFT may stand alone. To group NFTs, create a collection parent inscription
and link each item to its origin outpoint with MAP metadata:

```bash
1sat action mintCollection '{
  "base64Content":"<base64-encoded-collection-art>",
  "contentType":"image/png",
  "name":"BSV Punks",
  "description":"10,000 unique punks on Bitcoin SV",
  "quantity":10000,
  "traits":{},
  "rarityLabels":[]
}'
```

### NFT Minting Structure

After creating a collection, the action returns its origin outpoint as
`collectionId`. Mint an ordinal item that references it:

```bash
1sat action mintCollectionItem '{
  "base64Content":"<base64-encoded-item-art>",
  "contentType":"image/png",
  "name":"BSV Punk #1234",
  "collectionId":"<collection-txid>_0",
  "mintNumber":1234,
  "traits":[{"name":"Eyes","value":"Laser"}]
}'
```

## Creating NFT Collections

### Simple Collection

```typescript
import { createOrdinals, oneSatBroadcaster } from 'js-1sat-ord'
import { PrivateKey } from '@bsv/sdk'
import { fetchPayUtxos } from 'js-1sat-ord'

const createNFTCollection = async (
  name: string,
  symbol: string,
  description: string,
  paymentPk: PrivateKey
) => {
  const paymentAddress = paymentPk.toAddress().toString()
  const utxos = await fetchPayUtxos(paymentAddress)

  const collectionData = {
    app: "1sat-university",
    type: "ord",
    name,
    subType: "collection",
    subTypeData: {
      description,
      quantity: 10000,
      rarityLabels: [],
      traits: {}
    }
  }

  const { tx } = await createOrdinals({
    utxos: [utxos[0]],
    destinations: [{
      address: paymentAddress,
      inscription: {
        dataB64: Buffer.from(
          JSON.stringify(collectionData)
        ).toString('base64'),
        contentType: 'application/json'
      }
    }],
    metaData: collectionData,
    paymentPk
  })

  const result = await tx.broadcast(oneSatBroadcaster())
  const collectionId = `${result.txid}_0`

  console.log(`Collection "${name}" created:`, collectionId)

  return {
    collectionId,
    txid: result.txid
  }
}

// Usage
const collection = await createNFTCollection(
  "Digital Art Series",
  "DART",
  "A collection of generative digital art",
  privateKey
)
```

### Collection with Banner/Icon

```typescript
import { readFileSync } from 'fs'

const createCollectionWithMedia = async (
  metadata: {
    name: string
    symbol: string
    description: string
    bannerPath?: string
    iconPath?: string
  },
  paymentPk: PrivateKey
) => {
  const paymentAddress = paymentPk.toAddress().toString()
  const utxos = await fetchPayUtxos(paymentAddress)

  let bannerOutpoint: string | undefined
  let iconOutpoint: string | undefined

  // Upload banner if provided
  if (metadata.bannerPath) {
    const bannerData = readFileSync(metadata.bannerPath)

    const { tx: bannerTx } = await createOrdinals({
      utxos: [utxos[0]],
      destinations: [{
        address: paymentAddress,
        inscription: {
          dataB64: bannerData.toString('base64'),
          contentType: 'image/png'
        }
      }],
      paymentPk
    })

    const bannerResult = await bannerTx.broadcast(oneSatBroadcaster())
    bannerOutpoint = `${bannerResult.txid}_0`

    // Wait for confirmation
    await new Promise(resolve => setTimeout(resolve, 5000))
  }

  // Upload icon if provided
  if (metadata.iconPath) {
    const iconData = readFileSync(metadata.iconPath)
    const freshUtxos = await fetchPayUtxos(paymentAddress)

    const { tx: iconTx } = await createOrdinals({
      utxos: [freshUtxos[0]],
      destinations: [{
        address: paymentAddress,
        inscription: {
          dataB64: iconData.toString('base64'),
          contentType: 'image/png'
        }
      }],
      paymentPk
    })

    const iconResult = await iconTx.broadcast(oneSatBroadcaster())
    iconOutpoint = `${iconResult.txid}_0`

    await new Promise(resolve => setTimeout(resolve, 5000))
  }

  // Create collection with media references
  const collectionData = {
    app: "1sat-university",
    type: "ord",
    name: metadata.name,
    subType: "collection",
    subTypeData: {
      description: metadata.description,
      quantity: 10000,
      rarityLabels: [],
      traits: {}
    },
    previewUrl: iconOutpoint ? `https://ordfs.network/${iconOutpoint}` : undefined
  }

  const freshUtxos2 = await fetchPayUtxos(paymentAddress)

  const { tx } = await createOrdinals({
    utxos: [freshUtxos2[0]],
    destinations: [{
      address: paymentAddress,
      inscription: {
        dataB64: Buffer.from(
          JSON.stringify(collectionData)
        ).toString('base64'),
        contentType: 'application/json'
      }
    }],
    metaData: collectionData,
    paymentPk
  })

  const result = await tx.broadcast(oneSatBroadcaster())

  return {
    collectionId: `${result.txid}_0`,
    txid: result.txid,
    bannerOutpoint,
    iconOutpoint
  }
}
```

## Minting NFTs

### Single NFT with Image

```typescript
const mintNFT = async (
  collectionId: string,
  nftData: {
    name: string
    description: string
    imagePath: string
    attributes: Array<{ trait_type: string; value: string | number }>
  },
  paymentPk: PrivateKey,
  destinationAddress: string
) => {
  const paymentAddress = paymentPk.toAddress().toString()

  // 1. Upload image
  const imageData = readFileSync(nftData.imagePath)
  const utxos = await fetchPayUtxos(paymentAddress)

  const { tx: imageTx } = await createOrdinals({
    utxos: [utxos[0]],
    destinations: [{
      address: destinationAddress,
      inscription: {
        dataB64: imageData.toString('base64'),
        contentType: 'image/png'
      }
    }],
    paymentPk
  })

  const imageResult = await imageTx.broadcast(oneSatBroadcaster())
  const imageOutpoint = `${imageResult.txid}_0`

  console.log('Image inscribed:', imageOutpoint)

  // Wait for confirmation
  await new Promise(resolve => setTimeout(resolve, 5000))

  // 2. Create NFT metadata referencing image
  const nftMetadata = {
    app: "1sat-university",
    type: "ord",
    name: nftData.name,
    subType: "collectionItem",
    subTypeData: {
      collectionId,
      traits: nftData.attributes.map((attribute) => ({
        name: attribute.trait_type,
        value: String(attribute.value)
      })),
      attachments: [{
        name: "image",
        description: nftData.description,
        "content-type": "image/png",
        url: `https://ordfs.network/${imageOutpoint}`
      }]
    }
  }

  const freshUtxos = await fetchPayUtxos(paymentAddress)

  const { tx: metadataTx } = await createOrdinals({
    utxos: [freshUtxos[0]],
    destinations: [{
      address: destinationAddress,
      inscription: {
        dataB64: Buffer.from(
          JSON.stringify(nftMetadata)
        ).toString('base64'),
        contentType: 'application/json'
      }
    }],
    metaData: nftMetadata,
    paymentPk
  })

  const metadataResult = await metadataTx.broadcast(oneSatBroadcaster())
  const nftId = `${metadataResult.txid}_0`

  console.log('NFT minted:', nftId)

  return {
    nftId,
    imageOutpoint,
    metadataOutpoint: nftId
  }
}

// Usage
const nft = await mintNFT(
  collectionId,
  {
    name: "BSV Punk #1",
    description: "The first BSV Punk",
    imagePath: "./nft-images/punk-1.png",
    attributes: [
      { trait_type: "Background", value: "Blue" },
      { trait_type: "Skin", value: "Alien" },
      { trait_type: "Rarity", value: 95 }
    ]
  },
  privateKey,
  nftAddress
)
```

### Batch Minting

```typescript
interface NFTMetadata {
  name: string
  description: string
  imagePath: string
  attributes: Array<{ trait_type: string; value: string | number }>
}

const batchMintNFTs = async (
  collectionId: string,
  nfts: NFTMetadata[],
  paymentPk: PrivateKey,
  destinationAddress: string
) => {
  const results = []

  for (let i = 0; i < nfts.length; i++) {
    const nft = nfts[i]

    console.log(`\nMinting ${i + 1}/${nfts.length}: ${nft.name}`)

    try {
      const result = await mintNFT(
        collectionId,
        nft,
        paymentPk,
        destinationAddress
      )

      results.push({
        success: true,
        ...result
      })

      // Rate limiting - wait between mints
      if (i < nfts.length - 1) {
        console.log('Waiting 10 seconds before next mint...')
        await new Promise(resolve => setTimeout(resolve, 10000))
      }
    } catch (error) {
      console.error(`Failed to mint ${nft.name}:`, error)
      results.push({
        success: false,
        name: nft.name,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  const successful = results.filter(r => r.success).length
  console.log(`\nBatch complete: ${successful}/${nfts.length} successful`)

  return results
}

// Usage
const collectionNFTs: NFTMetadata[] = [
  {
    name: "Punk #1",
    description: "First punk",
    imagePath: "./images/punk-1.png",
    attributes: [{ trait_type: "Rarity", value: 95 }]
  },
  {
    name: "Punk #2",
    description: "Second punk",
    imagePath: "./images/punk-2.png",
    attributes: [{ trait_type: "Rarity", value: 88 }]
  }
  // ... more NFTs
]

const batchResults = await batchMintNFTs(
  collectionId,
  collectionNFTs,
  privateKey,
  nftAddress
)
```

## Metadata Standards

### OpenSea/Standard Format

Applications may also inscribe JSON display metadata. This does not replace the
MAP `collectionItem` record used by 1Sat indexers:

```typescript
interface NFTMetadata {
  // Application-level collection reference; mirror it in MAP subTypeData.
  collectionId: string

  // Standard NFT metadata
  name: string
  description: string
  image: string  // Outpoint or URL
  external_url?: string

  // Attributes array (OpenSea standard)
  attributes: Array<{
    trait_type: string
    value: string | number
    display_type?: "number" | "boost_percentage" | "boost_number" | "date"
    max_value?: number
  }>

  // Additional media
  animation_url?: string  // For videos, audio, 3D models
  youtube_url?: string

  // Optional application fields
  creator?: string  // Creator address
  royalty_percentage?: number
  edition?: number  // Edition number (e.g., 1 of 100)
  total_editions?: number
}
```

### Example: Gaming NFT

```typescript
const gamingNFT: NFTMetadata = {
  collectionId: "collection_id_here",
  name: "Legendary Sword of Power",
  description: "A mythical sword with +50 attack damage",
  image: "image_outpoint_here",
  attributes: [
    {
      trait_type: "Type",
      value: "Weapon"
    },
    {
      trait_type: "Attack",
      value: 50,
      display_type: "number"
    },
    {
      trait_type: "Defense",
      value: 10,
      display_type: "number"
    },
    {
      trait_type: "Durability",
      value: 85,
      display_type: "boost_percentage",
      max_value: 100
    },
    {
      trait_type: "Level Required",
      value: 25,
      display_type: "number"
    },
    {
      trait_type: "Rarity",
      value: "Legendary"
    }
  ],
  creator: "1GameDevAddress...",
  edition: 1,
  total_editions: 10
}
```

### Example: Generative Art NFT

```typescript
const generativeArtNFT: NFTMetadata = {
  collectionId: collectionId,
  name: "Genesis #4729",
  description: "Algorithmically generated unique artwork",
  image: imageOutpoint,
  external_url: "https://art-collection.example.com/4729",
  attributes: [
    { trait_type: "Color Palette", value: "Cyberpunk" },
    { trait_type: "Complexity", value: 87, display_type: "number" },
    { trait_type: "Pattern", value: "Fractal" },
    { trait_type: "Symmetry", value: "Radial" },
    { trait_type: "Elements", value: 42, display_type: "number" }
  ],
  creator: "1ArtistAddress...",
  royalty_percentage: 10
}
```

## Collection Management

### Querying Collection NFTs

```typescript
import { fetchNftUtxos } from 'js-1sat-ord'

const getCollectionNFTs = async (
  collectionId: string,
  ownerAddress?: string
) => {
  // Get all NFTs in collection
  const nfts = await fetchNftUtxos(
    ownerAddress || '',  // Empty string for all owners
    collectionId
  )

  console.log(`Collection has ${nfts.length} NFTs`)

  // Parse metadata for each NFT
  const nftDetails = await Promise.all(
    nfts.map(async (nft) => {
      const outpoint = `${nft.txid}_${nft.vout}`

      // Fetch NFT metadata from 1Sat API
      const metadata = await fetch(
        `https://ordinals.gorillapool.io/api/inscriptions/${outpoint}`
      ).then(r => r.json())

      return {
        outpoint,
        owner: ownerAddress,
        metadata
      }
    })
  )

  return nftDetails
}

// Get all NFTs in collection
const allNFTs = await getCollectionNFTs(collectionId)

// Get NFTs owned by specific address
const myNFTs = await getCollectionNFTs(collectionId, myAddress)
```

### Collection Statistics

```typescript
interface CollectionStats {
  totalSupply: number
  uniqueOwners: number
  floorPrice: number
  totalVolume: number
  averagePrice: number
}

const getCollectionStats = async (
  collectionId: string
): Promise<CollectionStats> => {
  // Fetch from 1Sat API
  const stats = await fetch(
    `https://ordinals.gorillapool.io/api/collections/${collectionId}/stats`
  ).then(r => r.json())

  return {
    totalSupply: stats.supply || 0,
    uniqueOwners: stats.holders || 0,
    floorPrice: stats.floor || 0,
    totalVolume: stats.volume || 0,
    averagePrice: stats.avgPrice || 0
  }
}

// Usage
const stats = await getCollectionStats(collectionId)
console.log('Collection Stats:', stats)
console.log(`Floor Price: ${stats.floorPrice} satoshis`)
console.log(`Total Volume: ${stats.totalVolume} satoshis`)
```

## Royalties and Provenance

### Implementing Royalties

Ordinal collection royalties are MAP metadata. A marketplace must choose to
honor them; the Bitcoin script does not automatically enforce a resale royalty:

```typescript
interface RoyaltyInfo {
  creator: string  // Creator's BSV address
  percentage: number  // Royalty percentage (0-100)
}

const collectionWithRoyalties = {
  app: "1sat-university",
  type: "ord",
  name: "Artist Collection",
  subType: "collection",
  subTypeData: {
    description: "Original artwork by Artist",
    quantity: 100,
    rarityLabels: [],
    traits: {}
  },
  royalties: [{
    type: "address",
    destination: "1ArtistBSVAddress...",
    percentage: "0.10"
  }]
}

// When selling on marketplace, royalties are automatically calculated
const calculateRoyalty = (salePrice: number, royaltyPercentage: number) => {
  return Math.floor(salePrice * (royaltyPercentage / 100))
}

// Example: $100 sale with 10% royalty
const salePrice = 10000000  // 0.1 BSV in satoshis
const royalty = calculateRoyalty(salePrice, 10)  // 1,000,000 satoshis
const sellerReceives = salePrice - royalty  // 9,000,000 satoshis
```

### Tracking Provenance

Every NFT has complete provenance on-chain:

```typescript
const getNFTProvenance = async (nftOutpoint: string) => {
  const [txid, vout] = nftOutpoint.split('_')

  // Track ownership through UTXO chain
  const history = []
  let currentTxid = txid
  let currentVout = parseInt(vout)

  while (currentTxid) {
    const tx = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/tx/hash/${currentTxid}`
    ).then(r => r.json())

    const output = tx.vout[currentVout]

    history.push({
      txid: currentTxid,
      timestamp: tx.time,
      owner: output.scriptPubKey.addresses?.[0] || 'Unknown',
      value: output.value
    })

    // Check if this output was spent
    const spentInfo = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/tx/${currentTxid}/out/${currentVout}/spent`
    ).then(r => r.json())

    if (spentInfo.spent) {
      currentTxid = spentInfo.txid
      currentVout = spentInfo.vin
    } else {
      break  // Current owner
    }
  }

  return history
}

// Usage
const provenance = await getNFTProvenance("abc123_0")
console.log('NFT Ownership History:')
provenance.forEach((entry, i) => {
  console.log(`${i + 1}. ${new Date(entry.timestamp * 1000).toLocaleDateString()}`)
  console.log(`   Owner: ${entry.owner}`)
  console.log(`   Value: ${entry.value} BSV`)
})
```

## Transferring NFTs

### Simple NFT Transfer

```typescript
import { sendOrdinals } from 'js-1sat-ord'

const transferNFT = async (
  nftOutpoint: string,
  recipientAddress: string,
  senderOrdPk: PrivateKey,
  paymentPk: PrivateKey
) => {
  const [txid, vout] = nftOutpoint.split('_')
  const paymentAddress = paymentPk.toAddress().toString()

  // Get payment UTXO
  const paymentUtxos = await fetchPayUtxos(paymentAddress)

  // Get the NFT UTXO
  const nftUtxo = {
    txid,
    vout: parseInt(vout),
    satoshis: 1,  // NFTs are always 1 satoshi
    script: '' // Will be fetched
  }

  // Transfer NFT
  const { tx } = await sendOrdinals({
    utxos: [paymentUtxos[0]],
    ordinals: [nftUtxo],
    recipients: [{
      address: recipientAddress,
      ordinals: [nftUtxo]
    }],
    paymentPk,
    ordPk: senderOrdPk
  })

  const result = await tx.broadcast(oneSatBroadcaster())
  console.log('NFT transferred:', result.txid)

  return result
}
```

## Building an NFT Gallery

### Gallery Component Structure

```typescript
interface NFTGalleryItem {
  id: string
  name: string
  description: string
  image: string  // ORDFS URL
  attributes: Array<{ trait_type: string; value: string | number }>
  collection: string
  owner: string
}

const displayNFTGallery = async (collectionId: string) => {
  // Fetch all NFTs in collection
  const nfts = await getCollectionNFTs(collectionId)

  const galleryItems: NFTGalleryItem[] = nfts.map(nft => ({
    id: nft.outpoint,
    name: nft.metadata.name,
    description: nft.metadata.description,
    image: `https://ordfs.network/${nft.metadata.image}`,
    attributes: nft.metadata.attributes || [],
    collection: collectionId,
    owner: nft.owner
  }))

  return galleryItems
}

// React component example
const NFTGallery = ({ collectionId }: { collectionId: string }) => {
  const [nfts, setNfts] = useState<NFTGalleryItem[]>([])

  useEffect(() => {
    displayNFTGallery(collectionId).then(setNfts)
  }, [collectionId])

  return (
    <div className="grid grid-cols-4 gap-4">
      {nfts.map(nft => (
        <div key={nft.id} className="border rounded-lg p-4">
          <img src={nft.image} alt={nft.name} className="w-full" />
          <h3 className="font-bold mt-2">{nft.name}</h3>
          <p className="text-sm text-gray-600">{nft.description}</p>
          <div className="mt-2">
            {nft.attributes.map((attr, i) => (
              <div key={i} className="text-xs">
                <span className="font-semibold">{attr.trait_type}:</span> {attr.value}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
```

## Hands-On Exercise

### Create Your Own NFT Collection

Build a complete NFT collection from scratch:

1. **Design Collection**
   - Choose theme (art, gaming, collectibles)
   - Create 5-10 unique images
   - Define attribute schema

2. **Deploy Collection**
   - Create collection with metadata
   - Upload banner and icon
   - Set royalty percentage

3. **Mint NFTs**
   - Upload each image as inscription
   - Create metadata for each NFT
   - Link to collection

4. **Build Gallery**
   - Display all NFTs in collection
   - Show attributes and metadata
   - Enable filtering/sorting

## Key Takeaways

1. **1Sat Ordinal NFTs are unique inscription UTXOs** with content and MAP metadata
2. **Collections group related NFTs** together
3. **Each NFT is a 1-satoshi UTXO** with inscribed data
4. **Royalties are marketplace-enforced** percentages
5. **Provenance is complete** through on-chain history
6. **ORDFS provides HTTP access** to inscribed media

## Check Your Understanding

1. What's the difference between collection deploy and NFT mint?
2. How are images stored for NFTs?
3. What is the standard metadata format for attributes?
4. How are royalties calculated and enforced?
5. Why is each NFT exactly 1 satoshi?

## What's Next?

The next lesson explores token transfer mechanics in depth, including splits, merges, and balance verification.

[→ Continue to Lesson 10.4: Token Transfers](./lesson-04-token-transfers.md)

---

## Additional Resources

- [`@1sat/actions`](https://www.npmjs.com/package/@1sat/actions) - Current collection actions
- [OpenSea Metadata Standards](https://docs.opensea.io/docs/metadata-standards) - Compatible format
- [ORDFS Documentation](https://ordfs.network/) - Media access protocol
- [1Sat Marketplace](https://1satordinals.com/) - Browse collections

---

**Tip**: Use ORDFS URLs (`https://ordfs.network/<outpoint>`) to display inscribed media in your applications. This is the standard way to access on-chain content.
