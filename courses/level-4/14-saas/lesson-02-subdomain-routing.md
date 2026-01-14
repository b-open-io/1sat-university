# Lesson 2: Subdomain Routing and Tenant Isolation

## Learning Objectives

By the end of this lesson, you will be able to:

1. Implement subdomain-based tenant routing at the Edge
2. Handle custom domain mapping for enterprise tenants
3. Configure DNS wildcards and SSL certificates
4. Build tenant resolution with caching for low latency
5. Secure tenant isolation at the network level

## Subdomain Architecture

Subdomain routing is the most common pattern for SaaS applications. Each tenant accesses the application via their own subdomain.

```
                       SUBDOMAIN ROUTING ARCHITECTURE

    +------------------------------------------------------------------+
    |                        DNS (Cloudflare/Vercel)                   |
    |  *.yourapp.com  ->  Vercel Edge Network                          |
    |  custom.domain  ->  CNAME yourapp.com                            |
    +------------------------------------------------------------------+
                                    |
                                    v
    +------------------------------------------------------------------+
    |                     VERCEL EDGE MIDDLEWARE                        |
    |                                                                   |
    |   Request: acme.yourapp.com/dashboard                            |
    |                     |                                             |
    |                     v                                             |
    |   +------------------------------------------+                    |
    |   | 1. Extract hostname                      |                    |
    |   | 2. Parse subdomain (acme)                |                    |
    |   | 3. Lookup tenant in Edge Config          |                    |
    |   | 4. Validate tenant status                |                    |
    |   | 5. Inject tenant headers                 |                    |
    |   +------------------------------------------+                    |
    |                     |                                             |
    |                     v                                             |
    |   Headers Added:                                                  |
    |   - x-tenant-id: tenant_abc123                                   |
    |   - x-tenant-slug: acme                                          |
    |   - x-tenant-plan: professional                                  |
    +------------------------------------------------------------------+
                                    |
                                    v
    +------------------------------------------------------------------+
    |                     NEXT.JS APPLICATION                          |
    |   - Read tenant from headers                                     |
    |   - Apply tenant context                                         |
    |   - Serve tenant-specific content                                |
    +------------------------------------------------------------------+
```

## Edge Middleware Implementation

### Basic Subdomain Routing

