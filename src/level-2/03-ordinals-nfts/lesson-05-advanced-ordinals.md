# Lesson 3.5: Advanced Ordinals

## Learning Objectives

- Parent-child inscription relationships
- Recursive inscriptions and on-chain references
- Using the ORDFS system for accessing ordinal content
- Implementing interactive and dynamic ordinals
- Creating multi-layered ordinal compositions
- Building ordinals that reference and compose other ordinals

## Current SDK Path

Use `inscribe` for standalone recursive HTML or assets. Use `mintCollection` and `mintCollectionItem` when the relationship is a collection: the item action writes both the binary parent field and the implemented MAP collection metadata.

Collection actions apply SIGMA and require a published BAP identity. Initialize it once with `1sat identity create` before running the collection-item example.

```typescript
import { createContext, inscribe, mintCollectionItem } from '@1sat/actions'

const ctx = createContext(wallet, { chain: 'main' })

const recursiveHtml = await inscribe.execute(ctx, {
  base64Content: Buffer.from(html).toString('base64'),
  contentType: 'text/html',
  map: { app: 'recursive-demo', type: 'ord', name: 'Composable page' }
})

const collectionItem = await mintCollectionItem.execute(ctx, {
  base64Content: Buffer.from(html).toString('base64'),
  contentType: 'text/html',
  name: 'Composable item #1',
  collectionId,
  mintNumber: 1,
  traits: [{ name: 'Layout', value: 'Layered' }]
})
```

For files that do not need custom preprocessing, the CLI is the shortest path: `1sat ordinals mint --file ./app.html --type text/html`.

## Parent-Child Inscriptions

The `js-1sat-ord` snippets below are legacy migration examples for standalone-key applications. New application code should use the actions above. In this legacy API, MAP belongs in the top-level `metaData` configuration field, not inside the inscription object.

### Understanding the Relationship

Parent-child inscriptions create hierarchical relationships between ordinals:

```
Parent Inscription (Collection/Library)
├── Provides: Base code, styles, utilities
├── Created first
└── Referenced by children

Child Inscriptions (Items)
├── Reference parent for shared code
├── Add unique content/data
└── Inherit parent functionality
```

**Benefits**:
- **Code reuse**: Share common code across many ordinals
- **Smaller children**: Reference parent instead of duplicating
- **Collection consistency**: All items use same base
- **Upgradability**: Can create new children referencing updated parents

### Creating a Parent Inscription

```typescript
import {
  createOrdinals,
  fetchPayUtxos,
  oneSatBroadcaster
} from 'js-1sat-ord';
import { PrivateKey } from '@bsv/sdk';

async function createParentLibrary(
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  // Parent provides shared JavaScript library
  const libraryCode = `
