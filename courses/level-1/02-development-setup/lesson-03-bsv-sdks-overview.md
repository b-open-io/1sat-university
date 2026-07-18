# Lesson 2.3: BSV SDKs Overview

## Learning Objectives

This lesson covers:
- Available BSV SDKs and their purposes
- When to use @bsv/sdk (TypeScript) vs go-sdk
- Installing and configuring the SDK for your preferred language
- Core capabilities of each SDK
- Navigating SDK documentation

## Estimated Time: 45-60 minutes

---

## Available BSV SDKs

The BSV ecosystem offers official SDKs in multiple languages:

| SDK | Language | Status | Best For |
|-----|----------|--------|----------|
| **@bsv/sdk** | TypeScript/JavaScript |  Stable | Web apps, Node.js, Bun |
| **go-sdk** | Go |  Stable | Backend services, CLI tools |
| **bsv-wasm** | Rust/WASM |  Beta | Browser, high performance |

This lesson focuses on **@bsv/sdk** (TypeScript) and **go-sdk** as they are production-ready and most widely used.

---

## @bsv/sdk (TypeScript)

### Overview

**@bsv/sdk** is the official TypeScript/JavaScript SDK for BSV. It's a complete rewrite with zero dependencies, designed for modern JavaScript runtimes.

**Key Features:**
-  Zero dependencies (fully self-contained)
-  TypeScript-first with excellent type safety
-  Works in Node.js, Bun, Deno, and browsers
-  Modular architecture
-  Complete cryptographic primitives
-  Comprehensive transaction building

### Installation

```bash
# Using Bun (recommended)
bun add @bsv/sdk

# Using npm
npm install @bsv/sdk

# Using pnpm
pnpm add @bsv/sdk

# Using yarn
yarn add @bsv/sdk
```

### Core Modules

The SDK is organized into logical modules:

```typescript
// Cryptography and encryption
import {
  PrivateKey,
  PublicKey,
  Hash,
  SymmetricKey,
  ECIES,
  EncryptedMessage
} from '@bsv/sdk';

// Transactions and broadcasting
import { Transaction, ARC } from '@bsv/sdk';

// Scripts
import { Script, OP } from '@bsv/sdk';

// Locking scripts (templates)
import { P2PKH, RPuzzle, PushDrop } from '@bsv/sdk';

// Encoding
import { Utils } from '@bsv/sdk';
const bytes = Utils.toArray('hello', 'utf8');
const hex = Utils.toHex(bytes);

// BigNumbers
import { BigNumber } from '@bsv/sdk';
```

### Architecture

```
@bsv/sdk
├── primitives/          # Core cryptographic primitives
│   ├── PrivateKey
│   ├── PublicKey
│   ├── Signature
│   ├── Hash
│   └── SymmetricKey
├── transaction/         # Transaction building
│   ├── Transaction
│   ├── input/output interfaces
│   ├── SatoshisPerKilobyte
│   └── ARC
├── script/              # Bitcoin Script
│   ├── Script
│   ├── OP
│   └── templates/
│       ├── P2PKH
│       ├── RPuzzle
│       └── PushDrop
├── messages/            # Message signing
│   └── SignedMessage
└── compat/              # Compatibility utilities
    └── bsm
```

### Example: Basic Usage

```typescript
import { P2PKH, PrivateKey, Transaction } from '@bsv/sdk';

// Generate a key
const privateKey = PrivateKey.fromRandom();
const publicKey = privateKey.toPublicKey();
const address = publicKey.toAddress();

console.log(`Address: ${address}`);
console.log(`WIF: ${privateKey.toWif()}`);

// Load the complete transaction that contains the output being spent
const sourceTransaction = Transaction.fromHex('01000000...');
const tx = new Transaction();

tx.addInput({
  sourceTransaction,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(privateKey)
});

// Add output
tx.addOutput({
  satoshis: 1000,
  lockingScript: new P2PKH().lock(recipientAddress)
});

tx.addOutput({
  lockingScript: new P2PKH().lock(address),
  change: true
});

// Calculate change, then sign using each input's template
await tx.fee();
await tx.sign();
```

