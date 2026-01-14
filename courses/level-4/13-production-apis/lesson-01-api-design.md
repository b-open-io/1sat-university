# Lesson 13.1: API Design for BSV

## Why API Design Matters for Blockchain

BSV APIs handle financial transactions, identity verification, and immutable data. Poor API design leads to:
- Lost funds from non-idempotent operations
- Security vulnerabilities from improper validation
- Confusion from inconsistent response formats
- Scalability issues from inefficient resource modeling

Good API design creates developer trust and enables powerful integrations.

## Learning Objectives

After this lesson, you will:
- Design RESTful APIs for blockchain resources
- Model UTXOs, transactions, and tokens as API resources
- Implement proper API versioning strategies
- Handle errors consistently and informatively
- Validate requests thoroughly
- Ensure idempotency for financial operations

## RESTful Design Principles

### Resource-Oriented Architecture

Think in terms of resources, not actions:

```
Bad:  POST /api/getBalance
Good: GET  /api/v1/addresses/{address}/balance

Bad:  POST /api/sendTransaction
Good: POST /api/v1/transactions

Bad:  POST /api/fetchUTXOs
Good: GET  /api/v1/addresses/{address}/utxos
```

### HTTP Methods and Their Meanings

```typescript
// GET - Retrieve resource (safe, idempotent)
GET /api/v1/transactions/{txid}

// POST - Create resource (not idempotent by default)
POST /api/v1/transactions

// PUT - Replace resource (idempotent)
PUT /api/v1/webhooks/{id}

// PATCH - Partial update (idempotent)
PATCH /api/v1/webhooks/{id}

// DELETE - Remove resource (idempotent)
DELETE /api/v1/webhooks/{id}
```

### Resource Naming Conventions

```typescript
// Use plural nouns for collections
/api/v1/transactions
/api/v1/addresses
/api/v1/tokens

// Use singular for singletons
/api/v1/me
/api/v1/health

// Nest related resources logically
/api/v1/addresses/{address}/utxos
/api/v1/tokens/{tokenId}/holders
/api/v1/collections/{id}/items

// Use query parameters for filtering
/api/v1/transactions?status=confirmed&limit=100
/api/v1/tokens?type=bsv20&ticker=DURO
```

## BSV Resource Modeling

### Transaction Resources

```typescript
// Hono API for transactions
import { Hono } from 'hono'
import { z } from 'zod'
import { zValidator } from '@hono/zod-validator'

const app = new Hono()

// Transaction schema
const TransactionSchema = z.object({
  txid: z.string().length(64),
  hex: z.string().optional(),
  blockHeight: z.number().nullable(),
  blockHash: z.string().length(64).nullable(),
  timestamp: z.number(),
  fee: z.number(),
  size: z.number(),
  inputs: z.array(z.object({
    txid: z.string(),
    vout: z.number(),
    scriptSig: z.string(),
    sequence: z.number()
  })),
  outputs: z.array(z.object({
    value: z.number(),
    scriptPubKey: z.string(),
    address: z.string().optional()
  }))
})

// GET /api/v1/transactions/:txid
app.get('/api/v1/transactions/:txid', async (c) => {
  const txid = c.req.param('txid')

  // Validate txid format
  if (!/^[a-fA-F0-9]{64}$/.test(txid)) {
    return c.json({
      error: {
        code: 'INVALID_TXID',
        message: 'Transaction ID must be 64 hexadecimal characters'
      }
    }, 400)
  }

  const tx = await fetchTransaction(txid)

  if (!tx) {
    return c.json({
      error: {
        code: 'NOT_FOUND',
        message: `Transaction ${txid} not found`
      }
    }, 404)
  }

  return c.json({ data: tx })
})

// POST /api/v1/transactions - Broadcast transaction
const BroadcastSchema = z.object({
  hex: z.string().min(1, 'Transaction hex is required'),
  idempotencyKey: z.string().optional()
})

app.post('/api/v1/transactions',
  zValidator('json', BroadcastSchema),
  async (c) => {
    const { hex, idempotencyKey } = c.req.valid('json')

    // Check idempotency key to prevent double broadcasts
    if (idempotencyKey) {
      const existing = await checkIdempotencyKey(idempotencyKey)
      if (existing) {
        return c.json({ data: existing }, 200)
      }
    }

    try {
      const result = await broadcastTransaction(hex)

      // Store idempotency result
      if (idempotencyKey) {
        await storeIdempotencyResult(idempotencyKey, result)
      }

      return c.json({ data: result }, 201)
    } catch (error) {
      return c.json({
        error: {
          code: 'BROADCAST_FAILED',
          message: error.message,
          details: error.details
        }
      }, 400)
    }
  }
)
```

