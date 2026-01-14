# Module 14: Multi-tenant and SaaS

![SaaS](../../../assets/images/level-4/header-saas.png)

## Overview

Welcome to Module 14 of Level 4. This week focuses on building scalable, multi-tenant Software-as-a-Service (SaaS) applications with Bitcoin SV integration. You will learn how to architect systems that serve multiple customers from a single codebase while maintaining data isolation, security, and BSV payment processing.

## Learning Objectives

By the end of this module, you will be able to:

1. **Design Multi-tenant Architecture** - Choose between isolation strategies and implement tenant-aware systems
2. **Implement Subdomain Routing** - Route requests to the correct tenant using Edge middleware
3. **Select Database Strategies** - Evaluate database-per-tenant vs shared-database approaches
4. **Process BSV Payments** - Build subscription and payment systems using Bitcoin SV
5. **Navigate Compliance Requirements** - Understand data residency, privacy regulations, and audit requirements

## Prerequisites

- Completion of Level 3 modules (especially Module 13: APIs and Services)
- Understanding of BSV transaction structure and wallet operations
- Familiarity with authentication patterns (Module 8)
- Experience with Redis and PostgreSQL

## Module Structure

| Lesson | Topic | Duration |
|--------|-------|----------|
| [Lesson 1](./lesson-01-multi-tenant.md) | Multi-tenant Architecture Patterns | 3 hours |
| [Lesson 2](./lesson-02-subdomain-routing.md) | Subdomain Routing and Tenant Isolation | 2.5 hours |
| [Lesson 3](./lesson-03-database-strategies.md) | Database Strategies and Payload CMS | 3 hours |
| [Lesson 4](./lesson-04-payment-processing.md) | BSV Payment Processing and Subscriptions | 3 hours |
| [Lesson 5](./lesson-05-compliance.md) | Compliance, Privacy, and Data Residency | 2.5 hours |

## Architecture Overview

```
                                    BSV SAAS ARCHITECTURE
+-----------------------------------------------------------------------------+
|                              EDGE LAYER (Vercel)                            |
|  +-----------------------------------------------------------------------+  |
|  |                         Subdomain Router                              |  |
|  |   tenant1.yourapp.com  ->  [Tenant Context]  ->  [Auth Middleware]   |  |
|  |   tenant2.yourapp.com  ->  [Tenant Context]  ->  [Auth Middleware]   |  |
|  +-----------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------+
                                      |
                                      v
+-----------------------------------------------------------------------------+
|                           APPLICATION LAYER                                 |
|  +---------------------------+  +---------------------------+               |
|  |     Tenant Service        |  |    Payment Service        |               |
|  |  - Tenant CRUD            |  |  - BSV Subscriptions      |               |
|  |  - Settings Management    |  |  - Invoice Generation     |               |
|  |  - Feature Flags          |  |  - Usage Metering         |               |
|  +---------------------------+  +---------------------------+               |
|  +---------------------------+  +---------------------------+               |
|  |     User Service          |  |    Billing Service        |               |
|  |  - BAP Authentication     |  |  - Plan Management        |               |
|  |  - Role Management        |  |  - Payment History        |               |
|  |  - Session Handling       |  |  - BSV Wallet Integration |               |
|  +---------------------------+  +---------------------------+               |
+-----------------------------------------------------------------------------+
                                      |
                                      v
+-----------------------------------------------------------------------------+
|                            DATA LAYER (Railway)                             |
|  +---------------------------+  +---------------------------+               |
|  |     PostgreSQL            |  |     Redis                 |               |
|  |  - Tenant Data            |  |  - Session Cache          |               |
|  |  - User Profiles          |  |  - Tenant Config Cache    |               |
|  |  - Transaction History    |  |  - Rate Limiting          |               |
|  +---------------------------+  +---------------------------+               |
+-----------------------------------------------------------------------------+
                                      |
                                      v
+-----------------------------------------------------------------------------+
|                          BLOCKCHAIN LAYER (BSV)                             |
|  +-----------------------------------------------------------------------+  |
|  |  - Payment Verification    - Identity Attestation (BAP)               |  |
|  |  - Subscription Records    - Audit Trail (Immutable)                  |  |
|  |  - Usage Proofs            - Multi-sig Treasury                       |  |
|  +-----------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------+
```

## Technology Stack

| Component | Technology | Purpose |
|-----------|------------|---------|
| Edge Runtime | Vercel Edge Functions | Subdomain routing, auth |
| Application | Next.js + Bun | Main application logic |
| Database | Railway PostgreSQL | Persistent data storage |
| Cache | Railway Redis | Sessions, rate limiting |
| CMS | Payload CMS | Content and tenant management |
| Payments | BSV + @bsv/sdk | Subscription processing |
| Identity | BAP | Decentralized user auth |

## Weekend Project: BSV SaaS Starter Kit

Throughout this module, you will build a complete SaaS starter kit that includes:

1. **Multi-tenant Core** - Tenant creation, isolation, and management
2. **Subdomain System** - Custom domains and subdomain routing
3. **BSV Billing** - Subscription plans with Bitcoin SV payments
4. **Admin Dashboard** - Tenant management and analytics
5. **Compliance Tools** - Audit logs and data export

### Project Architecture

```
bsv-saas-starter/
+-- apps/
|   +-- web/                    # Next.js main application
|   +-- admin/                  # Admin dashboard
+-- packages/
|   +-- tenant-core/            # Tenant management logic
|   +-- billing/                # BSV payment processing
|   +-- database/               # Prisma schema and migrations
|   +-- auth/                   # BAP authentication
+-- vercel.json                 # Edge function configuration
+-- turbo.json                  # Monorepo configuration
```

## Key Concepts

### Multi-tenancy Models

| Model | Isolation | Cost | Complexity | Use Case |
|-------|-----------|------|------------|----------|
| Shared Database | Row-level | Low | Low | Small tenants |
| Schema per Tenant | Schema-level | Medium | Medium | Medium tenants |
| Database per Tenant | Full | High | High | Enterprise |

### BSV Payment Advantages

- **Instant Settlement** - No payment processor delays
- **Low Fees** - Fractions of a cent per transaction
- **Global** - No geographic restrictions
- **Auditable** - Immutable payment records
- **Programmable** - Smart contract subscriptions

## Assessment Criteria

Your weekend project will be evaluated on:

| Criteria | Weight | Description |
|----------|--------|-------------|
| Tenant Isolation | 25% | Complete data separation between tenants |
| Subdomain Routing | 20% | Correct tenant resolution from subdomains |
| BSV Integration | 25% | Functional payment and subscription system |
| Security | 15% | Authentication, authorization, input validation |
| Code Quality | 15% | Clean architecture, TypeScript, documentation |

## Resources

### Official Documentation
- [Vercel Edge Functions](https://vercel.com/docs/functions/edge-functions)
- [Railway PostgreSQL](https://docs.railway.app/databases/postgresql)
- [Payload CMS](https://payloadcms.com/docs)
- [@bsv/sdk](https://github.com/bitcoin-sv/ts-sdk)

### Related Modules
- [Module 8: Bitcoin-Based Auth](../08-authentication/README.md)
- [Module 13: Production BSV APIs](../13-apis/README.md)

## Getting Started

1. Clone the starter repository
2. Install dependencies with `bun install`
3. Set up your Railway databases
4. Configure environment variables
5. Start with [Lesson 1: Multi-tenant Architecture](./lesson-01-multi-tenant.md)

---

*Estimated total module time: 14 hours + Weekend Project*

Next: [Lesson 1 - Multi-tenant Architecture Patterns](./lesson-01-multi-tenant.md)
