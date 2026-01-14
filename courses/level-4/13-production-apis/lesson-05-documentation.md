# Lesson 13.5: API Documentation

## Why Documentation Matters

Great APIs fail without great documentation. Developers evaluate APIs based on:
- **Time to first call**: How quickly can they make their first request?
- **Self-service**: Can they answer questions without contacting support?
- **Accuracy**: Does the documentation match the actual behavior?
- **Examples**: Are there real, working code samples?

This lesson teaches you to create documentation that developers love.

## Learning Objectives

After this lesson, you will:
- Write OpenAPI 3.1 specifications
- Generate interactive documentation with Swagger UI
- Create SDKs automatically with openapi-generator
- Write effective code examples and tutorials
- Version documentation alongside your API
- Build developer portal experiences

## OpenAPI 3.1 Specification

### Basic Structure

```yaml
# openapi.yaml
openapi: 3.1.0
info:
  title: BSV Marketplace API
  version: 1.0.0
  description: |
    Production API for the BSV token marketplace.

    ## Authentication
    All authenticated endpoints require a bearer token in the Authorization header.

    ## Rate Limits
    - Anonymous: 30 requests/minute
    - Authenticated: 100 requests/minute
    - Pro tier: 500 requests/minute

    ## Webhooks
    Subscribe to events via the /webhooks endpoint.
  contact:
    name: API Support
    email: api@example.com
    url: https://example.com/support
  license:
    name: MIT
    url: https://opensource.org/licenses/MIT

servers:
  - url: https://api.example.com/v1
    description: Production
  - url: https://api.staging.example.com/v1
    description: Staging
  - url: http://localhost:3000/v1
    description: Local development

tags:
  - name: Transactions
    description: Transaction operations
  - name: Tokens
    description: Token management
  - name: Webhooks
    description: Webhook subscriptions
```

### Defining Paths and Operations

```yaml
paths:
  /transactions/{txid}:
    get:
      summary: Get transaction by ID
      description: |
        Retrieves a transaction by its transaction ID.

        **Caching**: Confirmed transactions are cached indefinitely.
        Response includes `Cache-Control: public, max-age=31536000, immutable`.
      operationId: getTransaction
      tags:
        - Transactions
      parameters:
        - name: txid
          in: path
          required: true
          description: 64-character hexadecimal transaction ID
          schema:
            type: string
            pattern: '^[a-fA-F0-9]{64}$'
            example: 'a1b2c3d4e5f6789012345678901234567890123456789012345678901234abcd'
      responses:
        '200':
          description: Transaction found
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TransactionResponse'
              example:
                data:
                  txid: 'a1b2c3d4e5f6789012345678901234567890123456789012345678901234abcd'
                  blockHeight: 800000
                  blockHash: 'def456...'
                  fee: 100
                  size: 225
                  inputs:
                    - txid: 'prev_txid...'
                      vout: 0
                  outputs:
                    - value: 10000
                      address: '1ABC...'
        '400':
          description: Invalid transaction ID format
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
              example:
                error:
                  code: 'INVALID_TXID'
                  message: 'Transaction ID must be 64 hexadecimal characters'
        '404':
          description: Transaction not found
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
              example:
                error:
                  code: 'NOT_FOUND'
                  message: 'Transaction not found'

  /transactions:
    post:
      summary: Broadcast transaction
      description: |
        Broadcasts a signed transaction to the BSV network.

        **Idempotency**: Include an `Idempotency-Key` header to prevent
        duplicate broadcasts on retry.

        **Cost**: 10 rate limit units per broadcast.
      operationId: broadcastTransaction
      tags:
        - Transactions
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/BroadcastRequest'
            example:
              hex: '0100000001...'
              idempotencyKey: '550e8400-e29b-41d4-a716-446655440000'
      responses:
        '201':
          description: Transaction broadcast successfully
          headers:
            Idempotent-Replayed:
              description: 'true' if this was a replayed idempotent request
              schema:
                type: string
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/BroadcastResponse'
        '400':
          description: Invalid transaction
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Rate limit exceeded
          headers:
            Retry-After:
              schema:
                type: integer
              description: Seconds to wait before retrying
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
```

### Defining Schemas

