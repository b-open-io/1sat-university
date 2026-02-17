# Lesson 15.4: Trading Bots and Market Making

## Introduction

Trading bots automate buying and selling based on predefined strategies. On BSV, they can:
- Provide liquidity on DEX platforms
- Execute arbitrage across marketplaces
- Automate token distribution strategies
- Respond to market events faster than humans
- Trade NFTs based on floor price movements

This lesson covers trading bot architecture, strategies, and risk management.

## Learning Objectives

After this lesson, you will:
- Design trading bot architectures for BSV
- Implement market making strategies
- Detect and execute arbitrage opportunities
- Manage risk with position sizing and stop losses
- Backtest strategies on historical data
- Monitor bot performance with metrics

## Trading Bot Architecture

### Core Components

```typescript
interface TradingBotConfig {
  strategy: 'market_maker' | 'arbitrage' | 'trend_follower'
  maxPositionSize: number // in satoshis
  minProfitMargin: number // percentage
  riskPerTrade: number // percentage of balance
  stopLossPercent: number
  checkInterval: number // milliseconds
}

interface Market {
  symbol: string
  bidPrice: number
  askPrice: number
  spread: number
  volume24h: number
  lastUpdate: number
}

interface Position {
  symbol: string
  amount: number
  entryPrice: number
  currentPrice: number
  unrealizedPnL: number
  timestamp: number
}

class TradingBot {
  private config: TradingBotConfig
  private positions = new Map<string, Position>()
  private orderHistory: Order[] = []
  private isRunning = false

  constructor(config: TradingBotConfig) {
    this.config = config
  }

  async start(): Promise<void> {
    this.isRunning = true
    console.log('Trading bot started with strategy:', this.config.strategy)

    while (this.isRunning) {
      try {
        await this.executeTradingCycle()
        await this.sleep(this.config.checkInterval)
      } catch (error) {
        console.error('Trading cycle error:', error)
        await this.handleError(error)
      }
    }
  }

  stop(): void {
    this.isRunning = false
    console.log('Trading bot stopped')
  }

  private async executeTradingCycle(): Promise<void> {
    // Fetch market data
    const markets = await this.fetchMarketData()

    // Update positions
    await this.updatePositions(markets)

    // Check stop losses
    await this.checkStopLosses()

    // Execute strategy
    switch (this.config.strategy) {
      case 'market_maker':
        await this.marketMakerStrategy(markets)
        break
      case 'arbitrage':
        await this.arbitrageStrategy(markets)
        break
      case 'trend_follower':
        await this.trendFollowerStrategy(markets)
        break
    }
  }

  private async fetchMarketData(): Promise<Market[]> {
    // Fetch from multiple sources
    return []
  }

  private async updatePositions(markets: Market[]): Promise<void> {
    // Update position values
  }

  private async checkStopLosses(): Promise<void> {
    // Check and execute stop losses
  }

  private async marketMakerStrategy(markets: Market[]): Promise<void> {
    // Implementation below
  }

  private async arbitrageStrategy(markets: Market[]): Promise<void> {
    // Implementation below
  }

  private async trendFollowerStrategy(markets: Market[]): Promise<void> {
    // Implementation below
  }

  private async handleError(error: Error): Promise<void> {
    // Error handling and recovery
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}
```

## Market Making Strategy

Provide liquidity by placing buy and sell orders:

