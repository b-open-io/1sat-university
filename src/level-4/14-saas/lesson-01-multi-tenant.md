# Lesson 1: Multi-tenant Architecture Patterns

## Learning Objectives

By the end of this lesson, you will be able to:

1. Define multi-tenancy and explain its benefits for BSV applications
2. Compare isolation strategies: shared, schema-per-tenant, and database-per-tenant
3. Implement tenant context propagation through your application
4. Design tenant-aware services with proper isolation
5. Handle tenant lifecycle events (creation, suspension, deletion)

## What is Multi-tenancy?

Multi-tenancy is an architecture where a single instance of software serves multiple customers (tenants). Each tenant's data is isolated and invisible to other tenants, while sharing the same application infrastructure.

```
                         MULTI-TENANT ARCHITECTURE
+-------------------------------------------------------------------------+
|                         SINGLE APPLICATION                              |
|  +-------------------------------------------------------------------+  |
|  |                      Shared Codebase                              |  |
|  |   [Authentication]  [Business Logic]  [API Routes]  [UI]         |  |
|  +-------------------------------------------------------------------+  |
|                                  |                                      |
|                    +-------------+-------------+                        |
|                    |             |             |                        |
|                    v             v             v                        |
|              +---------+   +---------+   +---------+                    |
|              | Tenant A|   | Tenant B|   | Tenant C|                    |
|              |  Data   |   |  Data   |   |  Data   |                    |
|              +---------+   +---------+   +---------+                    |
+-------------------------------------------------------------------------+

Benefits:
- Single codebase to maintain
- Shared infrastructure costs
- Faster feature rollout
- Centralized operations
```

### Why Multi-tenancy for BSV Platforms?

BSV applications benefit particularly from multi-tenant architecture:

| Benefit | BSV Application Example |
|---------|------------------------|
| Shared Infrastructure | Single JungleBus subscription for all tenants |
| Cost Efficiency | Shared node connections and indexers |
| Network Effects | Cross-tenant marketplaces and trading |
| Unified Identity | BAP identities work across tenant boundaries |
| Payment Rails | Single treasury for subscription processing |

## Isolation Strategies

### Strategy 1: Shared Database with Row-Level Isolation

All tenants share the same database tables. Each row contains a `tenant_id` column for isolation.

```
+-------------------------------------------------------------------+
|                    SHARED DATABASE                                |
|                                                                   |
|  users table                                                      |
|  +-------+----------+------------+--------+                       |
|  | id    | tenant_id| email      | name   |                       |
|  +-------+----------+------------+--------+                       |
|  | 1     | acme     | a@acme.com | Alice  |                       |
|  | 2     | acme     | b@acme.com | Bob    |                       |
|  | 3     | globex   | c@glo.com  | Carol  |                       |
|  +-------+----------+------------+--------+                       |
|                                                                   |
|  Every query includes: WHERE tenant_id = ?                        |
+-------------------------------------------------------------------+
```

**Implementation with Prisma:**

```typescript
// packages/database/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Tenant {
  id          String   @id @default(cuid())
  slug        String   @unique
  name        String
  plan        Plan     @default(FREE)
  status      TenantStatus @default(ACTIVE)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // Relations
  users       User[]
  wallets     Wallet[]
  settings    TenantSettings?
}

model User {
  id          String   @id @default(cuid())
  tenantId    String
  tenant      Tenant   @relation(fields: [tenantId], references: [id])

  // BAP Identity
  bapId       String?  @unique
  address     String?

  email       String
  role        UserRole @default(MEMBER)
  createdAt   DateTime @default(now())

  @@unique([tenantId, email])
  @@index([tenantId])
}

model Wallet {
  id          String   @id @default(cuid())
  tenantId    String
  tenant      Tenant   @relation(fields: [tenantId], references: [id])

  address     String
  label       String
  balance     BigInt   @default(0)

  @@index([tenantId])
}

enum Plan {
  FREE
  STARTER
  PROFESSIONAL
  ENTERPRISE
}

enum TenantStatus {
  ACTIVE
  SUSPENDED
  DELETED
}

enum UserRole {
  OWNER
  ADMIN
  MEMBER
  READONLY
}
```

