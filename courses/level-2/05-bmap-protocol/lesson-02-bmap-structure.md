# Lesson 5.2: BMAP Protocol Structure

## What is BMAP?

BMAP (Bitcoin Metadata and Attributes Protocol) is a meta-protocol framework that enables multiple Bitcoin protocols to coexist in a single transaction. Think of it as a standard way to organize and structure data on Bitcoin, making it easy for indexers and applications to parse and understand on-chain information.

## Learning Objectives

- BMAP architecture and design principles
- The major BMAP protocols (MAP, B, AIP, SIGMA)
- Protocol prefixes and structures
- How multiple protocols compose together
- Designing effective metadata schemas for your applications

## BMAP Design Principles

### 1. Protocol Composition
BMAP allows multiple protocols to work together in one transaction:

```
Transaction Output:
  OP_FALSE OP_RETURN
    [B:// Protocol - File content]
    [MAP Protocol - Metadata]
    [AIP Protocol - Signature]
```

### 2. Standard Prefixes
BitCom protocols use a pushed identifier. Most are Bitcoin addresses; SIGMA uses
the literal string `SIGMA`.

| Protocol | Identifier | Purpose |
|----------|----------------|---------|
| **B://** | `19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut` | File/content storage |
| **MAP** | `1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5` | Key-value metadata |
| **AIP** | `15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva` | Author identity |
| **SIGMA** | `SIGMA` | Authorship bound to transaction inputs and output data |
| **BAP** | `1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT` | Attestation protocol |

### 3. Pipe-Separated Format

BMAP uses the `|` (pipe) character to separate protocol sections:

```
OP_FALSE OP_RETURN
  [Protocol 1 data...]
  |
  [Protocol 2 data...]
  |
  [Protocol 3 data...]
```

## Core BMAP Protocols

### 1. B:// Protocol - Content Storage

B:// is for storing file content and binary data.

**Structure:**
```
19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut  (prefix)
<content>                            (file data)
<media-type>                         (MIME type)
<encoding>                           (optional: utf8, binary, gzip)
<filename>                           (optional)
```

**Example - Text File:**
```typescript
const createBProtocol = (content: string, filename?: string) => {
  return [
    '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut',
    content,
    'text/plain',
    'utf8',
    filename || ''
  ]
}

// Usage
const data = createBProtocol('Hello, World!', 'hello.txt')
```

**Example - Image File:**
```typescript
import { readFileSync } from 'fs'

const createImageB = (imagePath: string) => {
  const imageData = readFileSync(imagePath)

  return [
    '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut',
    imageData.toString('base64'),
    'image/png',
    'base64',
    'image.png'
  ]
}
```

### 2. MAP Protocol - Metadata

MAP stores key-value metadata attributes.

**Structure:**
```
1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5  (prefix)
SET                                  (action)
<key1> <value1>                      (attribute pairs)
<key2> <value2>
<keyN> <valueN>
```

**Common MAP Keys:**
- `app` - Application name
- `type` - Content type (post, like, comment, etc.)
- `context` - Thread/conversation ID
- `timestamp` - Unix timestamp
- `title` - Content title
- `tags` - Comma-separated tags
- `url` - Related URL
- `paymail` - Author paymail

**Example - Social Post:**
```typescript
const createMapMetadata = (metadata: Record<string, string>) => {
  const chunks = [
    '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5',
    'SET'
  ]

  for (const [key, value] of Object.entries(metadata)) {
    chunks.push(key, value)
  }

  return chunks
}

// Usage
const mapData = createMapMetadata({
  app: '1sat-university',
  type: 'post',
  title: 'My first BMAP post',
  tags: 'bmap,bitcoin,bsv',
  timestamp: Date.now().toString()
})
```

### 3. AIP Protocol - Author Identity

AIP provides cryptographic proof of authorship.

**Structure:**
```
15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva  (prefix)
BITCOIN_ECDSA                        (algorithm)
<address>                            (signing address)
<signature>                          (signature of all previous data)
<index>                              (signing index, optional)
```

**How AIP Signing Works:**
1. Build all protocol data (B, MAP, etc.)
2. Concatenate all data chunks
3. Sign the concatenated data with your private key
4. Append AIP protocol with signature

**Example:**
```typescript
import { AIP, AIP_PREFIX, PrivateKeySigner } from '@1sat/templates'
import { PrivateKey } from '@bsv/sdk'

const createAIPSignature = async (data: number[], privateKey: PrivateKey) => {
  const aip = await AIP.sign(data, new PrivateKeySigner(privateKey))
  return [
    AIP_PREFIX,
    aip.data.algorithm,
    aip.data.address,
    aip.data.signature,
    ...(aip.data.fieldIndexes ?? []).map(String)
  ]
}
```