```typescript
// middleware.ts (Vercel Edge Runtime)
import { NextRequest, NextResponse } from 'next/server';
import { get } from '@vercel/edge-config';

export const config = {
  matcher: [
    // Match all paths except static files and API health checks
    '/((?!_next/static|_next/image|favicon.ico|api/health).*)',
  ],
};

interface TenantConfig {
  id: string;
  slug: string;
  plan: 'FREE' | 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  customDomain?: string;
  features: string[];
}

export async function middleware(request: NextRequest) {
  const hostname = request.headers.get('host') || '';
  const url = request.nextUrl.clone();

  // Resolve tenant from hostname
  const tenant = await resolveTenant(hostname);

  if (!tenant) {
    // No tenant found - show marketing site or 404
    if (isRootDomain(hostname)) {
      return NextResponse.next();
    }
    return NextResponse.rewrite(new URL('/tenant-not-found', request.url));
  }

  // Check tenant status
  if (tenant.status === 'SUSPENDED') {
    return NextResponse.rewrite(new URL('/suspended', request.url));
  }

  if (tenant.status === 'DELETED') {
    return NextResponse.rewrite(new URL('/tenant-not-found', request.url));
  }

  // Create response with tenant headers
  const response = NextResponse.next();

  // Inject tenant context headers
  response.headers.set('x-tenant-id', tenant.id);
  response.headers.set('x-tenant-slug', tenant.slug);
  response.headers.set('x-tenant-plan', tenant.plan);
  response.headers.set('x-tenant-features', tenant.features.join(','));

  // Security headers
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  return response;
}

async function resolveTenant(hostname: string): Promise<TenantConfig | null> {
  // Remove port if present
  const host = hostname.split(':')[0];

  // Check for custom domain first
  const customDomainTenant = await resolveCustomDomain(host);
  if (customDomainTenant) {
    return customDomainTenant;
  }

  // Extract subdomain
  const subdomain = extractSubdomain(host);
  if (!subdomain) {
    return null;
  }

  // Lookup in Edge Config (cached at edge)
  const tenant = await get<TenantConfig>(`tenant:${subdomain}`);

  return tenant || null;
}

async function resolveCustomDomain(domain: string): Promise<TenantConfig | null> {
  // Check if this is a custom domain
  const customDomains = await get<Record<string, string>>('custom-domains') || {};
  const tenantSlug = customDomains[domain];

  if (tenantSlug) {
    return get<TenantConfig>(`tenant:${tenantSlug}`);
  }

  return null;
}

function extractSubdomain(hostname: string): string | null {
  const baseDomain = process.env.NEXT_PUBLIC_BASE_DOMAIN || 'yourapp.com';

  // Handle localhost development
  if (hostname === 'localhost' || hostname.startsWith('127.0.0.1')) {
    // Use header for local development
    return null;
  }

  // Check if hostname ends with base domain
  if (!hostname.endsWith(`.${baseDomain}`) && hostname !== baseDomain) {
    return null;
  }

  // Extract subdomain
  const subdomain = hostname.replace(`.${baseDomain}`, '');

  // Validate subdomain format
  if (!/^[a-z0-9-]+$/.test(subdomain)) {
    return null;
  }

  // Skip www and other reserved subdomains
  const reserved = ['www', 'api', 'admin', 'app', 'mail', 'ftp'];
  if (reserved.includes(subdomain)) {
    return null;
  }

  return subdomain;
}

function isRootDomain(hostname: string): boolean {
  const baseDomain = process.env.NEXT_PUBLIC_BASE_DOMAIN || 'yourapp.com';
  const host = hostname.split(':')[0];
  return host === baseDomain || host === `www.${baseDomain}`;
}
```

### Reading Tenant Context in Application

```typescript
// lib/tenant.ts
import { headers } from 'next/headers';
import { cache } from 'react';

export interface TenantContext {
  id: string;
  slug: string;
  plan: 'FREE' | 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
  features: string[];
}

// Cached per-request
export const getTenant = cache((): TenantContext => {
  const headersList = headers();

  const id = headersList.get('x-tenant-id');
  const slug = headersList.get('x-tenant-slug');
  const plan = headersList.get('x-tenant-plan') as TenantContext['plan'];
  const featuresHeader = headersList.get('x-tenant-features');

  if (!id || !slug || !plan) {
    throw new Error('Tenant context not available');
  }

  return {
    id,
    slug,
    plan,
    features: featuresHeader ? featuresHeader.split(',') : [],
  };
});

// Check if tenant has a specific feature
export function hasFeature(feature: string): boolean {
  const tenant = getTenant();
  return tenant.features.includes(feature);
}

// Check plan tier
export function hasPlanOrHigher(minimumPlan: TenantContext['plan']): boolean {
  const tenant = getTenant();
  const planOrder = ['FREE', 'STARTER', 'PROFESSIONAL', 'ENTERPRISE'];
  const tenantPlanIndex = planOrder.indexOf(tenant.plan);
  const requiredPlanIndex = planOrder.indexOf(minimumPlan);

  return tenantPlanIndex >= requiredPlanIndex;
}
```

### Server Component Usage

```typescript
// app/dashboard/page.tsx
import { getTenant, hasFeature, hasPlanOrHigher } from '@/lib/tenant';
import { AdvancedAnalytics } from '@/components/analytics';
import { BasicDashboard } from '@/components/dashboard';

export default function DashboardPage() {
  const tenant = getTenant();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">
        Welcome to {tenant.slug} Dashboard
      </h1>

      <div className="mt-4 text-sm text-gray-600">
        Plan: {tenant.plan}
      </div>

      {/* Feature-gated content */}
      {hasFeature('advanced_analytics') && <AdvancedAnalytics />}

      {/* Plan-gated content */}
      {hasPlanOrHigher('PROFESSIONAL') ? (
        <ProfessionalFeatures />
      ) : (
        <UpgradePrompt targetPlan="PROFESSIONAL" />
      )}

      <BasicDashboard tenantId={tenant.id} />
    </div>
  );
}
```