```typescript
import { createOrdListings, purchaseOrdListing } from 'js-1sat-ord'
import { PrivateKey } from '@bsv/sdk'

interface MarketMakerConfig {
  spread: number // percentage
  orderSize: number // satoshis
  maxOrders: number
  rebalanceThreshold: number // percentage
}

class NFTMarketMaker {
  private config: MarketMakerConfig
  private privateKey: PrivateKey
  private activeListings = new Map<string, Listing>()

  constructor(config: MarketMakerConfig, privateKey: PrivateKey) {
    this.config = config
    this.privateKey = privateKey
  }

  async run(): Promise<void> {
    // Fetch floor price
    const floorPrice = await this.getFloorPrice('COLLECTION_ID')

    // Calculate bid and ask prices
    const spreadAmount = floorPrice * (this.config.spread / 100)
    const bidPrice = floorPrice - spreadAmount / 2
    const askPrice = floorPrice + spreadAmount / 2

    console.log(`Floor: ${floorPrice}, Bid: ${bidPrice}, Ask: ${askPrice}`)

    // Place buy orders (monitor for listings below floor)
    await this.placeBuyOrders(bidPrice)

    // Place sell orders (list owned NFTs)
    await this.placeSellOrders(askPrice)

    // Rebalance if needed
    await this.rebalance()
  }

  private async getFloorPrice(collectionId: string): Promise<number> {
    const response = await fetch(
      `https://ordinals.gorillapool.io/api/collections/${collectionId}/floor`
    )
    const data = await response.json()
    return data.floor_price
  }

  private async placeBuyOrders(targetPrice: number): Promise<void> {
    // Monitor marketplace for underpriced listings
    const listings = await this.fetchActiveListings('COLLECTION_ID')

    for (const listing of listings) {
      if (listing.price <= targetPrice && this.activeListings.size < this.config.maxOrders) {
        await this.executeBuy(listing)
      }
    }
  }

  private async placeSellOrders(targetPrice: number): Promise<void> {
    // List owned NFTs at ask price
    const ownedNFTs = await this.fetchOwnedNFTs()

    for (const nft of ownedNFTs) {
      if (!this.activeListings.has(nft.outpoint)) {
        await this.executeSell(nft, targetPrice)
      }
    }
  }

  private async executeBuy(listing: Listing): Promise<void> {
    try {
      console.log(`Buying NFT at ${listing.price} satoshis`)

      const { tx } = await purchaseOrdListing({
        utxos: await this.getPaymentUtxos(),
        paymentPk: this.privateKey,
        listingUtxo: listing.utxo,
        ordAddress: this.privateKey.toPublicKey().toAddress()
      })

      await tx.broadcast()
      console.log('Purchase successful:', tx.id('hex'))
    } catch (error) {
      console.error('Purchase failed:', error)
    }
  }

  private async executeSell(nft: NFT, price: number): Promise<void> {
    try {
      console.log(`Listing NFT at ${price} satoshis`)

      const { tx } = await createOrdListings({
        utxos: await this.getPaymentUtxos(),
        listings: [{
          payAddress: this.privateKey.toPublicKey().toAddress(),
          price,
          listingUtxo: nft.utxo,
          ordAddress: this.privateKey.toPublicKey().toAddress()
        }],
        paymentPk: this.privateKey,
        ordPk: this.privateKey
      })

      await tx.broadcast()
      this.activeListings.set(nft.outpoint, { price, txid: tx.id('hex') })
      console.log('Listing successful:', tx.id('hex'))
    } catch (error) {
      console.error('Listing failed:', error)
    }
  }

  private async rebalance(): Promise<void> {
    // Adjust prices if inventory is unbalanced
    const ownedCount = (await this.fetchOwnedNFTs()).length
    const targetCount = this.config.maxOrders / 2

    if (ownedCount > targetCount * (1 + this.config.rebalanceThreshold / 100)) {
      console.log('Too much inventory, lowering prices')
      // Lower ask prices
    } else if (ownedCount < targetCount * (1 - this.config.rebalanceThreshold / 100)) {
      console.log('Too little inventory, raising bid')
      // Increase bid prices
    }
  }

  private async fetchActiveListings(collectionId: string): Promise<Listing[]> {
    // Fetch from marketplace API
    return []
  }

  private async fetchOwnedNFTs(): Promise<NFT[]> {
    // Fetch owned NFTs
    return []
  }

  private async getPaymentUtxos(): Promise<unknown[]> {
    // Fetch payment UTXOs
    return []
  }
}

interface Listing {
  price: number
  utxo: unknown
  txid?: string
}

interface NFT {
  outpoint: string
  utxo: unknown
}