### 4. SIGMA Protocol - Identity Signing

SIGMA signs a hash derived from a referenced input outpoint and the target output's
script data. This binds authorship to transaction context. It is distinct from AIP,
which signs the preceding OP_RETURN fields.

**Structure:**
```
SIGMA                (protocol identifier)
BSM                  (algorithm; BRC77 is also supported by the template)
<address>             (signing address)
<compact-signature>   (signature)
<vin>                 (referenced input index)
```

`BSM` is an algorithm field inside this SIGMA record. SIGMA is not another name
for Bitcoin Signed Message.

## Composing Multiple Protocols

### Example: Signed Social Post

Use the maintained action to create the B:// + MAP + AIP record and fund it through
a BRC-100-compatible wallet:

```bash
1sat social post \
  --content "Learning BMAP protocols at 1Sat University!" \
  --app 1sat-university \
  --tags bmap,education,bsv
```

## Protocol-Specific Patterns

### BSocial Actions

BSocial uses MAP types for social interactions:

**Post:**
```typescript
const post = {
  app: 'bsocial',
  type: 'post',
  content: 'Hello, BSocial!',
  timestamp: Date.now().toString()
}
```

**Like:**
```typescript
const like = {
  app: 'bsocial',
  type: 'like',
  context: 'tx',
  tx: '<transaction-id-to-like>'
}
```

**Follow:**
```typescript
const follow = {
  app: 'bsocial',
  type: 'follow',
  address: '<address-to-follow>',
  paymail: 'user@handcash.io'
}
```

**Reply:**
```typescript
const reply = {
  app: 'bsocial',
  type: 'post',
  context: 'tx',
  tx: '<parent-post-txid>',
  content: 'Great post!',
  timestamp: Date.now().toString()
}
```

### File Metadata

Detailed file information with MAP:

```typescript
const fileMetadata = {
  app: 'file-storage',
  type: 'file',
  filename: 'document.pdf',
  size: '1048576', // bytes
  hash: 'sha256:abc123...', // File hash
  timestamp: Date.now().toString(),
  tags: 'important,legal,2025'
}
```

### NFT Metadata

Ordinal/NFT collection metadata:

```typescript
const nftMetadata = {
  app: 'ordinals',
  type: 'ord',
  name: 'BSV Punk #1234',
  collection: 'bsv-punks',
  rarity: 'rare',
  attributes: JSON.stringify({
    background: 'blue',
    hat: 'beanie',
    eyes: 'laser'
  })
}
```

## Parsing BMAP Transactions

### Complete Parser Example

```typescript
import { OP, Transaction } from '@bsv/sdk'

interface BmapData {
  B?: {
    content: Buffer
    mediaType: string
    encoding?: string
    filename?: string
  }
  MAP?: Record<string, string>
  AIP?: {
    algorithm: string
    address: string
    signature: string
    valid?: boolean
  }
}

const parseBMAP = (tx: Transaction): BmapData[] => {
  const results: BmapData[] = []

  for (const output of tx.outputs) {
    const script = output.lockingScript
    if (!script) continue

    const chunks = script.chunks

    // Check for OP_FALSE OP_RETURN
    if (chunks.length < 2) continue
    if (chunks[0].op !== OP.OP_FALSE) continue
    if (chunks[1].op !== OP.OP_RETURN) continue

    // Get data chunks (skip OP_FALSE and OP_RETURN)
    const dataChunks = chunks.slice(2).map(c =>
      c.data ? Buffer.from(c.data) : undefined
    )

    // Split by pipe character
    const protocols: Buffer[][] = []
    let current: Buffer[] = []

    for (const chunk of dataChunks) {
      if (chunk && chunk.toString('utf8') === '|') {
        if (current.length > 0) {
          protocols.push(current)
          current = []
        }
      } else if (chunk) {
        current.push(chunk)
      }
    }
    if (current.length > 0) {
      protocols.push(current)
    }

    // Parse each protocol
    const bmapData: BmapData = {}

    for (const protocol of protocols) {
      const prefix = protocol[0]?.toString('utf8')

      // B:// Protocol
      if (prefix === '19HxigV4QyBv3tHpQVcUEQyq1pzZVdoAut') {
        bmapData.B = {
          content: protocol[1],
          mediaType: protocol[2]?.toString('utf8') || '',
          encoding: protocol[3]?.toString('utf8'),
          filename: protocol[4]?.toString('utf8')
        }
      }

      // MAP Protocol
      if (prefix === '1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5') {
        bmapData.MAP = {}
        // Skip prefix and SET command
        for (let i = 2; i < protocol.length; i += 2) {
          const key = protocol[i]?.toString('utf8')
          const value = protocol[i + 1]?.toString('utf8')
          if (key && value) {
            bmapData.MAP[key] = value
          }
        }
      }

      // AIP Protocol
      if (prefix === '15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva') {
        bmapData.AIP = {
          algorithm: protocol[1]?.toString('utf8') || '',
          address: protocol[2]?.toString('utf8') || '',
          signature: protocol[3]?.toString('base64') || ''
        }
      }
    }

    results.push(bmapData)
  }

  return results
}
```