**Tenant-Scoped Repository:**

```typescript
// packages/tenant-core/src/repository.ts
import { PrismaClient, Prisma } from '@prisma/client';

export class TenantRepository<T> {
  constructor(
    private prisma: PrismaClient,
    private tenantId: string,
    private model: keyof PrismaClient
  ) {}

  private get delegate() {
    return this.prisma[this.model] as any;
  }

  async findMany(args?: Prisma.SelectSubset<any, any>) {
    return this.delegate.findMany({
      ...args,
      where: {
        ...args?.where,
        tenantId: this.tenantId,
      },
    });
  }

  async findUnique(args: { where: any }) {
    const result = await this.delegate.findUnique(args);

    // Verify tenant ownership
    if (result && result.tenantId !== this.tenantId) {
      throw new Error('Access denied: resource belongs to another tenant');
    }

    return result;
  }

  async create(args: { data: any }) {
    return this.delegate.create({
      ...args,
      data: {
        ...args.data,
        tenantId: this.tenantId,
      },
    });
  }

  async update(args: { where: any; data: any }) {
    // First verify ownership
    const existing = await this.findUnique({ where: args.where });
    if (!existing) {
      throw new Error('Resource not found');
    }

    return this.delegate.update(args);
  }

  async delete(args: { where: any }) {
    // Verify ownership before delete
    const existing = await this.findUnique({ where: args.where });
    if (!existing) {
      throw new Error('Resource not found');
    }

    return this.delegate.delete(args);
  }
}
```

### Strategy 2: Schema-Per-Tenant

Each tenant gets a separate PostgreSQL schema within the same database.

```
+-------------------------------------------------------------------+
|                      SINGLE DATABASE                              |
|                                                                   |
|  +-------------------+  +-------------------+  +----------------+ |
|  | Schema: acme      |  | Schema: globex    |  | Schema: public | |
|  | +---------------+ |  | +---------------+ |  | +------------+ | |
|  | | users         | |  | | users         | |  | | tenants    | | |
|  | | wallets       | |  | | wallets       | |  | | plans      | | |
|  | | transactions  | |  | | transactions  | |  | +------------+ | |
|  | +---------------+ |  | +---------------+ |                    |
|  +-------------------+  +-------------------+                    |
+-------------------------------------------------------------------+
```

**Implementation:**

```typescript
// packages/tenant-core/src/schema-manager.ts
import { PrismaClient } from '@prisma/client';

export class SchemaManager {
  constructor(private prisma: PrismaClient) {}

  async createTenantSchema(tenantSlug: string): Promise<void> {
    const schemaName = this.sanitizeSchemaName(tenantSlug);

    // Create schema
    await this.prisma.$executeRawUnsafe(
      `CREATE SCHEMA IF NOT EXISTS "${schemaName}"`
    );

    // Create tables in new schema
    await this.prisma.$executeRawUnsafe(`
      SET search_path TO "${schemaName}";

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        bap_id TEXT UNIQUE,
        address TEXT,
        email TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'MEMBER',
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS wallets (
        id TEXT PRIMARY KEY,
        address TEXT NOT NULL,
        label TEXT,
        balance BIGINT DEFAULT 0
      );

      CREATE INDEX idx_users_email ON users(email);
      CREATE INDEX idx_wallets_address ON wallets(address);
    `);
  }

  async switchToTenantSchema(tenantSlug: string): Promise<void> {
    const schemaName = this.sanitizeSchemaName(tenantSlug);
    await this.prisma.$executeRawUnsafe(
      `SET search_path TO "${schemaName}", public`
    );
  }

  async dropTenantSchema(tenantSlug: string): Promise<void> {
    const schemaName = this.sanitizeSchemaName(tenantSlug);
    await this.prisma.$executeRawUnsafe(
      `DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`
    );
  }

  private sanitizeSchemaName(slug: string): string {
    // Only allow alphanumeric and underscores
    return slug.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
  }
}

// Usage with connection pooling
export class TenantConnection {
  private static pools = new Map<string, PrismaClient>();

  static async getClient(tenantSlug: string): Promise<PrismaClient> {
    const schemaName = tenantSlug.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();

    if (!this.pools.has(schemaName)) {
      const client = new PrismaClient({
        datasources: {
          db: {
            url: `${process.env.DATABASE_URL}?schema=${schemaName}`,
          },
        },
      });

      await client.$connect();
      this.pools.set(schemaName, client);
    }

    return this.pools.get(schemaName)!;
  }

  static async disconnect(tenantSlug: string): Promise<void> {
    const client = this.pools.get(tenantSlug);
    if (client) {
      await client.$disconnect();
      this.pools.delete(tenantSlug);
    }
  }
}
```

