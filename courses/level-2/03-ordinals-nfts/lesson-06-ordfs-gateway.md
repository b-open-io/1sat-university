# Lesson 3.6: ORDFS Gateway

## Learning Objectives

- Understand ORDFS as the HTTP gateway for on-chain content
- Use the verified direct-content, recursive-content, preview, and block routes
- Create `ord-fs/json` manifests with wallet-native inscription actions
- Build recursive inscriptions that compose multiple ordinals
- Create production applications using ORDFS
- Optimize caching and performance for ORDFS-powered apps

## What is ORDFS?

ORDFS (Ordinals File System) is an HTTP gateway that makes on-chain inscriptions accessible through standard web protocols. It transforms blockchain transaction outputs into web-accessible content.

**Live Gateway**: https://ordfs.network

### Why ORDFS Matters

Traditional blockchain data access requires:
- Running a full node
- Parsing raw transaction data
- Managing blockchain indexing
- Custom data extraction logic

ORDFS provides:
- Standard HTTP/HTTPS access
- Browser-compatible URLs
- Proper content-type headers
- Immutable-cache response headers
- Recursive inscription references

### Key Features

```
┌─────────────────────────────────────────┐
│         ORDFS Gateway                   │
│  https://ordfs.network                  │
├─────────────────────────────────────────┤
│ • Direct content access                 │
│ • Recursive /content references         │
│ • Recursive references                  │
│ • Custom domain mapping (DNS)           │
│ • HTML preview                          │
│ • Basic BSV block-header routes         │
└─────────────────────────────────────────┘
```

## ORDFS URL Structure

### Basic Content Access

The simplest ORDFS pattern accesses an inscription by its outpoint:

```typescript
// Direct content access
const url = `https://ordfs.network/${txid}_${vout}`;

// Example
const imageUrl = 'https://ordfs.network/abc123def456...789_0';
```

**Pointer formats**:

| Format | Example | Use Case |
|--------|---------|----------|
| Underscore | `abc123..._0` | Recommended |
| Txid only | `abc123...` | Defaults to vout 0 |

### Recursive Content Endpoint

Use `/content/` from HTML, CSS, or JavaScript inscriptions that reference another inscription:

```typescript
const basic = '/content/abc123..._0';
```

### Response Headers

The current server returns standard content headers. It does not promise origin, MAP, sequence, or parent metadata headers:

```typescript
async function inspectInscription(outpoint: string) {
  const response = await fetch(`https://ordfs.network/content/${outpoint}`);

  return {
    contentType: response.headers.get('Content-Type'),
    contentLength: response.headers.get('Content-Length'),
    cacheControl: response.headers.get('Cache-Control')
  }
}
```

## Unsupported Legacy Query Patterns

The live server strips query parameters from inscription pointer requests. The patterns in this section appeared in older ORDFS material but are not part of the current public route contract. They are shown so you can recognize and remove them during migration.

### Parameters not exposed by the current server

| Parameter | Default | Description |
|-----------|---------|-------------|
| `content` | Not supported | Use a separate indexer/service for metadata |
| `map` | Not supported | Parse indexed MAP data instead |
| `out` | Not supported | Fetch transaction data from a transaction service |
| `parent` | Not supported | Parse the inscription or indexed parent field |
| `raw` | Not a `/content` API | A deployment may use it for custom-domain handling only |

### Unsupported metadata-only request

```typescript
// Get metadata without downloading content
async function getMetadataOnly(outpoint: string) {
  const response = await fetch(
    `https://legacy-ordfs.example/content/${outpoint}?content=false&map=true`
  );

  const mapData = response.headers.get('X-Map');
  const metadata = JSON.parse(mapData || '{}');

  return {
    app: metadata.app,
    type: metadata.type,
    name: metadata.name,
    author: metadata.author
  };
}
```

### Unsupported parent-header request

```typescript
// Get parent inscription reference
async function getWithParent(outpoint: string) {
  const response = await fetch(
    `https://legacy-ordfs.example/content/${outpoint}?parent=true`
  );

  const parentOutpoint = response.headers.get('X-Parent');

  if (parentOutpoint) {
    console.log('Part of collection:', parentOutpoint);
  }

  return {
    content: await response.text(),
    parent: parentOutpoint
  };
}
```

### Unsupported raw-output request

```typescript
// Get base64 encoded raw script output
async function getRawOutput(outpoint: string) {
  const response = await fetch(
    `https://legacy-ordfs.example/content/${outpoint}?out=true`
  );

  const data = await response.json();
  const rawBase64 = data.out; // Base64 encoded script

  // Decode if needed
  const decoded = Buffer.from(rawBase64, 'base64');

  return decoded;
}
```

## Sequence Examples from Older Deployments

The live route parser accepts a 64-character txid with an optional `_vout`; it does not accept `:sequence`. The following snippets are non-runnable historical examples and must not be used against `ordfs.network`.

### Understanding Sequences

Some older indexers modeled an origin as sequence 0 and later spends as increasing sequence values:

```
Origin Inscription (Sequence 0)
  txid_0
    ↓ spent
