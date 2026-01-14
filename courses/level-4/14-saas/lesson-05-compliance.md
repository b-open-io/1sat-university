# Lesson 5: Compliance, Privacy, and Data Residency

## Learning Objectives

By the end of this lesson, you will be able to:

1. Implement GDPR and CCPA compliance requirements
2. Design data residency solutions for multi-region deployments
3. Build comprehensive audit logging systems
4. Handle data subject access requests (DSAR)
5. Implement secure data retention and deletion policies

## Compliance Overview

SaaS applications must navigate complex regulatory requirements that vary by region and industry.

```
                    COMPLIANCE LANDSCAPE FOR BSV SAAS

+------------------------------------------------------------------------+
|                         REGULATORY REQUIREMENTS                         |
|                                                                        |
|  +--------------------+  +--------------------+  +--------------------+ |
|  | GDPR (EU)          |  | CCPA (California)  |  | Industry Specific  | |
|  |                    |  |                    |  |                    | |
|  | - Right to access  |  | - Right to know    |  | - SOC 2            | |
|  | - Right to delete  |  | - Right to delete  |  | - HIPAA            | |
|  | - Data portability |  | - Opt-out of sale  |  | - PCI-DSS          | |
|  | - Consent mgmt     |  | - Non-discrimin.   |  | - ISO 27001        | |
|  | - Breach notify    |  | - Disclosure       |  |                    | |
|  +--------------------+  +--------------------+  +--------------------+ |
|                                                                        |
+------------------------------------------------------------------------+
                                    |
                                    v
+------------------------------------------------------------------------+
|                    BSV-SPECIFIC CONSIDERATIONS                          |
|                                                                        |
|  - Immutable blockchain records vs. right to delete                    |
|  - Pseudonymous addresses vs. identity requirements                    |
|  - Cross-border transactions vs. data residency                        |
|  - On-chain data vs. off-chain personal data                           |
|  - BAP identity attestations and consent management                    |
|                                                                        |
+------------------------------------------------------------------------+
```

## Privacy Compliance Schema

```prisma
// packages/database/schema.prisma (compliance extensions)

model ConsentRecord {
  id              String        @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String        @db.Uuid
  userId          String        @db.Uuid

  // Consent details
  purpose         ConsentPurpose
  granted         Boolean
  grantedAt       DateTime?
  revokedAt       DateTime?

  // Legal basis
  legalBasis      LegalBasis
  version         String        // Policy version consented to

  // Proof
  ipAddress       String?
  userAgent       String?
  signatureProof  String?       // BSV signed consent

  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  @@unique([userId, purpose])
  @@index([tenantId])
  @@index([userId])
  @@map("consent_records")
}

model DataSubjectRequest {
  id              String        @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String        @db.Uuid
  userId          String?       @db.Uuid

  // Request details
  type            DSARType
  status          DSARStatus    @default(PENDING)

  // Requester info (may not be a registered user)
  email           String
  verificationMethod String     // email, bap_signature, etc.
  verified        Boolean       @default(false)

  // Processing
  assignedTo      String?       @db.Uuid
  dueDate         DateTime
  completedAt     DateTime?

  // Response
  responseType    String?       // file, link, email
  responseUrl     String?       // Encrypted export URL

  notes           String?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  @@index([tenantId])
  @@index([email])
  @@index([status])
  @@map("data_subject_requests")
}

model AuditLog {
  id              String        @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String        @db.Uuid

  // Actor
  userId          String?       @db.Uuid
  userEmail       String?
  userRole        String?
  ipAddress       String?
  userAgent       String?

  // Action
  action          String        // e.g., "user.create", "content.delete"
  resource        String        // e.g., "user", "content"
  resourceId      String?
  resourceName    String?       // Human-readable identifier

  // Changes
  previousState   Json?
  newState        Json?
  changes         Json?         // Diff of changes

  // Context
  requestId       String?       // Correlation ID
  sessionId       String?
  source          String?       // api, admin, system, webhook

  // Result
  status          AuditStatus   @default(SUCCESS)
  errorMessage    String?

  createdAt       DateTime      @default(now())

  @@index([tenantId, createdAt])
  @@index([userId])
  @@index([resource, resourceId])
  @@index([action])
  @@map("audit_logs")
}

model DataRetentionPolicy {
  id              String        @id @default(dbgenerated("uuid_generate_v4()")) @db.Uuid
  tenantId        String        @db.Uuid

  resource        String        // Table/collection name
  retentionDays   Int           // Days to retain
  deletionMethod  DeletionMethod

  // Schedule
  lastRun         DateTime?
  nextRun         DateTime

  isActive        Boolean       @default(true)
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  @@unique([tenantId, resource])
  @@map("data_retention_policies")
}

enum ConsentPurpose {
  ESSENTIAL
  ANALYTICS
  MARKETING
  PERSONALIZATION
  THIRD_PARTY
}

enum LegalBasis {
  CONSENT
  CONTRACT
  LEGAL_OBLIGATION
  VITAL_INTERESTS
  PUBLIC_TASK
  LEGITIMATE_INTERESTS
}

enum DSARType {
  ACCESS
  RECTIFICATION
  ERASURE
  RESTRICTION
  PORTABILITY
  OBJECTION
}

enum DSARStatus {
  PENDING
  VERIFIED
  IN_PROGRESS
  COMPLETED
  REJECTED
}

enum AuditStatus {
  SUCCESS
  FAILURE
  PARTIAL
}

enum DeletionMethod {
  HARD_DELETE
  SOFT_DELETE
  ANONYMIZE
  ARCHIVE
}
```