### UTXO Resources

```typescript
// UTXO response schema
const UTXOSchema = z.object({
  txid: z.string(),
  vout: z.number(),
  satoshis: z.number(),
  script: z.string(),
  height: z.number().nullable(),
  // Token-specific fields
  token: z.object({
    protocol: z.enum(['bsv20', 'bsv21']),
    id: z.string(),
    amount: z.number().optional(),
    ticker: z.string().optional()
  }).optional()
})

// GET /api/v1/addresses/:address/utxos
app.get('/api/v1/addresses/:address/utxos', async (c) => {
  const address = c.req.param('address')
  const { type, tokenId, limit, offset } = c.req.query()

  // Validate address format
  if (!isValidBsvAddress(address)) {
    return c.json({
      error: {
        code: 'INVALID_ADDRESS',
        message: 'Invalid BSV address format'
      }
    }, 400)
  }

  const utxos = await fetchUTXOs(address, {
    type: type as 'all' | 'bsv' | 'tokens' | undefined,
    tokenId,
    limit: Math.min(parseInt(limit || '100'), 1000),
    offset: parseInt(offset || '0')
  })

  return c.json({
    data: utxos,
    pagination: {
      limit: parseInt(limit || '100'),
      offset: parseInt(offset || '0'),
      total: utxos.length,
      hasMore: utxos.length === parseInt(limit || '100')
    }
  })
})
```

### Token Resources

```typescript
// Token listing endpoint
app.get('/api/v1/tokens', async (c) => {
  const { type, ticker, sortBy, order, limit, offset } = c.req.query()

  const tokens = await fetchTokens({
    type: type as 'bsv20' | 'bsv21' | undefined,
    ticker: ticker?.toUpperCase(),
    sortBy: sortBy as 'marketCap' | 'volume' | 'holders' | undefined,
    order: order as 'asc' | 'desc' | undefined,
    limit: Math.min(parseInt(limit || '50'), 100),
    offset: parseInt(offset || '0')
  })

  return c.json({
    data: tokens,
    pagination: {
      limit: parseInt(limit || '50'),
      offset: parseInt(offset || '0'),
      total: tokens.length
    }
  })
})

// Token detail endpoint
app.get('/api/v1/tokens/:tokenId', async (c) => {
  const tokenId = c.req.param('tokenId')

  const token = await fetchToken(tokenId)

  if (!token) {
    return c.json({
      error: {
        code: 'NOT_FOUND',
        message: `Token ${tokenId} not found`
      }
    }, 404)
  }

  return c.json({ data: token })
})

// Token holders endpoint
app.get('/api/v1/tokens/:tokenId/holders', async (c) => {
  const tokenId = c.req.param('tokenId')
  const { limit, offset } = c.req.query()

  const holders = await fetchTokenHolders(tokenId, {
    limit: Math.min(parseInt(limit || '100'), 500),
    offset: parseInt(offset || '0')
  })

  return c.json({
    data: holders,
    pagination: {
      limit: parseInt(limit || '100'),
      offset: parseInt(offset || '0'),
      total: holders.length
    }
  })
})
```

## API Versioning Strategies

### URL Path Versioning (Recommended)

```typescript
// Most explicit and visible
const v1 = new Hono().basePath('/api/v1')
const v2 = new Hono().basePath('/api/v2')

// v1 endpoints
v1.get('/transactions/:txid', getTransactionV1)

// v2 endpoints with breaking changes
v2.get('/transactions/:txid', getTransactionV2)

// Mount both versions
const app = new Hono()
app.route('/', v1)
app.route('/', v2)
```

### Header Versioning

```typescript
// Less visible but cleaner URLs
app.get('/api/transactions/:txid', async (c) => {
  const version = c.req.header('API-Version') || '1'

  switch (version) {
    case '2':
      return getTransactionV2(c)
    case '1':
    default:
      return getTransactionV1(c)
  }
})
```