Update 1 (Sequence 1)
  txid_1
    ↓ spent
Update 2 (Sequence 2)
  txid_2 (current)
```

### Accessing Latest Version

```typescript
// Two equivalent ways to get latest
const latest1 = '/content/abc123..._0'; // Implicit latest
const latest2 = '/content/abc123..._0:-1'; // Explicit latest

async function getLatestVersion(origin: string) {
  const response = await fetch(`https://legacy-ordfs.example/content/${origin}`);

  const currentSeq = parseInt(response.headers.get('X-Ord-Seq') || '0');
  const currentOutpoint = response.headers.get('X-Outpoint');

  console.log(`Latest version: ${currentSeq} at ${currentOutpoint}`);

  return {
    sequence: currentSeq,
    outpoint: currentOutpoint,
    content: await response.text()
  };
}
```

**Caching Behavior**: Latest version requests use short TTL (60 seconds) to ensure fresh content.

### Accessing Specific Versions

```typescript
// Access specific sequence number
const original = '/content/abc123..._0:0'; // Original
const version5 = '/content/abc123..._0:5'; // 5th update

async function compareVersions(origin: string) {
  // Get original
  const v0Response = await fetch(
    `https://legacy-ordfs.example/content/${origin}:0`
  );
  const original = await v0Response.text();

  // Get latest
  const latestResponse = await fetch(
    `https://legacy-ordfs.example/content/${origin}`
  );
  const latest = await latestResponse.text();
  const latestSeq = latestResponse.headers.get('X-Ord-Seq');

  return {
    original,
    latest,
    currentVersion: parseInt(latestSeq || '0'),
    hasUpdates: original !== latest
  };
}
```

**Caching Behavior**: Specific sequence requests use long TTL (30 days) since content is immutable.

### Building Updatable Apps

```typescript
// Updatable profile example
interface ProfileUpdate {
  name: string;
  bio: string;
  avatar: string;
  lastUpdated: number;
}

async function getProfile(originOutpoint: string): Promise<ProfileUpdate> {
  const response = await fetch(
    `https://legacy-ordfs.example/content/${originOutpoint}`
  );

  const profile = await response.json();
  const sequence = parseInt(response.headers.get('X-Ord-Seq') || '0');

  console.log(`Profile version: ${sequence}`);

  return profile;
}

// Check for updates periodically
async function watchForUpdates(
  originOutpoint: string,
  callback: (profile: ProfileUpdate) => void
) {
  let lastSeq = -1;

  setInterval(async () => {
    const response = await fetch(
      `https://legacy-ordfs.example/content/${originOutpoint}`
    );

    const currentSeq = parseInt(response.headers.get('X-Ord-Seq') || '0');

    if (currentSeq > lastSeq) {
      lastSeq = currentSeq;
      const profile = await response.json();
      callback(profile);
    }
  }, 60000); // Check every minute
}
```

## Directory Inscriptions

Directory inscriptions use the `ord-fs/json` content type to create file system structures on-chain.

### Directory Format

```json
{
  "index.html": "ord://abc123..._0",
  "style.css": "abc123..._1",
  "app.js": "def456..._0",
  "assets/logo.png": "789xyz..._0"
}
```

**Reference Formats**:
- `ord://txid_vout` - Full ordinal reference
- `txid_vout` - Direct reference
- `txid` - Shorthand (assumes vout 0)

