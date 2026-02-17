# Lesson 7.4: Trading and Transfers

## Learning Objectives

- How ordinal ownership and transfers work
- Using the js-1sat-ord library for sending ordinals
- Creating and managing marketplace listings
- Implementing purchase mechanics for ordinal trading
- UTXO management for ordinal transactions
- Integrating with existing ordinal marketplaces

## Understanding Ordinal Ownership

### UTXO-Based Ownership

Unlike traditional NFTs that use smart contracts, ordinal ownership is based on Bitcoin's UTXO model:

```typescript
// Ordinal ownership is simply UTXO ownership
{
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
import { fetchNftUtxos } from 'js-1sat-ord';

async function getMyOrdinals(ordinalAddress: string) {
  // Fetch all ordinal UTXOs for address
  const nftUtxos = await fetchNftUtxos(ordinalAddress);

  console.log(`Found ${nftUtxos.length} ordinals`);

  nftUtxos.forEach((utxo, index) => {
    console.log(`Ordinal ${index + 1}:`);
    console.log(`  ID: ${utxo.txid}_${utxo.vout}`);
    console.log(`  Satoshis: ${utxo.satoshis}`);
    console.log(`  Origin: ${utxo.origin}`);
  });

  return nftUtxos;
}
```

### Fetching Specific Collection Items

```typescript
async function getCollectionItems(
  ordinalAddress: string,
  collectionId: string
) {
  // Fetch all NFTs for this address
  const allNfts = await fetchNftUtxos(ordinalAddress);

  // Filter by collection ID
  const collectionItems = allNfts.filter(nft =>
    nft.origin?.outpoint === collectionId
  );

  console.log(`Found ${collectionItems.length} items from collection ${collectionId}`);

  return collectionItems;
}
```

## Simple Ordinal Transfers

### Sending to Another Address

```typescript
import { sendOrdinals, oneSatBroadcaster } from 'js-1sat-ord';
import { PrivateKey } from '@bsv/sdk';

async function sendOrdinal(
  ordinalUtxo: NftUtxo,
  recipientAddress: string,
  ordPk: PrivateKey,
  paymentPk: PrivateKey
) {
  // Fetch payment UTXOs for fees
  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  if (payUtxos.length === 0) {
    throw new Error('No payment UTXOs for fees');
  }

  // Send ordinal
  const config = {
    utxos: payUtxos,           // For fees
    ordinals: [ordinalUtxo],   // Ordinal to send
    destinations: [{
      address: recipientAddress,
      ordinals: [ordinalUtxo]  // Same ordinal
    }],
    paymentPk,
    ordPk                       // Key that owns the ordinal
  };

  const { tx } = await sendOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log('Ordinal sent!');
  console.log('TXID:', result.txid);
  console.log('New Ordinal ID:', `${result.txid}_0`);

  return result.txid;
}
```

### Sending Multiple Ordinals

```typescript
async function sendMultipleOrdinals(
  ordinalUtxos: NftUtxo[],
  recipientAddress: string,
  ordPk: PrivateKey,
  paymentPk: PrivateKey
) {
  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  const config = {
    utxos: payUtxos,
    ordinals: ordinalUtxos,
    destinations: [{
      address: recipientAddress,
      ordinals: ordinalUtxos  // All ordinals to same address
    }],
    paymentPk,
    ordPk
  };

  const { tx } = await sendOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log(`Sent ${ordinalUtxos.length} ordinals in transaction ${result.txid}`);

  return result.txid;
}
```

## Marketplace Listings

### Creating a Listing

A listing is a special transaction that offers an ordinal for sale at a specific price:

```typescript
import { createOrdListings, oneSatBroadcaster } from 'js-1sat-ord';

async function createListing(
  ordinalUtxo: NftUtxo,
  priceInSatoshis: number,
  sellerPayAddress: string,  // Where payment goes
  ordPk: PrivateKey,
  paymentPk: PrivateKey
) {
  // Fetch payment UTXOs for listing fee
  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  const config = {
    utxos: payUtxos,
    listings: [{
      payAddress: sellerPayAddress,  // Seller's payment address
      price: priceInSatoshis,        // Price in satoshis
      listingUtxo: ordinalUtxo,      // Ordinal being listed
      ordAddress: paymentPk.toAddress().toString()  // Return address if unlisted
    }],
    paymentPk,
    ordPk
  };

  const { tx } = await createOrdListings(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log('Listing created!');
  console.log('Listing TXID:', result.txid);
  console.log('Price:', priceInSatoshis, 'satoshis');

  return {
    listingTxid: result.txid,
    listingUtxo: {
      txid: result.txid,
      vout: 0,
      satoshis: 1,
      script: ordinalUtxo.script
    }
  };
}
```

### Listing Multiple Ordinals