// Shared utility library for collection
const CollectionUtils = {
  version: '1.0.0',

  // Render a trait display
  renderTrait(name, value) {
    const div = document.createElement('div');
    div.className = 'trait';
    div.innerHTML = \`
      <span class="trait-name">\${name}:</span>
      <span class="trait-value">\${value}</span>
    \`;
    return div;
  },

  // Apply collection theme
  applyTheme() {
    document.body.style.background =
      'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    document.body.style.color = 'white';
    document.body.style.fontFamily = 'Arial, sans-serif';
  },

  // Animate element
  pulse(element) {
    element.style.animation = 'pulse 2s infinite';
  }
};

// Export for child inscriptions
window.CollectionUtils = CollectionUtils;

// Add CSS
const style = document.createElement('style');
style.textContent = \`
  @keyframes pulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.05); }
  }
  .trait {
    padding: 0.5rem;
    margin: 0.25rem;
    background: rgba(255,255,255,0.1);
    border-radius: 5px;
  }
  .trait-name {
    font-weight: bold;
    margin-right: 0.5rem;
  }
\`;
document.head.appendChild(style);
`;

  const inscription = {
    dataB64: Buffer.from(libraryCode).toString('base64'),
    contentType: 'application/javascript'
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

  const parentId = `${result.txid}_0`;
  console.log('Parent library created:', parentId);

  return parentId;
}
```

### Creating Child Inscriptions

```typescript
async function createChildItem(
  parentId: string,
  itemNumber: number,
  traits: Record<string, string>,
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  // Child references parent and adds unique content
  const childHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Collection Item #${itemNumber}</title>
</head>
<body>
  <div id="nft">
    <h1>Item #${itemNumber}</h1>
    <div id="traits"></div>
  </div>

  <!-- Reference parent library via ORDFS -->
  <script src="/content/${parentId}"></script>

  <!-- Child-specific code -->
  <script>
    // Wait for parent library to load
    window.addEventListener('load', () => {
      // Apply collection theme
      CollectionUtils.applyTheme();

      // Render traits
      const traitsContainer = document.getElementById('traits');
      const traits = ${JSON.stringify(traits)};

      Object.entries(traits).forEach(([name, value]) => {
        const traitElement = CollectionUtils.renderTrait(name, value);
        traitsContainer.appendChild(traitElement);
      });

      // Animate title
      const title = document.querySelector('h1');
      CollectionUtils.pulse(title);
    });
  </script>
</body>
</html>
`;

  const inscription = {
    dataB64: Buffer.from(childHtml).toString('base64'),
    contentType: 'text/html'
  };

  const metaData = {
      app: 'my-collection',
      type: 'ord',
      parent: parentId,  // Reference parent
      number: itemNumber.toString()
  };

  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  const config = {
    utxos: payUtxos,
    destinations: [{
      address: ordinalAddress,
      inscription
    }],
    paymentPk,
    metaData
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log(`Child #${itemNumber} created:`, `${result.txid}_0`);
  console.log('  Parent:', parentId);

  return `${result.txid}_0`;
}
```

## Recursive Inscriptions

### What Are Recursive Inscriptions?

Recursive inscriptions reference and compose content from other inscriptions, creating complex, layered ordinals without duplicating data.

**Use Cases**:
- **Composable NFTs**: Build character from separate trait layers
- **Dynamic content**: Load different parts based on conditions
- **Shared resources**: Reuse images, code, styles across collection
- **On-chain apps**: Build complex applications from modules

### Simple Recursive Reference

```typescript
async function createRecursiveOrdinal(
  referencedOrdinalIds: string[],
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  const html = `
<!DOCTYPE html>
<html>
<head>
  <title>Recursive Ordinal</title>
  <style>
    body {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 2rem;
      background: #1a1a1a;
      color: white;
    }
    .layer {
      margin: 1rem;
      padding: 1rem;
      border: 2px solid #667eea;
      border-radius: 10px;
    }
  </style>
</head>
<body>
  <h1>Layered Composition</h1>

  ${referencedOrdinalIds.map((id, index) => `
    <div class="layer">
      <h2>Layer ${index + 1}</h2>
      <iframe src="/content/${id}" width="300" height="300"></iframe>
    </div>
  `).join('\n')}

  <script>
    console.log('Loaded ${referencedOrdinalIds.length} recursive layers');
  </script>
</body>
</html>
`;

  const inscription = {
    dataB64: Buffer.from(html).toString('base64'),
    contentType: 'text/html'
  };

  const metaData = {
      app: 'recursive-ordinal',
      type: 'ord',
      references: referencedOrdinalIds.join(',')
  };

  const paymentAddress = paymentPk.toAddress().toString();
  const payUtxos = await fetchPayUtxos(paymentAddress);

  const config = {
    utxos: payUtxos,
    destinations: [{
      address: ordinalAddress,
      inscription
    }],
    paymentPk,
    metaData
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log('Recursive ordinal created:', `${result.txid}_0`);
  console.log('References:', referencedOrdinalIds.length, 'ordinals');

  return `${result.txid}_0`;
}
```

### Composable Avatar System

Create a layered avatar from separate trait inscriptions:

```typescript
// Step 1: Create trait layer inscriptions
async function createTraitLayers(
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  const traits = {
    background: '<svg><!-- background SVG --></svg>',
    body: '<svg><!-- body SVG --></svg>',
    eyes: '<svg><!-- eyes SVG --></svg>',
    mouth: '<svg><!-- mouth SVG --></svg>',
    accessory: '<svg><!-- hat SVG --></svg>'
  };

  const traitIds: Record<string, string> = {};

  for (const [traitName, svgContent] of Object.entries(traits)) {
    const inscription = {
      dataB64: Buffer.from(svgContent).toString('base64'),
      contentType: 'image/svg+xml'
    };

    const metaData = {
        app: 'avatar-traits',
        type: 'trait',
        trait: traitName
    };

    const payUtxos = await fetchPayUtxos(paymentPk.toAddress().toString());

    const config = {
      utxos: payUtxos,
      destinations: [{ address: ordinalAddress, inscription }],
      paymentPk,
      metaData
    };

    const { tx } = await createOrdinals(config);
    const result = await tx.broadcast(oneSatBroadcaster());

    traitIds[traitName] = `${result.txid}_0`;
    console.log(`Created ${traitName} trait:`, traitIds[traitName]);

    // Wait a bit between inscriptions
    await new Promise(resolve => setTimeout(resolve, 2000));
  }

  return traitIds;
}

// Step 2: Create composite avatar
async function createCompositeAvatar(
  traitIds: Record<string, string>,
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  const compositeHtml = `
<!DOCTYPE html>
<html>
<head>
  <title>Composite Avatar</title>
  <style>
    body {
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100vh;
      margin: 0;
      background: #f0f0f0;
    }
    .avatar-container {
      position: relative;
      width: 400px;
      height: 400px;
    }
    .layer {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
    }
  </style>
</head>
<body>
  <div class="avatar-container">
    <!-- Layers stack in order -->
    <img class="layer" src="/content/${traitIds.background}" alt="background">
    <img class="layer" src="/content/${traitIds.body}" alt="body">
    <img class="layer" src="/content/${traitIds.eyes}" alt="eyes">
    <img class="layer" src="/content/${traitIds.mouth}" alt="mouth">
    <img class="layer" src="/content/${traitIds.accessory}" alt="accessory">
  </div>

  <script>
    console.log('Composite avatar loaded with traits:', ${JSON.stringify(traitIds)});
  </script>
</body>
</html>
`;

  const inscription = {
    dataB64: Buffer.from(compositeHtml).toString('base64'),
    contentType: 'text/html'
  };

  const metaData = {
      app: 'avatar-composite',
      type: 'ord',
      traits: JSON.stringify(traitIds)
  };

  const payUtxos = await fetchPayUtxos(paymentPk.toAddress().toString());

  const config = {
    utxos: payUtxos,
    destinations: [{ address: ordinalAddress, inscription }],
    paymentPk,
    metaData
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log('Composite avatar created:', `${result.txid}_0`);

  return `${result.txid}_0`;
}

// Usage
const traits = await createTraitLayers(ordinalAddress, paymentPk);
const avatar = await createCompositeAvatar(traits, ordinalAddress, paymentPk);
```

## ORDFS - Ordinal File System

### Understanding ORDFS

ORDFS provides a standardized way to reference and access ordinal content:

**URL Formats**:
- `/content/[txid]_[vout]` - Access inscription content
- `/[txid]_[vout]` - Direct content access
- `/preview/[base64-html]` - Preview base64-encoded HTML before inscription

**HTTP Gateway**: `https://ordfs.network`

### Using ORDFS in Inscriptions

```html
<!-- Reference image from another ordinal -->
<img src="/content/abc123def456_0" alt="On-chain image">

<!-- Load JavaScript library -->
<script src="/content/xyz789abc123_0"></script>

<!-- Load CSS -->
<link rel="stylesheet" href="/content/def456ghi789_0">

<!-- Embed iframe -->
<iframe src="/content/ghi789jkl012_0"></iframe>
```

### Dynamic ORDFS Loading

```typescript
async function createDynamicOrdinal(
  contentRegistry: Record<string, string>,
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  const html = `
<!DOCTYPE html>
<html>
<head>
  <title>Dynamic Ordinal</title>
</head>
<body>
  <h1>Dynamic Content Loader</h1>
  <div id="content"></div>

  <script>
    const registry = ${JSON.stringify(contentRegistry)};

    async function loadOrdinal(id) {
      const response = await fetch(\`/content/\${id}\`);
      const content = await response.text();
      return content;
    }

    async function displayContent(type) {
      const id = registry[type];
      if (!id) {
        console.error('Unknown content type:', type);
        return;
      }

      const content = await loadOrdinal(id);
      document.getElementById('content').innerHTML = content;
    }

    // Load different content based on time of day
    const hour = new Date().getHours();
    if (hour < 12) {
      displayContent('morning');
    } else if (hour < 18) {
      displayContent('afternoon');
    } else {
      displayContent('evening');
    }
  </script>
</body>
</html>
`;

  const inscription = {
    dataB64: Buffer.from(html).toString('base64'),
    contentType: 'text/html'
  };

  const metaData = {
      app: 'dynamic-ordinal',
      type: 'ord',
      registry: JSON.stringify(contentRegistry)
  };

  const payUtxos = await fetchPayUtxos(paymentPk.toAddress().toString());

  const config = {
    utxos: payUtxos,
    destinations: [{ address: ordinalAddress, inscription }],
    paymentPk,
    metaData
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  return `${result.txid}_0`;
}
```

## Advanced Interactive Ordinals

### On-Chain Game

```typescript
async function createOnChainGame(
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  const gameHtml = `
<!DOCTYPE html>
<html>
<head>
  <title>On-Chain Snake Game</title>
  <style>
    body {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100vh;
      margin: 0;
      background: #000;
      color: #0f0;
      font-family: 'Courier New', monospace;
    }
    canvas {
      border: 2px solid #0f0;
      box-shadow: 0 0 20px #0f0;
    }
    #score {
      margin-top: 1rem;
      font-size: 1.5rem;
    }
  </style>
</head>
<body>
  <h1> On-Chain Snake</h1>
  <canvas id="game" width="400" height="400"></canvas>
  <div id="score">Score: 0</div>

  <script>
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const gridSize = 20;
    const tileCount = canvas.width / gridSize;

    let snake = [{ x: 10, y: 10 }];
    let food = { x: 15, y: 15 };
    let dx = 0, dy = 0;
    let score = 0;

    document.addEventListener('keydown', (e) => {
      switch(e.key) {
        case 'ArrowUp': if (dy === 0) { dx = 0; dy = -1; } break;
        case 'ArrowDown': if (dy === 0) { dx = 0; dy = 1; } break;
        case 'ArrowLeft': if (dx === 0) { dx = -1; dy = 0; } break;
        case 'ArrowRight': if (dx === 0) { dx = 1; dy = 0; } break;
      }
    });

    function gameLoop() {
      // Move snake
      const head = { x: snake[0].x + dx, y: snake[0].y + dy };

      // Check collisions
      if (head.x < 0 || head.x >= tileCount ||
          head.y < 0 || head.y >= tileCount ||
          snake.some(s => s.x === head.x && s.y === head.y)) {
        alert('Game Over! Score: ' + score);
        snake = [{ x: 10, y: 10 }];
        dx = 0; dy = 0;
        score = 0;
      }

      snake.unshift(head);

      // Check food
      if (head.x === food.x && head.y === food.y) {
        score++;
        food = {
          x: Math.floor(Math.random() * tileCount),
          y: Math.floor(Math.random() * tileCount)
        };
      } else {
        snake.pop();
      }

      // Draw
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#0f0';
      snake.forEach(s => {
        ctx.fillRect(s.x * gridSize, s.y * gridSize, gridSize - 2, gridSize - 2);
      });

      ctx.fillStyle = '#f00';
      ctx.fillRect(food.x * gridSize, food.y * gridSize, gridSize - 2, gridSize - 2);

      document.getElementById('score').textContent = 'Score: ' + score;
    }

    setInterval(gameLoop, 100);
  </script>
</body>
</html>
`;

  const inscription = {
    dataB64: Buffer.from(gameHtml).toString('base64'),
    contentType: 'text/html'
  };

  const metaData = {
      app: 'onchain-games',
      type: 'game',
      name: 'snake'
  };

  const payUtxos = await fetchPayUtxos(paymentPk.toAddress().toString());

  const config = {
    utxos: payUtxos,
    destinations: [{ address: ordinalAddress, inscription }],
    paymentPk,
    metaData
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log('On-chain game created:', `${result.txid}_0`);
  console.log('Play at: https://ordfs.network/content/' + `${result.txid}_0`);

  return `${result.txid}_0`;
}
```

### Generative Art Ordinal

```typescript
async function createGenerativeArt(
  seed: number,
  ordinalAddress: string,
  paymentPk: PrivateKey
) {
  const artHtml = `
<!DOCTYPE html>
<html>
<head>
  <title>Generative Art #${seed}</title>
  <style>
    body {
      margin: 0;
      overflow: hidden;
      background: #000;
    }
    canvas {
      display: block;
    }
  </style>
</head>
<body>
  <canvas id="art"></canvas>

  <script>
    const canvas = document.getElementById('art');
    const ctx = canvas.getContext('2d');

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Seeded random function
    let seed = ${seed};
    function random() {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    }

    // Generate art
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8'
    ];

    for (let i = 0; i < 100; i++) {
      const x = random() * canvas.width;
      const y = random() * canvas.height;
      const radius = random() * 100 + 20;
      const color = colors[Math.floor(random() * colors.length)];

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.6;
      ctx.fill();
    }

    console.log('Generative art rendered with seed:', ${seed});
  </script>
</body>
</html>
`;

  const inscription = {
    dataB64: Buffer.from(artHtml).toString('base64'),
    contentType: 'text/html'
  };

  const metaData = {
      app: 'generative-art',
      type: 'art',
      seed: seed.toString()
  };

  const payUtxos = await fetchPayUtxos(paymentPk.toAddress().toString());

  const config = {
    utxos: payUtxos,
    destinations: [{ address: ordinalAddress, inscription }],
    paymentPk,
    metaData
  };

  const { tx } = await createOrdinals(config);
  const result = await tx.broadcast(oneSatBroadcaster());

  console.log('Generative art created:', `${result.txid}_0`);

  return `${result.txid}_0`;
}
```

## Best Practices for Advanced Ordinals

### 1. Optimize Referenced Content

```typescript
// Bad: Duplicate large libraries in every child
const childWithInlineLibrary = `<script>${largeLibrary}</script>`;

// Good: Reference shared parent
const childWithReference = `<script src="/content/${parentLibraryId}"></script>`;
```

### 2. Handle Loading States

```html
<script>
  // Wait for all referenced content to load
  window.addEventListener('load', () => {
    if (typeof CollectionUtils !== 'undefined') {
      // Parent library loaded successfully
      initializeOrdinal();
    } else {
      console.error('Parent library failed to load');
      document.body.innerHTML = '<h1>Error loading ordinal</h1>';
    }
  });
</script>
```

### 3. Versioning

```typescript
const parentMetadata = {
  version: '1.0.0',
  compatibleChildren: '^1.0.0'
};

// Children check version compatibility
const childScript = `
  if (!CollectionUtils || CollectionUtils.version !== '1.0.0') {
    console.warn('Version mismatch detected');
  }
`;
```

### 4. Error Handling

```html
<script>
  async function loadRecursiveContent(ordinalId) {
    try {
      const response = await fetch(\`/content/\${ordinalId}\`);
      if (!response.ok) {
        throw new Error('Failed to load ordinal');
      }
      return await response.text();
    } catch (error) {
      console.error('Error loading recursive content:', error);
      return '<div>Content unavailable</div>';
    }
  }
</script>
```

## Hands-On Exercises

### Exercise 1: Create Parent-Child Collection

Build a simple collection using parent-child pattern:

```typescript
// TODO: Create a parent with shared styling
// TODO: Create 3 children that reference the parent
// TODO: Verify children load parent correctly
```

### Exercise 2: Build Composable Avatar

Create a layered avatar system:

```typescript
// TODO: Create 5 trait layer inscriptions (background, body, eyes, mouth, accessory)
// TODO: Create a composite ordinal that layers them
// TODO: Test the final composition
```

### Exercise 3: Generative Series

Create 10 generative art pieces with different seeds:

```typescript
// TODO: Generate 10 unique pieces with seeds 1-10
// TODO: Ensure each is deterministic (same seed = same output)
// TODO: Create a gallery ordinal that displays all 10
```

## Quiz Questions

1. **What is the main benefit of parent-child inscriptions?**
   - a) Faster creation
   - b) Code reuse and smaller children
   - c) Better security
   - d) Higher prices

2. **How do you reference another ordinal's content in ORDFS?**
   - a) `https://ordinals.com/[id]`
   - b) `/content/[txid]_[vout]`
   - c) `ordinal://[id]`
   - d) `bitcoin:[id]`

3. **What makes an ordinal "recursive"?**
   - a) It references itself
   - b) It references other ordinals
   - c) It has multiple layers
   - d) It's animated

