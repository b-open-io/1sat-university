# Lesson 3.4: Trading and Transfers

## Learning Objectives

- How ordinal ownership and transfers work
- Using wallet-native ordinal actions and the `1sat ordinals` CLI
- Creating and managing marketplace listings
- Implementing purchase mechanics for ordinal trading
- UTXO management for ordinal transactions
- Integrating with existing ordinal marketplaces

## Understanding Ordinal Ownership

### UTXO-Based Ownership

Unlike traditional NFTs that use smart contracts, ordinal ownership is based on Bitcoin's UTXO model:

```typescript
// Ordinal ownership is simply UTXO ownership
const ordinalOutput = {
  txid: "abc123...",
  vout: 0,           // Output index
  satoshis: 1,       // The ordinal satoshi
  script: "...",     // Locking script (address)
  // Owner = whoever can unlock this script
}
```

**Key Concepts**:
- **Owning an ordinal = controlling its UTXO**
- **Transferring = spending the UTXO to a new address**
- **No smart contracts needed** - pure Bitcoin transactions

### Tracking Ordinal UTXOs

```typescript
import {
  createContext,
  cancelListing,
  getOrdinals,
  listOrdinal,
  purchaseOrdinal,
  transferOrdinals,
  type WalletOutput
} from '@1sat/actions'

const ctx = createContext(wallet, { chain: 'main', services })
const owned = await getOrdinals.execute(ctx, { limit: 100 })

for (const output of owned.outputs) {
  console.log(output.outpoint, output.satoshis, output.tags)
}
```

`WalletOutput` values include the wallet's tags and custom signing instructions. Pass the object returned by `getOrdinals` into spend actions; do not reconstruct it from an indexer response.

### Fetching Specific Collection Items

```typescript
const collectionItems = owned.outputs.filter(output =>
  output.tags?.includes(`collectionId:${collectionId}`)
)
```

## Simple Ordinal Transfers

### Sending to Another Address

```typescript
async function sendOrdinal(
  ordinal: WalletOutput,
  recipientAddress: string,
  inputBEEF: number[]
) {
  const result = await transferOrdinals.execute(ctx, {
    transfers: [{ ordinal, address: recipientAddress }],
    inputBEEF
  })

  if (result.error) throw new Error(result.error)
  return result.txid
}
```

The CLI equivalent is:

```bash
1sat ordinals transfer --outpoint <txid.vout> --to <address>
```

### Sending Multiple Ordinals

```typescript
async function sendMultipleOrdinals(
  ordinals: WalletOutput[],
  recipientAddress: string,
  inputBEEF: number[]
) {
  const result = await transferOrdinals.execute(ctx, {
    transfers: ordinals.map(ordinal => ({ ordinal, address: recipientAddress })),
    inputBEEF
  })

  if (result.error) throw new Error(result.error)
  return result.txid
}
```

## Marketplace Listings

### Creating a Listing

A listing is a special transaction that offers an ordinal for sale at a specific price:

```typescript
async function createListing(
  ordinal: WalletOutput,
  priceInSatoshis: number,
  sellerPayAddress: string,
  inputBEEF: number[]
) {
  const result = await listOrdinal.execute(ctx, {
    ordinal,
    inputBEEF,
    price: priceInSatoshis,
    payAddress: sellerPayAddress
  })

  if (result.error) throw new Error(result.error)
  return result.txid
}
```

The CLI derives the seller payout address from its configured wallet:

```bash
1sat ordinals sell --outpoint <txid.vout> --price <satoshis>
```

### Listing Multiple Ordinals

```typescript
// listOrdinal accepts one WalletOutput. Refresh getOrdinals after each
// successful listing so the next action receives current BEEF and outputs.
for (const item of itemsToList) {
  const current = await getOrdinals.execute(ctx, {})
  const ordinal = current.outputs.find(output => output.outpoint === item.outpoint)
  if (!ordinal || !current.BEEF) throw new Error('Ordinal not found')

  await createListing(ordinal, item.price, sellerPayAddress, current.BEEF)
}
```

## Purchasing Ordinals

### Buying from a Listing

```typescript
async function purchaseListing(listingOutpoint: string) {
  const result = await purchaseOrdinal.execute(ctx, {
    outpoint: listingOutpoint
  })

  if (result.error) throw new Error(result.error)
  return result.txid
}
```