### Strategy 3: Database-Per-Tenant

Each tenant gets a completely separate database instance.

```
+-------------------------------------------------------------------+
|                     RAILWAY INFRASTRUCTURE                        |
|                                                                   |
|  +----------------+  +----------------+  +----------------+       |
|  | acme-db        |  | globex-db      |  | wayne-db       |       |
|  | PostgreSQL     |  | PostgreSQL     |  | PostgreSQL     |       |
|  |                |  |                |  |                |       |
|  | - users        |  | - users        |  | - users        |       |
|  | - wallets      |  | - wallets      |  | - wallets      |       |
|  | - transactions |  | - transactions |  | - transactions |       |
|  +----------------+  +----------------+  +----------------+       |
|                                                                   |
|  +----------------------------------------------------------+    |
|  |                   Control Plane DB                        |    |
|  |  - tenants table (id, slug, db_url, status, plan)        |    |
|  +----------------------------------------------------------+    |
+-------------------------------------------------------------------+
```

**Railway Database Provisioning:**

```typescript
// packages/tenant-core/src/database-provisioner.ts
import { Railway } from '@railway/sdk';

interface DatabaseCredentials {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  connectionUrl: string;
}

export class DatabaseProvisioner {
  private railway: Railway;

  constructor() {
    this.railway = new Railway({
      token: process.env.RAILWAY_API_TOKEN!,
    });
  }

  async provisionDatabase(tenantSlug: string): Promise<DatabaseCredentials> {
    // Create a new Railway PostgreSQL service
    const service = await this.railway.services.create({
      projectId: process.env.RAILWAY_PROJECT_ID!,
      name: `db-${tenantSlug}`,
      source: {
        image: 'postgres:15-alpine',
      },
    });

    // Wait for database to be ready
    await this.waitForService(service.id);

    // Get connection details
    const variables = await this.railway.variables.list({
      serviceId: service.id,
    });

    const credentials: DatabaseCredentials = {
      host: variables.PGHOST,
      port: parseInt(variables.PGPORT),
      database: variables.PGDATABASE,
      username: variables.PGUSER,
      password: variables.PGPASSWORD,
      connectionUrl: variables.DATABASE_URL,
    };

    // Run migrations on new database
    await this.runMigrations(credentials.connectionUrl);

    return credentials;
  }

  async deprovisionDatabase(tenantSlug: string): Promise<void> {
    const services = await this.railway.services.list({
      projectId: process.env.RAILWAY_PROJECT_ID!,
    });

    const service = services.find(s => s.name === `db-${tenantSlug}`);
    if (service) {
      await this.railway.services.delete({ serviceId: service.id });
    }
  }

  private async waitForService(serviceId: string): Promise<void> {
    const maxAttempts = 30;
    let attempts = 0;

    while (attempts < maxAttempts) {
      const service = await this.railway.services.get({ serviceId });

      if (service.status === 'RUNNING') {
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 2000));
      attempts++;
    }

    throw new Error('Database provisioning timed out');
  }

  private async runMigrations(connectionUrl: string): Promise<void> {
    const { execSync } = await import('child_process');

    execSync('bunx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: connectionUrl },
    });
  }
}
```

### Choosing the Right Strategy