### Version Deprecation Pattern

```typescript
// Middleware to warn about deprecated versions
const deprecationWarning = (version: string, sunset: string) => {
  return async (c: Context, next: Next) => {
    c.header('Deprecation', 'true')
    c.header('Sunset', sunset)
    c.header('Link', '</api/v2>; rel="successor-version"')

    // Log usage of deprecated version for monitoring
    console.log(`Deprecated v${version} called: ${c.req.path}`)

    await next()
  }
}

// Apply to v1 routes
v1.use('*', deprecationWarning('1', 'Sun, 01 Jan 2025 00:00:00 GMT'))
```

## Error Handling

### Consistent Error Response Format

```typescript
// Standard error response type
interface APIError {
  error: {
    code: string         // Machine-readable error code
    message: string      // Human-readable message
    details?: unknown    // Additional context
    requestId?: string   // For support/debugging
  }
}

// Error codes enum for consistency
enum ErrorCode {
  // Client errors (4xx)
  BAD_REQUEST = 'BAD_REQUEST',
  INVALID_PARAMETER = 'INVALID_PARAMETER',
  MISSING_PARAMETER = 'MISSING_PARAMETER',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  RATE_LIMITED = 'RATE_LIMITED',
  INVALID_SIGNATURE = 'INVALID_SIGNATURE',

  // Blockchain errors
  INVALID_TRANSACTION = 'INVALID_TRANSACTION',
  INSUFFICIENT_FUNDS = 'INSUFFICIENT_FUNDS',
  BROADCAST_FAILED = 'BROADCAST_FAILED',
  UTXO_SPENT = 'UTXO_SPENT',

  // Server errors (5xx)
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  UPSTREAM_ERROR = 'UPSTREAM_ERROR'
}

// Error factory function
function createError(
  code: ErrorCode,
  message: string,
  details?: unknown,
  requestId?: string
): APIError {
  return {
    error: {
      code,
      message,
      ...(details && { details }),
      ...(requestId && { requestId })
    }
  }
}
```

### Error Handling Middleware

```typescript
import { HTTPException } from 'hono/http-exception'

// Custom error class for API errors
class APIException extends Error {
  constructor(
    public statusCode: number,
    public code: ErrorCode,
    message: string,
    public details?: unknown
  ) {
    super(message)
    this.name = 'APIException'
  }
}

// Global error handler
app.onError((err, c) => {
  const requestId = c.req.header('X-Request-ID') || crypto.randomUUID()

  // Handle known API errors
  if (err instanceof APIException) {
    return c.json(
      createError(err.code, err.message, err.details, requestId),
      err.statusCode
    )
  }

  // Handle Zod validation errors
  if (err.name === 'ZodError') {
    return c.json(
      createError(
        ErrorCode.INVALID_PARAMETER,
        'Validation failed',
        err.errors,
        requestId
      ),
      400
    )
  }

  // Handle HTTP exceptions
  if (err instanceof HTTPException) {
    return c.json(
      createError(
        ErrorCode.BAD_REQUEST,
        err.message,
        undefined,
        requestId
      ),
      err.status
    )
  }

  // Log unexpected errors
  console.error(`Unexpected error [${requestId}]:`, err)

  // Don't expose internal errors in production
  const message = process.env.NODE_ENV === 'production'
    ? 'An unexpected error occurred'
    : err.message

  return c.json(
    createError(ErrorCode.INTERNAL_ERROR, message, undefined, requestId),
    500
  )
})
```

### BSV-Specific Error Handling

```typescript
// Handle blockchain-specific errors
async function broadcastTransaction(hex: string) {
  try {
    const result = await broadcaster.broadcast(hex)
    return result
  } catch (error) {
    // Parse broadcast error types
    if (error.message.includes('insufficient fee')) {
      throw new APIException(
        400,
        ErrorCode.INVALID_TRANSACTION,
        'Transaction fee too low',
        { minimumFee: calculateMinimumFee(hex) }
      )
    }

    if (error.message.includes('txn-mempool-conflict')) {
      throw new APIException(
        409,
        ErrorCode.UTXO_SPENT,
        'One or more UTXOs have already been spent',
        { conflictingTxid: extractConflictingTxid(error) }
      )
    }

    if (error.message.includes('insufficient priority')) {
      throw new APIException(
        400,
        ErrorCode.INSUFFICIENT_FUNDS,
        'Insufficient funds for transaction',
        { required: calculateRequired(hex) }
      )
    }

    // Unknown broadcast error
    throw new APIException(
      500,
      ErrorCode.BROADCAST_FAILED,
      'Failed to broadcast transaction',
      { originalError: error.message }
    )
  }
}
```