## Custom Domain Support

Enterprise tenants often want their own domain (e.g., `app.acme.com` instead of `acme.yourapp.com`).

```
                    CUSTOM DOMAIN ARCHITECTURE

    +------------------------------------------------------------------+
    |                     ENTERPRISE TENANT (ACME)                     |
    |                                                                   |
    |   app.acme.com  ----CNAME---->  acme.yourapp.com                 |
    |                                                                   |
    |   OR                                                              |
    |                                                                   |
    |   app.acme.com  ----CNAME---->  cname.yourapp.com                |
    |   (with proxy verification)                                       |
    +------------------------------------------------------------------+
                                    |
                                    v
    +------------------------------------------------------------------+
    |                     VERCEL EDGE                                   |
    |                                                                   |
    |   1. Receive request for app.acme.com                            |
    |   2. Check custom domain registry                                 |
    |   3. Resolve to tenant: acme                                      |
    |   4. Apply tenant context                                         |
    |   5. Serve with valid SSL                                         |
    +------------------------------------------------------------------+
```

### Custom Domain Service

```typescript
// packages/tenant-core/src/custom-domains.ts
import { PrismaClient } from '@prisma/client';
import { get, set } from '@vercel/edge-config';

interface CustomDomainConfig {
  domain: string;
  tenantId: string;
  tenantSlug: string;
  verified: boolean;
  sslStatus: 'pending' | 'active' | 'failed';
  createdAt: Date;
}

export class CustomDomainService {
  constructor(
    private prisma: PrismaClient,
    private vercelToken: string,
    private vercelTeamId: string
  ) {}

  async addDomain(
    tenantId: string,
    domain: string
  ): Promise<CustomDomainConfig> {
    // Validate domain format
    if (!this.isValidDomain(domain)) {
      throw new Error('Invalid domain format');
    }

    // Check domain isn't already registered
    const existing = await this.prisma.customDomain.findUnique({
      where: { domain },
    });

    if (existing) {
      throw new Error('Domain is already registered');
    }

    // Get tenant
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    // Check tenant plan allows custom domains
    if (!['PROFESSIONAL', 'ENTERPRISE'].includes(tenant.plan)) {
      throw new Error('Custom domains require Professional plan or higher');
    }

    // Add domain to Vercel project
    const vercelDomain = await this.addVercelDomain(domain);

    // Store in database
    const customDomain = await this.prisma.customDomain.create({
      data: {
        tenantId,
        domain,
        verified: false,
        sslStatus: 'pending',
        vercelDomainId: vercelDomain.id,
      },
      include: { tenant: true },
    });

    // Update Edge Config for fast resolution
    await this.updateEdgeConfig(domain, tenant.slug);

    return {
      domain: customDomain.domain,
      tenantId: customDomain.tenantId,
      tenantSlug: tenant.slug,
      verified: customDomain.verified,
      sslStatus: customDomain.sslStatus as CustomDomainConfig['sslStatus'],
      createdAt: customDomain.createdAt,
    };
  }

  async verifyDomain(domain: string): Promise<{
    verified: boolean;
    txtRecord?: string;
    cnameRecord?: string;
  }> {
    const response = await fetch(
      `https://api.vercel.com/v10/projects/${process.env.VERCEL_PROJECT_ID}/domains/${domain}/verify`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.vercelToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const result = await response.json();

    if (result.verified) {
      await this.prisma.customDomain.update({
        where: { domain },
        data: { verified: true },
      });
    }

    return {
      verified: result.verified,
      txtRecord: result.verification?.find(
        (v: any) => v.type === 'TXT'
      )?.value,
      cnameRecord: result.verification?.find(
        (v: any) => v.type === 'CNAME'
      )?.value,
    };
  }

  async removeDomain(tenantId: string, domain: string): Promise<void> {
    const customDomain = await this.prisma.customDomain.findFirst({
      where: { domain, tenantId },
    });

    if (!customDomain) {
      throw new Error('Domain not found');
    }

    // Remove from Vercel
    await fetch(
      `https://api.vercel.com/v9/projects/${process.env.VERCEL_PROJECT_ID}/domains/${domain}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${this.vercelToken}`,
        },
      }
    );

    // Remove from database
    await this.prisma.customDomain.delete({
      where: { id: customDomain.id },
    });

    // Remove from Edge Config
    await this.removeFromEdgeConfig(domain);
  }

  async getDomainStatus(domain: string): Promise<{
    configured: boolean;
    verified: boolean;
    sslReady: boolean;
    dnsRecords: Array<{
      type: string;
      name: string;
      value: string;
    }>;
  }> {
    const response = await fetch(
      `https://api.vercel.com/v6/domains/${domain}/config`,
      {
        headers: {
          Authorization: `Bearer ${this.vercelToken}`,
        },
      }
    );

    const config = await response.json();

    return {
      configured: config.configured || false,
      verified: config.verified || false,
      sslReady: config.ssl?.status === 'active',
      dnsRecords: config.misconfigured
        ? this.getRequiredDnsRecords(domain)
        : [],
    };
  }

  private async addVercelDomain(domain: string) {
    const response = await fetch(
      `https://api.vercel.com/v10/projects/${process.env.VERCEL_PROJECT_ID}/domains`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.vercelToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: domain }),
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to add domain: ${error.message}`);
    }

    return response.json();
  }

  private async updateEdgeConfig(domain: string, tenantSlug: string) {
    const currentDomains = await get<Record<string, string>>('custom-domains') || {};
    currentDomains[domain] = tenantSlug;

    await set('custom-domains', currentDomains);
  }

  private async removeFromEdgeConfig(domain: string) {
    const currentDomains = await get<Record<string, string>>('custom-domains') || {};
    delete currentDomains[domain];

    await set('custom-domains', currentDomains);
  }

  private isValidDomain(domain: string): boolean {
    const domainRegex = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
    return domainRegex.test(domain);
  }

  private getRequiredDnsRecords(domain: string): Array<{
    type: string;
    name: string;
    value: string;
  }> {
    return [
      {
        type: 'CNAME',
        name: domain,
        value: 'cname.vercel-dns.com',
      },
    ];
  }
}
```