`Transaction` inputs and outputs are TypeScript interfaces rather than
top-level `TxIn` or `TxOut` classes. The SDK also has no `P2MS` template; build
custom multisignature scripts explicitly when an application needs them.

### Pros and Cons

**Pros:**
- Modern TypeScript with excellent DX
- Zero dependencies (small bundle size)
- Works everywhere JavaScript runs
- Fast development iteration
- Large JavaScript ecosystem

**Cons:**
- JavaScript performance limitations for heavy computation
- Less suitable for high-performance backend services
- Requires Node.js/Bun runtime

---

## go-sdk

### Overview

**go-sdk** is the official Go SDK for BSV, designed for high-performance backend services and CLI applications.

**Key Features:**
-  Native Go performance
-  Excellent for backend services
-  Perfect for CLI tools
-  Low memory footprint
-  Great concurrency support
-  Easy containerization

### Installation

```bash
# Using go get
go get github.com/bitcoin-sv/go-sdk

# In your go.mod
require github.com/bitcoin-sv/go-sdk v1.0.0
```

### Core Packages

```go
import (
    // Cryptography
    "github.com/bitcoin-sv/go-sdk/primitives"
    "github.com/bitcoin-sv/go-sdk/crypto"

    // Transactions
    "github.com/bitcoin-sv/go-sdk/transaction"

    // Scripts
    "github.com/bitcoin-sv/go-sdk/script"

    // Utilities
    "github.com/bitcoin-sv/go-sdk/util"
)
```

### Example: Basic Usage

```go
package main

import (
    "fmt"
    "github.com/bitcoin-sv/go-sdk/primitives"
    "github.com/bitcoin-sv/go-sdk/transaction"
    "github.com/bitcoin-sv/go-sdk/script"
)

func main() {
    // Generate a key
    privateKey, _ := primitives.NewPrivateKey()
    publicKey := privateKey.PubKey()
    address, _ := publicKey.Address()

    fmt.Printf("Address: %s\n", address)
    fmt.Printf("WIF: %s\n", privateKey.WIF())

    // Create a transaction
    tx := transaction.NewTransaction()

    // Add input
    tx.AddInput(&transaction.Input{
        PreviousTxID:     "abc123...",
        PreviousOutIndex: 0,
        UnlockingScript:  &script.Script{},
        SequenceNumber:   0xffffffff,
    })

    // Add output
    lockingScript, _ := script.NewP2PKHLockingScript(address)
    tx.AddOutput(&transaction.Output{
        Satoshis:      1000,
        LockingScript: lockingScript,
    })

    // Sign and broadcast
    tx.Sign()
    tx.Broadcast()
}
```

### Pros and Cons

**Pros:**
- Excellent performance
- Built-in concurrency (goroutines)
- Static typing and compilation
- Small binary size
- Great for microservices

**Cons:**
- Steeper learning curve than JavaScript
- Not suitable for frontend
- Smaller ecosystem than JavaScript
- Longer compilation times

---

## SDK Comparison

### Performance

```
Operation              @bsv/sdk (Bun)    go-sdk       Winner
----------------------------------------------------------------
Key Generation         ~0.5ms            ~0.1ms       go-sdk
Transaction Signing    ~2ms              ~0.5ms       go-sdk
Script Execution       ~1ms              ~0.3ms       go-sdk
JSON Parsing           ~0.3ms            ~0.1ms       go-sdk
Startup Time           ~50ms             ~5ms         go-sdk
Memory Usage           ~30MB             ~10MB        go-sdk
```

**Note:** Performance differences are negligible for most applications. Choose based on your project requirements.

### Feature Comparison

