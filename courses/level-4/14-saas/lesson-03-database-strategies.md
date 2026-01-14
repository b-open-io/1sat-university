# Lesson 3: Database Strategies and Payload CMS

## Learning Objectives

By the end of this lesson, you will be able to:

1. Design database schemas optimized for multi-tenant applications
2. Implement row-level security policies in PostgreSQL
3. Configure Payload CMS for multi-tenant content management
4. Handle database migrations across tenant databases
5. Optimize queries for tenant-scoped data access

## Database Architecture Patterns

### Pattern 1: Shared Database with Tenant Column

The most common and cost-effective approach for SaaS applications.

```
                    SHARED DATABASE ARCHITECTURE

+------------------------------------------------------------------------+
|                         POSTGRESQL DATABASE                             |
|                                                                        |
|  +------------------------------------------------------------------+  |
|  |                        tenants table                              |  |
|  | id | slug    | name      | plan         | status  | created_at   |  |
|  |----|---------|-----------|--------------|---------|--------------|  |
|  | t1 | acme    | Acme Inc  | PROFESSIONAL | ACTIVE  | 2024-01-01   |  |
|  | t2 | globex  | Globex    | STARTER      | ACTIVE  | 2024-02-15   |  |
|  | t3 | wayne   | Wayne Ent | ENTERPRISE   | ACTIVE  | 2024-03-01   |  |
|  +------------------------------------------------------------------+  |
|                                    |                                   |
|           +------------------------+------------------------+          |
|           |                        |                        |          |
|           v                        v                        v          |
|  +----------------+      +----------------+      +----------------+    |
|  | users          |      | wallets        |      | content        |    |
|  | +tenant_id     |      | +tenant_id     |      | +tenant_id     |    |
|  | +email         |      | +address       |      | +title         |    |
|  | +role          |      | +balance       |      | +body          |    |
|  +----------------+      +----------------+      +----------------+    |
|                                                                        |
|  Every table has tenant_id -> automatic filtering                      |
+------------------------------------------------------------------------+
```

### Schema Design with Prisma