## Audit Logging Service

```typescript
// packages/compliance/src/audit-logger.ts
import { PrismaClient, AuditStatus } from '@prisma/client';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Redis } from '@upstash/redis';
import { getTenantContext } from '@/packages/tenant-core/context';

interface AuditContext {
  requestId: string;
  sessionId?: string;
  userId?: string;
  userEmail?: string;
  userRole?: string;
  ipAddress?: string;
  userAgent?: string;
}

const auditContextStorage = new AsyncLocalStorage<AuditContext>();

export function runWithAuditContext<T>(
  context: AuditContext,
  fn: () => T
): T {
  return auditContextStorage.run(context, fn);
}

export function getAuditContext(): AuditContext | undefined {
  return auditContextStorage.getStore();
}

export interface AuditEntry {
  action: string;
  resource: string;
  resourceId?: string;
  resourceName?: string;
  previousState?: Record<string, any>;
  newState?: Record<string, any>;
  status?: AuditStatus;
  errorMessage?: string;
}

export class AuditLogger {
  constructor(
    private prisma: PrismaClient,
    private redis: Redis
  ) {}

  async log(entry: AuditEntry): Promise<void> {
    const tenantContext = getTenantContext();
    const auditContext = getAuditContext();

    // Calculate changes
    const changes = this.calculateChanges(
      entry.previousState,
      entry.newState
    );

    // Create audit log entry
    const auditLog = await this.prisma.auditLog.create({
      data: {
        tenantId: tenantContext.tenantId,
        userId: auditContext?.userId,
        userEmail: auditContext?.userEmail,
        userRole: auditContext?.userRole,
        ipAddress: auditContext?.ipAddress,
        userAgent: auditContext?.userAgent,
        requestId: auditContext?.requestId,
        sessionId: auditContext?.sessionId,
        source: 'api',
        action: entry.action,
        resource: entry.resource,
        resourceId: entry.resourceId,
        resourceName: entry.resourceName,
        previousState: entry.previousState,
        newState: entry.newState,
        changes,
        status: entry.status || 'SUCCESS',
        errorMessage: entry.errorMessage,
      },
    });

    // Publish event for real-time monitoring
    await this.redis.publish('audit:events', JSON.stringify({
      id: auditLog.id,
      tenantId: tenantContext.tenantId,
      action: entry.action,
      resource: entry.resource,
      resourceId: entry.resourceId,
      timestamp: new Date().toISOString(),
    }));

    // Check for sensitive actions that need alerts
    if (this.isSensitiveAction(entry.action)) {
      await this.sendSecurityAlert(auditLog);
    }
  }

  async logBulk(entries: AuditEntry[]): Promise<void> {
    const tenantContext = getTenantContext();
    const auditContext = getAuditContext();

    const data = entries.map((entry) => ({
      tenantId: tenantContext.tenantId,
      userId: auditContext?.userId,
      userEmail: auditContext?.userEmail,
      userRole: auditContext?.userRole,
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
      requestId: auditContext?.requestId,
      sessionId: auditContext?.sessionId,
      source: 'api',
      action: entry.action,
      resource: entry.resource,
      resourceId: entry.resourceId,
      resourceName: entry.resourceName,
      previousState: entry.previousState,
      newState: entry.newState,
      changes: this.calculateChanges(entry.previousState, entry.newState),
      status: entry.status || 'SUCCESS',
      errorMessage: entry.errorMessage,
    }));

    await this.prisma.auditLog.createMany({ data });
  }

  async query(options: {
    tenantId: string;
    userId?: string;
    resource?: string;
    action?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    cursor?: string;
  }): Promise<{
    logs: any[];
    nextCursor: string | null;
  }> {
    const limit = options.limit || 50;

    const logs = await this.prisma.auditLog.findMany({
      where: {
        tenantId: options.tenantId,
        ...(options.userId && { userId: options.userId }),
        ...(options.resource && { resource: options.resource }),
        ...(options.action && { action: options.action }),
        ...(options.startDate && { createdAt: { gte: options.startDate } }),
        ...(options.endDate && { createdAt: { lte: options.endDate } }),
      },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(options.cursor && {
        cursor: { id: options.cursor },
        skip: 1,
      }),
    });

    const hasMore = logs.length > limit;
    const results = hasMore ? logs.slice(0, -1) : logs;

    return {
      logs: results,
      nextCursor: hasMore ? results[results.length - 1]?.id : null,
    };
  }

  async export(
    tenantId: string,
    format: 'json' | 'csv',
    startDate: Date,
    endDate: Date
  ): Promise<string> {
    const logs = await this.prisma.auditLog.findMany({
      where: {
        tenantId,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    if (format === 'csv') {
      return this.toCSV(logs);
    }

    return JSON.stringify(logs, null, 2);
  }

  private calculateChanges(
    previous?: Record<string, any>,
    current?: Record<string, any>
  ): Record<string, any> | null {
    if (!previous || !current) return null;

    const changes: Record<string, { from: any; to: any }> = {};

    // Find changed fields
    const allKeys = new Set([
      ...Object.keys(previous),
      ...Object.keys(current),
    ]);

    for (const key of allKeys) {
      // Skip internal fields
      if (['updatedAt', 'createdAt', 'id'].includes(key)) continue;

      const prevVal = previous[key];
      const currVal = current[key];

      if (JSON.stringify(prevVal) !== JSON.stringify(currVal)) {
        changes[key] = { from: prevVal, to: currVal };
      }
    }

    return Object.keys(changes).length > 0 ? changes : null;
  }

  private isSensitiveAction(action: string): boolean {
    const sensitiveActions = [
      'user.delete',
      'user.role_change',
      'tenant.suspend',
      'subscription.cancel',
      'data.export',
      'data.bulk_delete',
      'settings.security_change',
    ];
    return sensitiveActions.includes(action);
  }

  private async sendSecurityAlert(log: any): Promise<void> {
    await this.redis.publish('security:alerts', JSON.stringify({
      type: 'sensitive_action',
      log,
      timestamp: new Date().toISOString(),
    }));
  }

  private toCSV(logs: any[]): string {
    if (logs.length === 0) return '';

    const headers = [
      'timestamp',
      'action',
      'resource',
      'resource_id',
      'user_email',
      'user_role',
      'ip_address',
      'status',
    ];

    const rows = logs.map((log) =>
      [
        log.createdAt.toISOString(),
        log.action,
        log.resource,
        log.resourceId || '',
        log.userEmail || '',
        log.userRole || '',
        log.ipAddress || '',
        log.status,
      ].map((v) => `"${v}"`).join(',')
    );

    return [headers.join(','), ...rows].join('\n');
  }
}

// Middleware to inject audit context
export function auditMiddleware() {
  return async (c: any, next: () => Promise<void>) => {
    const requestId = c.req.header('x-request-id') || crypto.randomUUID();
    const sessionId = c.req.header('x-session-id');

    const context: AuditContext = {
      requestId,
      sessionId,
      userId: c.get('user')?.id,
      userEmail: c.get('user')?.email,
      userRole: c.get('user')?.role,
      ipAddress: c.req.header('x-forwarded-for')?.split(',')[0] ||
        c.req.header('x-real-ip'),
      userAgent: c.req.header('user-agent'),
    };

    await runWithAuditContext(context, async () => {
      await next();
    });
  };
}
```