```typescript
async function createBatchListings(
  ordinals: Array<{ utxo: NftUtxo; price: number }>,
  sellerPayAddress: string,
  ordPk: PrivateKey,
  paymentPk: PrivateKey
) {
  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  const listings = ordinals.map(item => ({
    payAddress: sellerPayAddress,
    price: item.price,
    listingUtxo: item.utxo,
    ordAddress: paymentAddress
  }));

  const config = {
    utxos: payUtxos,
    listings,
    paymentPk,
    ordPk
  };

  const { tx } = await createOrdListings(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log(`Created ${listings.length} listings in ${result.txid}`);

  return result.txid;
}
```

## Purchasing Ordinals

### Buying from a Listing

```typescript
import { purchaseOrdListing, oneSatBroadcaster } from 'js-1sat-ord';

async function purchaseListing(
  listingUtxo: NftUtxo,      // The listing UTXO
  buyerOrdAddress: string,    // Where ordinal goes
  paymentPk: PrivateKey
) {
  // Fetch payment UTXOs (must have enough for price + fees)
  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  // Calculate total needed
  const listingPrice = listingUtxo.listing?.price || 0;
  const totalBalance = payUtxos.reduce((sum, u) => sum + u.satoshis, 0);

  if (totalBalance < listingPrice + 1000) {  // +1000 for fees
    throw new Error('Insufficient balance for purchase');
  }

  // Purchase
  const config = {
    utxos: payUtxos,
    listingUtxo,
    ordAddress: buyerOrdAddress,
    paymentPk
  };

  const { tx } = await purchaseOrdListing(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log('Purchase successful!');
  console.log('Purchase TXID:', result.txid);
  console.log('New Ordinal ID:', `${result.txid}_0`);

  return {
    txid: result.txid,
    ordinalId: `${result.txid}_0`
  };
}
```

### Purchase with Price Verification

```typescript
async function safePurchase(
  listingUtxo: NftUtxo,
  maxPriceWillingToPay: number,
  buyerOrdAddress: string,
  paymentPk: PrivateKey
) {
  // Verify listing details
  const listingPrice = listingUtxo.listing?.price || 0;

  if (listingPrice > maxPriceWillingToPay) {
    throw new Error(
      `Listing price (${listingPrice}) exceeds max willing to pay (${maxPriceWillingToPay})`
    );
  }

  console.log(`Purchasing for ${listingPrice} satoshis`);

  // Fetch fresh listing data to ensure it's still available
  const listingCheck = await fetch(
    `https://ordinals.gorillapool.io/api/listings/${listingUtxo.txid}_${listingUtxo.vout}`
  );

  if (!listingCheck.ok) {
    throw new Error('Listing no longer available');
  }

  // Proceed with purchase
  return purchaseListing(listingUtxo, buyerOrdAddress, paymentPk);
}
```

## Advanced Trading Mechanics

### Offer System (Peer-to-Peer)

Create an offer to buy an ordinal at a specific price:

```typescript
interface OrdinalOffer {
  ordinalId: string;       // Ordinal being offered for
  offerPrice: number;      // Price in satoshis
  buyerAddress: string;    // Where ordinal should go
  expiryTime: number;      // Unix timestamp
  signature: string;       // Buyer signature
}

async function createOffer(
  ordinalId: string,
  offerPrice: number,
  buyerOrdAddress: string,
  buyerPk: PrivateKey
): Promise<OrdinalOffer> {
  const expiryTime = Date.now() + (24 * 60 * 60 * 1000);  // 24 hours

  const offerData = {
    ordinalId,
    offerPrice,
    buyerAddress: buyerOrdAddress,
    expiryTime
  };

  // Sign the offer
  const signature = buyerPk.sign(
    Buffer.from(JSON.stringify(offerData))
  );

  return {
    ...offerData,
    signature: signature.toHex()
  };
}