```prisma
// packages/database/schema.prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["multiSchema", "postgresqlExtensions"]
}

datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [uuid_ossp(map: "uuid-ossp")]
}

// Core tenant model
model Tenant {
  id              String        @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  slug            String        @unique @db.VarChar(63)
  name            String        @db.VarChar(255)
  plan            Plan          @default(FREE)
  status          TenantStatus  @default(ACTIVE)

  // Billing
  stripeCustomerId String?      @unique
  bsvAddress       String?      @unique

  // Limits based on plan
  maxUsers         Int          @default(5)
  maxStorage       BigInt       @default(1073741824) // 1GB in bytes

  // Metadata
  createdAt        DateTime     @default(now())
  updatedAt        DateTime     @updatedAt
  deletedAt        DateTime?

  // Relations
  users            User[]
  wallets          Wallet[]
  content          Content[]
  subscriptions    Subscription[]
  invoices         Invoice[]
  auditLogs        AuditLog[]
  settings         TenantSettings?

  @@index([status])
  @@index([plan])
  @@map("tenants")
}

model TenantSettings {
  id              String   @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String   @unique @db.Uuid
  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  timezone        String   @default("UTC")
  currency        String   @default("BSV")
  locale          String   @default("en-US")

  // Feature flags
  features        Json     @default("{}")

  // Branding
  logo            String?
  primaryColor    String?
  customCss       String?

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  @@map("tenant_settings")
}

model User {
  id              String     @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String     @db.Uuid
  tenant          Tenant     @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  // Identity
  email           String
  bapId           String?    @unique
  address         String?

  // Profile
  name            String?
  avatar          String?

  // Access
  role            UserRole   @default(MEMBER)
  status          UserStatus @default(ACTIVE)

  // Metadata
  lastLoginAt     DateTime?
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt

  // Relations
  sessions        Session[]
  auditLogs       AuditLog[]

  @@unique([tenantId, email])
  @@index([tenantId])
  @@index([bapId])
  @@map("users")
}

model Wallet {
  id              String   @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String   @db.Uuid
  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  address         String
  label           String?
  balance         BigInt   @default(0)

  // Key derivation path for HD wallets
  derivationPath  String?

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // Relations
  transactions    Transaction[]

  @@unique([tenantId, address])
  @@index([tenantId])
  @@map("wallets")
}

model Transaction {
  id              String            @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  walletId        String            @db.Uuid
  wallet          Wallet            @relation(fields: [walletId], references: [id])

  txid            String            @unique
  type            TransactionType
  amount          BigInt
  fee             BigInt            @default(0)
  status          TransactionStatus @default(PENDING)

  // BSV specific
  blockHeight     Int?
  blockHash       String?
  confirmations   Int               @default(0)

  metadata        Json?
  createdAt       DateTime          @default(now())
  confirmedAt     DateTime?

  @@index([walletId])
  @@index([txid])
  @@map("transactions")
}

model Content {
  id              String        @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String        @db.Uuid
  tenant          Tenant        @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  slug            String
  type            ContentType
  title           String
  body            Json
  status          ContentStatus @default(DRAFT)

  // SEO
  metaTitle       String?
  metaDescription String?

  // Publishing
  publishedAt     DateTime?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  @@unique([tenantId, slug])
  @@index([tenantId])
  @@index([type])
  @@map("content")
}

model AuditLog {
  id              String   @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String   @db.Uuid
  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  userId          String?  @db.Uuid
  user            User?    @relation(fields: [userId], references: [id])

  action          String
  resource        String
  resourceId      String?
  changes         Json?
  ipAddress       String?
  userAgent       String?

  createdAt       DateTime @default(now())

  @@index([tenantId])
  @@index([userId])
  @@index([createdAt])
  @@map("audit_logs")
}

// Enums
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

enum UserStatus {
  ACTIVE
  INVITED
  SUSPENDED
}

enum TransactionType {
  INCOMING
  OUTGOING
  INTERNAL
}

enum TransactionStatus {
  PENDING
  CONFIRMED
  FAILED
}

enum ContentType {
  PAGE
  POST
  PRODUCT
  TEMPLATE
}

enum ContentStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}
```

### Row-Level Security (RLS) in PostgreSQL

PostgreSQL RLS provides database-level tenant isolation that cannot be bypassed by application code.

```sql
-- migrations/enable_rls.sql

-- Enable RLS on tenant-scoped tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE content ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Create a function to get current tenant from session
CREATE OR REPLACE FUNCTION current_tenant_id()
RETURNS UUID AS $$
BEGIN
  RETURN current_setting('app.current_tenant_id', true)::UUID;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Users table policies
CREATE POLICY tenant_isolation_users ON users
  USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_insert_users ON users
  FOR INSERT
  WITH CHECK (tenant_id = current_tenant_id());

-- Wallets table policies
CREATE POLICY tenant_isolation_wallets ON wallets
  USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_insert_wallets ON wallets
  FOR INSERT
  WITH CHECK (tenant_id = current_tenant_id());

-- Content table policies
CREATE POLICY tenant_isolation_content ON content
  USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_insert_content ON content
  FOR INSERT
  WITH CHECK (tenant_id = current_tenant_id());

-- Audit logs policies
CREATE POLICY tenant_isolation_audit_logs ON audit_logs
  USING (tenant_id = current_tenant_id());

CREATE POLICY tenant_insert_audit_logs ON audit_logs
  FOR INSERT
  WITH CHECK (tenant_id = current_tenant_id());

-- Grant permissions to application role
GRANT ALL ON users, wallets, content, audit_logs TO app_user;
```

### Using RLS with Prisma

