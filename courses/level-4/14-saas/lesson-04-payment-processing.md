# Lesson 4: BSV Payment Processing and Subscriptions

## Learning Objectives

By the end of this lesson, you will be able to:

1. Design subscription models with BSV payment rails
2. Implement payment address generation and monitoring
3. Build webhook systems for payment confirmation
4. Handle recurring payments and usage-based billing
5. Create payment verification with blockchain confirmations

## BSV Payments for SaaS

Bitcoin SV provides unique advantages for SaaS payment processing:

```
                    BSV PAYMENT ADVANTAGES FOR SAAS

+------------------------------------------------------------------------+
|                                                                        |
|  Traditional Payments              BSV Payments                        |
|  --------------------              ------------                        |
|                                                                        |
|  Credit Card (2-3% fee)            Near-zero fees (~$0.0001)          |
|  2-7 day settlement                Instant settlement                  |
|  Geographic restrictions           Global, permissionless              |
|  Chargeback risk                   Immutable, no chargebacks           |
|  PCI compliance required           No sensitive data stored            |
|  Recurring needs card storage      On-chain subscription contracts     |
|  Manual reconciliation             Automated blockchain verification   |
|                                                                        |
+------------------------------------------------------------------------+
```

## Payment Architecture

```
                    BSV SUBSCRIPTION PAYMENT FLOW

    +------------------------------------------------------------------+
    |                         TENANT                                    |
    |  1. Select Plan  ->  2. Get Payment Address  ->  3. Send BSV     |
    +------------------------------------------------------------------+
                                    |
                                    v
    +------------------------------------------------------------------+
    |                    PAYMENT SERVICE                                |
    |                                                                   |
    |   +-------------------------+    +-------------------------+      |
    |   | Address Generator       |    | Payment Monitor         |      |
    |   | - HD wallet derivation  |    | - JungleBus subscription |     |
    |   | - Unique per invoice    |    | - Confirmation tracking  |     |
    |   +-------------------------+    +-------------------------+      |
    |                                           |                       |
    |                                           v                       |
    |   +-------------------------------------------------------+      |
    |   |                 Payment Processor                      |      |
    |   |  - Verify amount                                       |      |
    |   |  - Update subscription status                          |      |
    |   |  - Emit events                                         |      |
    |   +-------------------------------------------------------+      |
    +------------------------------------------------------------------+
                                    |
                                    v
    +------------------------------------------------------------------+
    |                         DATABASE                                  |
    |                                                                   |
    |  subscriptions    invoices        payments        transactions   |
    |  +------------+   +------------+  +------------+  +------------+ |
    |  | tenant_id  |   | tenant_id  |  | invoice_id |  | txid       | |
    |  | plan       |   | amount     |  | amount     |  | status     | |
    |  | status     |   | address    |  | txid       |  | confirms   | |
    |  | expires_at |   | paid_at    |  | created_at |  | block      | |
    |  +------------+   +------------+  +------------+  +------------+ |
    +------------------------------------------------------------------+
```

## Payment Schema

```prisma
// packages/database/schema.prisma (payment extensions)

model Subscription {
  id              String             @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String             @db.Uuid
  tenant          Tenant             @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  plan            Plan
  status          SubscriptionStatus @default(PENDING)

  // Billing cycle
  currentPeriodStart DateTime
  currentPeriodEnd   DateTime
  canceledAt         DateTime?
  cancelReason       String?

  // Pricing (in satoshis)
  pricePerMonth      BigInt
  pricePerYear       BigInt?

  // Trial
  trialEndsAt        DateTime?

  createdAt          DateTime           @default(now())
  updatedAt          DateTime           @updatedAt

  invoices           Invoice[]

  @@unique([tenantId])
  @@index([status])
  @@index([currentPeriodEnd])
  @@map("subscriptions")
}

model Invoice {
  id              String        @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String        @db.Uuid
  tenant          Tenant        @relation(fields: [tenantId], references: [id])

  subscriptionId  String?       @db.Uuid
  subscription    Subscription? @relation(fields: [subscriptionId], references: [id])

  // Invoice details
  number          String        @unique
  description     String
  amount          BigInt        // Amount in satoshis
  currency        String        @default("BSV")

  // Payment
  paymentAddress  String        @unique
  derivationPath  String        // HD wallet path used

  status          InvoiceStatus @default(PENDING)
  paidAt          DateTime?
  paidAmount      BigInt?

  // Metadata
  dueDate         DateTime
  createdAt       DateTime      @default(now())

  payments        Payment[]

  @@index([tenantId])
  @@index([status])
  @@index([paymentAddress])
  @@map("invoices")
}

model Payment {
  id              String        @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  invoiceId       String        @db.Uuid
  invoice         Invoice       @relation(fields: [invoiceId], references: [id])

  txid            String        @unique
  amount          BigInt        // Amount in satoshis
  confirmations   Int           @default(0)
  status          PaymentStatus @default(PENDING)

  // Block info
  blockHeight     Int?
  blockHash       String?
  blockTime       DateTime?

  createdAt       DateTime      @default(now())
  confirmedAt     DateTime?

  @@index([txid])
  @@index([status])
  @@map("payments")
}

enum SubscriptionStatus {
  PENDING
  TRIALING
  ACTIVE
  PAST_DUE
  CANCELED
  EXPIRED
}

enum InvoiceStatus {
  PENDING
  PAID
  PARTIAL
  OVERDUE
  CANCELED
  REFUNDED
}

enum PaymentStatus {
  PENDING
  CONFIRMING
  CONFIRMED
  FAILED
}
```