## Data Subject Access Request (DSAR) Handler

```typescript
// packages/compliance/src/dsar-handler.ts
import { PrismaClient, DSARType, DSARStatus } from '@prisma/client';
import { Redis } from '@upstash/redis';
import { AuditLogger } from './audit-logger';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export interface DSARSubmission {
  email: string;
  type: DSARType;
  verificationMethod: 'email' | 'bap_signature';
  bapSignature?: string;
  additionalInfo?: string;
}

export class DSARHandler {
  constructor(
    private prisma: PrismaClient,
    private redis: Redis,
    private auditLogger: AuditLogger
  ) {}

  async submitRequest(
    tenantId: string,
    submission: DSARSubmission
  ): Promise<{ requestId: string; verificationRequired: boolean }> {
    // Check for existing pending request
    const existing = await this.prisma.dataSubjectRequest.findFirst({
      where: {
        tenantId,
        email: submission.email,
        status: { in: ['PENDING', 'VERIFIED', 'IN_PROGRESS'] },
      },
    });

    if (existing) {
      throw new Error('A request is already being processed for this email');
    }

    // Calculate due date (GDPR requires response within 30 days)
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 30);

    // Find user if exists
    const user = await this.prisma.user.findFirst({
      where: {
        tenantId,
        email: submission.email,
      },
    });

    // Create DSAR
    const request = await this.prisma.dataSubjectRequest.create({
      data: {
        tenantId,
        userId: user?.id,
        type: submission.type,
        email: submission.email,
        verificationMethod: submission.verificationMethod,
        verified: submission.verificationMethod === 'bap_signature' &&
          submission.bapSignature ? true : false,
        dueDate,
        notes: submission.additionalInfo,
      },
    });

    await this.auditLogger.log({
      action: 'dsar.submitted',
      resource: 'data_subject_request',
      resourceId: request.id,
    });

    // If email verification needed, send verification link
    if (submission.verificationMethod === 'email') {
      await this.sendVerificationEmail(request.id, submission.email);
    }

    return {
      requestId: request.id,
      verificationRequired: !request.verified,
    };
  }

  async verifyRequest(requestId: string, token: string): Promise<boolean> {
    // Verify token from Redis
    const storedEmail = await this.redis.get<string>(
      `dsar:verification:${token}`
    );

    if (!storedEmail) {
      return false;
    }

    const request = await this.prisma.dataSubjectRequest.findUnique({
      where: { id: requestId },
    });

    if (!request || request.email !== storedEmail) {
      return false;
    }

    await this.prisma.dataSubjectRequest.update({
      where: { id: requestId },
      data: { verified: true, status: 'VERIFIED' },
    });

    await this.redis.del(`dsar:verification:${token}`);

    await this.auditLogger.log({
      action: 'dsar.verified',
      resource: 'data_subject_request',
      resourceId: requestId,
    });

    return true;
  }

  async processRequest(requestId: string): Promise<void> {
    const request = await this.prisma.dataSubjectRequest.findUnique({
      where: { id: requestId },
    });

    if (!request || !request.verified) {
      throw new Error('Request not found or not verified');
    }

    await this.prisma.dataSubjectRequest.update({
      where: { id: requestId },
      data: { status: 'IN_PROGRESS' },
    });

    switch (request.type) {
      case 'ACCESS':
        await this.handleAccessRequest(request);
        break;
      case 'ERASURE':
        await this.handleErasureRequest(request);
        break;
      case 'PORTABILITY':
        await this.handlePortabilityRequest(request);
        break;
      case 'RECTIFICATION':
        await this.handleRectificationRequest(request);
        break;
      default:
        throw new Error(`Unsupported request type: ${request.type}`);
    }
  }

  private async handleAccessRequest(request: any): Promise<void> {
    const data = await this.collectUserData(
      request.tenantId,
      request.email
    );

    // Generate encrypted export
    const exportUrl = await this.createSecureExport(
      request.id,
      data,
      'json'
    );

    await this.prisma.dataSubjectRequest.update({
      where: { id: request.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        responseType: 'file',
        responseUrl: exportUrl,
      },
    });

    // Send notification email with download link
    await this.sendCompletionEmail(request.email, request.type, exportUrl);

    await this.auditLogger.log({
      action: 'dsar.access_completed',
      resource: 'data_subject_request',
      resourceId: request.id,
    });
  }

  private async handleErasureRequest(request: any): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: {
        tenantId: request.tenantId,
        email: request.email,
      },
    });

    if (!user) {
      await this.prisma.dataSubjectRequest.update({
        where: { id: request.id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          notes: 'No user data found for this email',
        },
      });
      return;
    }

    // Collect data for audit before deletion
    const dataBeforeDeletion = await this.collectUserData(
      request.tenantId,
      request.email
    );

    // Anonymize or delete user data
    await this.prisma.$transaction(async (tx) => {
      // Delete sessions
      await tx.session.deleteMany({
        where: { userId: user.id },
      });

      // Anonymize audit logs (keep for compliance but remove PII)
      await tx.auditLog.updateMany({
        where: { userId: user.id },
        data: {
          userId: null,
          userEmail: '[DELETED]',
          ipAddress: null,
          userAgent: null,
        },
      });

      // Delete or anonymize content based on retention policy
      await tx.content.updateMany({
        where: { createdById: user.id },
        data: { createdById: null },
      });

      // Delete user record
      await tx.user.delete({
        where: { id: user.id },
      });
    });

    await this.prisma.dataSubjectRequest.update({
      where: { id: request.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });

    await this.auditLogger.log({
      action: 'dsar.erasure_completed',
      resource: 'data_subject_request',
      resourceId: request.id,
      previousState: { recordsDeleted: Object.keys(dataBeforeDeletion).length },
    });

    await this.sendCompletionEmail(request.email, request.type);
  }

  private async handlePortabilityRequest(request: any): Promise<void> {
    const data = await this.collectUserData(
      request.tenantId,
      request.email
    );

    // Format as machine-readable JSON
    const portableData = {
      exportDate: new Date().toISOString(),
      format: 'JSON',
      schema: '1.0',
      user: data.user,
      content: data.content,
      transactions: data.transactions,
    };

    const exportUrl = await this.createSecureExport(
      request.id,
      portableData,
      'json'
    );

    await this.prisma.dataSubjectRequest.update({
      where: { id: request.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        responseType: 'file',
        responseUrl: exportUrl,
      },
    });

    await this.sendCompletionEmail(request.email, request.type, exportUrl);

    await this.auditLogger.log({
      action: 'dsar.portability_completed',
      resource: 'data_subject_request',
      resourceId: request.id,
    });
  }

  private async handleRectificationRequest(request: any): Promise<void> {
    // Rectification requires manual review
    await this.prisma.dataSubjectRequest.update({
      where: { id: request.id },
      data: {
        notes: 'Requires manual review for data correction',
      },
    });

    // Notify admin
    await this.redis.publish('dsar:manual_review', JSON.stringify({
      requestId: request.id,
      type: 'RECTIFICATION',
      email: request.email,
    }));
  }

  private async collectUserData(
    tenantId: string,
    email: string
  ): Promise<Record<string, any>> {
    const user = await this.prisma.user.findFirst({
      where: { tenantId, email },
      include: {
        sessions: {
          select: {
            id: true,
            createdAt: true,
            lastActiveAt: true,
            deviceInfo: true,
          },
        },
      },
    });

    if (!user) {
      return { user: null, content: [], transactions: [], auditLogs: [] };
    }

    // Collect related data
    const content = await this.prisma.content.findMany({
      where: { tenantId, createdById: user.id },
    });

    const wallets = await this.prisma.wallet.findMany({
      where: { tenantId, userId: user.id },
      include: { transactions: true },
    });

    const auditLogs = await this.prisma.auditLog.findMany({
      where: { userId: user.id },
      take: 1000, // Limit for performance
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt,
        sessions: user.sessions,
      },
      content: content.map((c) => ({
        id: c.id,
        title: c.title,
        type: c.type,
        createdAt: c.createdAt,
      })),
      wallets: wallets.map((w) => ({
        address: w.address,
        label: w.label,
        transactionCount: w.transactions.length,
      })),
      auditLogs: auditLogs.map((log) => ({
        action: log.action,
        resource: log.resource,
        createdAt: log.createdAt,
      })),
    };
  }

  private async createSecureExport(
    requestId: string,
    data: any,
    format: string
  ): Promise<string> {
    // Encrypt the export
    const key = randomBytes(32);
    const iv = randomBytes(16);
    const cipher = createCipheriv('aes-256-gcm', key, iv);

    const jsonData = JSON.stringify(data);
    let encrypted = cipher.update(jsonData, 'utf8', 'base64');
    encrypted += cipher.final('base64');

    const authTag = cipher.getAuthTag();

    // Store encrypted data
    const exportId = crypto.randomUUID();
    await this.redis.setex(
      `dsar:export:${exportId}`,
      7 * 24 * 60 * 60, // 7 days
      JSON.stringify({
        encrypted,
        iv: iv.toString('base64'),
        authTag: authTag.toString('base64'),
      })
    );

    // Store key separately with download token
    const downloadToken = crypto.randomUUID();
    await this.redis.setex(
      `dsar:key:${downloadToken}`,
      7 * 24 * 60 * 60,
      key.toString('base64')
    );

    // Return download URL
    const baseUrl = process.env.APP_URL;
    return `${baseUrl}/api/dsar/download/${exportId}?token=${downloadToken}`;
  }

  private async sendVerificationEmail(
    requestId: string,
    email: string
  ): Promise<void> {
    const token = crypto.randomUUID();

    // Store verification token
    await this.redis.setex(
      `dsar:verification:${token}`,
      24 * 60 * 60, // 24 hours
      email
    );

    // Send email (implement with your email service)
    console.log(`Verification email sent to ${email} with token ${token}`);
  }

  private async sendCompletionEmail(
    email: string,
    type: DSARType,
    downloadUrl?: string
  ): Promise<void> {
    // Send completion notification (implement with your email service)
    console.log(`DSAR completion email sent to ${email} for ${type}`);
  }
}
```