```
                    ISOLATION STRATEGY DECISION TREE

                              START
                                |
                                v
                    +------------------------+
                    | Enterprise customers   |
                    | with strict isolation? |
                    +------------------------+
                         |            |
                        YES          NO
                         |            |
                         v            v
              +----------------+  +------------------------+
              | Database per   |  | More than 100 tenants  |
              | Tenant         |  | expected?              |
              +----------------+  +------------------------+
                                      |            |
                                     YES          NO
                                      |            |
                                      v            v
                            +-------------+  +-------------+
                            | Shared DB   |  | Schema per  |
                            | (Row-level) |  | Tenant      |
                            +-------------+  +-------------+
```

**Comparison Table:**

| Factor | Shared DB | Schema/Tenant | DB/Tenant |
|--------|-----------|---------------|-----------|
| Setup Complexity | Low | Medium | High |
| Query Complexity | Medium | Low | Low |
| Backup Granularity | Low | Medium | High |
| Resource Isolation | None | Partial | Full |
| Cost per Tenant | Lowest | Medium | Highest |
| Scalability | Highest | High | Medium |
| Data Migration | Hardest | Medium | Easiest |
| Compliance | Harder | Easier | Easiest |

## Tenant Context Propagation

The tenant context must flow through every layer of your application.

```
                    TENANT CONTEXT FLOW

    Request                                              Response
       |                                                    ^
       v                                                    |
+-------------+                                      +-------------+
|  Edge       |  Extract tenant from                 |  Edge       |
|  Middleware |  subdomain/header                    |  Response   |
+-------------+                                      +-------------+
       |                                                    ^
       | TenantContext                                      |
       v                                                    |
+-------------+                                      +-------------+
|  API Route  |  Inject into                         |  API Route  |
|  Handler    |  service calls                       |  Handler    |
+-------------+                                      +-------------+
       |                                                    ^
       | TenantContext                                      |
       v                                                    |
+-------------+                                      +-------------+
|  Business   |  Filter queries                      |  Business   |
|  Services   |  by tenant                           |  Services   |
+-------------+                                      +-------------+
       |                                                    ^
       | TenantContext                                      |
       v                                                    |
+-------------+                                      +-------------+
|  Repository |  Apply tenant_id                     |  Repository |
|  Layer      |  to all operations                   |  Layer      |
+-------------+                                      +-------------+
```

**Implementation with AsyncLocalStorage:**

```typescript
// packages/tenant-core/src/context.ts
import { AsyncLocalStorage } from 'node:async_hooks';

export interface TenantContext {
  tenantId: string;
  tenantSlug: string;
  plan: 'FREE' | 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
  features: Set<string>;
  userId?: string;
  userRole?: string;
}

const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function runWithTenant<T>(
  context: TenantContext,
  fn: () => T
): T {
  return tenantStorage.run(context, fn);
}

export function getTenantContext(): TenantContext {
  const context = tenantStorage.getStore();
  if (!context) {
    throw new Error('No tenant context available. Ensure request is wrapped with runWithTenant()');
  }
  return context;
}

export function getTenantContextOptional(): TenantContext | undefined {
  return tenantStorage.getStore();
}

// Higher-order function for tenant-aware services
export function withTenant<T extends any[], R>(
  fn: (context: TenantContext, ...args: T) => R
): (...args: T) => R {
  return (...args: T) => {
    const context = getTenantContext();
    return fn(context, ...args);
  };
}
```

**Express/Hono Middleware:**

```typescript
// packages/tenant-core/src/middleware.ts
import { Context, Next } from 'hono';
import { runWithTenant, TenantContext } from './context';
import { TenantService } from './service';

export function tenantMiddleware(tenantService: TenantService) {
  return async (c: Context, next: Next) => {
    // Extract tenant from subdomain
    const host = c.req.header('host') || '';
    const subdomain = extractSubdomain(host);

    if (!subdomain) {
      return c.json({ error: 'Tenant not specified' }, 400);
    }

    // Look up tenant
    const tenant = await tenantService.getBySlug(subdomain);

    if (!tenant) {
      return c.json({ error: 'Tenant not found' }, 404);
    }

    if (tenant.status === 'SUSPENDED') {
      return c.json({ error: 'Tenant account suspended' }, 403);
    }

    if (tenant.status === 'DELETED') {
      return c.json({ error: 'Tenant not found' }, 404);
    }

    // Build context
    const context: TenantContext = {
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      plan: tenant.plan,
      features: new Set(tenant.features || []),
    };

    // Store in request for type-safe access
    c.set('tenant', context);

    // Run handler with tenant context
    return runWithTenant(context, () => next());
  };
}

function extractSubdomain(host: string): string | null {
  // Remove port if present
  const hostname = host.split(':')[0];

  // Handle localhost
  if (hostname === 'localhost') {
    return null;
  }

  // Extract subdomain
  const parts = hostname.split('.');

  // Expecting: subdomain.domain.tld
  if (parts.length >= 3) {
    return parts[0];
  }

  return null;
}
```

