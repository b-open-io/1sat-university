# Lesson 12.1: Model Context Protocol Basics

## What is the Model Context Protocol?

The Model Context Protocol (MCP) is an open standard that enables AI systems to interact with external tools, data sources, and services in a structured way. Think of it as a universal adapter that lets LLMs (Large Language Models) safely access and manipulate real-world systems.

For BSV developers, MCP provides a standardized way to:
- Let AI assistants query blockchain data
- Enable natural language transaction creation
- Build intelligent wallet interfaces
- Create autonomous agents that interact with Bitcoin

## Learning Objectives

After this lesson, you will:
- Understand MCP architecture and its components
- Know the difference between hosts, clients, and servers
- Understand transport protocols and when to use each
- Recognize MCP primitives: resources, tools, and prompts
- Understand the security model and capability negotiation
- See how MCP applies to blockchain applications

## Why MCP Matters for Blockchain

Traditional blockchain applications require users to understand:
- Private key management
- Transaction structure and fees
- Protocol-specific data formats
- Command-line tools or complex UIs

MCP changes this by letting users interact through natural language:

```
User: "Send 50,000 sats to 1abc... for the coffee"
AI: Uses MCP tools to build, sign, and broadcast transaction
User: Gets confirmation with txid
```

The AI handles the complexity; the user gets results.

## MCP Architecture Overview

MCP uses a client-server architecture with three main components:

```
┌─────────────────────────────────────────────────────────────┐
│                         HOST                                │
│  (Claude Desktop, VS Code, Custom App)                      │
│                                                             │
│   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐    │
│   │   Client    │    │   Client    │    │   Client    │    │
│   └──────┬──────┘    └──────┬──────┘    └──────┬──────┘    │
└──────────┼──────────────────┼──────────────────┼────────────┘
           │                  │                  │
           ▼                  ▼                  ▼
    ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
    │   Server     │   │   Server     │   │   Server     │
    │  (BSV Ops)   │   │  (Ordinals)  │   │  (Identity)  │
    └──────────────┘   └──────────────┘   └──────────────┘
```

### Host

The host is the application that runs the AI model and manages MCP connections:
- **Claude Desktop**: Anthropic's desktop app
- **VS Code with Copilot**: Microsoft's editor
- **Custom Applications**: Your own AI-powered apps

Hosts are responsible for:
- User interface and interaction
- Managing multiple MCP client connections
- Presenting tool results to users
- Handling authentication and authorization decisions

### Client

The client is the component within the host that communicates with MCP servers:
- Maintains persistent connections to servers
- Handles protocol negotiation
- Routes tool calls from the AI to servers
- Manages capability discovery

One host can have multiple clients, each connected to different servers.

### Server

The server exposes capabilities to the AI through MCP:
- **Resources**: Data the AI can read (blockchain state, transaction history)
- **Tools**: Actions the AI can perform (send transaction, sign message)
- **Prompts**: Pre-built prompt templates for common operations

For BSV, you might build servers for:
- Wallet operations (balance, send, receive)
- Transaction analysis
- Ordinals and NFT management
- Identity (BAP) operations
- Token operations (BSV20/21)

## Transport Protocols

MCP supports multiple transport mechanisms for client-server communication:

### Standard I/O (stdio)

```typescript
// Server started as a subprocess
// Communication via stdin/stdout

// Host configuration (claude_desktop_config.json)
{
  "mcpServers": {
    "bsv-wallet": {
      "command": "bun",
      "args": ["run", "/path/to/bsv-server.ts"]
    }
  }
}
```

**Characteristics:**
- Server runs as a child process of the host
- Simple to implement and debug
- Secure: no network exposure
- Best for local development and desktop apps

**Use for:** Claude Desktop, local development, testing

### HTTP with Server-Sent Events

```typescript
// Server exposes HTTP endpoints
// Responses stream via SSE

// Server
const server = new MCPServer()
server.listen(3000)

// Client connects via HTTP
const client = new MCPClient('http://localhost:3000')
```

**Characteristics:**
- Works over network
- Supports streaming responses
- Can be deployed as web service
- Requires authentication consideration

**Use for:** Web applications, shared services, cloud deployment

### Streamable HTTP

The newest transport option supporting bidirectional streaming:

```typescript
// Streamable HTTP endpoint
app.post('/mcp', async (req, res) => {
  const session = await server.handleRequest(req.body)
  // Bidirectional streaming over single HTTP connection
})
```

**Use for:** Modern web apps needing real-time updates

## MCP Primitives

MCP defines three core primitives that servers expose:

### Resources

Resources represent data that the AI can read. They're like files or data sources:

```typescript
// Define a resource for wallet balance
server.resource({
  uri: 'bsv://wallet/balance',
  name: 'Wallet Balance',
  description: 'Current BSV wallet balance in satoshis',
  mimeType: 'application/json'
})

// When AI requests this resource
server.onResourceRead('bsv://wallet/balance', async () => {
  const balance = await wallet.getBalance()
  return JSON.stringify({ satoshis: balance, bsv: balance / 100_000_000 })
})
```

**Resource characteristics:**
- Read-only data access
- URI-based addressing
- Can be static or dynamic
- Support for mime types

**BSV resource examples:**
- `bsv://wallet/balance` - Current balance
- `bsv://wallet/utxos` - Available UTXOs
- `bsv://tx/{txid}` - Transaction details
- `bsv://address/{address}/history` - Address history
- `bsv://ordinals/collection/{id}` - NFT collection data

### Tools

Tools are actions the AI can perform. They're like functions with defined parameters:

```typescript
import { z } from 'zod'

// Define a tool for sending BSV
server.tool({
  name: 'send_bsv',
  description: 'Send BSV to an address. Requires user confirmation.',
  parameters: z.object({
    toAddress: z.string().describe('Destination BSV address'),
    satoshis: z.number().positive().describe('Amount in satoshis'),
    memo: z.string().optional().describe('Optional memo for the transaction')
  }),
  execute: async ({ toAddress, satoshis, memo }) => {
    // Build transaction
    const tx = await wallet.createTransaction(toAddress, satoshis, memo)

    // Return unsigned for confirmation
    return {
      status: 'pending_confirmation',
      transaction: tx.toHex(),
      fee: tx.fee,
      summary: `Send ${satoshis} sats to ${toAddress}`
    }
  }
})
```

**Tool characteristics:**
- Named with descriptions
- Strongly typed parameters (JSON Schema or Zod)
- Can have side effects
- Results returned to AI

**BSV tool examples:**
- `send_bsv` - Create and broadcast transaction
- `sign_message` - Sign a message with wallet key
- `create_ordinal` - Inscribe new Ordinal
- `transfer_token` - Transfer BSV20/21 tokens
- `lookup_identity` - Query BAP identity

### Prompts

Prompts are pre-defined templates for common interactions:

```typescript
server.prompt({
  name: 'explain_transaction',
  description: 'Analyze and explain a BSV transaction',
  arguments: [
    {
      name: 'txid',
      description: 'Transaction ID to analyze',
      required: true
    }
  ],
  template: async ({ txid }) => {
    const tx = await fetchTransaction(txid)
    return `
      Analyze this BSV transaction and explain it in simple terms:

      Transaction ID: ${txid}
      Inputs: ${tx.inputs.length}
      Outputs: ${tx.outputs.length}
      Fee: ${tx.fee} satoshis

      Raw transaction data:
      ${JSON.stringify(tx, null, 2)}

      Please explain:
      1. What this transaction does
      2. Who sent and received funds
      3. Any embedded data (OP_RETURN)
      4. Whether it involves any protocols (Ordinals, tokens, etc.)
    `
  }
})
```

**Prompt characteristics:**
- Named templates with arguments
- Guide AI behavior for specific tasks
- Can include dynamic data
- Help ensure consistent interactions

## Protocol Flow

Here's how a typical MCP interaction works:

### 1. Initialization

```
Client                              Server
   |                                   |
   |------ initialize request -------->|
   |                                   |
   |<----- server capabilities --------|
   |       (tools, resources, prompts) |
   |                                   |
   |------ initialized notification -->|
   |                                   |
```

### 2. Capability Discovery

```typescript
// Client discovers what server offers
const capabilities = await client.initialize()

console.log('Available tools:', capabilities.tools)
// ['send_bsv', 'get_balance', 'sign_message', ...]

console.log('Available resources:', capabilities.resources)
// ['bsv://wallet/balance', 'bsv://wallet/utxos', ...]
```