## Payment Address Generation

```typescript
// packages/billing/src/address-generator.ts
import { HD, PrivateKey, P2PKH } from '@bsv/sdk';
import { PrismaClient } from '@prisma/client';

export interface PaymentAddressConfig {
  masterPublicKey: string; // xpub for receiving payments
  networkPrefix: 'mainnet' | 'testnet';
}

export class PaymentAddressGenerator {
  private hdKey: HD;

  constructor(
    private prisma: PrismaClient,
    private config: PaymentAddressConfig
  ) {
    this.hdKey = HD.fromString(config.masterPublicKey);
  }

  /**
   * Generate a unique payment address for an invoice
   * Uses BIP44 derivation: m/44'/0'/0'/0/index
   */
  async generateInvoiceAddress(tenantId: string): Promise<{
    address: string;
    derivationPath: string;
  }> {
    // Get next available index
    const lastInvoice = await this.prisma.invoice.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      select: { derivationPath: true },
    });

    let index = 0;
    if (lastInvoice?.derivationPath) {
      const lastIndex = parseInt(
        lastInvoice.derivationPath.split('/').pop() || '0'
      );
      index = lastIndex + 1;
    }

    // Derive child key
    const derivationPath = `m/44'/236'/0'/0/${index}`;
    const childKey = this.hdKey.derive(derivationPath);
    const publicKey = childKey.pubKey;

    // Generate P2PKH address
    const p2pkh = new P2PKH();
    const lockingScript = p2pkh.lock(publicKey.toAddress());
    const address = lockingScript.toAddress(this.config.networkPrefix);

    return {
      address,
      derivationPath,
    };
  }

  /**
   * Generate a static address for the tenant's treasury
   */
  async getTenantTreasuryAddress(tenantId: string): Promise<string> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { bsvAddress: true },
    });

    if (tenant?.bsvAddress) {
      return tenant.bsvAddress;
    }

    // Generate treasury address at special path
    const derivationPath = `m/44'/236'/1'/${this.hashTenantId(tenantId)}/0`;
    const childKey = this.hdKey.derive(derivationPath);
    const publicKey = childKey.pubKey;

    const p2pkh = new P2PKH();
    const lockingScript = p2pkh.lock(publicKey.toAddress());
    const address = lockingScript.toAddress(this.config.networkPrefix);

    // Store treasury address
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { bsvAddress: address },
    });

    return address;
  }

  private hashTenantId(tenantId: string): number {
    // Simple hash to get a consistent integer from tenant ID
    let hash = 0;
    for (let i = 0; i < tenantId.length; i++) {
      hash = ((hash << 5) - hash) + tenantId.charCodeAt(i);
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash) % 2147483647; // Stay within safe range
  }
}
```

## Subscription Service

```typescript
// packages/billing/src/subscription-service.ts
import { PrismaClient, Plan, SubscriptionStatus } from '@prisma/client';
import { PaymentAddressGenerator } from './address-generator';
import { Redis } from '@upstash/redis';

// Plan pricing in satoshis (1 BSV = 100,000,000 satoshis)
const PLAN_PRICING: Record<Plan, { monthly: bigint; yearly: bigint }> = {
  FREE: { monthly: 0n, yearly: 0n },
  STARTER: { monthly: 500000n, yearly: 5000000n }, // ~0.005 BSV/mo
  PROFESSIONAL: { monthly: 2000000n, yearly: 20000000n }, // ~0.02 BSV/mo
  ENTERPRISE: { monthly: 10000000n, yearly: 100000000n }, // ~0.1 BSV/mo
};