async function acceptOffer(
  offer: OrdinalOffer,
  ordinalUtxo: NftUtxo,
  sellerOrdPk: PrivateKey,
  sellerPaymentPk: PrivateKey
) {
  // Verify offer hasn't expired
  if (Date.now() > offer.expiryTime) {
    throw new Error('Offer has expired');
  }

  // Verify ordinal matches
  const ordinalId = `${ordinalUtxo.txid}_${ordinalUtxo.vout}`;
  if (ordinalId !== offer.ordinalId) {
    throw new Error('Ordinal does not match offer');
  }

  // Create a listing at the offer price
  const sellerPayAddress = sellerPaymentPk.toAddress().toString();

  const listing = await createListing(
    ordinalUtxo,
    offer.offerPrice,
    sellerPayAddress,
    sellerOrdPk,
    sellerPaymentPk
  );

  console.log('Listing created for offer acceptance');
  console.log('Buyer can now purchase at:', listing.listingTxid);

  return listing;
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
  const baseUrl = 'https://ordinals.gorillapool.io/api';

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
    `https://ordinals.gorillapool.io/api/inscriptions/${ordinalId}`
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
  ordinalId: string;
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
        const details = await getOrdinalDetails(listing.ordinalId);

        return {
          ordinalId: listing.ordinalId,
          price: listing.price,
          seller: listing.seller,
          metadata: details.metadata,
          imageUrl: `https://ordinals.gorillapool.io/content/${listing.ordinalId}`
        };
      })
    );

    return listings;
  }

  async buy(
    listing: MarketplaceListing,
    buyerOrdAddress: string,
    buyerPaymentPk: PrivateKey
  ) {
    console.log(`Purchasing ${listing.ordinalId} for ${listing.price} satoshis`);

    // Fetch the listing UTXO
    const listingUtxo = await this.getListingUtxo(listing.ordinalId);

    // Purchase
    return purchaseListing(listingUtxo, buyerOrdAddress, buyerPaymentPk);
  }

  async list(
    ordinalUtxo: NftUtxo,
    price: number,
    sellerPayAddress: string,
    sellerOrdPk: PrivateKey,
    sellerPaymentPk: PrivateKey
  ) {
    return createListing(
      ordinalUtxo,
      price,
      sellerPayAddress,
      sellerOrdPk,
      sellerPaymentPk
    );
  }

  private async getListingUtxo(ordinalId: string): Promise<NftUtxo> {
    // Fetch from API or blockchain
    // This is simplified - actual implementation would query the indexer
    const [txid, vout] = ordinalId.split('_');

    return {
      txid,
      vout: parseInt(vout),
      satoshis: 1,
      script: '' // Would be fetched from API
    };
  }
}
```

## Security Considerations

### Preventing Common Mistakes

```typescript
async function secureOrdinalTransfer(
  ordinalUtxo: NftUtxo,
  recipientAddress: string,
  ordPk: PrivateKey,
  paymentPk: PrivateKey
) {
  // Validation checks
  if (!ordinalUtxo || !ordinalUtxo.txid) {
    throw new Error('Invalid ordinal UTXO');
  }

  if (!recipientAddress || recipientAddress.length < 26) {
    throw new Error('Invalid recipient address');
  }

  // Verify we own the ordinal
  const ordAddress = ordPk.toAddress().toString();
  const ownedOrdinals = await fetchNftUtxos(ordAddress);
  const ownsOrdinal = ownedOrdinals.some(
    utxo => utxo.txid === ordinalUtxo.txid && utxo.vout === ordinalUtxo.vout
  );

  if (!ownsOrdinal) {
    throw new Error('You do not own this ordinal');
  }

  // Check for sufficient payment balance
  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);
  const totalBalance = payUtxos.reduce((sum, u) => sum + u.satoshis, 0);

  if (totalBalance < 1000) {  // Minimum for fees
    throw new Error('Insufficient balance for fees');
  }

  // Proceed with transfer
  console.log('All checks passed, sending ordinal...');

  return sendOrdinal(ordinalUtxo, recipientAddress, ordPk, paymentPk);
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
const purchase = await purchaseListing(listingUtxo, buyerOrdAddress, paymentPk);
await waitForConfirmation(purchase.txid, 1);
console.log('Purchase safely confirmed');
```

## Hands-On Exercises

### Exercise 1: Send an Ordinal

Practice sending an ordinal to a friend:

```typescript
// TODO: Fill in your details
const myOrdPk = PrivateKey.fromWif('YOUR_ORD_WIF');
const myPaymentPk = PrivateKey.fromWif('YOUR_PAYMENT_WIF');
const recipientAddress = 'RECIPIENT_ADDRESS';

// TODO: Fetch your ordinals
const myOrdinals = await fetchNftUtxos(myOrdPk.toAddress().toString());

// TODO: Send the first ordinal
// const result = await sendOrdinal(...);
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

4. **Why use separate payment and ordinal keys?**
   - a) Faster transactions
   - b) Prevent accidental spending of ordinals
   - c) Lower fees
   - d) Better privacy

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
5. **Always separate payment and ordinal keys** for safety
6. **Marketplace integration** uses indexer APIs for discoverability
7. **Confirmations prevent double-spends** in critical transactions

## What's Next?

In the next lesson, we'll explore advanced ordinal features including parent-child inscriptions, recursive ordinals, and the ORDFS system for on-chain file references.

[→ Continue to Lesson 7.5: Advanced Ordinals](./lesson-05-advanced-ordinals.md)

---

## Additional Resources

- [js-1sat-ord Transfer Guide](https://www.npmjs.com/package/js-1sat-ord#sending-ordinals)
- [1Sat Ordinals Marketplace](https://1satordinals.com/market)
- [GorillaPool API Docs](https://ordinals.gorillapool.io/api/docs)
- [UTXO Model Explained](https://wiki.bitcoinsv.io/index.php/UTXO)

---

**Tip:** Always verify ordinal ownership and listing details before making purchases. The blockchain is immutable - transactions cannot be reversed.