## Data Residency Implementation

```typescript
// packages/compliance/src/data-residency.ts
import { PrismaClient } from '@prisma/client';
import { Redis } from '@upstash/redis';

interface RegionConfig {
  id: string;
  name: string;
  databaseUrl: string;
  redisUrl: string;
  allowedCountries: string[];
}

const REGIONS: Record<string, RegionConfig> = {
  eu: {
    id: 'eu',
    name: 'European Union',
    databaseUrl: process.env.DATABASE_URL_EU!,
    redisUrl: process.env.REDIS_URL_EU!,
    allowedCountries: [
      'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
      'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
      'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
    ],
  },
  us: {
    id: 'us',
    name: 'United States',
    databaseUrl: process.env.DATABASE_URL_US!,
    redisUrl: process.env.REDIS_URL_US!,
    allowedCountries: ['US', 'CA', 'MX'],
  },
  apac: {
    id: 'apac',
    name: 'Asia Pacific',
    databaseUrl: process.env.DATABASE_URL_APAC!,
    redisUrl: process.env.REDIS_URL_APAC!,
    allowedCountries: ['AU', 'NZ', 'JP', 'SG', 'HK'],
  },
};

export class DataResidencyManager {
  private regionClients = new Map<string, PrismaClient>();
  private regionRedis = new Map<string, Redis>();

  constructor() {
    // Initialize clients for each region
    for (const [regionId, config] of Object.entries(REGIONS)) {
      this.regionClients.set(
        regionId,
        new PrismaClient({
          datasources: { db: { url: config.databaseUrl } },
        })
      );
      this.regionRedis.set(
        regionId,
        new Redis({ url: config.redisUrl })
      );
    }
  }

  getRegionForCountry(countryCode: string): RegionConfig | null {
    for (const region of Object.values(REGIONS)) {
      if (region.allowedCountries.includes(countryCode)) {
        return region;
      }
    }
    return null;
  }

  getPrismaClient(regionId: string): PrismaClient {
    const client = this.regionClients.get(regionId);
    if (!client) {
      throw new Error(`Unknown region: ${regionId}`);
    }
    return client;
  }

  getRedisClient(regionId: string): Redis {
    const client = this.regionRedis.get(regionId);
    if (!client) {
      throw new Error(`Unknown region: ${regionId}`);
    }
    return client;
  }

  async assignTenantToRegion(
    tenantId: string,
    countryCode: string
  ): Promise<string> {
    const region = this.getRegionForCountry(countryCode);

    if (!region) {
      throw new Error(`No region available for country: ${countryCode}`);
    }

    // Store tenant region mapping (in global control plane)
    const controlPlane = this.getPrismaClient('us'); // Control plane always in US
    await controlPlane.tenantRegion.upsert({
      where: { tenantId },
      update: { regionId: region.id },
      create: { tenantId, regionId: region.id },
    });

    // Cache for fast lookups
    const globalRedis = this.getRedisClient('us');
    await globalRedis.set(`tenant:region:${tenantId}`, region.id, {
      ex: 3600, // 1 hour cache
    });

    return region.id;
  }

  async getTenantRegion(tenantId: string): Promise<string> {
    // Check cache first
    const globalRedis = this.getRedisClient('us');
    const cached = await globalRedis.get<string>(`tenant:region:${tenantId}`);

    if (cached) {
      return cached;
    }

    // Query control plane
    const controlPlane = this.getPrismaClient('us');
    const mapping = await controlPlane.tenantRegion.findUnique({
      where: { tenantId },
    });

    if (!mapping) {
      throw new Error(`No region assigned for tenant: ${tenantId}`);
    }

    // Update cache
    await globalRedis.set(`tenant:region:${tenantId}`, mapping.regionId, {
      ex: 3600,
    });

    return mapping.regionId;
  }

  async migrateTenantToRegion(
    tenantId: string,
    targetRegionId: string
  ): Promise<void> {
    const currentRegionId = await this.getTenantRegion(tenantId);

    if (currentRegionId === targetRegionId) {
      return; // Already in target region
    }

    const sourceClient = this.getPrismaClient(currentRegionId);
    const targetClient = this.getPrismaClient(targetRegionId);

    // Export data from source
    const tenantData = await this.exportTenantData(sourceClient, tenantId);

    // Import to target
    await this.importTenantData(targetClient, tenantData);

    // Update region mapping
    const controlPlane = this.getPrismaClient('us');
    await controlPlane.tenantRegion.update({
      where: { tenantId },
      data: { regionId: targetRegionId },
    });

    // Clear cache
    const globalRedis = this.getRedisClient('us');
    await globalRedis.del(`tenant:region:${tenantId}`);

    // Delete from source after successful migration
    await this.deleteTenantData(sourceClient, tenantId);
  }

  private async exportTenantData(
    client: PrismaClient,
    tenantId: string
  ): Promise<Record<string, any[]>> {
    // Export all tenant-scoped data
    return {
      users: await client.user.findMany({ where: { tenantId } }),
      content: await client.content.findMany({ where: { tenantId } }),
      wallets: await client.wallet.findMany({ where: { tenantId } }),
      // Add other tenant-scoped tables
    };
  }

  private async importTenantData(
    client: PrismaClient,
    data: Record<string, any[]>
  ): Promise<void> {
    await client.$transaction(async (tx) => {
      if (data.users?.length) {
        await tx.user.createMany({ data: data.users });
      }
      if (data.content?.length) {
        await tx.content.createMany({ data: data.content });
      }
      if (data.wallets?.length) {
        await tx.wallet.createMany({ data: data.wallets });
      }
    });
  }

  private async deleteTenantData(
    client: PrismaClient,
    tenantId: string
  ): Promise<void> {
    await client.$transaction(async (tx) => {
      await tx.wallet.deleteMany({ where: { tenantId } });
      await tx.content.deleteMany({ where: { tenantId } });
      await tx.user.deleteMany({ where: { tenantId } });
    });
  }
}
```