`purchaseOrdinal` requires `services` in the context. It fetches the listing BEEF, decodes the OrdLock payout, derives the buyer's ordinal address, and builds the seller payment. The CLI equivalent is `1sat ordinals buy --outpoint <txid.vout>`.

### Purchase with Price Verification

```typescript
async function safePurchase(
  listingOutpoint: string,
  listingPrice: number,
  maxPriceWillingToPay: number,
) {
  if (listingPrice > maxPriceWillingToPay) {
    throw new Error(
      `Listing price (${listingPrice}) exceeds max willing to pay (${maxPriceWillingToPay})`
    );
  }

  console.log(`Purchasing for ${listingPrice} satoshis`);

  // Re-fetch trusted orderbook data in your service before this action.
  // purchaseOrdinal independently decodes the on-chain OrdLock payout.
  return purchaseListing(listingOutpoint)
}
```

### Cancelling a Listing

Refresh the wallet output first, then pass the full listing object to `cancelListing`:

```typescript
const current = await getOrdinals.execute(ctx, {})
const listing = current.outputs.find(output => output.outpoint === listingOutpoint)

if (!listing) throw new Error('Listing not found in this wallet')
const cancelled = await cancelListing.execute(ctx, {
  listing,
  inputBEEF: current.BEEF
})

if (cancelled.error) throw new Error(cancelled.error)
```

```bash
1sat ordinals cancel --outpoint <txid.vout>
```

## Advanced Trading Mechanics

The offer, auction, and UI snippets below are non-runnable application sketches, not exported 1Sat SDK actions. A production system must define its own authenticated order service, persistence, settlement rules, and trusted listing queries before calling the wallet-native settlement actions above.

### Offer System (Peer-to-Peer)

Create an offer to buy an ordinal at a specific price:

```typescript
interface OrdinalOffer {
  ordinalId: string;       // Ordinal being offered for
  offerPrice: number;      // Price in satoshis
  buyerAddress: string;    // Where ordinal should go
  expiryTime: number;      // Unix timestamp
  authToken: string;       // Produced by the application's auth layer
}

async function createOffer(
  ordinalId: string,
  offerPrice: number,
  buyerOrdAddress: string,
  signOffer: (payload: string) => Promise<string>
): Promise<OrdinalOffer> {
  const expiryTime = Date.now() + (24 * 60 * 60 * 1000);  // 24 hours

  const offerData = {
    ordinalId,
    offerPrice,
    buyerAddress: buyerOrdAddress,
    expiryTime
  };

  const authToken = await signOffer(JSON.stringify(offerData));

  return {
    ...offerData,
    authToken
  };
}

async function acceptOffer(
  offer: OrdinalOffer,
  ordinal: WalletOutput,
  sellerPayAddress: string,
  inputBEEF: number[]
) {
  // Verify offer hasn't expired
  if (Date.now() > offer.expiryTime) {
    throw new Error('Offer has expired');
  }

  // Verify ordinal matches
  if (ordinal.outpoint !== offer.ordinalId) {
    throw new Error('Ordinal does not match offer');
  }

  const listingTxid = await createListing(
    ordinal, offer.offerPrice, sellerPayAddress, inputBEEF
  );

  console.log('Listing created for offer acceptance');
  console.log('Buyer can now purchase listing tx:', listingTxid);

  return listingTxid;
}
```

### Auction System

Implement a simple auction mechanic:

```typescript
interface Auction {
  ordinalId: string;
  startPrice: number;
  currentBid: number;
  currentBidder?: string;
  endTime: number;
  seller: string;
  status: 'active' | 'ended' | 'cancelled';
}

class SimpleAuction {
  private auctions: Map<string, Auction> = new Map();

  createAuction(
    ordinalId: string,
    startPrice: number,
    durationMinutes: number,
    sellerAddress: string
  ): Auction {
    const auction: Auction = {
      ordinalId,
      startPrice,
      currentBid: startPrice,
      endTime: Date.now() + (durationMinutes * 60 * 1000),
      seller: sellerAddress,
      status: 'active'
    };

    this.auctions.set(ordinalId, auction);
    console.log(`Auction created for ${ordinalId}`);
    console.log(`Starting price: ${startPrice} satoshis`);
    console.log(`Ends at: ${new Date(auction.endTime).toISOString()}`);

    return auction;
  }

  placeBid(
    ordinalId: string,
    bidAmount: number,
    bidderAddress: string
  ): boolean {
    const auction = this.auctions.get(ordinalId);

    if (!auction) {
      throw new Error('Auction not found');
    }

    if (auction.status !== 'active') {
      throw new Error('Auction is not active');
    }

    if (Date.now() > auction.endTime) {
      auction.status = 'ended';
      throw new Error('Auction has ended');
    }

    if (bidAmount <= auction.currentBid) {
      throw new Error(`Bid must be higher than current bid of ${auction.currentBid}`);
    }

    auction.currentBid = bidAmount;
    auction.currentBidder = bidderAddress;

    console.log(`New bid: ${bidAmount} satoshis from ${bidderAddress}`);

    return true;
  }

  async endAuction(ordinalId: string): Promise<Auction> {
    const auction = this.auctions.get(ordinalId);

    if (!auction) {
      throw new Error('Auction not found');
    }

    if (Date.now() < auction.endTime) {
      throw new Error('Auction has not ended yet');
    }

    auction.status = 'ended';

    console.log('Auction ended!');
    console.log(`Winner: ${auction.currentBidder}`);
    console.log(`Final price: ${auction.currentBid} satoshis`);

    return auction;
  }
}
```

## Marketplace Integration

### Fetching Market Data

```typescript
async function getMarketListings(collectionId?: string) {
  const baseUrl = 'https://your-indexer.example/api';

  let url = `${baseUrl}/market/listings`;
  if (collectionId) {
    url += `?collection=${collectionId}`;
  }

  const response = await fetch(url);
  const listings = await response.json();

  console.log(`Found ${listings.length} active listings`);

  return listings;
}

async function getOrdinalDetails(ordinalId: string) {
  const response = await fetch(
    `https://your-indexer.example/api/inscriptions/${ordinalId}`
  );

  if (!response.ok) {
    throw new Error('Ordinal not found');
  }

  const details = await response.json();

  console.log('Ordinal Details:');
  console.log('  ID:', ordinalId);
  console.log('  Content Type:', details.contentType);
  console.log('  Size:', details.size, 'bytes');
  console.log('  Owner:', details.owner);

  return details;
}

async function getCollectionFloorPrice(collectionId: string): Promise<number> {
  const listings = await getMarketListings(collectionId);

  if (listings.length === 0) {
    return 0;
  }

  const prices = listings.map(l => l.price).sort((a, b) => a - b);
  const floorPrice = prices[0];

  console.log(`Floor price for ${collectionId}: ${floorPrice} satoshis`);

  return floorPrice;
}
```

### Building a Simple Marketplace UI

```typescript
interface MarketplaceListing {
  listingOutpoint: string;
  origin: string;
  price: number;
  seller: string;
  metadata?: any;
  imageUrl?: string;
}

class SimpleMarketplace {
  async getListings(): Promise<MarketplaceListing[]> {
    const apiListings = await getMarketListings();

    const listings: MarketplaceListing[] = await Promise.all(
      apiListings.map(async (listing) => {
        // Fetch ordinal details
        const details = await getOrdinalDetails(listing.origin);

        return {
          listingOutpoint: listing.outpoint,
          origin: listing.origin,
          price: listing.price,
          seller: listing.seller,
          metadata: details.metadata,
          imageUrl: `https://ordfs.network/${listing.origin}`
        };
      })
    );

    return listings;
  }

  async buy(listing: MarketplaceListing) {
    console.log(`Purchasing ${listing.origin} for ${listing.price} satoshis`);
    return purchaseListing(listing.listingOutpoint);
  }