**Vercel Edge Middleware:**

```typescript
// middleware.ts (Vercel Edge)
import { NextRequest, NextResponse } from 'next/server';

export const config = {
  matcher: ['/((?!api/public|_next/static|_next/image|favicon.ico).*)'],
};

export async function middleware(request: NextRequest) {
  const hostname = request.headers.get('host') || '';

  // Extract tenant slug from subdomain
  const tenantSlug = extractTenantSlug(hostname);

  if (!tenantSlug) {
    // Redirect to marketing site or show landing page
    return NextResponse.rewrite(new URL('/landing', request.url));
  }

  // Validate tenant exists (cache this in Edge Config or KV)
  const tenant = await getTenantFromEdgeCache(tenantSlug);

  if (!tenant) {
    return NextResponse.rewrite(new URL('/404', request.url));
  }

  // Add tenant info to headers for downstream processing
  const response = NextResponse.next();
  response.headers.set('x-tenant-id', tenant.id);
  response.headers.set('x-tenant-slug', tenantSlug);
  response.headers.set('x-tenant-plan', tenant.plan);

  return response;
}

function extractTenantSlug(hostname: string): string | null {
  // Handle different environments
  const baseDomain = process.env.BASE_DOMAIN || 'yourapp.com';

  // Remove port
  const host = hostname.split(':')[0];

  // Check if it's a subdomain of our base domain
  if (host.endsWith(`.${baseDomain}`)) {
    return host.replace(`.${baseDomain}`, '');
  }

  // Check for custom domains in Edge Config
  // This would query Vercel Edge Config or similar
  return null;
}

async function getTenantFromEdgeCache(slug: string) {
  // Use Vercel Edge Config for fast lookups
  const { get } = await import('@vercel/edge-config');
  return get(`tenant:${slug}`);
}
```

## Tenant Service Implementation