## Data Retention Service

```typescript
// packages/compliance/src/data-retention.ts
import { PrismaClient, DeletionMethod } from '@prisma/client';
import { AuditLogger } from './audit-logger';

export class DataRetentionService {
  constructor(
    private prisma: PrismaClient,
    private auditLogger: AuditLogger
  ) {}

  async runRetentionPolicies(): Promise<void> {
    const policies = await this.prisma.dataRetentionPolicy.findMany({
      where: {
        isActive: true,
        nextRun: { lte: new Date() },
      },
    });

    for (const policy of policies) {
      try {
        await this.executePolicy(policy);

        // Schedule next run
        await this.prisma.dataRetentionPolicy.update({
          where: { id: policy.id },
          data: {
            lastRun: new Date(),
            nextRun: new Date(Date.now() + 24 * 60 * 60 * 1000), // Daily
          },
        });
      } catch (error) {
        console.error(`Failed to execute retention policy ${policy.id}:`, error);
      }
    }
  }

  private async executePolicy(policy: any): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - policy.retentionDays);

    switch (policy.resource) {
      case 'audit_logs':
        await this.retainAuditLogs(policy, cutoffDate);
        break;
      case 'sessions':
        await this.retainSessions(policy, cutoffDate);
        break;
      case 'deleted_content':
        await this.retainDeletedContent(policy, cutoffDate);
        break;
      default:
        console.warn(`Unknown resource type: ${policy.resource}`);
    }
  }

  private async retainAuditLogs(policy: any, cutoffDate: Date): Promise<void> {
    let deletedCount = 0;

    if (policy.deletionMethod === 'HARD_DELETE') {
      const result = await this.prisma.auditLog.deleteMany({
        where: {
          tenantId: policy.tenantId,
          createdAt: { lt: cutoffDate },
        },
      });
      deletedCount = result.count;
    } else if (policy.deletionMethod === 'ARCHIVE') {
      // Move to archive table
      const toArchive = await this.prisma.auditLog.findMany({
        where: {
          tenantId: policy.tenantId,
          createdAt: { lt: cutoffDate },
        },
      });

      if (toArchive.length > 0) {
        await this.prisma.archivedAuditLog.createMany({
          data: toArchive,
        });

        await this.prisma.auditLog.deleteMany({
          where: {
            id: { in: toArchive.map((l) => l.id) },
          },
        });

        deletedCount = toArchive.length;
      }
    }

    await this.auditLogger.log({
      action: 'retention.audit_logs',
      resource: 'audit_log',
      newState: { deletedCount, method: policy.deletionMethod },
    });
  }

  private async retainSessions(policy: any, cutoffDate: Date): Promise<void> {
    const result = await this.prisma.session.deleteMany({
      where: {
        userId: {
          in: await this.prisma.user
            .findMany({
              where: { tenantId: policy.tenantId },
              select: { id: true },
            })
            .then((users) => users.map((u) => u.id)),
        },
        lastActiveAt: { lt: cutoffDate },
      },
    });

    await this.auditLogger.log({
      action: 'retention.sessions',
      resource: 'session',
      newState: { deletedCount: result.count },
    });
  }

  private async retainDeletedContent(
    policy: any,
    cutoffDate: Date
  ): Promise<void> {
    // Hard delete soft-deleted content after retention period
    const result = await this.prisma.content.deleteMany({
      where: {
        tenantId: policy.tenantId,
        status: 'ARCHIVED',
        deletedAt: { lt: cutoffDate },
      },
    });

    await this.auditLogger.log({
      action: 'retention.deleted_content',
      resource: 'content',
      newState: { deletedCount: result.count },
    });
  }

  async createDefaultPolicies(tenantId: string): Promise<void> {
    const defaultPolicies = [
      {
        tenantId,
        resource: 'audit_logs',
        retentionDays: 365, // 1 year
        deletionMethod: 'ARCHIVE' as DeletionMethod,
      },
      {
        tenantId,
        resource: 'sessions',
        retentionDays: 30,
        deletionMethod: 'HARD_DELETE' as DeletionMethod,
      },
      {
        tenantId,
        resource: 'deleted_content',
        retentionDays: 90,
        deletionMethod: 'HARD_DELETE' as DeletionMethod,
      },
    ];

    for (const policy of defaultPolicies) {
      await this.prisma.dataRetentionPolicy.upsert({
        where: {
          tenantId_resource: {
            tenantId: policy.tenantId,
            resource: policy.resource,
          },
        },
        update: {},
        create: {
          ...policy,
          nextRun: new Date(),
        },
      });
    }
  }
}
```