4. **What should you always include when loading recursive content?**
   - a) Animations
   - b) Error handling
   - c) Multiple copies
   - d) Smart contracts

5. **What is the purpose of seeded random in generative art?**
   - a) Faster rendering
   - b) Deterministic output
   - c) Better colors
   - d) Smaller file size

## Key Takeaways

1. **Parent-child inscriptions enable code reuse** and smaller child sizes
2. **Recursive inscriptions compose multiple ordinals** into complex works
3. **ORDFS provides standardized content access** via `/content/[id]`
4. **Interactive ordinals can include games and dynamic content**
5. **Generative art uses deterministic algorithms** for reproducible output
6. **Always implement error handling** for recursive loading
7. **Version compatibility matters** in parent-child relationships

## Course Completion

You've completed the 1Sat Ordinals module. You now understand:

- How ordinals work and differ from traditional NFTs
- Creating various inscription types with wallet-native actions
- Building collections with proper metadata
- Trading and transferring ordinals
- Advanced techniques like recursion and composition

### Next Steps

1. **Build your own collection** using these techniques
2. **Experiment with recursive inscriptions** and ORDFS
3. **Create interactive ordinals** like games or dynamic art
4. **Join the ordinals community** and share your creations
5. **Continue to Module 8** for authentication systems

---

## Additional Resources

- [1Sat Ordinals Advanced Guide](https://docs.1satordinals.com/advanced)
- [ORDFS Server and route documentation](https://github.com/b-open-io/ordfs-server)
- [Recursive Inscription Examples](https://1satordinals.com/recursive)
- [Generative Art on BSV](https://generativeart.bsv.com)
- [Interactive Ordinals Showcase](https://1satordinals.com/interactive)

---

The most innovative ordinals combine multiple advanced techniques. Experiment with recursive, interactive, and generative elements together to create unique digital artifacts on the blockchain.
