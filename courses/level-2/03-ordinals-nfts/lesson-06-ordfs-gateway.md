# Lesson 7.6: ORDFS Gateway

## Learning Objectives

- Understand ORDFS as the HTTP gateway for on-chain content
- Master ORDFS URL structure and API patterns
- Use query parameters for content manipulation (size, format, thumbnail)
- Implement sequence versioning for updatable inscriptions
- Navigate directory-based inscriptions (ord-fs/json)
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
- Built-in caching and CDN support
- Directory navigation
- Version tracking

### Key Features

```
┌─────────────────────────────────────────┐
│         ORDFS Gateway                   │
│  https://ordfs.network                  │
├─────────────────────────────────────────┤
│ • Direct content access                 │
│ • Metadata extraction                   │
│ • Sequence versioning                   │
│ • Directory navigation                  │
│ • Recursive references                  │
│ • Custom domain mapping (DNS)           │
│ • Merkle proof generation               │
│ • Streaming large content               │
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

**Outpoint Formats** (all equivalent):

| Format | Example | Use Case |
|--------|---------|----------|
| Underscore | `abc123..._0` | Recommended |
| Period | `abc123....0` | Alternative |
| Txid only | `abc123...` | Defaults to vout 0 |

### Content Endpoint with Options

For advanced control, use the `/content/` endpoint:

```typescript
// Full format
const url = `/content/{pointer}[:{sequence}][/{filepath}]`;