// Usage
const config: MarketMakerConfig = {
  spread: 2, // 2% spread
  orderSize: 100_000, // 0.001 BSV
  maxOrders: 10,
  rebalanceThreshold: 20 // 20%
}

const privateKey = PrivateKey.fromWif(process.env.MARKET_MAKER_KEY!)
const marketMaker = new NFTMarketMaker(config, privateKey)

// Run every 30 seconds
setInterval(() => marketMaker.run(), 30_000)
```

## Arbitrage Strategy

Find price differences across marketplaces:

```typescript
interface ArbitrageOpportunity {
  buyMarket: string
  sellMarket: string
  asset: string
  buyPrice: number
  sellPrice: number
  profitPercent: number
  volume: number
}

class ArbitrageBot {
  private minProfitPercent: number
  private maxPositionSize: number

  constructor(minProfitPercent: number, maxPositionSize: number) {
    this.minProfitPercent = minProfitPercent
    this.maxPositionSize = maxPositionSize
  }

  async findOpportunities(): Promise<ArbitrageOpportunity[]> {
    // Fetch prices from multiple markets
    const market1Prices = await this.fetchPrices('marketplace1')
    const market2Prices = await this.fetchPrices('marketplace2')

    const opportunities: ArbitrageOpportunity[] = []

    // Find price discrepancies
    for (const [asset, price1] of Object.entries(market1Prices)) {
      const price2 = market2Prices[asset]
      if (!price2) continue

      // Check both directions
      const profitBuy1Sell2 = ((price2 - price1) / price1) * 100
      const profitBuy2Sell1 = ((price1 - price2) / price2) * 100

      if (profitBuy1Sell2 > this.minProfitPercent) {
        opportunities.push({
          buyMarket: 'marketplace1',
          sellMarket: 'marketplace2',
          asset,
          buyPrice: price1,
          sellPrice: price2,
          profitPercent: profitBuy1Sell2,
          volume: Math.min(this.maxPositionSize, price1)
        })
      }

      if (profitBuy2Sell1 > this.minProfitPercent) {
        opportunities.push({
          buyMarket: 'marketplace2',
          sellMarket: 'marketplace1',
          asset,
          buyPrice: price2,
          sellPrice: price1,
          profitPercent: profitBuy2Sell1,
          volume: Math.min(this.maxPositionSize, price2)
        })
      }
    }

    return opportunities.sort((a, b) => b.profitPercent - a.profitPercent)
  }

  async executeArbitrage(opportunity: ArbitrageOpportunity): Promise<void> {
    console.log(`Arbitrage opportunity: Buy ${opportunity.asset} at ${opportunity.buyMarket} ` +
                `for ${opportunity.buyPrice}, sell at ${opportunity.sellMarket} ` +
                `for ${opportunity.sellPrice} (${opportunity.profitPercent.toFixed(2)}% profit)`)

    try {
      // Buy on cheaper market
      const buyTxid = await this.executeBuy(
        opportunity.buyMarket,
        opportunity.asset,
        opportunity.buyPrice
      )
      console.log('Buy executed:', buyTxid)

      // Wait for confirmation
      await this.waitForConfirmation(buyTxid)

      // Sell on more expensive market
      const sellTxid = await this.executeSell(
        opportunity.sellMarket,
        opportunity.asset,
        opportunity.sellPrice
      )
      console.log('Sell executed:', sellTxid)

      const profit = opportunity.sellPrice - opportunity.buyPrice
      console.log(`Arbitrage completed. Profit: ${profit} satoshis`)
    } catch (error) {
      console.error('Arbitrage failed:', error)
      // Handle error, potentially reverse transaction
    }
  }

  private async fetchPrices(marketplace: string): Promise<Record<string, number>> {
    // Fetch current prices from marketplace
    return {}
  }

  private async executeBuy(
    marketplace: string,
    asset: string,
    price: number
  ): Promise<string> {
    // Execute buy on marketplace
    return 'txid'
  }

  private async executeSell(
    marketplace: string,
    asset: string,
    price: number
  ): Promise<string> {
    // Execute sell on marketplace
    return 'txid'
  }