```typescript
// packages/database/src/tenant-client.ts
import { PrismaClient } from '@prisma/client';
import { getTenantContext } from '@/packages/tenant-core/context';

// Create a Prisma client that sets tenant context for RLS
export function createTenantPrismaClient(): PrismaClient {
  const prisma = new PrismaClient();

  // Add middleware to set tenant context before each query
  prisma.$use(async (params, next) => {
    const context = getTenantContext();

    // Set PostgreSQL session variable for RLS
    await prisma.$executeRawUnsafe(
      `SET app.current_tenant_id = '${context.tenantId}'`
    );

    return next(params);
  });

  return prisma;
}

// Alternative: Use $extends for better type safety
export const tenantPrisma = new PrismaClient().$extends({
  query: {
    $allOperations({ args, query, operation, model }) {
      return prisma.$transaction(async (tx) => {
        const context = getTenantContext();

        // Set RLS context
        await tx.$executeRawUnsafe(
          `SET LOCAL app.current_tenant_id = '${context.tenantId}'`
        );

        // Execute the original query
        return query(args);
      });
    },
  },
});
```

## Payload CMS Multi-tenant Configuration

Payload CMS is a headless CMS that works well for multi-tenant applications.

```
                    PAYLOAD CMS MULTI-TENANT ARCHITECTURE

+------------------------------------------------------------------------+
|                            PAYLOAD CMS                                  |
|                                                                        |
|  +------------------------------------------------------------------+  |
|  |                        Admin Panel                                |  |
|  |   +--------------------+  +--------------------+                  |  |
|  |   | Tenant A Admin     |  | Tenant B Admin     |                  |  |
|  |   | - Pages            |  | - Pages            |                  |  |
|  |   | - Posts            |  | - Posts            |                  |  |
|  |   | - Media            |  | - Media            |                  |  |
|  |   +--------------------+  +--------------------+                  |  |
|  +------------------------------------------------------------------+  |
|                                    |                                   |
|                                    v                                   |
|  +------------------------------------------------------------------+  |
|  |                    Access Control Layer                           |  |
|  |   - Filter by tenant_id                                          |  |
|  |   - Validate tenant ownership                                    |  |
|  |   - Enforce plan limits                                          |  |
|  +------------------------------------------------------------------+  |
|                                    |                                   |
|                                    v                                   |
|  +------------------------------------------------------------------+  |
|  |                       MongoDB / PostgreSQL                        |  |
|  |   All documents have tenant_id field                              |  |
|  +------------------------------------------------------------------+  |
+------------------------------------------------------------------------+
```

### Payload Configuration

```typescript
// payload.config.ts
import { buildConfig } from 'payload/config';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { slateEditor } from '@payloadcms/richtext-slate';
import { Pages } from './collections/Pages';
import { Posts } from './collections/Posts';
import { Media } from './collections/Media';
import { Users } from './collections/Users';
import { Tenants } from './collections/Tenants';
import { tenantAccessControl } from './access/tenant';

export default buildConfig({
  serverURL: process.env.PAYLOAD_PUBLIC_SERVER_URL,

  admin: {
    user: Users.slug,
    meta: {
      titleSuffix: '- SaaS Platform',
    },
  },

  editor: slateEditor({}),

  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL,
    },
  }),

  collections: [
    Tenants,
    Users,
    Pages,
    Posts,
    Media,
  ],

  globals: [
    // Platform-wide settings (super admin only)
  ],

  // Custom endpoints for tenant operations
  endpoints: [
    {
      path: '/tenant/current',
      method: 'get',
      handler: async (req, res) => {
        const tenant = req.user?.tenant;
        if (!tenant) {
          return res.status(401).json({ error: 'Not authenticated' });
        }
        res.json({ tenant });
      },
    },
  ],

  typescript: {
    outputFile: 'types/payload.ts',
  },
});
```

### Tenant-Aware Collection