// Examples
const basic = '/content/abc123..._0';
const versioned = '/content/abc123..._0:5'; // Sequence 5
const file = '/content/abc123..._0/index.html'; // From directory
```

### Response Headers

ORDFS includes metadata in HTTP headers:

```typescript
async function inspectInscription(outpoint: string) {
  const response = await fetch(`https://ordfs.network/content/${outpoint}`);

  const metadata = {
    outpoint: response.headers.get('X-Outpoint'),
    origin: response.headers.get('X-Origin'),
    sequence: response.headers.get('X-Ord-Seq'),
    map: JSON.parse(response.headers.get('X-Map') || '{}'),
    parent: response.headers.get('X-Parent'),
    contentType: response.headers.get('Content-Type')
  };

  return metadata;
}
```

## Query Parameters

ORDFS supports powerful query parameters for content manipulation and metadata access.

### Available Parameters

| Parameter | Default | Description |
|-----------|---------|-------------|
| `content` | true | Include content data |
| `map` | false | Include MAP metadata |
| `out` | false | Include raw output (base64) |
| `parent` | false | Include parent reference |
| `raw` | - | Return directory JSON |

### Metadata-Only Requests

```typescript
// Get metadata without downloading content
async function getMetadataOnly(outpoint: string) {
  const response = await fetch(
    `https://ordfs.network/content/${outpoint}?content=false&map=true`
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

### Including Parent Information

```typescript
// Get parent inscription reference
async function getWithParent(outpoint: string) {
  const response = await fetch(
    `https://ordfs.network/content/${outpoint}?parent=true`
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

### Raw Output Access

```typescript
// Get base64 encoded raw script output
async function getRawOutput(outpoint: string) {
  const response = await fetch(
    `https://ordfs.network/content/${outpoint}?out=true`
  );

  const data = await response.json();
  const rawBase64 = data.out; // Base64 encoded script

  // Decode if needed
  const decoded = Buffer.from(rawBase64, 'base64');

  return decoded;
}
```

## Sequence Versioning

One of ORDFS's most powerful features is tracking inscription updates through sequence numbers.

### Understanding Sequences

When you create an inscription, it starts at sequence 0 (the origin). Each subsequent transaction that spends that UTXO creates a new sequence:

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
  const response = await fetch(`https://ordfs.network/content/${origin}`);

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
    `https://ordfs.network/content/${origin}:0`
  );
  const original = await v0Response.text();

  // Get latest
  const latestResponse = await fetch(
    `https://ordfs.network/content/${origin}`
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
    `https://ordfs.network/content/${originOutpoint}`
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
      `https://ordfs.network/content/${originOutpoint}`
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

```typescript
import { createOrdinals, oneSatBroadcaster } from 'js-1sat-ord';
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

```typescript
// Access specific files from directory
const dirOutpoint = 'abc123..._0';

// Access index.html (default)
const indexUrl = `https://ordfs.network/content/${dirOutpoint}`;

// Access specific file
const styleUrl = `https://ordfs.network/content/${dirOutpoint}/style.css`;
const scriptUrl = `https://ordfs.network/content/${dirOutpoint}/app.js`;

// Get raw directory structure
const rawUrl = `https://ordfs.network/content/${dirOutpoint}?raw`;
```

### SPA Routing Support

ORDFS supports Single Page Application routing by falling back to `index.html` for unknown paths:

```typescript
// All these return index.html for client-side routing
const routes = [
  `https://ordfs.network/content/${dirOutpoint}/`,
  `https://ordfs.network/content/${dirOutpoint}/about`,
  `https://ordfs.network/content/${dirOutpoint}/profile/123`,
  `https://ordfs.network/content/${dirOutpoint}/unknown/nested/path`
];

// Only files explicitly in directory return actual files
const actualFile = `https://ordfs.network/content/${dirOutpoint}/style.css`;
```

### Fetching Directory Structure

```typescript
async function getDirectoryListing(dirOutpoint: string) {
  const response = await fetch(
    `https://ordfs.network/content/${dirOutpoint}?raw`
  );

  const directory = await response.json();

  // Process directory entries
  const files = Object.entries(directory).map(([path, outpoint]) => ({
    path,
    outpoint: String(outpoint).replace('ord://', ''),
    url: `https://ordfs.network/content/${dirOutpoint}/${path}`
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
  const [metadata, setMetadata] = React.useState<Map<string, any>>(new Map());

  React.useEffect(() => {
    // Fetch metadata for all inscriptions
    inscriptionOrigins.forEach(async (origin) => {
      const response = await fetch(
        `https://ordfs.network/content/${origin}?content=false&map=true`
      );

      const mapData = response.headers.get('X-Map');
      const meta = JSON.parse(mapData || '{}');

      setMetadata(prev => new Map(prev).set(origin, meta));
    });
  }, [inscriptionOrigins]);

  return (
    <div className="grid grid-cols-3 gap-4">
      {inscriptionOrigins.map(origin => {
        const meta = metadata.get(origin) || {};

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

### Profile Viewer with Updates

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
  const [version, setVersion] = React.useState(0);
  const [loading, setLoading] = React.useState(true);

  const loadProfile = async () => {
    setLoading(true);

    try {
      const response = await fetch(
        `https://ordfs.network/content/${originOutpoint}`
      );

      const profileData = await response.json();
      const seq = parseInt(response.headers.get('X-Ord-Seq') || '0');

      setProfile(profileData);
      setVersion(seq);
    } catch (error) {
      console.error('Failed to load profile:', error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadProfile();

    // Check for updates every minute
    const interval = setInterval(loadProfile, 60000);
    return () => clearInterval(interval);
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
            Version: {version} | Origin: {originOutpoint.slice(0, 12)}...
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
  type: 'file' | 'directory';
}

function ContentBrowser({ rootOutpoint }: { rootOutpoint: string }) {
  const [entries, setEntries] = React.useState<DirectoryEntry[]>([]);
  const [currentPath, setCurrentPath] = React.useState('/');
  const [content, setContent] = React.useState<string | null>(null);

  React.useEffect(() => {
    loadDirectory(rootOutpoint);
  }, [rootOutpoint]);

  const loadDirectory = async (outpoint: string) => {
    try {
      const response = await fetch(
        `https://ordfs.network/content/${outpoint}?raw`
      );

      const directory = await response.json();

      const dirEntries = Object.entries(directory).map(([path, ref]) => ({
        path,
        outpoint: String(ref).replace('ord://', ''),
        type: 'file' as const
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
| Specific sequence (`:N`) | 30 days | Immutable content |
| Latest sequence (default) | 60 seconds | May be updated |
| Block headers (depth 100+) | 30 days | Confirmed blocks |
| Block headers (depth 4-99) | 1 hour | Recently mined |
| Block tip | No cache | Current state |

### Optimizing for Performance

```typescript
// 1. Use specific sequences for immutable content
const immutableUrl = `https://ordfs.network/content/${origin}:0`;
// Long cache, fast subsequent loads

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
  // Step 1: Show metadata immediately
  const metaResponse = await fetch(
    `https://ordfs.network/content/${origin}?content=false&map=true`
  );
  const mapData = JSON.parse(metaResponse.headers.get('X-Map') || '{}');

  showPreview(mapData);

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
  // Method 1: Base64 URL
  const base64 = btoa(htmlContent);
  const previewUrl = `https://ordfs.network/preview/${base64}`;

  window.open(previewUrl, '_blank');

  // Method 2: POST request
  const response = await fetch('https://ordfs.network/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'text/html' },
    body: htmlContent
  });

  const previewHtml = await response.text();

  return previewHtml;
}
```

### Metadata-Only Endpoint

Efficiently fetch metadata without content:

```typescript
async function getMetadata(outpoint: string) {
  const response = await fetch(
    `https://ordfs.network/v2/metadata/${outpoint}`
  );

  const metadata = await response.json();

  return {
    origin: metadata.origin,
    sequence: metadata.num,
    contentType: metadata.content_type,
    size: metadata.size,
    map: metadata.map,
    parent: metadata.parent
  };
}
```

### Streaming Large Content

For large inscriptions, use streaming:

```typescript
async function streamLargeFile(outpoint: string) {
  const response = await fetch(
    `https://ordfs.network/v2/stream/${outpoint}`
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

Create a React component that displays an ordinal image with metadata:

```typescript
// Task: Complete this component
function OrdinalViewer({ outpoint }: { outpoint: string }) {
  // TODO:
  // 1. Fetch and display the image
  // 2. Show metadata (name, type, sequence)
  // 3. Display parent relationship if exists
  // 4. Show version history
  // 5. Add "View on Chain" button linking to WhatsOnChain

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
  // 2. Display files and subdirectories
  // 3. Navigate nested directories
  // 4. Preview files on click
  // 5. Show file metadata

  return <div>Your implementation here</div>;
}
```

### Exercise 3: Version Tracker

Create a tool that tracks inscription updates:

```typescript
// Task: Monitor an inscription for updates
async function trackVersions(origin: string) {
  // TODO:
  // 1. Fetch current version
  // 2. Poll for updates every minute
  // 3. Compare content between versions
  // 4. Show diff when updated
  // 5. Maintain version history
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

3. What does sequence number `-1` represent?
   - a) Invalid inscription
   - b) Latest version
   - c) First version
   - d) Deleted inscription

4. What content type indicates a directory inscription?
   - a) `application/directory`
   - b) `ord-fs/json`
   - c) `text/directory`
   - d) `application/folder`

5. What is the cache TTL for specific sequence requests?
   - a) 60 seconds
   - b) 1 hour
   - c) 1 day
   - d) 30 days

6. Which header contains the MAP metadata?
   - a) `X-Meta`
   - b) `X-Map`
   - c) `Content-Map`
   - d) `Inscription-Meta`

7. How do recursive inscriptions reference other ordinals?
   - a) Using blockchain addresses
   - b) Using outpoint paths in HTML/JS
   - c) Through smart contracts
   - d) Via DNS records

8. What query parameter returns directory JSON instead of index.html?
   - a) `?json`
   - b) `?raw`
   - c) `?dir`
   - d) `?list`

9. What is the benefit of specific sequence numbers over latest?
   - a) Faster loading
   - b) Longer cache TTL
   - c) Smaller file size
   - d) Better security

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
- [js-1sat-ord](https://www.npmjs.com/package/js-1sat-ord) - Create inscriptions
- [@bopen-io/templates](https://www.npmjs.com/package/@bopen-io/templates) - Inscription templates

### Community Examples
- [Recursive Inscription Gallery](https://1satordinals.com/recursive) - Live examples
- [ORDFS Integration Examples](https://github.com/b-open-io/ordfs-examples) - Code samples
- [Discord: #ordfs](https://discord.gg/1sat) - Developer discussions

## Summary

In this lesson, you learned:

- ORDFS provides HTTP gateway access to on-chain inscriptions
- URL structure supports direct content access, versioning, and directories
- Query parameters enable metadata extraction and content manipulation
- Sequence versioning tracks inscription updates over time
- Directory inscriptions create file system structures using ord-fs/json
- Recursive inscriptions compose multiple ordinals into complex applications
- Caching strategies optimize performance based on content mutability
- Production apps can leverage ORDFS for fully on-chain experiences

ORDFS transforms inscriptions from blockchain data into web-accessible content, enabling browsers to display on-chain images, run on-chain apps, and compose recursive ordinal systems without custom blockchain infrastructure.

---

**Next Steps:**
- Complete the hands-on exercises
- Build a recursive inscription project
- Explore the ORDFS API endpoints
- Create a directory-based web app
- Move on to Lesson 7.7 or the workshop modules

**Key Takeaway:** ORDFS bridges blockchain storage and web access, making ordinals as easy to use as traditional web content while maintaining full on-chain permanence and composability.