### Creating a Directory

The current wallet-native action builds the file outputs, nested manifests, relative `_vout` references, root MAP, and optional authorship signature in one publish:

```typescript
import { createContext, deployOrdfsDir } from '@1sat/actions'

const ctx = createContext(wallet, { chain: 'main' })
const result = await deployOrdfsDir.execute(ctx, {
  files: [
    {
      path: 'index.html',
      base64Content: Buffer.from('<h1>Hello</h1>').toString('base64'),
      contentType: 'text/html'
    },
    {
      path: 'assets/app.js',
      base64Content: Buffer.from('console.log("hello")').toString('base64'),
      contentType: 'application/javascript'
    }
  ],
  map: { app: 'ordinal-course', type: 'website', name: 'Hello site' },
  writeMode: 'inscription',
  sign: true
})

if (result.error) throw new Error(result.error)
console.log('Root manifest:', result.origins?.[result.manifestVout!])
```

`writeMode: 'inscription'` creates ownable one-satoshi outputs and uses SIGMA when signed. `writeMode: 'b'` creates zero-satoshi B-protocol data outputs and uses AIP when signed. Signed publishing requires a published BAP identity (`1sat identity create`); pass `sign: false` for an unsigned directory.

### Legacy manual directory construction

The next block is a legacy `js-1sat-ord` migration example. New code should use `deployOrdfsDir`, which prevents manifest/output-index mismatches.

```typescript
import {
  createOrdinals,
  fetchPayUtxos,
  oneSatBroadcaster
} from 'js-1sat-ord';
import { PrivateKey } from '@bsv/sdk';

async function createWebAppDirectory(
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  // 1. Create individual file inscriptions first
  const htmlOutpoint = await createFileInscription(
    '<html>...</html>',
    'text/html',
    ordinalAddress,
    paymentPk
  );

  const cssOutpoint = await createFileInscription(
    'body { margin: 0; }',
    'text/css',
    ordinalAddress,
    paymentPk
  );

  const jsOutpoint = await createFileInscription(
    'console.log("Hello");',
    'application/javascript',
    ordinalAddress,
    paymentPk
  );

  // 2. Create directory structure
  const directory = {
    'index.html': htmlOutpoint,
    'style.css': cssOutpoint,
    'app.js': jsOutpoint
  };

  // 3. Inscribe directory
  const inscription = {
    dataB64: Buffer.from(JSON.stringify(directory)).toString('base64'),
    contentType: 'ord-fs/json'
  };

  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  const config = {
    utxos: payUtxos,
    destinations: [{
      address: ordinalAddress,
      inscription
    }],
    paymentPk
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  const dirOutpoint = `${result.txid}_0`;
  console.log('Directory created:', dirOutpoint);

  return dirOutpoint;
}

// Helper function
async function createFileInscription(
  content: string,
  contentType: string,
  ordinalAddress: string,
  paymentPk: PrivateKey
): Promise<string> {
  const inscription = {
    dataB64: Buffer.from(content).toString('base64'),
    contentType
  };

  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  const config = {
    utxos: payUtxos,
    destinations: [{ address: ordinalAddress, inscription }],
    paymentPk
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  return `${result.txid}_0`;
}
```

### Accessing Directory Files

The current public gateway's verified route accepts one txid or `txid_vout` pointer, not an additional filepath. Fetch the root manifest or a known file origin directly. Directory path traversal is a capability of compatible ORDFS deployments, not a documented `ordfs.network` route.