```typescript
// collections/Pages.ts
import { CollectionConfig } from 'payload/types';
import { tenantField, tenantAccess } from '../access/tenant';

export const Pages: CollectionConfig = {
  slug: 'pages',

  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'status', 'updatedAt'],
  },

  access: {
    read: tenantAccess.read,
    create: tenantAccess.create,
    update: tenantAccess.update,
    delete: tenantAccess.delete,
  },

  hooks: {
    beforeChange: [
      // Inject tenant_id on create
      async ({ data, req, operation }) => {
        if (operation === 'create') {
          data.tenant = req.user?.tenant?.id;
        }
        return data;
      },
    ],
  },

  fields: [
    tenantField, // Hidden tenant reference

    {
      name: 'title',
      type: 'text',
      required: true,
    },

    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      admin: {
        position: 'sidebar',
      },
      validate: (value, { siblingData }) => {
        if (!/^[a-z0-9-]+$/.test(value)) {
          return 'Slug must contain only lowercase letters, numbers, and hyphens';
        }
        return true;
      },
    },

    {
      name: 'content',
      type: 'richText',
    },

    {
      name: 'status',
      type: 'select',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
        { label: 'Archived', value: 'archived' },
      ],
      defaultValue: 'draft',
      admin: {
        position: 'sidebar',
      },
    },

    {
      name: 'seo',
      type: 'group',
      fields: [
        {
          name: 'title',
          type: 'text',
        },
        {
          name: 'description',
          type: 'textarea',
        },
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
        },
      ],
    },
  ],
};
```

### Tenant Access Control

```typescript
// access/tenant.ts
import { Access, FieldAccess } from 'payload/types';
import { Field } from 'payload/types';

// Check if user belongs to the document's tenant
export const tenantAccess: {
  read: Access;
  create: Access;
  update: Access;
  delete: Access;
} = {
  read: ({ req: { user } }) => {
    if (!user) return false;

    // Super admins can read all
    if (user.role === 'super_admin') return true;

    // Filter by tenant
    return {
      tenant: {
        equals: user.tenant?.id,
      },
    };
  },

  create: ({ req: { user } }) => {
    if (!user) return false;

    // Must be authenticated and have tenant
    return Boolean(user.tenant?.id);
  },

  update: ({ req: { user } }) => {
    if (!user) return false;

    if (user.role === 'super_admin') return true;

    return {
      tenant: {
        equals: user.tenant?.id,
      },
    };
  },

  delete: ({ req: { user } }) => {
    if (!user) return false;

    // Only owners and admins can delete
    if (!['owner', 'admin'].includes(user.role)) return false;

    if (user.role === 'super_admin') return true;

    return {
      tenant: {
        equals: user.tenant?.id,
      },
    };
  },
};

// Hidden tenant field to add to collections
export const tenantField: Field = {
  name: 'tenant',
  type: 'relationship',
  relationTo: 'tenants',
  required: true,
  admin: {
    hidden: true,
    readOnly: true,
  },
  access: {
    update: () => false, // Cannot change tenant
  },
};

// Field-level access based on user role
export const adminOnlyField: FieldAccess = ({ req: { user } }) => {
  return user?.role === 'owner' || user?.role === 'admin';
};
```

### Tenants Collection