## Request Validation

### Schema Validation with Zod

```typescript
import { z } from 'zod'
import { zValidator } from '@hono/zod-validator'

// BSV-specific validators
const bsvAddressSchema = z.string().refine(
  (addr) => isValidBsvAddress(addr),
  { message: 'Invalid BSV address format' }
)

const txidSchema = z.string().regex(
  /^[a-fA-F0-9]{64}$/,
  'Transaction ID must be 64 hexadecimal characters'
)

const satoshiSchema = z.number()
  .int('Satoshis must be an integer')
  .min(1, 'Minimum amount is 1 satoshi')
  .max(21_000_000_00_000_000, 'Exceeds maximum BSV supply')

// Request validation schemas
const CreateOrderSchema = z.object({
  tokenId: z.string().min(1),
  type: z.enum(['buy', 'sell']),
  amount: satoshiSchema,
  price: satoshiSchema,
  paymentAddress: bsvAddressSchema,
  idempotencyKey: z.string().uuid().optional()
})

// Apply validation middleware
app.post('/api/v1/orders',
  zValidator('json', CreateOrderSchema, (result, c) => {
    if (!result.success) {
      return c.json({
        error: {
          code: 'INVALID_PARAMETER',
          message: 'Request validation failed',
          details: result.error.flatten()
        }
      }, 400)
    }
  }),
  async (c) => {
    const order = c.req.valid('json')
    // Process validated order
  }
)
```

### Query Parameter Validation

```typescript
const PaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  sortBy: z.enum(['created', 'amount', 'price']).default('created'),
  order: z.enum(['asc', 'desc']).default('desc')
})

const TokenFilterSchema = PaginationSchema.extend({
  type: z.enum(['bsv20', 'bsv21']).optional(),
  ticker: z.string().max(10).optional(),
  minMarketCap: z.coerce.number().optional()
})

app.get('/api/v1/tokens',
  zValidator('query', TokenFilterSchema),
  async (c) => {
    const filters = c.req.valid('query')
    const tokens = await fetchTokens(filters)
    return c.json({ data: tokens })
  }
)
```

## Idempotency Patterns

### Why Idempotency Matters for BSV

```typescript
// Without idempotency - DANGEROUS
// If network fails after broadcast but before response,
// client retries and broadcasts twice = double spend attempt
app.post('/api/v1/send', async (c) => {
  const tx = await createTransaction(c.req.json())
  await broadcast(tx) // Network error here = problem
  return c.json({ txid: tx.id })
})

// With idempotency - SAFE
// Same request always returns same result
app.post('/api/v1/send', async (c) => {
  const { idempotencyKey, ...params } = await c.req.json()

  // Check if we've seen this request
  const cached = await redis.get(`idempotency:${idempotencyKey}`)
  if (cached) {
    return c.json(JSON.parse(cached))
  }

  const tx = await createTransaction(params)
  await broadcast(tx)

  const result = { txid: tx.id, status: 'broadcast' }

  // Cache result for 24 hours
  await redis.setex(`idempotency:${idempotencyKey}`, 86400, JSON.stringify(result))

  return c.json(result)
})
```

### Idempotency Key Implementation