  private async waitForConfirmation(txid: string): Promise<void> {
    // Poll for confirmation
    let confirmed = false
    while (!confirmed) {
      await new Promise(resolve => setTimeout(resolve, 5000))
      confirmed = await this.isConfirmed(txid)
    }
  }

  private async isConfirmed(txid: string): Promise<boolean> {
    // Check if transaction is confirmed
    return true
  }
}

// Usage
const arbitrageBot = new ArbitrageBot(
  1.5, // Minimum 1.5% profit
  1_000_000 // Max position 0.01 BSV
)

async function runArbitrageBot(): Promise<void> {
  while (true) {
    const opportunities = await arbitrageBot.findOpportunities()

    if (opportunities.length > 0) {
      console.log(`Found ${opportunities.length} arbitrage opportunities`)

      // Execute most profitable opportunity
      await arbitrageBot.executeArbitrage(opportunities[0])
    }

    // Wait before next check
    await new Promise(resolve => setTimeout(resolve, 10_000))
  }
}

runArbitrageBot()
```

## Risk Management

Essential risk controls for trading bots:

```typescript
class RiskManager {
  private maxDailyLoss: number
  private maxPositionSize: number
  private currentDailyLoss = 0
  private positionSizes = new Map<string, number>()

  constructor(maxDailyLoss: number, maxPositionSize: number) {
    this.maxDailyLoss = maxDailyLoss
    this.maxPositionSize = maxPositionSize

    // Reset daily loss at midnight
    this.scheduleDailyReset()
  }

  canTrade(symbol: string, amount: number): boolean {
    // Check daily loss limit
    if (this.currentDailyLoss >= this.maxDailyLoss) {
      console.log('Daily loss limit reached')
      return false
    }

    // Check position size limit
    const currentPosition = this.positionSizes.get(symbol) || 0
    if (currentPosition + amount > this.maxPositionSize) {
      console.log('Position size limit exceeded')
      return false
    }

    return true
  }

  recordTrade(symbol: string, amount: number, pnl: number): void {
    // Update position
    const currentPosition = this.positionSizes.get(symbol) || 0
    this.positionSizes.set(symbol, currentPosition + amount)

    // Update daily loss
    if (pnl < 0) {
      this.currentDailyLoss += Math.abs(pnl)
    }
  }

  calculatePositionSize(
    balance: number,
    riskPercent: number,
    entryPrice: number,
    stopLossPrice: number
  ): number {
    // Calculate position size based on risk
    const riskAmount = balance * (riskPercent / 100)
    const priceRisk = Math.abs(entryPrice - stopLossPrice)
    return Math.floor(riskAmount / priceRisk)
  }

  calculateStopLoss(entryPrice: number, stopLossPercent: number): number {
    return entryPrice * (1 - stopLossPercent / 100)
  }

  calculateTakeProfit(entryPrice: number, takeProfitPercent: number): number {
    return entryPrice * (1 + takeProfitPercent / 100)
  }

  private scheduleDailyReset(): void {
    const now = new Date()
    const tomorrow = new Date(now)
    tomorrow.setDate(tomorrow.getDate() + 1)
    tomorrow.setHours(0, 0, 0, 0)

    const msUntilMidnight = tomorrow.getTime() - now.getTime()

    setTimeout(() => {
      this.currentDailyLoss = 0
      console.log('Daily loss reset')
      this.scheduleDailyReset()
    }, msUntilMidnight)
  }
}

// Usage
const riskManager = new RiskManager(
  10_000_000, // Max 0.1 BSV daily loss
  50_000_000  // Max 0.5 BSV per position
)