```typescript
// collections/Tenants.ts
import { CollectionConfig } from 'payload/types';

export const Tenants: CollectionConfig = {
  slug: 'tenants',

  admin: {
    useAsTitle: 'name',
    group: 'Platform',
  },

  access: {
    // Only super admins can manage tenants
    read: ({ req: { user } }) => {
      if (!user) return false;
      if (user.role === 'super_admin') return true;

      // Users can read their own tenant
      return {
        id: {
          equals: user.tenant?.id,
        },
      };
    },
    create: ({ req: { user } }) => user?.role === 'super_admin',
    update: ({ req: { user } }) => {
      if (user?.role === 'super_admin') return true;

      // Owners can update their own tenant
      if (user?.role === 'owner') {
        return {
          id: {
            equals: user.tenant?.id,
          },
        };
      }

      return false;
    },
    delete: ({ req: { user } }) => user?.role === 'super_admin',
  },

  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },

    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      admin: {
        description: 'Used for subdomain: slug.yourapp.com',
      },
    },

    {
      name: 'plan',
      type: 'select',
      options: [
        { label: 'Free', value: 'free' },
        { label: 'Starter', value: 'starter' },
        { label: 'Professional', value: 'professional' },
        { label: 'Enterprise', value: 'enterprise' },
      ],
      defaultValue: 'free',
    },

    {
      name: 'status',
      type: 'select',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Suspended', value: 'suspended' },
        { label: 'Deleted', value: 'deleted' },
      ],
      defaultValue: 'active',
    },

    {
      name: 'limits',
      type: 'group',
      admin: {
        condition: (data) => data?.role === 'super_admin',
      },
      fields: [
        {
          name: 'maxUsers',
          type: 'number',
          defaultValue: 5,
        },
        {
          name: 'maxStorage',
          type: 'number',
          defaultValue: 1073741824, // 1GB
          admin: {
            description: 'Storage limit in bytes',
          },
        },
      ],
    },

    {
      name: 'billing',
      type: 'group',
      fields: [
        {
          name: 'bsvAddress',
          type: 'text',
          admin: {
            description: 'BSV address for payments',
          },
        },
        {
          name: 'stripeCustomerId',
          type: 'text',
          admin: {
            readOnly: true,
          },
        },
      ],
    },

    {
      name: 'branding',
      type: 'group',
      fields: [
        {
          name: 'logo',
          type: 'upload',
          relationTo: 'media',
        },
        {
          name: 'primaryColor',
          type: 'text',
        },
        {
          name: 'customDomain',
          type: 'text',
        },
      ],
    },
  ],
};
```

## Database Migrations for Multi-tenant

### Railway Branch Databases for Development

```typescript
// scripts/create-branch-db.ts
import { Railway } from '@railway/sdk';

async function createBranchDatabase(branchName: string) {
  const railway = new Railway({
    token: process.env.RAILWAY_API_TOKEN!,
  });

  // Create a new environment for the branch
  const environment = await railway.environments.create({
    projectId: process.env.RAILWAY_PROJECT_ID!,
    name: branchName,
    sourceEnvironmentId: process.env.RAILWAY_STAGING_ENV_ID,
  });

  console.log(`Created environment: ${environment.id}`);

  // Get database URL for the new environment
  const variables = await railway.variables.list({
    environmentId: environment.id,
  });

  console.log(`Database URL: ${variables.DATABASE_URL}`);

  // Run migrations
  const { execSync } = await import('child_process');
  execSync('bunx prisma migrate deploy', {
    env: {
      ...process.env,
      DATABASE_URL: variables.DATABASE_URL,
    },
  });

  console.log('Migrations applied successfully');
}

// Usage: bun scripts/create-branch-db.ts feature-xyz
createBranchDatabase(process.argv[2]);
```

### Tenant Data Migration Script

```typescript
// scripts/migrate-tenant-data.ts
import { PrismaClient } from '@prisma/client';

interface MigrationContext {
  tenantId: string;
  dryRun: boolean;
}

async function migrateTenantData(ctx: MigrationContext) {
  const prisma = new PrismaClient();

  console.log(`Migrating tenant: ${ctx.tenantId} (dry run: ${ctx.dryRun})`);

  try {
    // Example: Migrate old content format to new format
    const contents = await prisma.content.findMany({
      where: { tenantId: ctx.tenantId },
    });

    for (const content of contents) {
      const newBody = transformContentBody(content.body);

      if (!ctx.dryRun) {
        await prisma.content.update({
          where: { id: content.id },
          data: { body: newBody },
        });
      }

      console.log(`Migrated content: ${content.id}`);
    }

    console.log(`Migrated ${contents.length} content items`);
  } finally {
    await prisma.$disconnect();
  }
}

function transformContentBody(body: any): any {
  // Transform logic here
  return body;
}

// Run for all tenants or specific tenant
async function main() {
  const prisma = new PrismaClient();
  const tenantId = process.argv[2];
  const dryRun = process.argv.includes('--dry-run');

  if (tenantId) {
    await migrateTenantData({ tenantId, dryRun });
  } else {
    const tenants = await prisma.tenant.findMany({
      where: { status: 'ACTIVE' },
    });

    for (const tenant of tenants) {
      await migrateTenantData({ tenantId: tenant.id, dryRun });
    }
  }

  await prisma.$disconnect();
}

main();
```