```typescript
import { Redis } from '@upstash/redis'

const redis = Redis.fromEnv()

interface IdempotencyRecord {
  result: unknown
  statusCode: number
  timestamp: number
}

class IdempotencyService {
  private keyPrefix = 'idempotency:'
  private ttlSeconds = 86400 // 24 hours

  async check(key: string): Promise<IdempotencyRecord | null> {
    if (!key) return null

    const record = await redis.get<IdempotencyRecord>(
      `${this.keyPrefix}${key}`
    )

    return record
  }

  async store(
    key: string,
    result: unknown,
    statusCode: number
  ): Promise<void> {
    if (!key) return

    const record: IdempotencyRecord = {
      result,
      statusCode,
      timestamp: Date.now()
    }

    await redis.setex(
      `${this.keyPrefix}${key}`,
      this.ttlSeconds,
      record
    )
  }

  async checkInProgress(key: string): Promise<boolean> {
    if (!key) return false

    // Use SET NX to atomically check if request is in progress
    const acquired = await redis.setnx(
      `${this.keyPrefix}${key}:lock`,
      Date.now().toString()
    )

    if (acquired) {
      // Set expiry to prevent orphaned locks
      await redis.expire(`${this.keyPrefix}${key}:lock`, 60)
    }

    return !acquired
  }

  async clearLock(key: string): Promise<void> {
    await redis.del(`${this.keyPrefix}${key}:lock`)
  }
}

// Idempotency middleware
const idempotencyMiddleware = () => {
  const service = new IdempotencyService()

  return async (c: Context, next: Next) => {
    const idempotencyKey = c.req.header('Idempotency-Key')

    if (!idempotencyKey) {
      await next()
      return
    }

    // Check for existing result
    const existing = await service.check(idempotencyKey)
    if (existing) {
      c.header('Idempotent-Replayed', 'true')
      return c.json(existing.result, existing.statusCode)
    }

    // Check if request is in progress
    const inProgress = await service.checkInProgress(idempotencyKey)
    if (inProgress) {
      return c.json({
        error: {
          code: 'REQUEST_IN_PROGRESS',
          message: 'A request with this idempotency key is already being processed'
        }
      }, 409)
    }

    try {
      await next()

      // Store successful result
      const body = await c.res.clone().json()
      await service.store(idempotencyKey, body, c.res.status)
    } finally {
      await service.clearLock(idempotencyKey)
    }
  }
}

// Apply to mutation endpoints
app.post('/api/v1/transactions', idempotencyMiddleware(), broadcastHandler)
app.post('/api/v1/orders', idempotencyMiddleware(), createOrderHandler)
```

## Response Formatting

### Consistent Response Structure

```typescript
// Success response wrapper
interface APIResponse<T> {
  data: T
  meta?: {
    requestId: string
    timestamp: number
    cached?: boolean
    version: string
  }
}

// Paginated response wrapper
interface PaginatedResponse<T> extends APIResponse<T[]> {
  pagination: {
    limit: number
    offset: number
    total: number
    hasMore: boolean
  }
}

// Response helper functions
function jsonResponse<T>(c: Context, data: T, status = 200): Response {
  return c.json({
    data,
    meta: {
      requestId: c.req.header('X-Request-ID') || crypto.randomUUID(),
      timestamp: Date.now(),
      version: 'v1'
    }
  }, status)
}

function paginatedResponse<T>(
  c: Context,
  data: T[],
  pagination: { limit: number; offset: number; total: number }
): Response {
  return c.json({
    data,
    pagination: {
      ...pagination,
      hasMore: pagination.offset + data.length < pagination.total
    },
    meta: {
      requestId: c.req.header('X-Request-ID') || crypto.randomUUID(),
      timestamp: Date.now(),
      version: 'v1'
    }
  })
}
```

### HATEOAS Links (Optional Enhancement)

```typescript
// Add hypermedia links for discoverability
interface TokenResponse {
  id: string
  ticker: string
  supply: number
  _links: {
    self: string
    holders: string
    transactions: string
    collection?: string
  }
}

app.get('/api/v1/tokens/:tokenId', async (c) => {
  const tokenId = c.req.param('tokenId')
  const token = await fetchToken(tokenId)

  const baseUrl = new URL(c.req.url).origin

  return c.json({
    data: {
      ...token,
      _links: {
        self: `${baseUrl}/api/v1/tokens/${tokenId}`,
        holders: `${baseUrl}/api/v1/tokens/${tokenId}/holders`,
        transactions: `${baseUrl}/api/v1/tokens/${tokenId}/transactions`,
        ...(token.collectionId && {
          collection: `${baseUrl}/api/v1/collections/${token.collectionId}`
        })
      }
    }
  })
})
```

## Complete API Design Example