```typescript
// Access specific files from directory
const dirOutpoint = 'abc123..._0';

// Fetch the root ord-fs/json manifest
const manifestUrl = `https://ordfs.network/${dirOutpoint}`;

// Fetch a file when its origin is known
const fileUrl = `https://ordfs.network/${fileOutpoint}`;
```

### Deployment-specific SPA routing

The following URLs are non-runnable examples of optional path traversal. Do not assume the public gateway falls back to `index.html`:

```typescript
// Optional deployment behavior, not supported by the verified live routes
const routes = [
  `https://your-ordfs.example/content/${dirOutpoint}/`,
  `https://your-ordfs.example/content/${dirOutpoint}/about`
];

const actualFile = `https://your-ordfs.example/content/${dirOutpoint}/style.css`;
```

### Fetching Directory Structure

```typescript
async function getDirectoryListing(dirOutpoint: string) {
  const response = await fetch(`https://ordfs.network/${dirOutpoint}`);

  const directory = await response.json();
  const [txid] = dirOutpoint.split('_');

  // Process directory entries
  const files = Object.entries(directory).map(([path, outpoint]) => ({
    path,
    outpoint: String(outpoint).startsWith('_')
      ? `${txid}${String(outpoint)}`
      : String(outpoint).replace('ord://', ''),
    url: String(outpoint).startsWith('_')
      ? `https://ordfs.network/${txid}${String(outpoint)}`
      : `https://ordfs.network/${String(outpoint).replace('ord://', '')}`
  }));

  return files;
}

// Example usage
const files = await getDirectoryListing('abc123..._0');
files.forEach(file => {
  console.log(`${file.path} -> ${file.url}`);
});
```

## Recursive Inscriptions

Recursive inscriptions reference and compose multiple ordinals within HTML/JS content.

### Basic Recursion Pattern

```html
<!DOCTYPE html>
<html>
<head>
  <title>Recursive Inscription</title>
  <!-- Reference another inscription as CSS -->
  <link rel="stylesheet" href="/content/abc123..._0">
</head>
<body>
  <div id="app">
    <!-- Reference image inscription -->
    <img src="/def456..._0" alt="On-chain image">
  </div>

  <!-- Reference JavaScript library inscription -->
  <script src="/content/789xyz..._0"></script>
</body>
</html>
```

### Building a Composable System

```typescript
// Create a reusable component library
async function createComponentLibrary(
  ordinalAddress: string,
  paymentPk: PrivateKey
): Promise<string> {
  const componentCode = `
// Reusable UI Components
const Components = {
  createCard(title, content) {
    return \`
      <div class="card">
        <h3>\${title}</h3>
        <p>\${content}</p>
      </div>
    \`;
  },

  createGallery(images) {
    const items = images.map(img =>
      \`<img src="/\${img}" class="gallery-item">\`
    ).join('');

    return \`<div class="gallery">\${items}</div>\`;
  }
};

window.Components = Components;
`;

  const outpoint = await createFileInscription(
    componentCode,
    'application/javascript',
    ordinalAddress,
    paymentPk
  );

  return outpoint;
}