```typescript
// packages/tenant-core/src/service.ts
import { PrismaClient, Tenant, TenantStatus, Plan } from '@prisma/client';
import { Redis } from '@upstash/redis';

export interface CreateTenantInput {
  slug: string;
  name: string;
  ownerEmail: string;
  ownerBapId?: string;
  plan?: Plan;
}

export interface TenantWithOwner extends Tenant {
  owner?: {
    id: string;
    email: string;
    bapId: string | null;
  };
}

export class TenantService {
  constructor(
    private prisma: PrismaClient,
    private redis: Redis
  ) {}

  async create(input: CreateTenantInput): Promise<TenantWithOwner> {
    // Validate slug format
    if (!/^[a-z0-9-]+$/.test(input.slug)) {
      throw new Error('Slug must contain only lowercase letters, numbers, and hyphens');
    }

    // Check reserved slugs
    const reserved = ['www', 'api', 'admin', 'app', 'dashboard', 'mail'];
    if (reserved.includes(input.slug)) {
      throw new Error('This subdomain is reserved');
    }

    // Check uniqueness
    const existing = await this.prisma.tenant.findUnique({
      where: { slug: input.slug },
    });

    if (existing) {
      throw new Error('A tenant with this slug already exists');
    }

    // Create tenant with owner in transaction
    const tenant = await this.prisma.$transaction(async (tx) => {
      const newTenant = await tx.tenant.create({
        data: {
          slug: input.slug,
          name: input.name,
          plan: input.plan || 'FREE',
          status: 'ACTIVE',
        },
      });

      // Create owner user
      const owner = await tx.user.create({
        data: {
          tenantId: newTenant.id,
          email: input.ownerEmail,
          bapId: input.ownerBapId,
          role: 'OWNER',
        },
      });

      // Create default settings
      await tx.tenantSettings.create({
        data: {
          tenantId: newTenant.id,
          timezone: 'UTC',
          currency: 'BSV',
        },
      });

      return { ...newTenant, owner };
    });

    // Cache tenant for fast lookups
    await this.cacheTenat(tenant);

    // Emit tenant created event
    await this.emitEvent('tenant.created', {
      tenantId: tenant.id,
      slug: tenant.slug,
      plan: tenant.plan,
    });

    return tenant;
  }

  async getBySlug(slug: string): Promise<Tenant | null> {
    // Try cache first
    const cached = await this.redis.get<Tenant>(`tenant:slug:${slug}`);
    if (cached) {
      return cached;
    }

    // Query database
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug },
    });

    if (tenant) {
      await this.cacheTenat(tenant);
    }

    return tenant;
  }

  async getById(id: string): Promise<Tenant | null> {
    const cached = await this.redis.get<Tenant>(`tenant:id:${id}`);
    if (cached) {
      return cached;
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
    });

    if (tenant) {
      await this.cacheTenat(tenant);
    }

    return tenant;
  }

  async updatePlan(tenantId: string, plan: Plan): Promise<Tenant> {
    const tenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { plan },
    });

    await this.invalidateCache(tenant);
    await this.cacheTenat(tenant);

    await this.emitEvent('tenant.plan_changed', {
      tenantId,
      plan,
    });

    return tenant;
  }

  async suspend(tenantId: string, reason: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        status: 'SUSPENDED',
        suspendedAt: new Date(),
        suspendReason: reason,
      },
    });

    await this.invalidateCache(tenant);

    await this.emitEvent('tenant.suspended', {
      tenantId,
      reason,
    });

    return tenant;
  }

  async reactivate(tenantId: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        status: 'ACTIVE',
        suspendedAt: null,
        suspendReason: null,
      },
    });

    await this.cacheTenat(tenant);

    await this.emitEvent('tenant.reactivated', {
      tenantId,
    });

    return tenant;
  }

  async delete(tenantId: string): Promise<void> {
    // Soft delete - mark as deleted
    const tenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        status: 'DELETED',
        deletedAt: new Date(),
      },
    });

    await this.invalidateCache(tenant);

    await this.emitEvent('tenant.deleted', {
      tenantId,
    });

    // Schedule hard delete after retention period (e.g., 30 days)
    await this.redis.zadd('tenant:deletion_queue', {
      score: Date.now() + 30 * 24 * 60 * 60 * 1000,
      member: tenantId,
    });
  }

  private async cacheTenat(tenant: Tenant): Promise<void> {
    const ttl = 300; // 5 minutes

    await Promise.all([
      this.redis.setex(`tenant:slug:${tenant.slug}`, ttl, tenant),
      this.redis.setex(`tenant:id:${tenant.id}`, ttl, tenant),
    ]);
  }

  private async invalidateCache(tenant: Tenant): Promise<void> {
    await Promise.all([
      this.redis.del(`tenant:slug:${tenant.slug}`),
      this.redis.del(`tenant:id:${tenant.id}`),
    ]);
  }

  private async emitEvent(type: string, data: Record<string, any>): Promise<void> {
    await this.redis.publish('tenant:events', JSON.stringify({
      type,
      data,
      timestamp: new Date().toISOString(),
    }));
  }
}
```

## Hands-on Exercise: Build a Tenant Provisioning System

Create a complete tenant provisioning system with the following features:

### Requirements

1. **Tenant Registration API**
   - Validate slug format and uniqueness
   - Create tenant with owner user
   - Initialize default settings
   - Send welcome email

2. **Tenant Dashboard API**
   - Get tenant details
   - Update tenant settings
   - View usage statistics

3. **Admin APIs**
   - List all tenants
   - Suspend/reactivate tenants
   - Change tenant plans