## Compliance API Routes

```typescript
// apps/api/src/routes/compliance.ts
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { getTenantContext } from '@/packages/tenant-core/context';
import { DSARHandler } from '@/packages/compliance';
import { AuditLogger } from '@/packages/compliance';
import { prisma } from '@/lib/prisma';
import { redis } from '@/lib/redis';

const app = new Hono();

const auditLogger = new AuditLogger(prisma, redis);
const dsarHandler = new DSARHandler(prisma, redis, auditLogger);

// Submit DSAR
const dsarSchema = z.object({
  email: z.string().email(),
  type: z.enum(['ACCESS', 'ERASURE', 'PORTABILITY', 'RECTIFICATION']),
  verificationMethod: z.enum(['email', 'bap_signature']),
  bapSignature: z.string().optional(),
  additionalInfo: z.string().optional(),
});

app.post('/dsar', zValidator('json', dsarSchema), async (c) => {
  const context = getTenantContext();
  const input = c.req.valid('json');

  try {
    const result = await dsarHandler.submitRequest(context.tenantId, input);
    return c.json(result, 201);
  } catch (error) {
    if (error instanceof Error) {
      return c.json({ error: error.message }, 400);
    }
    throw error;
  }
});

// Verify DSAR
app.get('/dsar/:id/verify', async (c) => {
  const requestId = c.req.param('id');
  const token = c.req.query('token');

  if (!token) {
    return c.json({ error: 'Verification token required' }, 400);
  }

  const verified = await dsarHandler.verifyRequest(requestId, token);

  if (verified) {
    return c.json({ success: true, message: 'Request verified' });
  }

  return c.json({ error: 'Invalid or expired token' }, 400);
});

// Get audit logs
app.get('/audit-logs', async (c) => {
  const context = getTenantContext();

  const { logs, nextCursor } = await auditLogger.query({
    tenantId: context.tenantId,
    resource: c.req.query('resource'),
    action: c.req.query('action'),
    startDate: c.req.query('startDate')
      ? new Date(c.req.query('startDate')!)
      : undefined,
    endDate: c.req.query('endDate')
      ? new Date(c.req.query('endDate')!)
      : undefined,
    limit: parseInt(c.req.query('limit') || '50'),
    cursor: c.req.query('cursor'),
  });

  return c.json({ logs, nextCursor });
});

// Export audit logs
app.get('/audit-logs/export', async (c) => {
  const context = getTenantContext();
  const format = c.req.query('format') as 'json' | 'csv' || 'json';
  const startDate = new Date(c.req.query('startDate') || '');
  const endDate = new Date(c.req.query('endDate') || '');

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    return c.json({ error: 'Valid startDate and endDate required' }, 400);
  }

  const data = await auditLogger.export(
    context.tenantId,
    format,
    startDate,
    endDate
  );

  const contentType =
    format === 'csv' ? 'text/csv' : 'application/json';

  return new Response(data, {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="audit-logs.${format}"`,
    },
  });
});