### Custom Domain API Routes

```typescript
// app/api/tenant/domains/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getTenant } from '@/lib/tenant';
import { CustomDomainService } from '@/packages/tenant-core';
import { prisma } from '@/lib/prisma';

const domainService = new CustomDomainService(
  prisma,
  process.env.VERCEL_TOKEN!,
  process.env.VERCEL_TEAM_ID!
);

export async function GET() {
  const tenant = getTenant();

  const domains = await prisma.customDomain.findMany({
    where: { tenantId: tenant.id },
  });

  return NextResponse.json({ domains });
}

export async function POST(request: NextRequest) {
  const tenant = getTenant();
  const { domain } = await request.json();

  try {
    const result = await domainService.addDomain(tenant.id, domain);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}

export async function DELETE(request: NextRequest) {
  const tenant = getTenant();
  const { domain } = await request.json();

  try {
    await domainService.removeDomain(tenant.id, domain);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
```

## DNS and SSL Configuration

### Wildcard DNS Setup

```
                    DNS CONFIGURATION

    +------------------------------------------------------------------+
    |                     CLOUDFLARE / DNS PROVIDER                     |
    |                                                                   |
    |   Record Type    Name              Value                          |
    |   -----------    ----              -----                          |
    |   A              yourapp.com       76.76.21.21 (Vercel)           |
    |   CNAME          www               yourapp.com                     |
    |   CNAME          *                 cname.vercel-dns.com           |
    |                                                                   |
    |   Note: Wildcard (*) catches all subdomains                       |
    +------------------------------------------------------------------+

    SSL Certificate Strategy:
    +------------------------------------------------------------------+
    |   Vercel automatically provisions SSL for:                        |
    |   - yourapp.com (root domain)                                    |
    |   - *.yourapp.com (wildcard - covers all subdomains)             |
    |   - Custom domains (per-domain certificates)                      |
    +------------------------------------------------------------------+
```