| Feature | @bsv/sdk | go-sdk |
|---------|----------|--------|
| Transaction Building |  |  |
| Script Templates |  |  |
| Message Signing |  |  |
| Encryption |  |  |
| HD Wallets |  |  |
| ECIES |  |  |
| Browser Support |  |  |
| WebAssembly |  |  |
| Type Safety |  TypeScript |  Static |
| Documentation |  Excellent |  Good |

---

## When to Use Each SDK

### Use @bsv/sdk When:

1. **Building Web Applications**
   - React, Vue, Svelte, etc.
   - Progressive Web Apps (PWAs)
   - Browser extensions

2. **Full-Stack JavaScript**
   - Next.js, Remix, SvelteKit
   - Node.js/Bun backends
   - Shared code between frontend/backend

3. **Rapid Prototyping**
   - Quick proof of concepts
   - Hackathon projects
   - Learning BSV development

4. **JavaScript Ecosystem**
   - Leveraging npm packages
   - Existing JavaScript codebase
   - Team familiar with JavaScript

### Use go-sdk When:

1. **Backend Services**
   - Microservices architecture
   - REST APIs
   - gRPC services

2. **High-Performance Requirements**
   - Processing thousands of transactions
   - Real-time blockchain monitoring
   - Heavy computational tasks

3. **CLI Applications**
   - Command-line tools
   - System utilities
   - DevOps automation

4. **Containerized Deployments**
   - Docker containers
   - Kubernetes clusters
   - Minimal runtime dependencies

### Use Both When:

**Hybrid Architecture:**
- Frontend: @bsv/sdk (TypeScript)
- Backend: go-sdk (Go)
- Communication: REST API or gRPC

**Example:**
```
┌─────────────────┐
│  React + TSX    │
│   (@bsv/sdk)    │
└────────┬────────┘
         │ REST API
┌────────▼────────┐
│   Go Backend    │
│    (go-sdk)     │
└─────────────────┘
```

---

## SDK Documentation

### @bsv/sdk Documentation

**Primary Source:**
```bash
# Clone the repo to read llms.txt
git clone https://github.com/bitcoin-sv/ts-sdk.git
cat ts-sdk/llms.txt
```

**Online Resources:**
- GitHub: https://github.com/bitcoin-sv/ts-sdk
- Examples: https://github.com/bitcoin-sv/ts-sdk/tree/master/examples
- API Docs: https://docs.bsvblockchain.org/sdk

**Key Docs to Read:**
1. `README.md` - Overview and quick start
2. `docs/transaction-creation.md` - Building transactions
3. `docs/script-templates.md` - Using script templates
4. `examples/` - Working code examples

### go-sdk Documentation

**Primary Source:**
- GitHub: https://github.com/bitcoin-sv/go-sdk
- Go Docs: https://pkg.go.dev/github.com/bitcoin-sv/go-sdk

**Key Packages:**
```bash
# View package documentation
go doc github.com/bitcoin-sv/go-sdk/primitives
go doc github.com/bitcoin-sv/go-sdk/transaction
go doc github.com/bitcoin-sv/go-sdk/script
```

---

## Hands-On Exercise

### Exercise 1: Install Both SDKs

**TypeScript Project:**
```bash
mkdir bsv-ts-test
cd bsv-ts-test
bun init -y
bun add @bsv/sdk
```

Create `test-ts.ts`:
```typescript
import { PrivateKey } from '@bsv/sdk';

const privateKey = PrivateKey.fromRandom();
const publicKey = privateKey.toPublicKey();
const address = publicKey.toAddress();

console.log('TypeScript SDK Test');
console.log('===================');
console.log(`Address: ${address}`);
console.log(`WIF: ${privateKey.toWif()}`);
console.log(`Public Key: ${publicKey.toDER('hex')}`);
```

Run:
```bash
bun test-ts.ts
```

**Go Project:**
```bash
mkdir bsv-go-test
cd bsv-go-test
go mod init bsv-go-test
go get github.com/bitcoin-sv/go-sdk
```