// Get consent records
app.get('/consent', async (c) => {
  const context = getTenantContext();
  const userId = c.get('user')?.id;

  const consents = await prisma.consentRecord.findMany({
    where: {
      tenantId: context.tenantId,
      userId,
    },
  });

  return c.json({ consents });
});

// Update consent
const consentSchema = z.object({
  purpose: z.enum([
    'ESSENTIAL',
    'ANALYTICS',
    'MARKETING',
    'PERSONALIZATION',
    'THIRD_PARTY',
  ]),
  granted: z.boolean(),
});

app.post('/consent', zValidator('json', consentSchema), async (c) => {
  const context = getTenantContext();
  const userId = c.get('user')?.id;
  const input = c.req.valid('json');

  if (!userId) {
    return c.json({ error: 'Authentication required' }, 401);
  }

  const consent = await prisma.consentRecord.upsert({
    where: {
      userId_purpose: {
        userId,
        purpose: input.purpose,
      },
    },
    update: {
      granted: input.granted,
      grantedAt: input.granted ? new Date() : null,
      revokedAt: !input.granted ? new Date() : null,
      ipAddress: c.req.header('x-forwarded-for')?.split(',')[0],
      userAgent: c.req.header('user-agent'),
    },
    create: {
      tenantId: context.tenantId,
      userId,
      purpose: input.purpose,
      granted: input.granted,
      grantedAt: input.granted ? new Date() : null,
      legalBasis: 'CONSENT',
      version: '1.0',
      ipAddress: c.req.header('x-forwarded-for')?.split(',')[0],
      userAgent: c.req.header('user-agent'),
    },
  });

  await auditLogger.log({
    action: input.granted ? 'consent.granted' : 'consent.revoked',
    resource: 'consent',
    resourceId: consent.id,
    newState: { purpose: input.purpose, granted: input.granted },
  });

  return c.json({ consent });
});