### vercel.json Configuration

```json
{
  "version": 2,
  "framework": "nextjs",
  "regions": ["iad1", "sfo1", "fra1"],
  "functions": {
    "app/api/**/*.ts": {
      "runtime": "nodejs20.x",
      "maxDuration": 30
    }
  },
  "rewrites": [
    {
      "source": "/:path*",
      "destination": "/:path*"
    }
  ],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "Strict-Transport-Security",
          "value": "max-age=31536000; includeSubDomains"
        }
      ]
    }
  ]
}
```

## Local Development with Subdomains

Local development requires special handling since `localhost` doesn't support subdomains natively.

### Option 1: Use /etc/hosts

```bash
# /etc/hosts
127.0.0.1 acme.yourapp.local
127.0.0.1 globex.yourapp.local
127.0.0.1 yourapp.local
```

### Option 2: Header-Based Development Override

```typescript
// middleware.ts - Development mode
export async function middleware(request: NextRequest) {
  const hostname = request.headers.get('host') || '';

  // Development override
  if (process.env.NODE_ENV === 'development') {
    const devTenant = request.headers.get('x-dev-tenant');
    if (devTenant) {
      const tenant = await get<TenantConfig>(`tenant:${devTenant}`);
      if (tenant) {
        const response = NextResponse.next();
        response.headers.set('x-tenant-id', tenant.id);
        response.headers.set('x-tenant-slug', tenant.slug);
        response.headers.set('x-tenant-plan', tenant.plan);
        return response;
      }
    }
  }

  // Production subdomain logic...
}
```

```typescript
// lib/api-client.ts - Development helper
export function createApiClient(tenantSlug?: string) {
  const baseHeaders: Record<string, string> = {};

  if (process.env.NODE_ENV === 'development' && tenantSlug) {
    baseHeaders['x-dev-tenant'] = tenantSlug;
  }

  return {
    async get(path: string) {
      return fetch(path, { headers: baseHeaders });
    },
    async post(path: string, data: unknown) {
      return fetch(path, {
        method: 'POST',
        headers: {
          ...baseHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
    },
  };
}
```

### Option 3: Local Proxy (nip.io)

```bash
# Use nip.io for local subdomain testing
# acme.127.0.0.1.nip.io -> 127.0.0.1
# globex.127.0.0.1.nip.io -> 127.0.0.1

bun dev --host 0.0.0.0
# Access via: http://acme.127.0.0.1.nip.io:3000
```

## Tenant Isolation Security

### Request-Level Isolation

```typescript
// packages/tenant-core/src/isolation.ts
import { getTenantContext } from './context';

// Decorator for tenant-scoped operations
export function TenantScoped<T extends (...args: any[]) => any>(
  target: any,
  propertyKey: string,
  descriptor: TypedPropertyDescriptor<T>
): TypedPropertyDescriptor<T> {
  const originalMethod = descriptor.value!;

  descriptor.value = function (this: any, ...args: any[]) {
    const context = getTenantContext();

    // Log tenant access for audit
    console.log(`[Tenant: ${context.tenantSlug}] ${propertyKey} called`);

    return originalMethod.apply(this, args);
  } as T;

  return descriptor;
}

// Validate resource belongs to current tenant
export async function validateTenantOwnership<T extends { tenantId: string }>(
  resource: T | null
): Promise<T> {
  if (!resource) {
    throw new TenantAccessError('Resource not found');
  }

  const context = getTenantContext();

  if (resource.tenantId !== context.tenantId) {
    throw new TenantAccessError('Access denied: resource belongs to another tenant');
  }

  return resource;
}

export class TenantAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TenantAccessError';
  }
}
```