### Starter Code

```typescript
// apps/web/src/app/api/tenants/route.ts
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { TenantService } from '@/packages/tenant-core';
import { getTenantContext } from '@/packages/tenant-core/context';

const app = new Hono();

const createTenantSchema = z.object({
  slug: z.string()
    .min(3)
    .max(63)
    .regex(/^[a-z0-9-]+$/, 'Only lowercase letters, numbers, and hyphens'),
  name: z.string().min(1).max(255),
  ownerEmail: z.string().email(),
  ownerBapId: z.string().optional(),
});

// POST /api/tenants - Create new tenant
app.post(
  '/',
  zValidator('json', createTenantSchema),
  async (c) => {
    const input = c.req.valid('json');
    const tenantService = c.get('tenantService') as TenantService;

    try {
      const tenant = await tenantService.create(input);

      return c.json({
        success: true,
        tenant: {
          id: tenant.id,
          slug: tenant.slug,
          name: tenant.name,
          plan: tenant.plan,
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

// GET /api/tenants/me - Get current tenant
app.get('/me', async (c) => {
  const context = getTenantContext();
  const tenantService = c.get('tenantService') as TenantService;

  const tenant = await tenantService.getById(context.tenantId);

  if (!tenant) {
    return c.json({ error: 'Tenant not found' }, 404);
  }

  return c.json({ tenant });
});

export default app;
```

### Exercise Tasks

1. Implement the complete tenant provisioning flow
2. Add input validation for all endpoints
3. Implement caching with Redis
4. Add event emission for tenant lifecycle events
5. Create admin endpoints for tenant management
6. Write tests for the tenant service

## Quiz

### Question 1
What is the primary advantage of database-per-tenant isolation?

A) Lower infrastructure costs
B) Simpler query logic
C) Complete data isolation and easier compliance
D) Faster query performance

### Question 2
In the shared database model, how is tenant isolation typically achieved?

A) Using separate database connections
B) Adding a tenant_id column to every table
C) Using database views
D) Encrypting data per tenant

### Question 3
What is the purpose of AsyncLocalStorage in tenant context propagation?

A) To store tenant data permanently
B) To pass tenant context through async operations without explicit parameter passing
C) To encrypt tenant data
D) To cache tenant information

### Question 4
When should you use schema-per-tenant instead of shared database?

A) When you have millions of tenants
B) When you need per-tenant backup/restore and moderate isolation
C) When cost is the primary concern
D) When you only have one tenant

### Question 5
What should happen when a tenant is suspended?

A) Immediately delete all tenant data
B) Block access but preserve data for potential reactivation
C) Move data to cold storage
D) Notify other tenants

## Quiz Answers

1. **C** - Database-per-tenant provides complete data isolation, making compliance with data residency and privacy regulations much easier.

2. **B** - Shared database isolation uses a tenant_id column on every table, with all queries filtered by this column.

3. **B** - AsyncLocalStorage allows the tenant context to flow through async call stacks without passing it as a parameter to every function.

4. **B** - Schema-per-tenant is ideal when you need better isolation than shared database (for compliance or per-tenant backup) but don't need the full overhead of database-per-tenant.

5. **B** - Suspended tenants should have their access blocked but data preserved, allowing reactivation if the suspension is resolved.

## Summary

In this lesson, you learned:

- **Multi-tenant Architecture** - How to serve multiple customers from a single application
- **Isolation Strategies** - Shared database, schema-per-tenant, and database-per-tenant approaches
- **Context Propagation** - Using AsyncLocalStorage to flow tenant context through your application
- **Tenant Services** - Building tenant lifecycle management with caching and events

## Next Steps

In [Lesson 2: Subdomain Routing](./lesson-02-subdomain-routing.md), you will learn how to:
- Implement subdomain-based tenant resolution
- Handle custom domains
- Build Edge middleware for fast tenant identification
- Set up DNS and SSL for multi-tenant subdomains

---

Next: [Lesson 2 - Subdomain Routing and Tenant Isolation](./lesson-02-subdomain-routing.md)