### 3. Tool Invocation

```
User: "What's my wallet balance?"

Host/AI decides to call get_balance tool

Client                              Server
   |                                   |
   |------ tools/call request -------->|
   |       { name: 'get_balance' }     |
   |                                   |
   |<----- tool result ----------------|
   |       { satoshis: 1500000 }       |
   |                                   |

AI: "Your wallet balance is 1,500,000 satoshis (0.015 BSV)"
```

### 4. Resource Access

```
User: "Show me my recent transactions"

Client                              Server
   |                                   |
   |------ resources/read request ---->|
   |       { uri: 'bsv://wallet/history' }
   |                                   |
   |<----- resource contents ----------|
   |       { transactions: [...] }     |
   |                                   |

AI formats and presents transaction history
```

## Security Model

MCP includes several security mechanisms:

### Capability Negotiation

Servers declare what they can do; clients decide what to use:

```typescript
// Server declares capabilities
const serverCapabilities = {
  tools: {
    // Tools this server provides
    listChanged: true  // Can notify of tool changes
  },
  resources: {
    subscribe: true,   // Supports resource subscriptions
    listChanged: true
  },
  prompts: {
    listChanged: true
  }
}

// Client can choose which to use
const clientCapabilities = {
  sampling: {},      // Client can do LLM sampling
  roots: {
    listChanged: true
  }
}
```

### User Confirmation

Critical operations should require user confirmation:

```typescript
server.tool({
  name: 'send_bsv',
  // ...
  execute: async (params) => {
    // Return transaction for confirmation instead of auto-sending
    return {
      requiresConfirmation: true,
      action: 'send_bsv',
      summary: `Send ${params.satoshis} sats to ${params.toAddress}`,
      transaction: tx.toHex()
    }
  }
})
```

The host application should:
1. Display the pending action to the user
2. Require explicit confirmation
3. Only then execute the action

### Principle of Least Privilege

Design servers with minimal capabilities:

```typescript
// Read-only server for blockchain exploration
const explorerServer = new MCPServer({
  tools: [
    { name: 'lookup_transaction', /* read-only */ },
    { name: 'get_address_balance', /* read-only */ },
    { name: 'search_ordinals', /* read-only */ }
  ]
  // No send, sign, or write operations
})

// Separate server for wallet operations (with confirmation)
const walletServer = new MCPServer({
  tools: [
    { name: 'send_bsv', requiresConfirmation: true },
    { name: 'sign_message', requiresConfirmation: true }
  ]
})
```

## MCP Message Types

MCP uses JSON-RPC 2.0 for communication:

### Requests

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "get_balance",
    "arguments": {}
  }
}
```

### Responses

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "Balance: 1,500,000 satoshis"
      }
    ]
  }
}
```

### Notifications

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/resources/updated",
  "params": {
    "uri": "bsv://wallet/balance"
  }
}
```

### Errors

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "error": {
    "code": -32602,
    "message": "Invalid address format",
    "data": {
      "address": "invalid123",
      "expected": "Base58 or Bech32 format"
    }
  }
}
```

## BSV MCP Server Example

Here's a minimal BSV MCP server structure:

```typescript
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

// Create server
const server = new McpServer({
  name: 'bsv-wallet',
  version: '1.0.0'
})

// Add a tool
server.tool(
  'get_balance',
  'Get the current wallet balance in satoshis',
  {},
  async () => {
    const balance = await getWalletBalance()
    return {
      content: [
        {
          type: 'text',
          text: `Current balance: ${balance.toLocaleString()} satoshis`
        }
      ]
    }
  }
)

// Add a resource
server.resource(
  'bsv://wallet/info',
  'Wallet information including address and balance',
  async () => ({
    contents: [
      {
        uri: 'bsv://wallet/info',
        mimeType: 'application/json',
        text: JSON.stringify({
          address: wallet.address,
          balance: await wallet.getBalance(),
          utxoCount: (await wallet.getUtxos()).length
        })
      }
    ]
  })
)

// Start server
const transport = new StdioServerTransport()
await server.connect(transport)
```

## Comparing MCP with Alternatives

### MCP vs Direct API Calls

**Direct API:**
```typescript
// AI generates API call code
const response = await fetch('https://api.whatsonchain.com/v1/bsv/main/address/1abc.../balance')
const balance = await response.json()
```