Create `main.go`:
```go
package main

import (
    "fmt"
    "github.com/bitcoin-sv/go-sdk/primitives"
)

func main() {
    privateKey, _ := primitives.NewPrivateKey()
    publicKey := privateKey.PubKey()
    address, _ := publicKey.Address()

    fmt.Println("Go SDK Test")
    fmt.Println("===========")
    fmt.Printf("Address: %s\n", address)
    fmt.Printf("WIF: %s\n", privateKey.WIF())
    fmt.Printf("Public Key: %x\n", publicKey.SerializeCompressed())
}
```

Run:
```bash
go run main.go
```

### Exercise 2: Compare SDK APIs

Create equivalent programs in both languages that:
1. Generate a random private key
2. Derive the public key and address
3. Display all key formats
4. Time the execution

**Observe:**
- API differences
- Type safety approach
- Error handling patterns
- Performance characteristics

### Exercise 3: Explore Documentation

1. **Clone @bsv/sdk:**
```bash
git clone https://github.com/bitcoin-sv/ts-sdk.git
cd ts-sdk
code llms.txt  # Read the comprehensive guide
```

2. **Browse Examples:**
```bash
cd examples
ls -la  # See available examples
cat transaction-creation.ts
```

3. **View Go SDK Docs:**
```bash
go doc -all github.com/bitcoin-sv/go-sdk/primitives | less
```

---

## Knowledge Check

### Quiz Questions

1. **What is the main advantage of @bsv/sdk having zero dependencies?**
   - a) Faster installation
   - b) Smaller bundle size and better security
   - c) Easier to learn
   - d) Better documentation

2. **Which SDK is better for building a React web application?**
   - a) go-sdk
   - b) @bsv/sdk
   - c) Either one
   - d) Neither, use a different library

3. **What is a key advantage of go-sdk over @bsv/sdk?**
   - a) Works in browsers
   - b) Better TypeScript support
   - c) Higher performance for backend services
   - d) Larger ecosystem

4. **Where is the comprehensive documentation for @bsv/sdk?**
   - a) npm package README
   - b) llms.txt in the GitHub repo
   - c) Official website only
   - d) It has no documentation

5. **Can you use both SDKs in the same project?**
   - a) No, they conflict
   - b) Yes, but not recommended
   - c) Yes, in a hybrid architecture (frontend/backend)
   - d) Only with special configuration

**Answers:** 1-b, 2-b, 3-c, 4-b, 5-c

---

## Additional SDKs and Libraries

### Complementary Libraries

**js-1sat-ord** (TypeScript):
```bash
bun add js-1sat-ord
```
For working with 1Sat Ordinals, NFTs, and BSV21 tokens.

**bitcoin-auth** (TypeScript):
```bash
bun add bitcoin-auth
```
For REST API authentication with Bitcoin signatures.

**bitcoin-backup** (TypeScript):
```bash
bun add bitcoin-backup
```
For secure wallet backup and recovery.

### Language-Specific Tools

**Python:**
- `bsvlib` - Community-maintained Python library
- Not officially supported, use for light tasks only

**Rust:**
- `bsv-wasm` - WebAssembly bindings (beta)
- High performance, complex setup

---

## Summary

This lesson covered:
- Overview of available BSV SDKs
- @bsv/sdk (TypeScript) in depth
- go-sdk (Go) overview
- When to use each SDK
- Navigating SDK documentation
- Installation and basic usage of both SDKs

You can now choose the right SDK for your BSV project.

---

## Next Steps

Continue to [Lesson 2.4: Your First BSV Program](./lesson-04-first-bsv-program.md) to build your first complete BSV application.

---

## Additional Resources

- [@bsv/sdk GitHub](https://github.com/bitcoin-sv/ts-sdk)
- [go-sdk GitHub](https://github.com/bitcoin-sv/go-sdk)
- [BSV Technical Standards](https://tsc.bitcoinassociation.net/)
- [1Sat Ordinals Documentation](https://docs.1satordinals.com)