// Use component library in child inscriptions
async function createPageUsingLibrary(
  libraryOutpoint: string,
  imageOutpoints: string[],
  ordinalAddress: string,
  paymentPk: PrivateKey
): Promise<string> {
  const pageHtml = `
<!DOCTYPE html>
<html>
<head>
  <title>My Gallery</title>
  <style>
    .card { padding: 1rem; margin: 1rem; border: 1px solid #ccc; }
    .gallery { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
    .gallery-item { width: 100%; height: auto; }
  </style>
</head>
<body>
  <div id="app"></div>

  <!-- Load component library from inscription -->
  <script src="/content/${libraryOutpoint}"></script>

  <script>
    // Use components from library
    const images = ${JSON.stringify(imageOutpoints)};

    document.getElementById('app').innerHTML =
      Components.createCard('My Gallery', 'On-chain image collection') +
      Components.createGallery(images);
  </script>
</body>
</html>
`;

  const outpoint = await createFileInscription(
    pageHtml,
    'text/html',
    ordinalAddress,
    paymentPk
  );

  return outpoint;
}
```

### Advanced Recursion with Directories

```typescript
// Create a full app with recursive directory structure
async function createRecursiveApp(
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  // Create shared library (referenced by multiple pages)
  const libOutpoint = await createFileInscription(
    'const Utils = { format: (s) => s.toUpperCase() };',
    'application/javascript',
    ordinalAddress,
    paymentPk
  );

  // Create pages that use the library
  const page1 = `
    <html>
      <body>
        <h1>Page 1</h1>
        <script src="/content/${libOutpoint}"></script>
        <script>console.log(Utils.format('hello'));</script>
      </body>
    </html>
  `;

  const page2 = `
    <html>
      <body>
        <h1>Page 2</h1>
        <script src="/content/${libOutpoint}"></script>
        <script>console.log(Utils.format('world'));</script>
      </body>
    </html>
  `;

  const page1Outpoint = await createFileInscription(
    page1,
    'text/html',
    ordinalAddress,
    paymentPk
  );

  const page2Outpoint = await createFileInscription(
    page2,
    'text/html',
    ordinalAddress,
    paymentPk
  );

  // Create directory linking pages
  const directory = {
    'index.html': page1Outpoint,
    'page2.html': page2Outpoint,
    'lib.js': libOutpoint
  };

  const inscription = {
    dataB64: Buffer.from(JSON.stringify(directory)).toString('base64'),
    contentType: 'ord-fs/json'
  };

  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  const config = {
    utxos: payUtxos,
    destinations: [{ address: ordinalAddress, inscription }],
    paymentPk
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  return `${result.txid}_0`;
}
```

## Building Apps with ORDFS

### Image Gallery Component

```typescript
import { BTC } from '@web3icons/react';

interface GalleryProps {
  inscriptionOrigins: string[];
}

function OrdinalGallery({ inscriptionOrigins }: GalleryProps) {
  return (
    <div className="grid grid-cols-3 gap-4">
      {inscriptionOrigins.map(origin => {
        return (
          <div key={origin} className="border rounded-lg overflow-hidden">
            <img
              src={`https://ordfs.network/${origin}`}
              alt={meta.name || 'Ordinal'}
              className="w-full h-48 object-cover"
            />
            <div className="p-4">
              <h3 className="font-bold">{meta.name || 'Unnamed'}</h3>
              <p className="text-sm text-gray-600">{meta.description}</p>
              <div className="flex items-center gap-2 mt-2">
                <BTC className="h-4 w-4" />
                <span className="text-xs font-mono">{origin.slice(0, 8)}...</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
```

### Immutable JSON Profile Viewer

```typescript
interface Profile {
  name: string;
  bio: string;
  avatar: string;
  social: {
    twitter?: string;
    github?: string;
  };
}

function ProfileViewer({ originOutpoint }: { originOutpoint: string }) {
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadProfile = async () => {
    setLoading(true);

    try {
      const response = await fetch(
        `https://ordfs.network/content/${originOutpoint}`
      );

      setProfile(await response.json());
    } catch (error) {
      console.error('Failed to load profile:', error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadProfile();

  }, [originOutpoint]);

  if (loading) return <div>Loading profile...</div>;
  if (!profile) return <div>Profile not found</div>;

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="flex items-start gap-4">
        <img
          src={`https://ordfs.network/${profile.avatar}`}
          alt={profile.name}
          className="w-24 h-24 rounded-full"
        />
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{profile.name}</h1>
          <p className="text-gray-600 mt-2">{profile.bio}</p>

          <div className="flex gap-4 mt-4">
            {profile.social.twitter && (
              <a href={`https://twitter.com/${profile.social.twitter}`}>
                Twitter
              </a>
            )}
            {profile.social.github && (
              <a href={`https://github.com/${profile.social.github}`}>
                GitHub
              </a>
            )}
          </div>

          <div className="text-xs text-gray-500 mt-4">
            Origin: {originOutpoint.slice(0, 12)}...
          </div>
        </div>
      </div>
    </div>
  );
}
```

### Content Browser with Directory Support

```typescript
interface DirectoryEntry {
  path: string;
  outpoint: string;
}

function ContentBrowser({ rootOutpoint }: { rootOutpoint: string }) {
  const [entries, setEntries] = React.useState<DirectoryEntry[]>([]);
  const [content, setContent] = React.useState<string | null>(null);

  React.useEffect(() => {
    loadDirectory(rootOutpoint);
  }, [rootOutpoint]);

  const loadDirectory = async (outpoint: string) => {
    try {
      const response = await fetch(`https://ordfs.network/${outpoint}`);

      const directory = await response.json();
      const [txid] = outpoint.split('_');

      const dirEntries = Object.entries(directory).map(([path, ref]) => ({
        path,
        outpoint: String(ref).startsWith('_')
          ? `${txid}${String(ref)}`
          : String(ref).replace('ord://', '')
      }));

      setEntries(dirEntries);
    } catch (error) {
      console.error('Not a directory or error loading:', error);
    }
  };

  const viewFile = async (outpoint: string) => {
    const response = await fetch(`https://ordfs.network/${outpoint}`);
    const text = await response.text();
    setContent(text);
  };

  return (
    <div className="grid grid-cols-2 gap-4 h-screen">
      <div className="border-r p-4 overflow-auto">
        <h2 className="text-lg font-bold mb-4">Files</h2>
        <div className="space-y-2">
          {entries.map(entry => (
            <button
              key={entry.path}
              onClick={() => viewFile(entry.outpoint)}
              className="block w-full text-left p-2 hover:bg-gray-100 rounded"
            >
              <div className="font-mono text-sm">{entry.path}</div>
              <div className="text-xs text-gray-500">
                {entry.outpoint.slice(0, 16)}...
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 overflow-auto">
        <h2 className="text-lg font-bold mb-4">Content</h2>
        {content ? (
          <pre className="text-xs bg-gray-50 p-4 rounded overflow-auto">
            {content}
          </pre>
        ) : (
          <div className="text-gray-500">Select a file to view</div>
        )}
      </div>
    </div>
  );
}
```

## Caching and Performance

### Understanding ORDFS Caching

ORDFS uses intelligent caching based on content mutability:

| Request Type | Cache TTL | Reason |
|--------------|-----------|---------|
| Inscription pointer | `public, immutable, max-age=31536000` | The outpoint identifies immutable content |
| Preview | Deployment-controlled | Preview content is not an inscription |
| Block routes | Deployment-controlled | Chain-tip data changes |

### Optimizing for Performance

```typescript
// A specific inscription outpoint is immutable
const immutableUrl = `https://ordfs.network/${origin}`;

// 2. Use latest for dynamic content, but cache client-side
async function getCachedProfile(origin: string) {
  const cacheKey = `profile_${origin}`;
  const cached = localStorage.getItem(cacheKey);

  if (cached) {
    const { data, timestamp } = JSON.parse(cached);

    // Client-side cache for 5 minutes
    if (Date.now() - timestamp < 300000) {
      return data;
    }
  }

  // Fetch fresh
  const response = await fetch(`https://ordfs.network/content/${origin}`);
  const profile = await response.json();

  localStorage.setItem(cacheKey, JSON.stringify({
    data: profile,
    timestamp: Date.now()
  }));

  return profile;
}

// 3. Preload known inscriptions
function preloadInscriptions(origins: string[]) {
  origins.forEach(origin => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = `https://ordfs.network/${origin}`;
    document.head.appendChild(link);
  });
}

// 4. Use loading="lazy" for images
function LazyGallery({ origins }: { origins: string[] }) {
  return (
    <div className="grid grid-cols-3 gap-4">
      {origins.map(origin => (
        <img
          key={origin}
          src={`https://ordfs.network/${origin}`}
          loading="lazy"
          className="w-full h-auto"
        />
      ))}
    </div>
  );
}
```

### Progressive Loading Pattern

```typescript
// Load low-res preview, then high-res content
async function progressiveLoad(origin: string) {
  // Metadata comes from a separately documented indexer/service.
  const mapData = await metadataService.getOrdinal(origin)
  showPreview(mapData)

  // Step 2: Load thumbnail if available
  if (mapData.thumbnail) {
    const thumbImg = new Image();
    thumbImg.src = `https://ordfs.network/${mapData.thumbnail}`;
    thumbImg.onload = () => showThumbnail(thumbImg);
  }

  // Step 3: Load full content
  const fullResponse = await fetch(`https://ordfs.network/${origin}`);
  const content = await fullResponse.blob();

  showFullContent(content);
}
```

## Advanced ORDFS Features

### Preview Endpoint

Test HTML inscriptions before broadcasting:

```typescript
// Preview HTML without inscribing
async function previewHtml(htmlContent: string) {
  const base64 = btoa(htmlContent);
  const previewUrl = `https://ordfs.network/preview/${base64}`;

  window.open(previewUrl, '_blank');
}
```

### Metadata Lookups

The live gateway does not document a `/v2/metadata` endpoint. Use `OneSatServices` or a separately documented indexer when an application needs origin, MAP, parent, or listing metadata.

### Streaming Large Content

The direct content response can be consumed through the standard Fetch streaming API; no special `/v2/stream` route is required:

```typescript
async function streamLargeFile(outpoint: string) {
  const response = await fetch(
    `https://ordfs.network/${outpoint}`
  );

  const reader = response.body?.getReader();
  if (!reader) throw new Error('Streaming not supported');

  const chunks: Uint8Array[] = [];

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    chunks.push(value);

    // Process chunk or show progress
    const totalSize = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    console.log(`Downloaded: ${totalSize} bytes`);
  }

  // Combine chunks
  const fullContent = new Uint8Array(
    chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  );

  let offset = 0;
  for (const chunk of chunks) {
    fullContent.set(chunk, offset);
    offset += chunk.length;
  }

  return fullContent;
}
```

## Hands-On Exercises

### Exercise 1: Build an ORDFS Image Viewer

Create a React component that displays ordinal content and standard response headers:

```typescript
// Task: Complete this component
function OrdinalViewer({ outpoint }: { outpoint: string }) {
  // TODO:
  // 1. Fetch and display the image
  // 2. Show Content-Type and Content-Length
  // 3. Handle 404 and non-image responses
  // 4. Add "View on Chain" using a transaction explorer

  return <div>Your implementation here</div>;
}
```

### Exercise 2: Directory Browser

Build a recursive directory browser:

```typescript
// Task: Implement a file explorer for ord-fs/json directories
function DirectoryExplorer({ rootOutpoint }: { rootOutpoint: string }) {
  // TODO:
  // 1. Fetch directory listing
  // 2. Resolve relative `_vout` references against the manifest txid
  // 3. Fetch a selected file by its resolved outpoint
  // 4. Recurse when the selected content type is ord-fs/json

  return <div>Your implementation here</div>;
}
```

### Exercise 3: Cache Inspector

Create a tool that tracks inscription updates:

```typescript
// Task: Inspect immutable response caching
async function inspectCaching(outpoint: string) {
  // TODO:
  // 1. Fetch the outpoint twice
  // 2. Record Cache-Control, Content-Type, and Content-Length
  // 3. Confirm both responses contain identical bytes
}
```

### Exercise 4: Recursive Component System

Build a reusable component system with recursive inscriptions:

```typescript
// Task: Create and use a recursive component library
async function createComponentSystem() {
  // TODO:
  // 1. Create base component library inscription
  // 2. Create styled theme inscription
  // 3. Build page that uses both recursively
  // 4. Test composition in browser
}
```

## Quiz Questions

Test your understanding of ORDFS:

1. What is the primary purpose of ORDFS?
   - a) Store blockchain data
   - b) Provide HTTP access to on-chain inscriptions
   - c) Mine Bitcoin blocks
   - d) Manage private keys

2. Which outpoint format is recommended?
   - a) `txid.vout`
   - b) `txid:vout`
   - c) `txid_vout`
   - d) `txid-vout`

3. Which route is intended for a recursive inscription reference?
   - a) `/content/{txid_vout}`
   - b) `/v2/metadata/{txid_vout}`
   - c) `/stream/{txid_vout}`
   - d) `/sequence/{txid_vout}`

4. What content type indicates a directory inscription?
   - a) `application/directory`
   - b) `ord-fs/json`
   - c) `text/directory`
   - d) `application/folder`

5. How does the current server mark inscription-pointer responses?
   - a) Private and uncacheable
   - b) Public and immutable with a one-year max age
   - c) Mutable with a one-minute max age
   - d) It omits caching headers

6. Which metadata is part of the verified content response contract?
   - a) `X-Map`
   - b) `X-Parent`
   - c) Standard `Content-Type`
   - d) `X-Ord-Seq`

7. How do recursive inscriptions reference other ordinals?
   - a) Using blockchain addresses
   - b) Using outpoint paths in HTML/JS
   - c) Through smart contracts
   - d) Via DNS records

8. Which route returns the latest BSV block header?
   - a) `/v1/bsv/block/latest`
   - b) `/v2/block/tip`
   - c) `/blocks/latest`
   - d) `/content/block/latest`

9. Where should an application obtain indexed MAP and parent metadata?
   - a) Undocumented ORDFS response headers
   - b) A separately documented indexer or `OneSatServices`
   - c) The HTML preview route
   - d) The block-header route

10. Which endpoint previews HTML before inscribing?
    - a) `/test/{html}`
    - b) `/preview/{base64}`
    - c) `/render/{html}`
    - d) `/demo/{content}`

## Additional Resources

### Official Documentation
- [ORDFS Gateway](https://ordfs.network) - Live gateway
- [go-ordfs-server](https://github.com/b-open-io/go-ordfs-server) - Server implementation
- [API Reference](https://github.com/b-open-io/go-ordfs-server/blob/main/docs/api-reference.md) - Complete API docs

### Related Libraries
- [bitcoin-image](https://www.npmjs.com/package/bitcoin-image) - URL normalization helper
- [`@1sat/actions`](https://www.npmjs.com/package/@1sat/actions) - Wallet-native inscriptions and directory publishing
- [`@1sat/templates`](https://www.npmjs.com/package/@1sat/templates) - Inscription and MAP templates
- [`js-1sat-ord`](https://www.npmjs.com/package/js-1sat-ord) - Legacy migration library

### Community Examples
- [Recursive Inscription Gallery](https://1satordinals.com/recursive) - Live examples
- [ORDFS Integration Examples](https://github.com/b-open-io/ordfs-examples) - Code samples
- [Discord: #ordfs](https://discord.gg/1sat) - Developer discussions

## Summary

In this lesson, you learned:

- ORDFS provides HTTP gateway access to on-chain inscriptions
- The verified live routes provide direct content, recursive `/content`, preview, and basic block access
- Metadata, parent, and origin queries require a separately documented indexer or service
- `deployOrdfsDir` creates consistent `ord-fs/json` manifest trees
- Recursive inscriptions compose multiple ordinals into complex applications
- Immutable pointer responses can be cached aggressively
- Production apps can leverage ORDFS for fully on-chain experiences

ORDFS transforms inscriptions from blockchain data into web-accessible content, enabling browsers to display on-chain images, run on-chain apps, and compose recursive ordinal systems without custom blockchain infrastructure.

---

**Next Steps:**
- Complete the hands-on exercises
- Build a recursive inscription project
- Explore the verified ORDFS routes
- Create a directory-based web app
- Continue to Workshop 3A

**Key Takeaway:** ORDFS bridges blockchain storage and web access, making ordinals as easy to use as traditional web content while maintaining full on-chain permanence and composability.