### Database Query Isolation

```typescript
// packages/database/src/tenant-prisma.ts
import { PrismaClient, Prisma } from '@prisma/client';
import { getTenantContext } from '@/packages/tenant-core/context';

type TenantAwareModel = 'user' | 'wallet' | 'transaction' | 'setting';

// Create a Prisma extension that automatically filters by tenant
export const tenantPrisma = new PrismaClient().$extends({
  query: {
    $allModels: {
      async findMany({ model, args, query }) {
        if (isTenantAwareModel(model)) {
          const context = getTenantContext();
          args.where = {
            ...args.where,
            tenantId: context.tenantId,
          };
        }
        return query(args);
      },

      async findFirst({ model, args, query }) {
        if (isTenantAwareModel(model)) {
          const context = getTenantContext();
          args.where = {
            ...args.where,
            tenantId: context.tenantId,
          };
        }
        return query(args);
      },

      async findUnique({ model, args, query }) {
        const result = await query(args);

        if (result && isTenantAwareModel(model)) {
          const context = getTenantContext();
          if ((result as any).tenantId !== context.tenantId) {
            return null; // Hide resources from other tenants
          }
        }

        return result;
      },

      async create({ model, args, query }) {
        if (isTenantAwareModel(model)) {
          const context = getTenantContext();
          args.data = {
            ...args.data,
            tenantId: context.tenantId,
          };
        }
        return query(args);
      },

      async update({ model, args, query }) {
        if (isTenantAwareModel(model)) {
          const context = getTenantContext();
          args.where = {
            ...args.where,
            tenantId: context.tenantId,
          };
        }
        return query(args);
      },

      async delete({ model, args, query }) {
        if (isTenantAwareModel(model)) {
          const context = getTenantContext();
          args.where = {
            ...args.where,
            tenantId: context.tenantId,
          };
        }
        return query(args);
      },
    },
  },
});

function isTenantAwareModel(model: string): boolean {
  const tenantAwareModels: string[] = [
    'User',
    'Wallet',
    'Transaction',
    'Setting',
    'Invoice',
    'Subscription',
  ];
  return tenantAwareModels.includes(model);
}
```

### Rate Limiting per Tenant

```typescript
// packages/tenant-core/src/rate-limit.ts
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { getTenantContext } from './context';

const redis = Redis.fromEnv();

// Different rate limits per plan
const rateLimiters = {
  FREE: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(100, '1 m'),
    prefix: 'ratelimit:free',
  }),
  STARTER: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(500, '1 m'),
    prefix: 'ratelimit:starter',
  }),
  PROFESSIONAL: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(2000, '1 m'),
    prefix: 'ratelimit:professional',
  }),
  ENTERPRISE: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10000, '1 m'),
    prefix: 'ratelimit:enterprise',
  }),
};

export async function checkRateLimit(): Promise<{
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}> {
  const context = getTenantContext();
  const limiter = rateLimiters[context.plan];

  const { success, limit, remaining, reset } = await limiter.limit(
    context.tenantId
  );

  return { success, limit, remaining, reset };
}

// Middleware for rate limiting
export async function rateLimitMiddleware(
  request: Request,
  next: () => Promise<Response>
): Promise<Response> {
  const { success, limit, remaining, reset } = await checkRateLimit();

  if (!success) {
    return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'X-RateLimit-Limit': limit.toString(),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': reset.toString(),
        'Retry-After': Math.ceil((reset - Date.now()) / 1000).toString(),
      },
    });
  }

  const response = await next();

  // Add rate limit headers to response
  response.headers.set('X-RateLimit-Limit', limit.toString());
  response.headers.set('X-RateLimit-Remaining', remaining.toString());
  response.headers.set('X-RateLimit-Reset', reset.toString());

  return response;
}
```