### Zero-Downtime Schema Migrations

```typescript
// packages/database/src/migration-strategy.ts

/**
 * Zero-downtime migration strategy for multi-tenant databases
 *
 * Phase 1: Add new column (nullable)
 * Phase 2: Backfill data in batches per tenant
 * Phase 3: Make column non-nullable
 * Phase 4: Remove old column
 */

import { PrismaClient } from '@prisma/client';

interface MigrationPhase {
  name: string;
  up: (prisma: PrismaClient) => Promise<void>;
  down: (prisma: PrismaClient) => Promise<void>;
}

export class TenantMigrationRunner {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  async runPhase(phase: MigrationPhase, tenantIds?: string[]) {
    console.log(`Running migration phase: ${phase.name}`);

    const tenants = tenantIds
      ? await this.prisma.tenant.findMany({
          where: { id: { in: tenantIds } },
        })
      : await this.prisma.tenant.findMany({
          where: { status: 'ACTIVE' },
        });

    for (const tenant of tenants) {
      console.log(`Processing tenant: ${tenant.slug}`);

      try {
        // Set tenant context for RLS
        await this.prisma.$executeRawUnsafe(
          `SET LOCAL app.current_tenant_id = '${tenant.id}'`
        );

        await phase.up(this.prisma);

        console.log(`Completed for tenant: ${tenant.slug}`);
      } catch (error) {
        console.error(`Failed for tenant: ${tenant.slug}`, error);

        // Optionally run rollback
        await phase.down(this.prisma);

        throw error;
      }
    }
  }

  async close() {
    await this.prisma.$disconnect();
  }
}

// Example migration phases
const addNewFieldMigration: MigrationPhase[] = [
  {
    name: 'add-nullable-column',
    up: async (prisma) => {
      await prisma.$executeRaw`
        ALTER TABLE content
        ADD COLUMN IF NOT EXISTS new_field TEXT
      `;
    },
    down: async (prisma) => {
      await prisma.$executeRaw`
        ALTER TABLE content
        DROP COLUMN IF EXISTS new_field
      `;
    },
  },
  {
    name: 'backfill-data',
    up: async (prisma) => {
      // Backfill in batches to avoid long locks
      const batchSize = 1000;
      let offset = 0;

      while (true) {
        const updated = await prisma.$executeRaw`
          UPDATE content
          SET new_field = old_field
          WHERE new_field IS NULL
          LIMIT ${batchSize}
        `;

        if (updated === 0) break;

        console.log(`Backfilled ${offset + updated} records`);
        offset += batchSize;

        // Small delay to reduce load
        await new Promise((r) => setTimeout(r, 100));
      }
    },
    down: async () => {
      // No rollback needed for data backfill
    },
  },
  {
    name: 'make-non-nullable',
    up: async (prisma) => {
      await prisma.$executeRaw`
        ALTER TABLE content
        ALTER COLUMN new_field SET NOT NULL
      `;
    },
    down: async (prisma) => {
      await prisma.$executeRaw`
        ALTER TABLE content
        ALTER COLUMN new_field DROP NOT NULL
      `;
    },
  },
];
```

## Query Optimization

### Efficient Tenant-Scoped Queries