**MCP:**
```typescript
// AI calls typed tool
const result = await mcpClient.callTool('get_balance', { address: '1abc...' })
```

**MCP advantages:**
- Typed parameters with validation
- Consistent error handling
- Capability discovery
- Security boundaries

### MCP vs Function Calling

Both OpenAI function calling and MCP enable tool use:

**Function Calling** (OpenAI/Anthropic native):
- Tightly integrated with specific AI providers
- Simpler setup for single-provider apps
- No standard for server implementation

**MCP:**
- Provider-agnostic standard
- Reusable servers across different AI systems
- Better for complex, multi-tool systems
- Standardized security model

You can use both: MCP servers provide tools, which are exposed to the AI via function calling.

## Summary

The Model Context Protocol provides:

- **Standardization**: Common interface for AI-tool communication
- **Security**: Capability negotiation and confirmation flows
- **Flexibility**: Multiple transport options for different deployments
- **Composability**: Combine multiple servers for complex applications

For BSV developers, MCP enables:
- Natural language interfaces to blockchain operations
- Reusable components across different AI systems
- Secure patterns for handling sensitive operations
- Foundation for autonomous AI agents

The next lesson covers building actual MCP servers for BSV operations.

## Practice Exercises

### Exercise 1: MCP Architecture Diagram
Draw a diagram showing how a user's request to "send 10,000 sats" flows through the MCP architecture from host to server and back.

### Exercise 2: Resource Design
Design the URI structure and data format for MCP resources that would represent:
- A wallet's transaction history
- An Ordinal NFT collection
- A BAP identity profile

### Exercise 3: Tool Schema Design
Write Zod schemas for tools that would:
- Transfer a BSV20 token
- Create an Ordinal inscription
- Sign and verify a message

### Exercise 4: Security Analysis
Identify the security considerations for an MCP server that has access to a wallet's private key. What safeguards should be implemented?

## Quiz Questions

1. What are the three main components of MCP architecture?
   - a) Client, Server, Database
   - b) Host, Client, Server
   - c) Frontend, Backend, API
   - d) Model, View, Controller

2. Which transport protocol is best for Claude Desktop integration?
   - a) HTTP with SSE
   - b) WebSocket
   - c) Standard I/O (stdio)
   - d) gRPC

3. What are the three MCP primitives?
   - a) Read, Write, Execute
   - b) Resources, Tools, Prompts
   - c) Input, Output, Process
   - d) Query, Mutation, Subscription

4. What protocol does MCP use for message format?
   - a) GraphQL
   - b) REST
   - c) JSON-RPC 2.0
   - d) Protocol Buffers

5. Why should financial operations in MCP require user confirmation?
   - a) To slow down the AI
   - b) Because MCP doesn't support automatic execution
   - c) To prevent unauthorized transactions and give users control
   - d) To comply with regulations

6. What is capability negotiation in MCP?
   - a) Price negotiation for API usage
   - b) Servers and clients declaring and agreeing on available features
   - c) Network bandwidth optimization
   - d) Authentication handshake

7. Which is NOT a valid MCP resource URI for a BSV server?
   - a) bsv://wallet/balance
   - b) bsv://tx/abc123
   - c) http://api.example.com/balance
   - d) bsv://ordinals/collection/123

8. What advantage does MCP have over direct API calls for AI systems?
   - a) Faster response times
   - b) Lower costs
   - c) Typed parameters, validation, and security boundaries
   - d) Better AI reasoning

9. In MCP, what is a "host"?
   - a) The web server hosting the API
   - b) The application running the AI and managing MCP connections
   - c) The database server
   - d) The blockchain node

10. Why might you create separate MCP servers for read-only and write operations?
    - a) Performance optimization
    - b) Principle of least privilege and security isolation
    - c) Different programming languages
    - d) Cost management

## Additional Resources

- [MCP Specification](https://spec.modelcontextprotocol.io/) - Full protocol specification
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) - Official SDK
- [MCP Examples](https://github.com/modelcontextprotocol/servers) - Reference implementations
- [JSON-RPC 2.0 Spec](https://www.jsonrpc.org/specification) - Underlying protocol
- [Anthropic MCP Docs](https://docs.anthropic.com/en/docs/build-with-claude/mcp) - Claude integration guide