```typescript
// Complete Hono API with all patterns
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { z } from 'zod'
import { zValidator } from '@hono/zod-validator'

const app = new Hono()

// Global middleware
app.use('*', logger())
app.use('*', cors())
app.use('*', secureHeaders())
app.use('*', requestIdMiddleware())

// Health check (no versioning needed)
app.get('/health', (c) => c.json({ status: 'ok', timestamp: Date.now() }))

// API v1 routes
const v1 = new Hono().basePath('/api/v1')

// Transactions
v1.get('/transactions/:txid',
  zValidator('param', z.object({ txid: txidSchema })),
  getTransaction
)

v1.post('/transactions',
  idempotencyMiddleware(),
  zValidator('json', BroadcastSchema),
  broadcastTransaction
)

// Addresses
v1.get('/addresses/:address/utxos',
  zValidator('param', z.object({ address: bsvAddressSchema })),
  zValidator('query', UTXOFilterSchema),
  getAddressUTXOs
)

v1.get('/addresses/:address/balance',
  zValidator('param', z.object({ address: bsvAddressSchema })),
  getAddressBalance
)

// Tokens
v1.get('/tokens',
  zValidator('query', TokenFilterSchema),
  listTokens
)

v1.get('/tokens/:tokenId',
  getToken
)

v1.get('/tokens/:tokenId/holders',
  zValidator('query', PaginationSchema),
  getTokenHolders
)

// Mount v1 routes
app.route('/', v1)

// 404 handler
app.notFound((c) => {
  return c.json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${c.req.method} ${c.req.path} not found`
    }
  }, 404)
})

// Global error handler
app.onError(globalErrorHandler)

export default app
```

## Hands-On Exercise

### Exercise 1: Design a Token Transfer API

Design a complete API for token transfers:

```typescript
// Your task: Implement these endpoints
// POST /api/v1/transfers - Create a token transfer
// GET /api/v1/transfers/:id - Get transfer status
// GET /api/v1/addresses/:address/transfers - List transfers for address

// Requirements:
// 1. Idempotency support for POST
// 2. Proper validation for all inputs
// 3. Consistent error responses
// 4. Pagination for list endpoint
```

### Exercise 2: Build Error Catalog

Create a complete error catalog for a BSV marketplace:

```typescript
// Document all possible error codes, messages, and HTTP status codes
// Include examples of error responses
// Group by error category (client, blockchain, server)
```

### Exercise 3: Version Migration

Design a versioning strategy for migrating from v1 to v2:

```typescript
// v1: Returns amounts in satoshis as numbers
// v2: Returns amounts as strings to avoid precision issues

// Design:
// 1. Deprecation timeline
// 2. Migration guide
// 3. Backwards compatibility period
// 4. Monitoring for version usage
```

## Key Takeaways

1. **Resource-oriented design** maps naturally to blockchain entities
2. **Consistent error formats** enable reliable client error handling
3. **Idempotency is critical** for financial operations
4. **Request validation** prevents invalid blockchain operations
5. **API versioning** allows evolution without breaking clients
6. **Clear documentation** drives developer adoption

## Check Your Understanding

1. Why is POST /api/sendTransaction worse than POST /api/v1/transactions?
2. What HTTP status code should you return for an already-spent UTXO?
3. How does idempotency prevent double-spending in API contexts?
4. What's the difference between URL versioning and header versioning?
5. Why should error responses include machine-readable codes?
6. How would you model an NFT collection as REST resources?

## What's Next

The next lesson covers rate limiting and DDoS protection strategies to protect your BSV APIs from abuse while ensuring legitimate users have consistent access.

[Continue to Lesson 13.2: Rate Limiting and DDoS Protection](./lesson-02-rate-limiting.md)

---

## Additional Resources

- [Microsoft REST API Guidelines](https://github.com/microsoft/api-guidelines)
- [Stripe API Design](https://stripe.com/docs/api) - Industry gold standard
- [Hono Documentation](https://hono.dev/) - Edge-first web framework
- [Zod Documentation](https://zod.dev/) - TypeScript schema validation
- [HTTP Status Code Registry](https://www.iana.org/assignments/http-status-codes/http-status-codes.xhtml)

---

**Tip**: Design your API contract first, document it with OpenAPI, then implement. This API-first approach catches design issues early and enables parallel frontend/backend development.