## Hands-on Exercise: Complete Subdomain Routing

Build a complete subdomain routing system with the following features:

### Requirements

1. **Subdomain Resolution**
   - Parse tenant from subdomain
   - Validate tenant exists and is active
   - Inject tenant context

2. **Custom Domain Support**
   - Add custom domain API
   - DNS verification
   - SSL status tracking

3. **Development Mode**
   - Header-based tenant override
   - Local subdomain testing

4. **Security**
   - Rate limiting per tenant/plan
   - Request logging
   - Tenant isolation validation

### Starter Project Structure

```
subdomain-routing/
+-- middleware.ts              # Edge middleware
+-- lib/
|   +-- tenant.ts              # Tenant context helpers
|   +-- domains.ts             # Custom domain service
+-- app/
|   +-- api/
|   |   +-- tenant/
|   |   |   +-- domains/
|   |   |   |   +-- route.ts   # Domain management
|   |   |   +-- route.ts       # Tenant info
|   +-- dashboard/
|   |   +-- page.tsx           # Tenant dashboard
|   +-- suspended/
|   |   +-- page.tsx           # Suspended tenant page
|   +-- tenant-not-found/
|       +-- page.tsx           # 404 for tenants
+-- packages/
    +-- tenant-core/
        +-- src/
            +-- context.ts
            +-- isolation.ts
            +-- rate-limit.ts
```

## Quiz

### Question 1
What is the primary purpose of Edge middleware in subdomain routing?

A) To serve static files faster
B) To resolve tenant from hostname before the request reaches the application
C) To compress responses
D) To cache API responses

### Question 2
Why should custom domain resolution be checked before subdomain parsing?

A) Custom domains are faster to resolve
B) To support enterprise tenants who use their own domains instead of subdomains
C) Custom domains have better SSL
D) Subdomains are deprecated

### Question 3
What is the benefit of using Vercel Edge Config for tenant lookups?

A) Free storage
B) Edge-cached data for low-latency tenant resolution globally
C) Automatic backups
D) Better security

### Question 4
When implementing rate limiting per tenant, why should different plans have different limits?

A) To encourage upgrades and provide appropriate resources per pricing tier
B) To reduce database load
C) For security reasons only
D) It's required by Vercel

### Question 5
What is the purpose of the `x-tenant-id` header added by Edge middleware?

A) For SEO purposes
B) To pass tenant context to the application layer without database lookups
C) For browser caching
D) To enable CORS

## Quiz Answers

1. **B** - Edge middleware intercepts requests at the edge to resolve the tenant from the hostname before the request reaches the application, enabling tenant context injection.

2. **B** - Custom domains must be checked first because enterprise tenants use their own domains (like `app.acme.com`) instead of subdomains, and these need to map to the correct tenant.

3. **B** - Edge Config provides globally distributed, edge-cached key-value storage, enabling sub-millisecond tenant lookups at any edge location worldwide.

4. **A** - Different rate limits per plan align with the pricing model. Free users get basic limits, while enterprise customers who pay more get higher limits appropriate to their needs.

5. **B** - The `x-tenant-id` header passes the resolved tenant context to the application layer, eliminating the need for additional database lookups on every request.

## Summary

In this lesson, you learned:

- **Edge Middleware** - How to resolve tenants at the edge for minimal latency
- **Subdomain Parsing** - Extracting tenant identifiers from hostnames
- **Custom Domains** - Supporting enterprise customers with their own domains
- **DNS and SSL** - Configuring wildcards and certificates for multi-tenant hosting
- **Tenant Isolation** - Securing requests and rate limiting per tenant

## Next Steps

In [Lesson 3: Database Strategies](./lesson-03-database-strategies.md), you will learn how to:
- Design tenant-aware database schemas
- Choose between isolation strategies
- Implement Payload CMS for multi-tenant content
- Handle database migrations across tenants

---

Next: [Lesson 3 - Database Strategies and Payload CMS](./lesson-03-database-strategies.md)