export interface CreateSubscriptionInput {
  tenantId: string;
  plan: Plan;
  billingCycle: 'monthly' | 'yearly';
  trialDays?: number;
}

export class SubscriptionService {
  constructor(
    private prisma: PrismaClient,
    private addressGenerator: PaymentAddressGenerator,
    private redis: Redis
  ) {}

  async createSubscription(
    input: CreateSubscriptionInput
  ): Promise<{
    subscription: any;
    invoice: any;
  }> {
    const pricing = PLAN_PRICING[input.plan];
    const amount =
      input.billingCycle === 'yearly' ? pricing.yearly : pricing.monthly;

    const now = new Date();
    const periodEnd = new Date(now);

    if (input.billingCycle === 'yearly') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const trialEndsAt = input.trialDays
      ? new Date(now.getTime() + input.trialDays * 24 * 60 * 60 * 1000)
      : null;

    return this.prisma.$transaction(async (tx) => {
      // Create or update subscription
      const subscription = await tx.subscription.upsert({
        where: { tenantId: input.tenantId },
        update: {
          plan: input.plan,
          status: trialEndsAt ? 'TRIALING' : 'PENDING',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          pricePerMonth: pricing.monthly,
          pricePerYear: pricing.yearly,
          trialEndsAt,
        },
        create: {
          tenantId: input.tenantId,
          plan: input.plan,
          status: trialEndsAt ? 'TRIALING' : 'PENDING',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          pricePerMonth: pricing.monthly,
          pricePerYear: pricing.yearly,
          trialEndsAt,
        },
      });

      // Generate payment address for invoice
      const { address, derivationPath } =
        await this.addressGenerator.generateInvoiceAddress(input.tenantId);

      // Create invoice
      const invoiceNumber = await this.generateInvoiceNumber();
      const invoice = await tx.invoice.create({
        data: {
          tenantId: input.tenantId,
          subscriptionId: subscription.id,
          number: invoiceNumber,
          description: `${input.plan} plan - ${input.billingCycle}`,
          amount,
          paymentAddress: address,
          derivationPath,
          dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), // 7 days
        },
      });

      // Subscribe to address for payment monitoring
      await this.subscribeToAddress(address, invoice.id);

      return { subscription, invoice };
    });
  }

  async handlePaymentReceived(
    txid: string,
    address: string,
    amount: bigint,
    confirmations: number
  ): Promise<void> {
    // Find invoice by payment address
    const invoice = await this.prisma.invoice.findUnique({
      where: { paymentAddress: address },
      include: { subscription: true },
    });

    if (!invoice) {
      console.warn(`No invoice found for address: ${address}`);
      return;
    }

    // Record payment
    await this.prisma.payment.upsert({
      where: { txid },
      update: {
        amount,
        confirmations,
        status: confirmations >= 1 ? 'CONFIRMING' : 'PENDING',
        confirmedAt: confirmations >= 1 ? new Date() : null,
      },
      create: {
        invoiceId: invoice.id,
        txid,
        amount,
        confirmations,
        status: confirmations >= 1 ? 'CONFIRMING' : 'PENDING',
      },
    });

    // Calculate total paid
    const payments = await this.prisma.payment.findMany({
      where: { invoiceId: invoice.id },
    });

    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0n);

    // Update invoice status
    let invoiceStatus: 'PENDING' | 'PARTIAL' | 'PAID' = 'PENDING';
    if (totalPaid >= invoice.amount) {
      invoiceStatus = 'PAID';
    } else if (totalPaid > 0n) {
      invoiceStatus = 'PARTIAL';
    }

    await this.prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        status: invoiceStatus,
        paidAmount: totalPaid,
        paidAt: invoiceStatus === 'PAID' ? new Date() : null,
      },
    });

    // If fully paid, activate subscription
    if (invoiceStatus === 'PAID' && invoice.subscription) {
      await this.activateSubscription(invoice.subscription.id);
    }

    // Emit payment event
    await this.emitPaymentEvent(invoice.tenantId, {
      invoiceId: invoice.id,
      txid,
      amount,
      status: invoiceStatus,
    });
  }

  async activateSubscription(subscriptionId: string): Promise<void> {
    const subscription = await this.prisma.subscription.update({
      where: { id: subscriptionId },
      data: { status: 'ACTIVE' },
      include: { tenant: true },
    });

    // Update tenant plan
    await this.prisma.tenant.update({
      where: { id: subscription.tenantId },
      data: {
        plan: subscription.plan,
        maxUsers: this.getPlanLimits(subscription.plan).maxUsers,
        maxStorage: this.getPlanLimits(subscription.plan).maxStorage,
      },
    });

    // Invalidate tenant cache
    await this.redis.del(`tenant:id:${subscription.tenantId}`);
    await this.redis.del(`tenant:slug:${subscription.tenant.slug}`);

    // Emit activation event
    await this.emitSubscriptionEvent(subscription.tenantId, {
      event: 'subscription.activated',
      plan: subscription.plan,
    });
  }

  async cancelSubscription(
    tenantId: string,
    reason: string
  ): Promise<void> {
    const subscription = await this.prisma.subscription.update({
      where: { tenantId },
      data: {
        status: 'CANCELED',
        canceledAt: new Date(),
        cancelReason: reason,
      },
    });

    // Schedule downgrade at period end
    await this.redis.zadd('subscription:downgrades', {
      score: subscription.currentPeriodEnd.getTime(),
      member: tenantId,
    });

    await this.emitSubscriptionEvent(tenantId, {
      event: 'subscription.canceled',
      effectiveAt: subscription.currentPeriodEnd,
      reason,
    });
  }

  async checkExpiredSubscriptions(): Promise<void> {
    const now = new Date();

    // Find expired subscriptions
    const expired = await this.prisma.subscription.findMany({
      where: {
        status: 'ACTIVE',
        currentPeriodEnd: { lt: now },
      },
      include: { tenant: true },
    });

    for (const subscription of expired) {
      // Check for pending payment
      const pendingInvoice = await this.prisma.invoice.findFirst({
        where: {
          subscriptionId: subscription.id,
          status: 'PENDING',
        },
      });

      if (pendingInvoice) {
        // Mark as past due
        await this.prisma.subscription.update({
          where: { id: subscription.id },
          data: { status: 'PAST_DUE' },
        });

        await this.emitSubscriptionEvent(subscription.tenantId, {
          event: 'subscription.past_due',
          invoiceId: pendingInvoice.id,
        });
      } else {
        // No pending payment - generate renewal invoice
        await this.createRenewalInvoice(subscription.id);
      }
    }
  }

  private async createRenewalInvoice(subscriptionId: string): Promise<void> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { id: subscriptionId },
    });

    if (!subscription) return;

    const { address, derivationPath } =
      await this.addressGenerator.generateInvoiceAddress(subscription.tenantId);

    const invoiceNumber = await this.generateInvoiceNumber();

    await this.prisma.invoice.create({
      data: {
        tenantId: subscription.tenantId,
        subscriptionId: subscription.id,
        number: invoiceNumber,
        description: `${subscription.plan} plan - renewal`,
        amount: subscription.pricePerMonth,
        paymentAddress: address,
        derivationPath,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await this.subscribeToAddress(address, invoiceNumber);
  }

  private getPlanLimits(plan: Plan): { maxUsers: number; maxStorage: bigint } {
    const limits: Record<Plan, { maxUsers: number; maxStorage: bigint }> = {
      FREE: { maxUsers: 3, maxStorage: 1073741824n }, // 1GB
      STARTER: { maxUsers: 10, maxStorage: 10737418240n }, // 10GB
      PROFESSIONAL: { maxUsers: 50, maxStorage: 107374182400n }, // 100GB
      ENTERPRISE: { maxUsers: -1, maxStorage: -1n }, // Unlimited
    };
    return limits[plan];
  }

  private async generateInvoiceNumber(): Promise<string> {
    const count = await this.prisma.invoice.count();
    const prefix = 'INV';
    const year = new Date().getFullYear();
    const number = (count + 1).toString().padStart(6, '0');
    return `${prefix}-${year}-${number}`;
  }

  private async subscribeToAddress(
    address: string,
    invoiceId: string
  ): Promise<void> {
    // Store address -> invoice mapping for payment processor
    await this.redis.set(`payment:address:${address}`, invoiceId, {
      ex: 30 * 24 * 60 * 60, // 30 days
    });

    // Add to monitored addresses set
    await this.redis.sadd('payment:monitored_addresses', address);
  }

  private async emitPaymentEvent(
    tenantId: string,
    data: Record<string, any>
  ): Promise<void> {
    await this.redis.publish('payment:events', JSON.stringify({
      tenantId,
      ...data,
      timestamp: new Date().toISOString(),
    }));
  }

  private async emitSubscriptionEvent(
    tenantId: string,
    data: Record<string, any>
  ): Promise<void> {
    await this.redis.publish('subscription:events', JSON.stringify({
      tenantId,
      ...data,
      timestamp: new Date().toISOString(),
    }));
  }
}
```

## Payment Monitoring with JungleBus

```typescript
// packages/billing/src/payment-monitor.ts
import {
  JungleBusClient,
  type JungleBusSubscription,
  type Transaction as JungleBusTransaction,
} from '@gorillapool/js-junglebus';
import { Transaction } from '@bsv/sdk';
import { Redis } from '@upstash/redis';
import { SubscriptionService } from './subscription-service';

export class PaymentMonitor {
  private jungleBus: JungleBusClient;
  private subscription: JungleBusSubscription | null = null;

  constructor(
    private redis: Redis,
    private subscriptionService: SubscriptionService
  ) {
    this.jungleBus = new JungleBusClient('junglebus.gorillapool.io', {
      protocol: 'protobuf',
      useSSL: true,
    });
  }

  async start(): Promise<void> {
    // Get all monitored addresses
    const addresses = await this.redis.smembers('payment:monitored_addresses');

    if (addresses.length === 0) {
      console.log('No addresses to monitor');
      return;
    }

    console.log(`Monitoring ${addresses.length} payment addresses`);

    // The dashboard subscription defines the server-side address/query filter.
    // The client API takes that subscription ID; it does not accept an address list.
    const subscriptionId = process.env.JUNGLEBUS_SUBSCRIPTION_ID;
    if (!subscriptionId) throw new Error('JUNGLEBUS_SUBSCRIPTION_ID is required');

    const tip = await fetch(
      'https://junglebus.gorillapool.io/v1/block_header/tip'
    ).then((response) => response.json() as Promise<{ height: number }>);

    this.subscription = await this.jungleBus.Subscribe(
      subscriptionId,
      tip.height,
      this.handleTransaction.bind(this),
      undefined,
      (error) => this.handleError(new Error(String(error))),
      this.handleMempool.bind(this),
    );

    console.log(`JungleBus subscription started: ${subscriptionId}`);
  }

  async stop(): Promise<void> {
    if (this.subscription) {
      this.subscription.UnSubscribe();
      this.subscription = null;
    }
  }

  async addAddress(address: string): Promise<void> {
    await this.redis.sadd('payment:monitored_addresses', address);

    // If already running, update subscription
    if (this.subscription) {
      await this.stop();
      await this.start();
    }
  }

  async removeAddress(address: string): Promise<void> {
    await this.redis.srem('payment:monitored_addresses', address);
    await this.redis.del(`payment:address:${address}`);
  }

  private async handleTransaction(event: JungleBusTransaction): Promise<void> {
    console.log(`Confirmed transaction: ${event.id}`);

    try {
      const tx = Transaction.fromHex(event.transaction);
      await this.processTransaction(tx, event.id, event.block_height);
    } catch (error) {
      console.error(`Error processing transaction ${event.id}:`, error);
    }
  }

  private async handleMempool(event: JungleBusTransaction): Promise<void> {
    console.log(`Mempool transaction: ${event.id}`);

    try {
      const tx = Transaction.fromHex(event.transaction);
      await this.processTransaction(tx, event.id, 0);
    } catch (error) {
      console.error(`Error processing mempool tx ${event.id}:`, error);
    }
  }

  private async processTransaction(
    tx: Transaction,
    txid: string,
    confirmations: number
  ): Promise<void> {
    // Check each output for monitored addresses
    for (const output of tx.outputs) {
      const address = output.lockingScript.toAddress();

      // Check if this address is being monitored
      const invoiceId = await this.redis.get<string>(
        `payment:address:${address}`
      );

      if (invoiceId) {
        const amount = BigInt(output.satoshis);

        await this.subscriptionService.handlePaymentReceived(
          txid,
          address,
          amount,
          confirmations
        );

        // If confirmed, remove from monitoring
        if (confirmations >= 1) {
          await this.removeAddress(address);
        }
      }
    }
  }

  private handleError(error: Error): void {
    console.error('JungleBus error:', error);

    // Attempt to reconnect after delay
    setTimeout(async () => {
      try {
        await this.stop();
        await this.start();
      } catch (reconnectError) {
        console.error('JungleBus reconnect failed:', reconnectError);
      }
    }, 5000);
  }
}
```

## API Routes for Billing

```typescript
// apps/api/src/routes/billing.ts
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { getTenantContext } from '@/packages/tenant-core/context';
import { SubscriptionService } from '@/packages/billing';
import { prisma } from '@/lib/prisma';
import { redis } from '@/lib/redis';

const app = new Hono();

const createSubscriptionSchema = z.object({
  plan: z.enum(['STARTER', 'PROFESSIONAL', 'ENTERPRISE']),
  billingCycle: z.enum(['monthly', 'yearly']),
  trialDays: z.number().min(0).max(30).optional(),
});

// Get current subscription
app.get('/subscription', async (c) => {
  const context = getTenantContext();

  const subscription = await prisma.subscription.findUnique({
    where: { tenantId: context.tenantId },
    include: {
      invoices: {
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
    },
  });

  return c.json({ subscription });
});

// Create or update subscription
app.post(
  '/subscription',
  zValidator('json', createSubscriptionSchema),
  async (c) => {
    const context = getTenantContext();
    const input = c.req.valid('json');

    const subscriptionService = new SubscriptionService(
      prisma,
      c.get('addressGenerator'),
      redis
    );

    try {
      const { subscription, invoice } = await subscriptionService.createSubscription({
        tenantId: context.tenantId,
        ...input,
      });

      return c.json({
        subscription,
        invoice: {
          id: invoice.id,
          number: invoice.number,
          amount: invoice.amount.toString(),
          paymentAddress: invoice.paymentAddress,
          dueDate: invoice.dueDate,
        },
      }, 201);
    } catch (error) {
      if (error instanceof Error) {
        return c.json({ error: error.message }, 400);
      }
      throw error;
    }
  }
);

// Cancel subscription
app.delete('/subscription', async (c) => {
  const context = getTenantContext();
  const { reason } = await c.req.json();

  const subscriptionService = new SubscriptionService(
    prisma,
    c.get('addressGenerator'),
    redis
  );

  await subscriptionService.cancelSubscription(context.tenantId, reason);

  return c.json({ success: true });
});

// Get invoices
app.get('/invoices', async (c) => {
  const context = getTenantContext();

  const invoices = await prisma.invoice.findMany({
    where: { tenantId: context.tenantId },
    orderBy: { createdAt: 'desc' },
    include: {
      payments: true,
    },
  });

  return c.json({
    invoices: invoices.map((inv) => ({
      ...inv,
      amount: inv.amount.toString(),
      paidAmount: inv.paidAmount?.toString() || '0',
    })),
  });
});

// Get specific invoice with payment instructions
app.get('/invoices/:id', async (c) => {
  const context = getTenantContext();
  const invoiceId = c.req.param('id');

  const invoice = await prisma.invoice.findFirst({
    where: {
      id: invoiceId,
      tenantId: context.tenantId,
    },
    include: {
      payments: true,
    },
  });

  if (!invoice) {
    return c.json({ error: 'Invoice not found' }, 404);
  }

  // Generate QR code data
  const bsvUri = `bitcoin:${invoice.paymentAddress}?amount=${Number(invoice.amount) / 100000000}`;

  return c.json({
    invoice: {
      ...invoice,
      amount: invoice.amount.toString(),
      paidAmount: invoice.paidAmount?.toString() || '0',
    },
    payment: {
      address: invoice.paymentAddress,
      amountBsv: Number(invoice.amount) / 100000000,
      amountSatoshis: invoice.amount.toString(),
      bsvUri,
    },
  });
});

// Webhook for external payment notification
app.post('/webhook/payment', async (c) => {
  const signature = c.req.header('x-webhook-signature');

  // Verify webhook signature
  if (!verifyWebhookSignature(signature, await c.req.text())) {
    return c.json({ error: 'Invalid signature' }, 401);
  }

  const { txid, address, amount, confirmations } = await c.req.json();

  const subscriptionService = new SubscriptionService(
    prisma,
    c.get('addressGenerator'),
    redis
  );

  await subscriptionService.handlePaymentReceived(
    txid,
    address,
    BigInt(amount),
    confirmations
  );

  return c.json({ success: true });
});

function verifyWebhookSignature(
  signature: string | undefined,
  body: string
): boolean {
  if (!signature) return false;

  // Implement HMAC verification
  const crypto = require('crypto');
  const expectedSignature = crypto
    .createHmac('sha256', process.env.WEBHOOK_SECRET)
    .update(body)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

export default app;
```

## Usage-Based Billing

```typescript
// packages/billing/src/usage-billing.ts
import { PrismaClient } from '@prisma/client';
import { Redis } from '@upstash/redis';

interface UsageMetric {
  tenantId: string;
  metric: string;
  value: number;
  timestamp: Date;
}

export class UsageBillingService {
  constructor(
    private prisma: PrismaClient,
    private redis: Redis
  ) {}

  /**
   * Track usage in real-time
   */
  async trackUsage(
    tenantId: string,
    metric: string,
    value: number = 1
  ): Promise<void> {
    const key = `usage:${tenantId}:${metric}`;
    const period = this.getCurrentPeriod();

    // Increment usage counter
    await this.redis.hincrby(`${key}:${period}`, 'total', value);

    // Track daily breakdown
    const day = new Date().toISOString().split('T')[0];
    await this.redis.hincrby(`${key}:${period}:daily`, day, value);
  }

  /**
   * Get current usage for a tenant
   */
  async getUsage(tenantId: string, metric: string): Promise<{
    current: number;
    limit: number;
    percentage: number;
  }> {
    const key = `usage:${tenantId}:${metric}`;
    const period = this.getCurrentPeriod();

    const current = await this.redis.hget<number>(`${key}:${period}`, 'total') || 0;
    const limit = await this.getUsageLimit(tenantId, metric);

    return {
      current,
      limit,
      percentage: limit > 0 ? (current / limit) * 100 : 0,
    };
  }

  /**
   * Check if tenant is within usage limits
   */
  async checkLimit(tenantId: string, metric: string): Promise<{
    allowed: boolean;
    current: number;
    limit: number;
  }> {
    const { current, limit } = await this.getUsage(tenantId, metric);

    return {
      allowed: limit === -1 || current < limit,
      current,
      limit,
    };
  }

  /**
   * Calculate overage charges at end of billing period
   */
  async calculateOverage(tenantId: string): Promise<{
    overages: Array<{ metric: string; amount: number; charge: bigint }>;
    totalCharge: bigint;
  }> {
    const period = this.getPreviousPeriod();
    const metrics = ['api_calls', 'storage_gb', 'transactions'];

    const overages: Array<{ metric: string; amount: number; charge: bigint }> = [];
    let totalCharge = 0n;

    for (const metric of metrics) {
      const key = `usage:${tenantId}:${metric}:${period}`;
      const used = await this.redis.hget<number>(key, 'total') || 0;
      const limit = await this.getUsageLimit(tenantId, metric);

      if (limit > 0 && used > limit) {
        const overage = used - limit;
        const rate = this.getOverageRate(metric);
        const charge = BigInt(Math.ceil(overage * rate));

        overages.push({ metric, amount: overage, charge });
        totalCharge += charge;
      }
    }

    return { overages, totalCharge };
  }

  /**
   * Generate usage report for invoice
   */
  async generateUsageReport(tenantId: string, period: string): Promise<{
    period: string;
    metrics: Array<{
      metric: string;
      used: number;
      included: number;
      overage: number;
      charge: bigint;
    }>;
    totalCharge: bigint;
  }> {
    const metrics = ['api_calls', 'storage_gb', 'transactions'];
    const report: Array<{
      metric: string;
      used: number;
      included: number;
      overage: number;
      charge: bigint;
    }> = [];

    let totalCharge = 0n;

    for (const metric of metrics) {
      const key = `usage:${tenantId}:${metric}:${period}`;
      const used = await this.redis.hget<number>(key, 'total') || 0;
      const included = await this.getUsageLimit(tenantId, metric);
      const overage = Math.max(0, used - included);
      const charge = BigInt(Math.ceil(overage * this.getOverageRate(metric)));

      report.push({ metric, used, included, overage, charge });
      totalCharge += charge;
    }

    return { period, metrics: report, totalCharge };
  }

  private async getUsageLimit(tenantId: string, metric: string): Promise<number> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { subscription: true },
    });

    if (!tenant?.subscription) return 0;

    const limits: Record<string, Record<string, number>> = {
      FREE: { api_calls: 1000, storage_gb: 1, transactions: 100 },
      STARTER: { api_calls: 10000, storage_gb: 10, transactions: 1000 },
      PROFESSIONAL: { api_calls: 100000, storage_gb: 100, transactions: 10000 },
      ENTERPRISE: { api_calls: -1, storage_gb: -1, transactions: -1 }, // Unlimited
    };

    return limits[tenant.subscription.plan]?.[metric] || 0;
  }

  private getOverageRate(metric: string): number {
    // Rate in satoshis per unit of overage
    const rates: Record<string, number> = {
      api_calls: 1, // 1 satoshi per extra API call
      storage_gb: 10000, // 10,000 satoshis per extra GB
      transactions: 100, // 100 satoshis per extra transaction
    };

    return rates[metric] || 0;
  }

  private getCurrentPeriod(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  private getPreviousPeriod(): string {
    const now = new Date();
    now.setMonth(now.getMonth() - 1);
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}
```

## Hands-on Exercise: Build a BSV Payment System

Create a complete payment processing system for your SaaS application.

### Requirements

1. **Subscription Management**
   - Create subscription with plan selection
   - Generate unique payment addresses
   - Handle plan upgrades/downgrades

2. **Payment Processing**
   - Monitor payment addresses with JungleBus
   - Handle payment confirmations
   - Activate subscriptions on payment

3. **Invoice System**
   - Generate invoices with unique numbers
   - Track payment status
   - Send payment reminders

4. **Usage Tracking**
   - Track API calls per tenant
   - Calculate overages
   - Generate usage reports

### Starter Structure

```
bsv-billing/
+-- packages/
|   +-- billing/
|       +-- src/
|           +-- subscription-service.ts
|           +-- payment-monitor.ts
|           +-- usage-billing.ts
|           +-- address-generator.ts
+-- apps/
|   +-- api/
|       +-- src/
|           +-- routes/
|               +-- billing.ts
|               +-- webhooks.ts
+-- scripts/
    +-- process-expired.ts
    +-- generate-invoices.ts
```

## Quiz

### Question 1
Why is BSV particularly well-suited for SaaS subscription payments?

A) Higher transaction fees than credit cards
B) Near-zero fees, instant settlement, and no chargebacks
C) Better fraud protection
D) More user-friendly checkout

### Question 2
What is the purpose of generating a unique payment address per invoice?

A) For marketing tracking
B) To enable automatic payment attribution without requiring payment IDs
C) To improve security
D) To reduce transaction fees

### Question 3
How does JungleBus help with payment monitoring?

A) It processes credit card payments
B) It provides real-time notifications when transactions are sent to monitored addresses
C) It generates payment addresses
D) It handles refunds

### Question 4
In usage-based billing, why is overage calculated at the end of the billing period?

A) To reduce real-time processing load
B) To give customers the full period to use their allocation before charging extra
C) Because BSV transactions are slow
D) To simplify accounting

### Question 5
What should happen when a subscription payment is confirmed?

A) Send a thank you email only
B) Update subscription status, update tenant plan, invalidate cache, and emit events
C) Delete the invoice
D) Generate a new address immediately

## Quiz Answers

1. **B** - BSV offers near-zero fees (fractions of a cent vs 2-3% for credit cards), instant settlement (vs days), and immutable payments (no chargebacks or disputes).

2. **B** - Unique addresses per invoice allow automatic payment attribution. When BSV is received at an address, the system knows exactly which invoice was paid without needing memo fields or payment IDs.

3. **B** - JungleBus provides real-time notifications via WebSocket when transactions involving monitored addresses are broadcast or confirmed, enabling instant payment detection.

4. **B** - End-of-period calculation allows customers to use their full allocation. If they stay within limits, no overage is charged. This is fairer than blocking access mid-month.

5. **B** - Payment confirmation triggers a chain of updates: subscription activation, tenant plan update, cache invalidation (for immediate effect), and event emission (for notifications and integrations).

## Summary

In this lesson, you learned:

- **BSV Payment Advantages** - Low fees, instant settlement, and programmable payments
- **Address Generation** - Creating unique addresses for each invoice using HD wallets
- **Payment Monitoring** - Using JungleBus to detect and confirm payments
- **Subscription Lifecycle** - Managing trials, activation, renewal, and cancellation
- **Usage Billing** - Tracking metrics and calculating overages

## Next Steps

In [Lesson 5: Compliance and Data Residency](./lesson-05-compliance.md), you will learn how to:
- Navigate privacy regulations (GDPR, CCPA)
- Implement data residency requirements
- Build audit logging systems
- Handle data export and deletion requests

---

Next: [Lesson 5 - Compliance, Privacy, and Data Residency](./lesson-05-compliance.md)