export default app;
```

## Hands-on Exercise: Compliance Dashboard

Build a compliance management dashboard with the following features:

### Requirements

1. **DSAR Management**
   - Submit and track data requests
   - Verification workflow
   - Secure data export

2. **Audit Log Viewer**
   - Searchable audit logs
   - Filter by action, resource, date
   - Export to CSV/JSON

3. **Consent Management**
   - View/update consent preferences
   - Track consent history
   - Generate consent report

4. **Data Retention**
   - Configure retention policies
   - View retention status
   - Manual purge controls

### Starter Structure

```
compliance-dashboard/
+-- packages/
|   +-- compliance/
|       +-- src/
|           +-- audit-logger.ts
|           +-- dsar-handler.ts
|           +-- data-residency.ts
|           +-- data-retention.ts
+-- apps/
|   +-- admin/
|       +-- src/
|           +-- pages/
|               +-- compliance/
|                   +-- dsar.tsx
|                   +-- audit-logs.tsx
|                   +-- consent.tsx
|                   +-- retention.tsx
```

## Quiz

### Question 1
What is the maximum time allowed to respond to a GDPR data subject access request?

A) 7 days
B) 30 days
C) 60 days
D) 90 days

### Question 2
Why should audit logs be anonymized rather than deleted when a user requests erasure?

A) To save storage space
B) To maintain the integrity of the audit trail for compliance while removing PII
C) Because deletion is not allowed
D) To enable data recovery

### Question 3
What is the purpose of data residency controls?

A) To reduce latency
B) To ensure data is stored in specific geographic regions to comply with local regulations
C) To improve performance
D) To enable caching

### Question 4
When implementing consent management, why should consent records include a version number?

A) For database indexing
B) To track which version of the privacy policy the user agreed to
C) To improve query performance
D) For user interface display

### Question 5
What encryption should be used for DSAR data exports?

A) No encryption needed
B) Base64 encoding
C) AES-256-GCM with secure key distribution
D) MD5 hashing

## Quiz Answers

1. **B** - GDPR requires responses to data subject requests within 30 days (can be extended to 90 days in complex cases with notification).

2. **B** - Audit logs must be maintained for compliance and security, but PII must be removed. Anonymizing allows keeping the action history while respecting the right to erasure.

3. **B** - Data residency ensures data is stored in specific regions to comply with regulations like GDPR (EU data in EU) or industry requirements.

4. **B** - The version number tracks exactly which privacy policy and terms the user consented to, which is legally important if policies change.

5. **C** - Sensitive personal data exports must be encrypted with strong algorithms like AES-256-GCM, with secure key distribution to ensure only the intended recipient can decrypt.

## Summary

- **Privacy Regulations** - GDPR and CCPA requirements for SaaS applications
- **Audit Logging** - Structured logging with context propagation
- **DSAR Handling** - Processing access, erasure, and portability requests
- **Data Residency** - Multi-region deployment for compliance
- **Data Retention** - Automated retention policies and secure deletion

## Module Summary

This module covered building production-ready multi-tenant SaaS applications with:

1. **Multi-tenant Architecture** - Isolation strategies and tenant context propagation
2. **Subdomain Routing** - Edge middleware for tenant resolution
3. **Database Strategies** - Schema design and Payload CMS integration
4. **BSV Payments** - Subscription billing with Bitcoin SV
5. **Compliance** - Privacy regulations, audit logging, and data residency

## Weekend Project: BSV SaaS Starter Kit

Apply everything you learned to build a complete SaaS starter kit that includes:

- Multi-tenant core with configurable isolation
- Subdomain and custom domain routing
- BSV subscription billing
- Comprehensive audit logging
- GDPR/CCPA compliance tools

See the [README](./README.md) for full project requirements and assessment criteria.

---

[Back to Module Overview](./README.md) | [Next Module: Building BSV Bots](../15-bots/README.md)