### Verifying AIP Signatures

```typescript
import { PublicKey, Address, Signature, Hash } from '@bsv/sdk'

const verifyAIP = (bmapData: BmapData, originalDataChunks: Buffer[]): boolean => {
  if (!bmapData.AIP) return false

  try {
    // Reconstruct data that was signed
    const dataToVerify = Buffer.concat(originalDataChunks)

    // Hash the data
    const hash = Hash.sha256(dataToVerify)

    // Get public key from address (requires looking up in blockchain)
    const address = Address.fromString(bmapData.AIP.address)

    // Parse signature
    const sig = Signature.fromCompact(
      Buffer.from(bmapData.AIP.signature, 'base64')
    )

    // Verify signature
    // Note: In practice, you need the actual public key
    // const pubKey = PublicKey.fromString(...)
    // return sig.verify(hash, pubKey)

    return true // Simplified for example
  } catch (error) {
    return false
  }
}
```

## Best Practices

### 1. Protocol Ordering

Always use consistent ordering:
```
1. B:// (Content)
2. MAP (Metadata)
3. AIP (author signature) or SIGMA (transaction-bound authorship), depending on the application
```

### 2. Key Naming Conventions

Use standard MAP keys:
- Lowercase
- Hyphenated for multi-word: `reply-to`, `parent-id`
- Consistent with community standards

### 3. Data Validation

Validate data before creating transactions:

```typescript
const validateMapData = (data: Record<string, string>): boolean => {
  // Check for required fields
  if (!data.app || !data.type) return false

  // Validate timestamp
  if (data.timestamp) {
    const ts = parseInt(data.timestamp)
    if (isNaN(ts) || ts > Date.now()) return false
  }

  // Check value lengths (reasonable limits)
  for (const [key, value] of Object.entries(data)) {
    if (value.length > 10000) return false // 10KB limit per value
  }

  return true
}
```

### 4. Efficient Encoding

Choose appropriate encodings:

```typescript
// For text content
const textB = {
  encoding: 'utf8',
  content: 'Text content...'
}

// For binary data
const binaryB = {
  encoding: 'base64',
  content: imageData.toString('base64')
}

// For compressed data
const compressedB = {
  encoding: 'gzip',
  content: gzipSync(largeText)
}
```

## Hands-On Exercise

### Build a Complete BMAP Transaction

Create a function that generates a fully-formed BMAP transaction:

```typescript
import { createSocialPost, type OneSatContext } from '@1sat/actions'

const buildBmapTx = async (ctx: OneSatContext) =>
  createSocialPost.execute(ctx, {
    app: '1sat-university',
    content: 'My signed BMAP post',
    contentType: 'text/plain',
    tags: ['bmap', 'exercise']
  })
```

### Challenge Tasks

1. **Parse real BMAP**: Find a BSocial post on-chain and parse it
2. **Multi-protocol**: Create a transaction with B, MAP, and AIP
3. **Verify signature**: Implement complete AIP verification
4. **Custom protocol**: Design your own BMAP-compatible protocol

## Key Takeaways

1. **BMAP is a meta-protocol** for organizing multiple protocols
2. **Standard prefixes** ensure interoperability
3. **Pipe-separated format** allows protocol composition
4. **Common protocols**: B (content), MAP (metadata), AIP (signatures)
5. **Order matters** - signatures must come last

## Check Your Understanding

1. What is the purpose of protocol prefix addresses?
2. How do you separate multiple protocols in one output?
3. What's the difference between B:// and MAP protocols?
4. Why must AIP signatures come last in the protocol chain?
5. Name three common MAP metadata keys.

## What's Next?

In the next lesson, we'll put this knowledge into practice by writing data to Bitcoin using MAP, B, and other BMAP protocols.

[→ Continue to Lesson 5.3: Writing Data to Bitcoin](./lesson-03-writing-data.md)

---

## Additional Resources

- [BMAP Specification](https://bmap.app/)
- [B:// Protocol Documentation](https://b.bitdb.network/)
- [MAP Protocol Spec](https://map.sv/)
- [AIP Protocol](https://github.com/BitcoinFiles/AUTHOR_IDENTITY_PROTOCOL)
- [BitcoinSchema.org](https://bitcoinschema.org/) - All protocol specs

---

 **Pro Tip**: When designing your own protocols, always check BitcoinSchema.org first to see if a standard already exists. Reusing standards makes your data more discoverable!