```yaml
components:
  schemas:
    Transaction:
      type: object
      required:
        - txid
        - inputs
        - outputs
      properties:
        txid:
          type: string
          pattern: '^[a-fA-F0-9]{64}$'
          description: Transaction ID (64 hex characters)
        hex:
          type: string
          description: Raw transaction hex
        blockHeight:
          type: integer
          nullable: true
          description: Block height (null if unconfirmed)
        blockHash:
          type: string
          nullable: true
          description: Block hash (null if unconfirmed)
        timestamp:
          type: integer
          description: Unix timestamp
        fee:
          type: integer
          description: Transaction fee in satoshis
        size:
          type: integer
          description: Transaction size in bytes
        inputs:
          type: array
          items:
            $ref: '#/components/schemas/TransactionInput'
        outputs:
          type: array
          items:
            $ref: '#/components/schemas/TransactionOutput'

    TransactionInput:
      type: object
      properties:
        txid:
          type: string
          description: Previous transaction ID
        vout:
          type: integer
          description: Output index in previous transaction
        scriptSig:
          type: string
          description: Unlocking script hex
        sequence:
          type: integer
          description: Sequence number

    TransactionOutput:
      type: object
      properties:
        value:
          type: integer
          description: Output value in satoshis
        scriptPubKey:
          type: string
          description: Locking script hex
        address:
          type: string
          nullable: true
          description: Address (if standard script)

    TransactionResponse:
      type: object
      properties:
        data:
          $ref: '#/components/schemas/Transaction'
        meta:
          $ref: '#/components/schemas/ResponseMeta'

    ResponseMeta:
      type: object
      properties:
        requestId:
          type: string
          format: uuid
        timestamp:
          type: integer
        version:
          type: string

    Error:
      type: object
      required:
        - error
      properties:
        error:
          type: object
          required:
            - code
            - message
          properties:
            code:
              type: string
              description: Machine-readable error code
              enum:
                - BAD_REQUEST
                - INVALID_PARAMETER
                - UNAUTHORIZED
                - FORBIDDEN
                - NOT_FOUND
                - RATE_LIMITED
                - INTERNAL_ERROR
            message:
              type: string
              description: Human-readable error message
            details:
              type: object
              description: Additional error context
            requestId:
              type: string
              format: uuid

    BroadcastRequest:
      type: object
      required:
        - hex
      properties:
        hex:
          type: string
          description: Signed transaction in hex format
        idempotencyKey:
          type: string
          format: uuid
          description: Optional key for idempotent requests

    BroadcastResponse:
      type: object
      properties:
        data:
          type: object
          properties:
            txid:
              type: string
            status:
              type: string
              enum: [broadcast, confirmed]

    PaginatedResponse:
      type: object
      properties:
        pagination:
          type: object
          properties:
            limit:
              type: integer
            offset:
              type: integer
            total:
              type: integer
            hasMore:
              type: boolean
```

### Authentication Schemes

```yaml
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |
        JWT token obtained from `/auth/token` endpoint.
        Include in Authorization header: `Bearer <token>`

    apiKey:
      type: apiKey
      in: header
      name: X-API-Key
      description: API key for server-to-server communication

    bitcoinAuth:
      type: http
      scheme: bearer
      description: |
        Bitcoin signature authentication.
        1. Get challenge from `/auth/challenge`
        2. Sign challenge with BSV private key
        3. Submit signature to `/auth/verify`
        4. Use returned JWT token

security:
  - bearerAuth: []

paths:
  /me:
    get:
      security:
        - bearerAuth: []
      # ...

  /tokens:
    get:
      security: []  # Public endpoint, no auth required
      # ...
```

## Interactive Documentation with Swagger UI

### Serving OpenAPI Documentation