```typescript
// packages/database/src/optimized-queries.ts
import { PrismaClient, Prisma } from '@prisma/client';
import { getTenantContext } from '@/packages/tenant-core/context';

export class OptimizedQueries {
  constructor(private prisma: PrismaClient) {}

  /**
   * Paginated query with cursor-based pagination
   * More efficient than offset pagination for large datasets
   */
  async paginatedContent(options: {
    cursor?: string;
    limit: number;
    type?: string;
    status?: string;
  }) {
    const context = getTenantContext();

    const where: Prisma.ContentWhereInput = {
      tenantId: context.tenantId,
      ...(options.type && { type: options.type }),
      ...(options.status && { status: options.status }),
    };

    const items = await this.prisma.content.findMany({
      where,
      take: options.limit + 1, // Fetch one extra to check if there's more
      ...(options.cursor && {
        cursor: { id: options.cursor },
        skip: 1, // Skip the cursor itself
      }),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        slug: true,
        type: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const hasMore = items.length > options.limit;
    const results = hasMore ? items.slice(0, -1) : items;
    const nextCursor = hasMore ? results[results.length - 1]?.id : null;

    return {
      items: results,
      nextCursor,
      hasMore,
    };
  }

  /**
   * Aggregated stats with caching
   */
  async getTenantStats() {
    const context = getTenantContext();

    // Use raw query for complex aggregation
    const stats = await this.prisma.$queryRaw<
      Array<{
        total_users: bigint;
        total_content: bigint;
        total_transactions: bigint;
        storage_used: bigint;
      }>
    >`
      SELECT
        (SELECT COUNT(*) FROM users WHERE tenant_id = ${context.tenantId}::uuid) as total_users,
        (SELECT COUNT(*) FROM content WHERE tenant_id = ${context.tenantId}::uuid) as total_content,
        (
          SELECT COUNT(*)
          FROM transactions t
          JOIN wallets w ON t.wallet_id = w.id
          WHERE w.tenant_id = ${context.tenantId}::uuid
        ) as total_transactions,
        (
          SELECT COALESCE(SUM(size), 0)
          FROM media
          WHERE tenant_id = ${context.tenantId}::uuid
        ) as storage_used
    `;

    const row = stats[0];

    return {
      totalUsers: Number(row.total_users),
      totalContent: Number(row.total_content),
      totalTransactions: Number(row.total_transactions),
      storageUsed: Number(row.storage_used),
    };
  }

  /**
   * Batch operations with tenant isolation
   */
  async batchUpdateContentStatus(
    contentIds: string[],
    status: string
  ) {
    const context = getTenantContext();

    // Verify all content belongs to tenant before updating
    const verifiedCount = await this.prisma.content.count({
      where: {
        id: { in: contentIds },
        tenantId: context.tenantId,
      },
    });

    if (verifiedCount !== contentIds.length) {
      throw new Error('Some content items do not belong to this tenant');
    }

    return this.prisma.content.updateMany({
      where: {
        id: { in: contentIds },
        tenantId: context.tenantId,
      },
      data: { status },
    });
  }
}
```

### Database Indexes for Multi-tenant

```sql
-- migrations/add_tenant_indexes.sql

-- Composite indexes for common tenant queries
CREATE INDEX CONCURRENTLY idx_users_tenant_email
  ON users(tenant_id, email);

CREATE INDEX CONCURRENTLY idx_content_tenant_status_type
  ON content(tenant_id, status, type);

CREATE INDEX CONCURRENTLY idx_content_tenant_created
  ON content(tenant_id, created_at DESC);

CREATE INDEX CONCURRENTLY idx_wallets_tenant_address
  ON wallets(tenant_id, address);

CREATE INDEX CONCURRENTLY idx_audit_logs_tenant_created
  ON audit_logs(tenant_id, created_at DESC);

-- Partial indexes for active records
CREATE INDEX CONCURRENTLY idx_users_tenant_active
  ON users(tenant_id)
  WHERE status = 'ACTIVE';

CREATE INDEX CONCURRENTLY idx_content_tenant_published
  ON content(tenant_id, slug)
  WHERE status = 'PUBLISHED';
```