// Before each trade
if (riskManager.canTrade('NFT_COLLECTION', 5_000_000)) {
  const positionSize = riskManager.calculatePositionSize(
    100_000_000, // 1 BSV balance
    2,           // Risk 2% per trade
    10_000,      // Entry price
    9_500        // Stop loss price
  )

  console.log('Position size:', positionSize)

  // Execute trade
  const pnl = -500_000 // Lost 0.005 BSV

  riskManager.recordTrade('NFT_COLLECTION', positionSize, pnl)
}
```

## Performance Tracking

Monitor bot performance:

```typescript
interface TradeRecord {
  timestamp: number
  symbol: string
  type: 'buy' | 'sell'
  price: number
  amount: number
  pnl: number
  txid: string
}

class PerformanceTracker {
  private trades: TradeRecord[] = []
  private startingBalance: number

  constructor(startingBalance: number) {
    this.startingBalance = startingBalance
  }

  recordTrade(trade: TradeRecord): void {
    this.trades.push(trade)
  }

  getMetrics(): PerformanceMetrics {
    const totalTrades = this.trades.length
    const winningTrades = this.trades.filter(t => t.pnl > 0).length
    const losingTrades = this.trades.filter(t => t.pnl < 0).length

    const totalPnL = this.trades.reduce((sum, t) => sum + t.pnl, 0)
    const avgWin = this.trades
      .filter(t => t.pnl > 0)
      .reduce((sum, t, _, arr) => sum + t.pnl / arr.length, 0)
    const avgLoss = this.trades
      .filter(t => t.pnl < 0)
      .reduce((sum, t, _, arr) => sum + Math.abs(t.pnl) / arr.length, 0)

    const winRate = (winningTrades / totalTrades) * 100
    const profitFactor = avgWin / avgLoss
    const returnPercent = (totalPnL / this.startingBalance) * 100

    return {
      totalTrades,
      winningTrades,
      losingTrades,
      winRate,
      totalPnL,
      avgWin,
      avgLoss,
      profitFactor,
      returnPercent
    }
  }

  generateReport(): string {
    const metrics = this.getMetrics()

    return `
Trading Bot Performance Report
==============================

Total Trades: ${metrics.totalTrades}
Winning Trades: ${metrics.winningTrades}
Losing Trades: ${metrics.losingTrades}
Win Rate: ${metrics.winRate.toFixed(2)}%

Total P&L: ${metrics.totalPnL.toFixed(0)} satoshis
Average Win: ${metrics.avgWin.toFixed(0)} satoshis
Average Loss: ${metrics.avgLoss.toFixed(0)} satoshis
Profit Factor: ${metrics.profitFactor.toFixed(2)}

Return: ${metrics.returnPercent.toFixed(2)}%
    `.trim()
  }
}

interface PerformanceMetrics {
  totalTrades: number
  winningTrades: number
  losingTrades: number
  winRate: number
  totalPnL: number
  avgWin: number
  avgLoss: number
  profitFactor: number
  returnPercent: number
}

// Usage
const tracker = new PerformanceTracker(100_000_000) // Started with 1 BSV

// Record trades
tracker.recordTrade({
  timestamp: Date.now(),
  symbol: 'NFT_1',
  type: 'buy',
  price: 10_000,
  amount: 1,
  pnl: 2_000,
  txid: 'abc123'
})

// Generate report
console.log(tracker.generateReport())
```

## Hands-On Exercise

Build a simple arbitrage bot:
1. Monitor two NFT marketplaces
2. Detect price discrepancies
3. Execute arbitrage when profitable
4. Track performance metrics
5. Implement stop-loss protection

## Quiz

1. What is the main risk of market making?
   - a) Too much profit
   - b) Inventory imbalance
   - c) Low fees
   - d) No risks

2. What is a good minimum profit margin for arbitrage?
   - a) 0.1%
   - b) 0.5-1%
   - c) 5%
   - d) 10%

3. Why is position sizing important?
   - a) To maximize profits
   - b) To control risk per trade
   - c) To reduce fees
   - d) To increase speed

**Answers:** 1-b, 2-b, 3-b

## Summary

Trading bots require:
- Solid architecture with error handling
- Clear strategies (market making, arbitrage)
- Strict risk management
- Performance tracking and analysis
- Continuous monitoring and adjustment

Next lesson covers bot security and operational best practices.