```typescript
import { Hono } from 'hono'
import { swaggerUI } from '@hono/swagger-ui'
import yaml from 'js-yaml'
import { readFileSync } from 'fs'

const app = new Hono()

// Load OpenAPI spec
const openApiSpec = yaml.load(
  readFileSync('./openapi.yaml', 'utf8')
) as object

// Serve OpenAPI spec as JSON
app.get('/openapi.json', (c) => {
  return c.json(openApiSpec)
})

// Serve OpenAPI spec as YAML
app.get('/openapi.yaml', (c) => {
  c.header('Content-Type', 'text/yaml')
  return c.body(yaml.dump(openApiSpec))
})

// Swagger UI
app.get('/docs', swaggerUI({ url: '/openapi.json' }))

// Alternative: ReDoc
app.get('/redoc', (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>API Documentation</title>
        <link href="https://fonts.googleapis.com/css?family=Montserrat:300,400,700|Roboto:300,400,700" rel="stylesheet">
        <style>body { margin: 0; padding: 0; }</style>
      </head>
      <body>
        <redoc spec-url='/openapi.json'></redoc>
        <script src="https://cdn.redoc.ly/redoc/latest/bundles/redoc.standalone.js"></script>
      </body>
    </html>
  `)
})
```

### Custom Documentation Page

```typescript
// Comprehensive documentation landing page
app.get('/docs', (c) => {
  return c.html(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>BSV Marketplace API Documentation</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.9.0/swagger-ui.css">
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; }
    .header { background: #1a1a2e; color: white; padding: 20px; }
    .header h1 { margin: 0; }
    .header p { margin: 10px 0 0; opacity: 0.8; }
    .nav { display: flex; gap: 20px; margin-top: 15px; }
    .nav a { color: #4da6ff; text-decoration: none; }
    .nav a:hover { text-decoration: underline; }
    .swagger-ui .topbar { display: none; }
  </style>
</head>
<body>
  <div class="header">
    <h1>BSV Marketplace API</h1>
    <p>Production-ready API for BSV token trading and management</p>
    <nav class="nav">
      <a href="#/Authentication">Authentication</a>
      <a href="#/Transactions">Transactions</a>
      <a href="#/Tokens">Tokens</a>
      <a href="#/Webhooks">Webhooks</a>
      <a href="/docs/sdk">SDKs</a>
      <a href="/docs/changelog">Changelog</a>
    </nav>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.9.0/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: 'BaseLayout',
        tryItOutEnabled: true,
        requestInterceptor: (req) => {
          // Add auth token if available
          const token = localStorage.getItem('api_token')
          if (token) {
            req.headers['Authorization'] = 'Bearer ' + token
          }
          return req
        }
      })
    }
  </script>
</body>
</html>
  `)
})
```

## SDK Generation with OpenAPI Generator

### Generating TypeScript SDK

```bash
# Install OpenAPI Generator
bun add -g @openapitools/openapi-generator-cli

# Generate TypeScript SDK
openapi-generator-cli generate \
  -i openapi.yaml \
  -g typescript-fetch \
  -o ./sdk/typescript \
  --additional-properties=supportsES6=true,npmName=@mycompany/bsv-api-client

# Generate Python SDK
openapi-generator-cli generate \
  -i openapi.yaml \
  -g python \
  -o ./sdk/python \
  --additional-properties=packageName=bsv_api_client
```

### Custom SDK Template

```typescript
// Custom TypeScript SDK wrapper
// sdk/typescript/src/index.ts

import { Configuration, TransactionsApi, TokensApi, WebhooksApi } from './generated'

export interface BSVApiClientConfig {
  baseUrl?: string
  apiKey?: string
  token?: string
  onRateLimited?: (retryAfter: number) => void
}

export class BSVApiClient {
  private config: Configuration
  public transactions: TransactionsApi
  public tokens: TokensApi
  public webhooks: WebhooksApi

  constructor(options: BSVApiClientConfig = {}) {
    this.config = new Configuration({
      basePath: options.baseUrl || 'https://api.example.com/v1',
      headers: {
        ...(options.apiKey && { 'X-API-Key': options.apiKey }),
        ...(options.token && { 'Authorization': `Bearer ${options.token}` })
      },
      middleware: [{
        post: async (context) => {
          // Handle rate limiting
          if (context.response.status === 429) {
            const retryAfter = parseInt(
              context.response.headers.get('Retry-After') || '60'
            )
            options.onRateLimited?.(retryAfter)
          }
          return context.response
        }
      }]
    })

    this.transactions = new TransactionsApi(this.config)
    this.tokens = new TokensApi(this.config)
    this.webhooks = new WebhooksApi(this.config)
  }

  // Convenience methods
  async getTransaction(txid: string) {
    const response = await this.transactions.getTransaction({ txid })
    return response.data
  }

  async broadcastTransaction(hex: string, idempotencyKey?: string) {
    const response = await this.transactions.broadcastTransaction({
      broadcastRequest: { hex, idempotencyKey }
    })
    return response.data
  }

  async getBalance(address: string) {
    const response = await this.tokens.getAddressBalance({ address })
    return response.data
  }
}

// Usage example
const client = new BSVApiClient({
  token: 'your-jwt-token',
  onRateLimited: (seconds) => {
    console.log(`Rate limited. Retry in ${seconds} seconds`)
  }
})

const tx = await client.getTransaction('abc123...')
```

## Code Examples and Tutorials

### Example-Rich Documentation

```yaml
# In openapi.yaml - add x-codeSamples extension
paths:
  /transactions/{txid}:
    get:
      x-codeSamples:
        - lang: TypeScript
          label: TypeScript (SDK)
          source: |
            import { BSVApiClient } from '@mycompany/bsv-api-client'

            const client = new BSVApiClient({ token: 'your-token' })
            const tx = await client.getTransaction('abc123...')

            console.log(`Transaction ${tx.txid}`)
            console.log(`Block: ${tx.blockHeight || 'unconfirmed'}`)
            console.log(`Fee: ${tx.fee} satoshis`)

        - lang: TypeScript
          label: TypeScript (fetch)
          source: |
            const response = await fetch(
              'https://api.example.com/v1/transactions/abc123...',
              {
                headers: {
                  'Authorization': 'Bearer your-token'
                }
              }
            )

            const { data: tx } = await response.json()
            console.log(tx)

        - lang: Python
          source: |
            import requests

            response = requests.get(
                'https://api.example.com/v1/transactions/abc123...',
                headers={'Authorization': 'Bearer your-token'}
            )

            tx = response.json()['data']
            print(f"Transaction: {tx['txid']}")

        - lang: cURL
          source: |
            curl -X GET 'https://api.example.com/v1/transactions/abc123...' \
              -H 'Authorization: Bearer your-token'
```

### Standalone Tutorials

```markdown
<!-- docs/tutorials/getting-started.md -->

# Getting Started with BSV Marketplace API

This guide walks you through making your first API call.

## Prerequisites

- BSV wallet with some satoshis for testing
- Node.js 18+ or Bun runtime
- Basic understanding of REST APIs

## Step 1: Get API Credentials

1. Sign up at [dashboard.example.com](https://dashboard.example.com)
2. Navigate to API Keys
3. Create a new API key
4. Save your key securely - it won't be shown again

## Step 2: Install the SDK

\`\`\`bash
bun add @mycompany/bsv-api-client
\`\`\`

## Step 3: Make Your First Request

\`\`\`typescript
import { BSVApiClient } from '@mycompany/bsv-api-client'

// Initialize the client
const client = new BSVApiClient({
  apiKey: process.env.BSV_API_KEY
})

// Fetch a transaction
const tx = await client.getTransaction(
  'a1b2c3d4e5f6789012345678901234567890123456789012345678901234abcd'
)

console.log('Transaction found!')
console.log(`Block height: ${tx.blockHeight}`)
console.log(`Outputs: ${tx.outputs.length}`)
\`\`\`

## Step 4: Handle Errors

\`\`\`typescript
try {
  const tx = await client.getTransaction('invalid-txid')
} catch (error) {
  if (error.status === 400) {
    console.error('Invalid transaction ID format')
  } else if (error.status === 404) {
    console.error('Transaction not found')
  } else if (error.status === 429) {
    const retryAfter = error.headers.get('Retry-After')
    console.error(\`Rate limited. Retry in \${retryAfter} seconds\`)
  }
}
\`\`\`

## Next Steps

- [Authentication Guide](./authentication.md)
- [Webhook Setup](./webhooks.md)
- [Token Trading](./token-trading.md)
- [API Reference](/docs)
```

## Versioning Documentation

### Multi-Version Documentation

```typescript
// Serve documentation for multiple API versions
const versions = ['v1', 'v2']

for (const version of versions) {
  const spec = yaml.load(
    readFileSync(`./openapi-${version}.yaml`, 'utf8')
  ) as object

  app.get(`/docs/${version}`, swaggerUI({
    url: `/openapi-${version}.json`
  }))

  app.get(`/openapi-${version}.json`, (c) => c.json(spec))
}

// Default to latest version
app.get('/docs', (c) => c.redirect('/docs/v2'))
```

### Changelog Documentation

```yaml
# docs/changelog.yaml
versions:
  - version: '2.0.0'
    date: '2024-03-01'
    changes:
      - type: breaking
        description: Amount fields now return strings instead of numbers
        migration: |
          Update your code to parse amounts as strings:
          \`\`\`typescript
          // Before
          const amount: number = response.data.amount

          // After
          const amount: bigint = BigInt(response.data.amount)
          \`\`\`

      - type: added
        description: New `/tokens/{id}/history` endpoint for token transfer history

      - type: deprecated
        description: The `balance` field on token responses is deprecated
        sunset: '2024-06-01'
        alternative: Use the `/addresses/{address}/balance` endpoint instead

  - version: '1.5.0'
    date: '2024-02-15'
    changes:
      - type: added
        description: Webhook support for token transfer events
      - type: fixed
        description: Fixed pagination cursor encoding issue
```

### Deprecation Notices in OpenAPI

```yaml
paths:
  /legacy/balance/{address}:
    get:
      deprecated: true
      summary: Get address balance (DEPRECATED)
      description: |
        **DEPRECATED**: This endpoint will be removed on 2024-06-01.

        Use `/addresses/{address}/balance` instead.
      x-sunset: '2024-06-01'
      x-alternative: '/addresses/{address}/balance'
```

## Developer Portal Features

### API Explorer with Authentication

```typescript
// API key management in docs
app.get('/docs/api-keys', async (c) => {
  const userId = c.get('userId')

  const keys = await prisma.apiKey.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      prefix: true,
      createdAt: true,
      lastUsed: true
    }
  })

  return c.html(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>API Keys</title>
      <style>
        /* Developer portal styles */
      </style>
    </head>
    <body>
      <h1>Your API Keys</h1>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Key Prefix</th>
            <th>Created</th>
            <th>Last Used</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${keys.map(key => `
            <tr>
              <td>${key.name}</td>
              <td>${key.prefix}...</td>
              <td>${key.createdAt.toLocaleDateString()}</td>
              <td>${key.lastUsed?.toLocaleDateString() || 'Never'}</td>
              <td>
                <button onclick="revokeKey('${key.id}')">Revoke</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <button onclick="createKey()">Create New Key</button>
    </body>
    </html>
  `)
})
```

### Usage Dashboard

```typescript
// API usage statistics
app.get('/docs/usage', async (c) => {
  const userId = c.get('userId')

  const usage = await redis.hgetall(`usage:${userId}:${getCurrentMonth()}`)

  return c.json({
    data: {
      period: getCurrentMonth(),
      requests: {
        total: parseInt(usage?.total || '0'),
        byEndpoint: JSON.parse(usage?.byEndpoint || '{}')
      },
      rateLimit: {
        limit: 100,
        used: parseInt(usage?.total || '0'),
        remaining: Math.max(0, 100 - parseInt(usage?.total || '0'))
      }
    }
  })
})
```

## Documentation Testing

### Contract Testing with OpenAPI

```typescript
// test/api-contract.test.ts
import { describe, test, expect } from 'bun:test'
import SwaggerParser from '@apidevtools/swagger-parser'

describe('OpenAPI Contract', () => {
  test('specification is valid', async () => {
    const api = await SwaggerParser.validate('./openapi.yaml')
    expect(api.info.title).toBe('BSV Marketplace API')
  })

  test('all endpoints have examples', async () => {
    const api = await SwaggerParser.dereference('./openapi.yaml')

    for (const [path, methods] of Object.entries(api.paths)) {
      for (const [method, operation] of Object.entries(methods)) {
        if (typeof operation !== 'object') continue

        // Check response examples
        for (const [status, response] of Object.entries(operation.responses || {})) {
          if (status.startsWith('2')) {
            const content = response.content?.['application/json']
            expect(content?.example || content?.examples).toBeDefined()
          }
        }
      }
    }
  })

  test('error responses use standard schema', async () => {
    const api = await SwaggerParser.dereference('./openapi.yaml')

    for (const [path, methods] of Object.entries(api.paths)) {
      for (const [method, operation] of Object.entries(methods)) {
        if (typeof operation !== 'object') continue

        for (const [status, response] of Object.entries(operation.responses || {})) {
          if (status.startsWith('4') || status.startsWith('5')) {
            const schema = response.content?.['application/json']?.schema
            expect(schema?.$ref || schema?.properties?.error).toBeDefined()
          }
        }
      }
    }
  })
})
```

### Example Validation

```typescript
// Validate that examples match schemas
import Ajv from 'ajv'

const ajv = new Ajv({ allErrors: true })

test('examples match schemas', async () => {
  const api = await SwaggerParser.dereference('./openapi.yaml')

  for (const [path, methods] of Object.entries(api.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (typeof operation !== 'object') continue

      for (const [status, response] of Object.entries(operation.responses || {})) {
        const content = response.content?.['application/json']
        if (!content?.schema || !content?.example) continue

        const validate = ajv.compile(content.schema)
        const valid = validate(content.example)

        if (!valid) {
          console.error(`Invalid example for ${method.toUpperCase()} ${path} ${status}:`)
          console.error(validate.errors)
        }

        expect(valid).toBe(true)
      }
    }
  }
})
```

## Complete Documentation Example

```typescript
// Complete documentation setup
import { Hono } from 'hono'
import { swaggerUI } from '@hono/swagger-ui'
import yaml from 'js-yaml'
import { readFileSync } from 'fs'

const app = new Hono()

// Load and serve OpenAPI spec
const spec = yaml.load(readFileSync('./openapi.yaml', 'utf8')) as object

app.get('/openapi.json', (c) => c.json(spec))
app.get('/openapi.yaml', (c) => {
  c.header('Content-Type', 'text/yaml')
  return c.body(yaml.dump(spec))
})

// Interactive documentation
app.get('/docs', swaggerUI({ url: '/openapi.json' }))

// ReDoc alternative
app.get('/docs/redoc', (c) => c.html(`
  <!DOCTYPE html>
  <html>
    <head>
      <title>API Reference</title>
      <link href="https://fonts.googleapis.com/css?family=Montserrat:300,400,700|Roboto:300,400,700" rel="stylesheet">
      <style>body { margin: 0; }</style>
    </head>
    <body>
      <redoc spec-url='/openapi.json'></redoc>
      <script src="https://cdn.redoc.ly/redoc/latest/bundles/redoc.standalone.js"></script>
    </body>
  </html>
`))

// SDK downloads
app.get('/docs/sdk', (c) => c.html(`
  <h1>SDKs</h1>
  <ul>
    <li><a href="/sdk/typescript.zip">TypeScript SDK</a></li>
    <li><a href="/sdk/python.zip">Python SDK</a></li>
    <li><a href="/sdk/go.zip">Go SDK</a></li>
  </ul>
`))

// Changelog
app.get('/docs/changelog', (c) => {
  const changelog = yaml.load(readFileSync('./docs/changelog.yaml', 'utf8'))
  return c.json(changelog)
})

export default app
```

## Hands-On Exercise

### Exercise 1: Write OpenAPI Spec

Create an OpenAPI specification for:
- Token listing endpoint with pagination
- Token purchase endpoint with idempotency
- Include request/response examples

### Exercise 2: Generate SDK

Using your OpenAPI spec:
- Generate a TypeScript SDK
- Add custom error handling
- Create usage examples

### Exercise 3: Build Documentation Portal

Create a documentation site with:
- Interactive API explorer
- SDK downloads
- Code examples in multiple languages

## Key Takeaways

1. **OpenAPI is the standard** for REST API documentation
2. **Interactive docs** reduce support burden
3. **SDK generation** accelerates developer adoption
4. **Examples are essential** - more is better
5. **Version your docs** alongside your API
6. **Test your documentation** for accuracy

## Check Your Understanding

1. What are the main sections of an OpenAPI specification?
2. How do you document authentication in OpenAPI?
3. What tools generate SDKs from OpenAPI specs?
4. Why are code examples important in documentation?
5. How should you handle API versioning in documentation?
6. What makes documentation "developer-friendly"?

## Module Complete

You've completed Module 13: Production BSV APIs. You now have the skills to build, protect, and document production-grade APIs for BSV applications.

[Return to Module Overview](./README.md)

---

## Additional Resources

- [OpenAPI 3.1 Specification](https://spec.openapis.org/oas/v3.1.0)
- [Swagger UI](https://swagger.io/tools/swagger-ui/)
- [ReDoc](https://redocly.github.io/redoc/)
- [OpenAPI Generator](https://openapi-generator.tech/)
- [Stripe API Docs](https://stripe.com/docs/api) - Documentation gold standard

---

**Tip**: Write documentation as you build, not after. Documenting endpoints during development catches design issues early and ensures accuracy.