## Hands-on Exercise: Multi-tenant CMS

Build a multi-tenant content management system with the following features:

### Requirements

1. **Database Schema**
   - Tenant table with plan and limits
   - Content table with tenant isolation
   - Media table with storage tracking
   - Audit log for all changes

2. **Access Control**
   - Row-level security policies
   - Role-based access within tenants
   - Storage limit enforcement

3. **Content API**
   - CRUD operations with tenant isolation
   - Paginated content listing
   - Content publishing workflow

4. **Admin Dashboard**
   - Tenant statistics
   - Storage usage display
   - User management

### Starter Structure

```
multi-tenant-cms/
+-- packages/
|   +-- database/
|   |   +-- schema.prisma
|   |   +-- migrations/
|   |   +-- src/
|   |       +-- client.ts
|   |       +-- tenant-client.ts
|   +-- cms-core/
|       +-- src/
|           +-- content-service.ts
|           +-- media-service.ts
|           +-- access-control.ts
+-- apps/
|   +-- api/
|   |   +-- src/
|   |       +-- routes/
|   |           +-- content.ts
|   |           +-- media.ts
|   +-- admin/
|       +-- src/
|           +-- pages/
|               +-- dashboard.tsx
|               +-- content/
```

## Quiz

### Question 1
What is the main advantage of Row-Level Security (RLS) over application-level filtering?

A) Better query performance
B) Database-enforced isolation that cannot be bypassed by application bugs
C) Simpler application code
D) Lower storage costs

### Question 2
When using Payload CMS for multi-tenancy, how should tenant isolation be implemented?

A) Create separate Payload instances per tenant
B) Use access control functions and tenant fields on collections
C) Use different MongoDB databases per tenant
D) Disable the admin panel

### Question 3
Why is cursor-based pagination preferred over offset pagination for multi-tenant applications?

A) It uses less memory
B) It is faster and more consistent when data changes frequently
C) It is easier to implement
D) It requires fewer database connections

### Question 4
What is the purpose of the `app.current_tenant_id` session variable in PostgreSQL RLS?

A) To log which tenant is making queries
B) To provide tenant context for RLS policies to filter data
C) To encrypt data per tenant
D) To route queries to different database servers

### Question 5
When running database migrations in a multi-tenant system, why should you backfill data in batches?

A) To reduce memory usage
B) To avoid long-running transactions that block other operations
C) To make rollbacks easier
D) To improve data accuracy

## Quiz Answers

1. **B** - RLS provides database-enforced isolation. Even if there's a bug in the application code that forgets to filter by tenant, the database will still enforce the isolation policy.

2. **B** - Payload CMS multi-tenancy is implemented through access control functions that check the current user's tenant and tenant fields on collections that are automatically filtered.

3. **B** - Cursor-based pagination is consistent even when data changes (inserts/deletes) between pages. Offset pagination can skip or duplicate items when data changes.

4. **B** - The session variable stores the current tenant ID so RLS policies can reference it to filter all queries to only return data for that tenant.

5. **B** - Batch processing avoids long-running transactions that could lock tables and block other operations, ensuring the application remains responsive during migrations.

## Summary

In this lesson, you learned:

- **Shared Database Design** - Using tenant columns and indexes for isolation
- **Row-Level Security** - PostgreSQL policies for database-enforced isolation
- **Payload CMS** - Multi-tenant content management configuration
- **Migration Strategies** - Zero-downtime migrations across tenants
- **Query Optimization** - Efficient queries for tenant-scoped data

## Next Steps

In [Lesson 4: BSV Payment Processing](./lesson-04-payment-processing.md), you will learn how to:
- Build subscription systems with BSV payments
- Implement payment webhooks
- Handle payment verification and confirmations
- Create usage-based billing models

---

Next: [Lesson 4 - BSV Payment Processing and Subscriptions](./lesson-04-payment-processing.md)