  async list(
    ordinal: WalletOutput,
    price: number,
    sellerPayAddress: string,
    inputBEEF: number[]
  ) {
    return createListing(ordinal, price, sellerPayAddress, inputBEEF);
  }
}
```

## Security Considerations

### Preventing Common Mistakes

```typescript
async function secureOrdinalTransfer(
  ordinal: WalletOutput,
  recipientAddress: string,
  inputBEEF: number[]
) {
  if (!ordinal?.outpoint) {
    throw new Error('Invalid ordinal UTXO');
  }

  if (!recipientAddress || recipientAddress.length < 26) {
    throw new Error('Invalid recipient address');
  }

  return sendOrdinal(ordinal, recipientAddress, inputBEEF)
}
```

### Double-Spend Protection

```typescript
async function waitForConfirmation(
  txid: string,
  requiredConfirmations: number = 1
): Promise<boolean> {
  let confirmations = 0;

  while (confirmations < requiredConfirmations) {
    await new Promise(resolve => setTimeout(resolve, 5000));  // Wait 5s

    const response = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/tx/${txid}`
    );

    if (!response.ok) {
      console.log('Transaction not yet confirmed...');
      continue;
    }

    const txData = await response.json();
    confirmations = txData.confirmations || 0;

    console.log(`Confirmations: ${confirmations}/${requiredConfirmations}`);
  }

  console.log('Transaction confirmed!');
  return true;
}

// Usage after purchase
const purchaseTxid = await purchaseListing(listingOutpoint);
await waitForConfirmation(purchaseTxid!, 1);
console.log('Purchase safely confirmed');
```

## Hands-On Exercises

### Exercise 1: Send an Ordinal

Practice sending an ordinal to a friend:

```typescript
const recipientAddress = 'RECIPIENT_ADDRESS';

// TODO: Fetch your ordinals
const myOrdinals = await getOrdinals.execute(ctx, {});

// TODO: Send the first ordinal
// const result = await sendOrdinal(
//   myOrdinals.outputs[0], recipientAddress, myOrdinals.BEEF!
// );
```

### Exercise 2: Create a Listing

List an ordinal for sale:

```typescript
// TODO: Create a listing for 10,000 satoshis
const priceInSats = 10000;

// TODO: Implement listing creation
```

### Exercise 3: Build a Simple Marketplace

Create a command-line marketplace interface:

```typescript
// TODO: Implement the following functions:
// 1. showAvailableListings()
// 2. buyOrdinal(listingId)
// 3. listMyOrdinal(ordinalId, price)
// 4. viewMyOrdinals()
```

## Quiz Questions

1. **How is ordinal ownership determined?**
   - a) Smart contract state
   - b) UTXO ownership
   - c) Database records
   - d) NFT registry

2. **What happens when you send an ordinal to another address?**
   - a) The ordinal is copied
   - b) A new ordinal is created
   - c) The UTXO is spent to the new address
   - d) The metadata is updated

3. **What is required to purchase a listing?**
   - a) Only the ordinal address
   - b) Payment UTXOs with sufficient balance
   - c) Smart contract approval
   - d) Marketplace permission

4. **What should application code pass to a wallet-native ordinal spend action?**
   - a) A reconstructed indexer record
   - b) The wallet's `WalletOutput` and BEEF
   - c) Only an origin string
   - d) A raw private key

5. **What is the purpose of waiting for confirmations?**
   - a) Reduce fees
   - b) Faster processing
   - c) Protection against double-spends
   - d) Better UI experience

## Key Takeaways

1. **Ordinal ownership is UTXO-based** - no smart contracts needed
2. **Transfers are Bitcoin transactions** spending ordinal UTXOs
3. **Listings create special transactions** offering ordinals for sale
4. **Purchases complete listings** by spending the listing UTXO
5. **Wallet-native actions keep signing and payment selection inside the BRC-100 wallet**
6. **Marketplace integration** uses indexer APIs for discoverability
7. **Confirmations prevent double-spends** in critical transactions

## What's Next?

In the next lesson, we'll explore advanced ordinal features including parent-child inscriptions, recursive ordinals, and the ORDFS system for on-chain file references.

[→ Continue to Lesson 3.5: Advanced Ordinals](./lesson-05-advanced-ordinals.md)

---

## Additional Resources

- [`@1sat/actions`](https://www.npmjs.com/package/@1sat/actions)
- [`@1sat/cli`](https://www.npmjs.com/package/@1sat/cli)
- [1Sat Ordinals Marketplace](https://1satordinals.com/market)
- [UTXO Model Explained](https://wiki.bitcoinsv.io/index.php/UTXO)

---

**Tip:** Always verify ordinal ownership and listing details before making purchases. The blockchain is immutable - transactions cannot be reversed.
