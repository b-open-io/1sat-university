# 1Sat University Ebook Publishing Guide

Ebook publishing pipeline for 1Sat University. Converts markdown curriculum to EPUB, PDF, MOBI, and HTML.

## Publishing Strategy

### Volume Structure

We publish **5 separate volumes** to maximize flexibility and market fit:

1. **Volume 1: BSV Foundations** (Level 1)
2. **Volume 2: Building Blocks** (Level 2)
3. **Volume 3: Advanced Systems** (Level 3)
4. **Volume 4: Production Applications** (Level 4)
5. **Complete Edition: The Complete BSV Developer Guide** (All Levels)

**Rationale**:
- **Modular learning**: Students can purchase only what they need
- **Progressive pricing**: Lower entry barrier for beginners
- **Update flexibility**: Revise individual volumes without republishing everything
- **Market segmentation**: Sell to different skill levels independently
- **Bundle opportunities**: Offer complete edition at a discount

### Target Formats

For each volume, we publish:
- **PDF** - Print-ready and general digital reading
- **EPUB** - E-readers and mobile devices
- **MOBI/KPF** - Kindle (via Amazon KDP)
- **HTML** - Web reading and interactive content

## Volume Specifications

### Volume 1: BSV Foundations (Level 1)

**Subtitle**: Master Bitcoin SV Fundamentals
**Target Audience**: Beginners to blockchain development
**Estimated Pages**: 180-220 pages

**Chapter Structure**:
1. **Frontmatter**
   - Title page
   - Copyright notice
   - About 1Sat University
   - Table of Contents
   - Foreword: Why BSV Matters
   - How to Use This Book

2. **Part I: Introduction**
   - Chapter 1: What is Bitcoin SV? (Lesson 1.1)
   - Chapter 2: The UTXO Model (Lesson 1.2)
   - Chapter 3: Transactions Deep Dive (Lesson 1.3)
   - Chapter 4: Blocks and Mining (Lesson 1.4)
   - Chapter 5: Why BSV Scales (Lesson 1.5)

3. **Part II: Development Environment**
   - Chapter 6: Setting Up Your Environment
   - Chapter 7: BSV SDKs Overview
   - Chapter 8: Your First BSV Program
   - Chapter 9: Debugging BSV Applications

4. **Part III: Key Management**
   - Chapter 10: Private/Public Key Pairs
   - Chapter 11: HD Wallets and Derivation
   - Chapter 12: WIF and Address Formats
   - Chapter 13: Secure Key Storage
   - Chapter 14: Key Recovery and Mnemonics

5. **Part IV: Transaction Mastery**
   - Chapter 15: Transaction Structure
   - Chapter 16: Creating Inputs and Outputs
   - Chapter 17: Bitcoin Script Language
   - Chapter 18: Signing Transactions
   - Chapter 19: Broadcasting and Fee Calculation

6. **Part V: Hands-On Projects**
   - Chapter 20: Project - Transaction Explorer
   - Chapter 21: Project - Basic Wallet Library
   - Chapter 22: Project - P2P Transaction Builder

7. **Backmatter**
   - Appendix A: BSV Resources
   - Appendix B: Common Error Messages
   - Appendix C: Quick Reference Guide
   - Glossary
   - Index
   - About the Authors

### Volume 2: Building Blocks (Level 2)

**Subtitle**: Data Protocols, Identity, and NFTs
**Target Audience**: Developers with BSV fundamentals
**Estimated Pages**: 200-240 pages

**Chapter Structure**:
1. **Frontmatter** (standard)

2. **Part I: Data on Bitcoin**
   - Chapter 1: Understanding OP_RETURN
   - Chapter 2: BMAP Protocol Structure
   - Chapter 3: Writing Data to Bitcoin
   - Chapter 4: Querying BMAP Data
   - Chapter 5: Building BMAP Applications

3. **Part II: Identity Systems**
   - Chapter 6: Bitcoin Attestation Protocol (BAP)
   - Chapter 7: Identity Key Derivation
   - Chapter 8: Creating BAP Profiles
   - Chapter 9: Attestations and Verification
   - Chapter 10: Social Graph on Bitcoin

4. **Part III: NFTs and Ordinals**
   - Chapter 11: Introduction to 1Sat Ordinals
   - Chapter 12: Inscription Types and Formats
   - Chapter 13: Creating Your First Ordinal
   - Chapter 14: Collections and Metadata
   - Chapter 15: BSV-20 and BSV-21 Tokens
   - Chapter 16: Rare Satoshis

5. **Part IV: Authentication**
   - Chapter 17: Message Signing and Verification
   - Chapter 18: Session Management
   - Chapter 19: OAuth Integration
   - Chapter 20: Multi-device Support
   - Chapter 21: Security Best Practices

6. **Part V: Projects**
   - Chapter 22: Project - On-chain Note Taking App
   - Chapter 23: Project - Decentralized Profile System
   - Chapter 24: Project - NFT Collection Launch
   - Chapter 25: Project - Bitcoin-Based Authentication

7. **Backmatter** (standard)

### Volume 3: Advanced Systems (Level 3)

**Subtitle**: Real-time Data, Tokens, and Cryptography
**Target Audience**: Experienced BSV developers
**Estimated Pages**: 220-260 pages

**Chapter Structure**:
1. **Frontmatter** (standard)

2. **Part I: Real-time Blockchain Data**
   - Chapter 1: Event Streaming Architecture
   - Chapter 2: JungleBus Subscriptions
   - Chapter 3: Processing Blockchain Events
   - Chapter 4: Building Indexers
   - Chapter 5: Scaling Event Processing

3. **Part II: Token Systems**
   - Chapter 6: Token Protocol Overview
   - Chapter 7: Creating Fungible Tokens (BSV20)
   - Chapter 8: NFT Standards (BSV21)
   - Chapter 9: Token Transfers and Balances
   - Chapter 10: DEX and Trading

4. **Part III: Advanced Cryptography**
   - Chapter 11: Sigma Protocol Basics
   - Chapter 12: Threshold Signatures
   - Chapter 13: Zero-Knowledge Proofs
   - Chapter 14: Encrypted Communications
   - Chapter 15: Multi-party Computation

5. **Part IV: AI Integration**
   - Chapter 16: Model Context Protocol (MCP)
   - Chapter 17: Building MCP Servers
   - Chapter 18: AI-Powered BSV Tools
   - Chapter 19: LLM Integration Patterns

6. **Part V: Projects**
   - Chapter 20: Project - Real-time BSV Dashboard
   - Chapter 21: Project - Token Launch
   - Chapter 22: Project - Private Messaging System
   - Chapter 23: Project - AI Wallet Assistant

7. **Backmatter** (standard)

### Volume 4: Production Applications (Level 4)

**Subtitle**: Enterprise Development and Deployment
**Target Audience**: Professional BSV developers
**Estimated Pages**: 200-240 pages

**Chapter Structure**:
1. **Frontmatter** (standard)

2. **Part I: Production APIs**
   - Chapter 1: API Design for BSV
   - Chapter 2: Rate Limiting and DDoS Protection
   - Chapter 3: Caching Strategies
   - Chapter 4: Webhook Systems
   - Chapter 5: API Documentation

3. **Part II: Scaling Applications**
   - Chapter 6: Multi-tenant Architecture
   - Chapter 7: Subdomain Routing
   - Chapter 8: Database Strategies
   - Chapter 9: Payment Processing
   - Chapter 10: Compliance and Legal

4. **Part III: Automation**
   - Chapter 11: Bot Architecture
   - Chapter 12: Discord Bot Development
   - Chapter 13: Telegram Integration
   - Chapter 14: Trading Bots
   - Chapter 15: Bot Security

5. **Part IV: Native Applications**
   - Chapter 16: Desktop with Wails/Electron
   - Chapter 17: Mobile Strategies
   - Chapter 18: Hardware Wallet Integration
   - Chapter 19: Cross-platform Deployment
   - Chapter 20: App Store Distribution

6. **Part V: Case Studies**
   - Chapter 21: Case Study - Social Media DApp
   - Chapter 22: Case Study - NFT Marketplace
   - Chapter 23: Case Study - Payment Gateway
   - Chapter 24: Case Study - Enterprise Data Platform

7. **Backmatter** (standard)

### Complete Edition: The Complete BSV Developer Guide

**Subtitle**: From Zero to Production
**Target Audience**: All skill levels
**Estimated Pages**: 800-900 pages

**Structure**: All four volumes combined with:
- Extended introduction
- Cross-volume index
- Full appendices
- Master glossary
- Full bibliography

## Metadata Requirements

### Required Metadata (All Volumes)

Every volume must include a `metadata.yml` file in its root directory:

```yaml
# metadata.yml
title: "BSV Foundations"
subtitle: "Master Bitcoin SV Fundamentals"
series: "1Sat University"
volume: 1
total_volumes: 4

# Author information
authors:
  - name: "1Sat University Contributors"
    role: "primary"
  - name: "Additional contributors from community"
    role: "contributor"

# Publishing details
publisher: "1Sat University Press"
publication_date: "2026-01-13"
edition: "First Edition"
version: "1.0.0"

# Rights
copyright: "© 2026 1Sat University. Licensed under CC BY 4.0"
license: "Creative Commons Attribution 4.0 International"
license_url: "https://creativecommons.org/licenses/by/4.0/"

# ISBN placeholders (assign when publishing)
isbn:
  paperback: "ISBN-13-PAPERBACK-PLACEHOLDER"
  ebook: "ISBN-13-EBOOK-PLACEHOLDER"
  epub: "ISBN-13-EPUB-PLACEHOLDER"

# Classification
subjects:
  - "Computers / Programming / General"
  - "Computers / Cryptocurrencies"
  - "Technology & Engineering / Telecommunications"
  - "Business & Economics / E-Commerce / Online Trading"

keywords:
  - "Bitcoin SV"
  - "BSV development"
  - "blockchain programming"
  - "cryptocurrency"
  - "distributed systems"

# Language
language: "en-US"

# Pricing (suggested)
pricing:
  usd: 29.99
  paperback_usd: 49.99

# Links
website: "https://1sat.university"
repository: "https://github.com/1sat-university/curriculum"
discord: "https://discord.gg/1sat"

# Technical
format_version: "1.0"
build_date: "auto"
source_hash: "auto"
```

### Cover Requirements

Each volume needs:
- **Front cover**: 2560 x 1600 px (EPUB3 spec)
- **Back cover**: Optional for PDF/print
- **Spine**: Required for print editions
- **Thumbnail**: 200 x 320 px for marketplaces

Cover elements:
- Volume number (prominent)
- Title and subtitle
- 1Sat University branding
- Visual theme matching content level
- Author attribution

## Build Configuration

### Main Build Configuration File

Create `ebook.config.js` in project root:

```javascript
// ebook.config.js
export default {
  // Global settings
  baseDir: '/Users/satchmo/code/1sat-university',
  outputDir: './dist/ebooks',
  tempDir: './dist/temp',

  // Volumes to build
  volumes: [
    {
      id: 'volume-1',
      name: 'BSV Foundations',
      sourceDir: './courses/level-1',
      metadataFile: './ebooks/volume-1/metadata.yml',
      manifestFile: './ebooks/volume-1/manifest.json',
      coverImage: './ebooks/volume-1/cover.png',
      enabled: true
    },
    {
      id: 'volume-2',
      name: 'Building Blocks',
      sourceDir: './courses/level-2',
      metadataFile: './ebooks/volume-2/metadata.yml',
      manifestFile: './ebooks/volume-2/manifest.json',
      coverImage: './ebooks/volume-2/cover.png',
      enabled: true
    },
    {
      id: 'volume-3',
      name: 'Advanced Systems',
      sourceDir: './courses/level-3',
      metadataFile: './ebooks/volume-3/metadata.yml',
      manifestFile: './ebooks/volume-3/manifest.json',
      coverImage: './ebooks/volume-3/cover.png',
      enabled: true
    },
    {
      id: 'volume-4',
      name: 'Production Applications',
      sourceDir: './courses/level-4',
      metadataFile: './ebooks/volume-4/metadata.yml',
      manifestFile: './ebooks/volume-4/manifest.json',
      coverImage: './ebooks/volume-4/cover.png',
      enabled: true
    },
    {
      id: 'complete',
      name: 'Complete Edition',
      sourceDir: './courses',
      metadataFile: './ebooks/complete/metadata.yml',
      manifestFile: './ebooks/complete/manifest.json',
      coverImage: './ebooks/complete/cover.png',
      enabled: false // Build manually
    }
  ],

  // Output formats
  formats: {
    pdf: {
      enabled: true,
      engine: 'pandoc',
      options: {
        pdf_engine: 'xelatex',
        toc: true,
        toc_depth: 3,
        number_sections: true,
        colorlinks: true,
        geometry: 'margin=1in',
        fontsize: '11pt',
        mainfont: 'DejaVu Sans',
        monofont: 'DejaVu Sans Mono',
        papersize: 'letter'
      }
    },
    epub: {
      enabled: true,
      engine: 'pandoc',
      options: {
        epub_version: 3,
        toc: true,
        toc_depth: 3,
        epub_cover_image: 'auto', // Use volume cover
        epub_metadata: 'auto', // From metadata.yml
        split_level: 1,
        epub_chapter_level: 2
      }
    },
    mobi: {
      enabled: true,
      engine: 'kindlegen', // or ebook-convert from Calibre
      source: 'epub', // Convert from EPUB
      options: {}
    },
    html: {
      enabled: true,
      engine: 'pandoc',
      options: {
        standalone: true,
        toc: true,
        toc_depth: 3,
        template: './ebooks/templates/html.template',
        css: './ebooks/templates/styles.css',
        self_contained: true
      }
    }
  },

  // Preprocessing
  preprocessing: {
    // Fix relative links to work in book context
    fixLinks: true,

    // Convert GitHub-flavored markdown to standard
    convertGFM: true,

    // Include code syntax highlighting
    syntaxHighlight: true,
    syntaxTheme: 'pygments',

    // Process includes/imports
    processIncludes: true,

    // Optimize images
    optimizeImages: true,
    imageMaxWidth: 1200,

    // Add page breaks
    addPageBreaks: {
      beforeH1: true,
      beforeH2: false
    }
  },

  // Post-processing
  postprocessing: {
    // Validate output files
    validate: true,

    // Generate checksums
    checksums: true,

    // Create distribution packages
    package: {
      zip: true,
      tar: false
    }
  },

  // Quality checks
  quality: {
    // Check for broken links
    checkLinks: true,

    // Validate images exist
    checkImages: true,

    // Spell check
    spellCheck: false, // Too noisy with technical terms

    // Check word count targets
    checkWordCount: true,
    minWords: 30000, // Per volume minimum

    // Validate structure
    validateStructure: true
  }
}
```

### Volume Manifest Format

Each volume has a `manifest.json` defining chapter order:

```json
{
  "volume": {
    "id": "volume-1",
    "title": "BSV Foundations",
    "version": "1.0.0"
  },

  "frontmatter": [
    {
      "type": "title-page",
      "source": "./frontmatter/title.md"
    },
    {
      "type": "copyright",
      "source": "./frontmatter/copyright.md"
    },
    {
      "type": "about",
      "title": "About 1Sat University",
      "source": "./frontmatter/about.md"
    },
    {
      "type": "toc",
      "title": "Table of Contents",
      "auto": true
    },
    {
      "type": "foreword",
      "title": "Foreword: Why BSV Matters",
      "source": "./frontmatter/foreword.md"
    },
    {
      "type": "preface",
      "title": "How to Use This Book",
      "source": "./frontmatter/how-to-use.md"
    }
  ],

  "parts": [
    {
      "number": 1,
      "title": "Introduction",
      "chapters": [
        {
          "number": 1,
          "title": "What is Bitcoin SV?",
          "source": "../courses/level-1/01-bitcoin-fundamentals/lesson-01-what-is-bsv.md",
          "exercises": true,
          "summary": true
        },
        {
          "number": 2,
          "title": "The UTXO Model",
          "source": "../courses/level-1/01-bitcoin-fundamentals/lesson-02-utxo-model.md",
          "exercises": true,
          "summary": true
        }
        // ... more chapters
      ]
    },
    {
      "number": 2,
      "title": "Development Environment",
      "chapters": [
        // ...
      ]
    }
    // ... more parts
  ],

  "backmatter": [
    {
      "type": "appendix",
      "id": "A",
      "title": "BSV Resources",
      "source": "./backmatter/appendix-a-resources.md"
    },
    {
      "type": "appendix",
      "id": "B",
      "title": "Common Error Messages",
      "source": "./backmatter/appendix-b-errors.md"
    },
    {
      "type": "appendix",
      "id": "C",
      "title": "Quick Reference Guide",
      "source": "./backmatter/appendix-c-reference.md"
    },
    {
      "type": "glossary",
      "title": "Glossary",
      "source": "./backmatter/glossary.md",
      "sort": true
    },
    {
      "type": "index",
      "title": "Index",
      "auto": true
    },
    {
      "type": "about-authors",
      "title": "About the Authors",
      "source": "./backmatter/authors.md"
    }
  ],

  "metadata": {
    "source": "./metadata.yml"
  }
}
```

## Build Toolchain

### Recommended Tools

**Primary toolchain** (Pandoc-based):
```bash
# Install dependencies
brew install pandoc
brew install librsvg  # For SVG support
brew install texlive  # For PDF generation

# Optional: Better PDF engine
brew install --cask mactex

# EPUB validation
bun add -D epubcheck

# MOBI/KF8 generation
brew install kindlegen  # Amazon's tool (deprecated but works)
# or
brew install calibre    # Open source alternative
```

**Alternative toolchains**:

1. **mdBook** - Rust-based, great for HTML
   ```bash
   cargo install mdbook
   cargo install mdbook-epub
   cargo install mdbook-pdf
   ```

2. **Bookdown** - R-based, excellent for technical books
   ```R
   install.packages("bookdown")
   ```

3. **Asciidoctor** - If converting from Markdown
   ```bash
   gem install asciidoctor
   gem install asciidoctor-epub3
   gem install asciidoctor-pdf
   ```

### Build Scripts

Create `scripts/build-ebooks.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail

# 1Sat University Ebook Builder
# Usage: ./scripts/build-ebooks.sh [volume-id] [format]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
OUTPUT_DIR="$PROJECT_ROOT/dist/ebooks"
TEMP_DIR="$PROJECT_ROOT/dist/temp"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log() { echo -e "${GREEN}[BUILD]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*" >&2; }

# Default values
VOLUME_ID="${1:-all}"
FORMAT="${2:-all}"

build_volume() {
  local volume_id=$1
  local format=$2
  local volume_dir="$PROJECT_ROOT/ebooks/$volume_id"

  log "Building $volume_id in $format format..."

  # Load metadata
  local metadata_file="$volume_dir/metadata.yml"
  if [[ ! -f "$metadata_file" ]]; then
    error "Metadata file not found: $metadata_file"
    return 1
  fi

  # Load manifest
  local manifest_file="$volume_dir/manifest.json"
  if [[ ! -f "$manifest_file" ]]; then
    error "Manifest file not found: $manifest_file"
    return 1
  fi

  # Create temp directory for this build
  local build_temp="$TEMP_DIR/$volume_id"
  mkdir -p "$build_temp"

  # Assemble source files based on manifest
  log "Assembling source files..."
  node "$SCRIPT_DIR/assemble-volume.js" \
    --manifest "$manifest_file" \
    --output "$build_temp/combined.md"

  # Build based on format
  case "$format" in
    pdf)
      build_pdf "$volume_id" "$build_temp" "$metadata_file"
      ;;
    epub)
      build_epub "$volume_id" "$build_temp" "$metadata_file"
      ;;
    mobi)
      build_mobi "$volume_id" "$build_temp" "$metadata_file"
      ;;
    html)
      build_html "$volume_id" "$build_temp" "$metadata_file"
      ;;
    all)
      build_pdf "$volume_id" "$build_temp" "$metadata_file"
      build_epub "$volume_id" "$build_temp" "$metadata_file"
      build_mobi "$volume_id" "$build_temp" "$metadata_file"
      build_html "$volume_id" "$build_temp" "$metadata_file"
      ;;
    *)
      error "Unknown format: $format"
      return 1
      ;;
  esac

  log "✓ Build complete for $volume_id"
}

build_pdf() {
  local volume_id=$1
  local build_temp=$2
  local metadata=$3

  log "Building PDF..."

  pandoc "$build_temp/combined.md" \
    --metadata-file="$metadata" \
    --from=markdown+smart \
    --to=pdf \
    --pdf-engine=xelatex \
    --toc \
    --toc-depth=3 \
    --number-sections \
    --highlight-style=pygments \
    --variable=geometry:margin=1in \
    --variable=fontsize:11pt \
    --variable=documentclass:book \
    --variable=colorlinks:true \
    --output="$OUTPUT_DIR/$volume_id.pdf"

  log "✓ PDF created: $OUTPUT_DIR/$volume_id.pdf"
}

build_epub() {
  local volume_id=$1
  local build_temp=$2
  local metadata=$3

  log "Building EPUB..."

  local cover="$PROJECT_ROOT/ebooks/$volume_id/cover.png"

  pandoc "$build_temp/combined.md" \
    --metadata-file="$metadata" \
    --from=markdown+smart \
    --to=epub3 \
    --toc \
    --toc-depth=3 \
    --epub-cover-image="$cover" \
    --highlight-style=pygments \
    --epub-chapter-level=2 \
    --output="$OUTPUT_DIR/$volume_id.epub"

  # Validate EPUB
  if command -v epubcheck &> /dev/null; then
    log "Validating EPUB..."
    epubcheck "$OUTPUT_DIR/$volume_id.epub" || warn "EPUB validation warnings"
  fi

  log "✓ EPUB created: $OUTPUT_DIR/$volume_id.epub"
}

build_mobi() {
  local volume_id=$1
  local build_temp=$2
  local metadata=$3

  log "Building MOBI..."

  # First create EPUB if not exists
  if [[ ! -f "$OUTPUT_DIR/$volume_id.epub" ]]; then
    build_epub "$volume_id" "$build_temp" "$metadata"
  fi

  # Convert EPUB to MOBI
  if command -v kindlegen &> /dev/null; then
    kindlegen "$OUTPUT_DIR/$volume_id.epub" -o "$volume_id.mobi"
  elif command -v ebook-convert &> /dev/null; then
    ebook-convert "$OUTPUT_DIR/$volume_id.epub" "$OUTPUT_DIR/$volume_id.mobi"
  else
    error "No MOBI converter found. Install kindlegen or calibre"
    return 1
  fi

  log "✓ MOBI created: $OUTPUT_DIR/$volume_id.mobi"
}

build_html() {
  local volume_id=$1
  local build_temp=$2
  local metadata=$3

  log "Building HTML..."

  pandoc "$build_temp/combined.md" \
    --metadata-file="$metadata" \
    --from=markdown+smart \
    --to=html5 \
    --standalone \
    --toc \
    --toc-depth=3 \
    --highlight-style=pygments \
    --css="$PROJECT_ROOT/ebooks/templates/styles.css" \
    --self-contained \
    --output="$OUTPUT_DIR/$volume_id.html"

  log "✓ HTML created: $OUTPUT_DIR/$volume_id.html"
}

# Main execution
main() {
  log "1Sat University Ebook Builder"
  log "Volume: $VOLUME_ID | Format: $FORMAT"

  # Create output directories
  mkdir -p "$OUTPUT_DIR" "$TEMP_DIR"

  if [[ "$VOLUME_ID" == "all" ]]; then
    for vol in volume-1 volume-2 volume-3 volume-4; do
      build_volume "$vol" "$FORMAT" || error "Failed to build $vol"
    done
  else
    build_volume "$VOLUME_ID" "$FORMAT"
  fi

  log "All builds complete!"
  log "Output: $OUTPUT_DIR"
}

main
```

Create `scripts/assemble-volume.js`:

```javascript
#!/usr/bin/env node

// Assembles a volume from manifest into single markdown file
// Usage: node assemble-volume.js --manifest path/to/manifest.json --output combined.md

import { readFile, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    manifest: { type: 'string', short: 'm' },
    output: { type: 'string', short: 'o' }
  }
})

async function assembleVolume(manifestPath, outputPath) {
  console.log(`Reading manifest: ${manifestPath}`)
  const manifestText = await readFile(manifestPath, 'utf-8')
  const manifest = JSON.parse(manifestText)
  const manifestDir = dirname(manifestPath)

  let combined = []

  // Add frontmatter
  for (const item of manifest.frontmatter || []) {
    if (item.type === 'toc' && item.auto) {
      continue // Pandoc generates TOC
    }

    if (item.source) {
      const sourcePath = resolve(manifestDir, item.source)
      const content = await readFile(sourcePath, 'utf-8')
      combined.push(content)
      combined.push('\n\n\\newpage\n\n') // Page break
    }
  }

  // Add parts and chapters
  for (const part of manifest.parts || []) {
    combined.push(`# Part ${part.number}: ${part.title}\n\n`)
    combined.push('\\newpage\n\n')

    for (const chapter of part.chapters || []) {
      const sourcePath = resolve(manifestDir, chapter.source)
      let content = await readFile(sourcePath, 'utf-8')

      // Adjust heading levels if needed
      // Chapters should be ## (H2), so promote all headings
      content = content.replace(/^# /gm, '## ')
      content = content.replace(/^## /gm, '### ')

      // Add chapter heading
      combined.push(`## Chapter ${chapter.number}: ${chapter.title}\n\n`)
      combined.push(content)
      combined.push('\n\n\\newpage\n\n')
    }
  }

  // Add backmatter
  for (const item of manifest.backmatter || []) {
    if (item.type === 'index' && item.auto) {
      continue // Pandoc can generate index
    }

    if (item.source) {
      const sourcePath = resolve(manifestDir, item.source)
      const content = await readFile(sourcePath, 'utf-8')

      if (item.type === 'appendix') {
        combined.push(`# Appendix ${item.id}: ${item.title}\n\n`)
      } else {
        combined.push(`# ${item.title}\n\n`)
      }

      combined.push(content)
      combined.push('\n\n\\newpage\n\n')
    }
  }

  // Write combined file
  const output = combined.join('')
  await writeFile(outputPath, output, 'utf-8')
  console.log(`✓ Assembled ${combined.length} sections`)
  console.log(`✓ Output: ${outputPath}`)
}

await assembleVolume(values.manifest, values.output)
```

Make scripts executable:
```bash
chmod +x scripts/build-ebooks.sh
chmod +x scripts/assemble-volume.js
```

## Content Preparation Guidelines

### Markdown Conventions for Ebooks

**Code blocks**:
```markdown
# Always specify language for syntax highlighting
\`\`\`javascript
const wallet = new Wallet()
\`\`\`

# Not just:
\`\`\`
const wallet = new Wallet()
\`\`\`
```

**Images**:
```markdown
# Use relative paths from course root
![Transaction flow](./images/transaction-flow.png)

# Add alt text for accessibility
![Diagram showing UTXO inputs and outputs in a transaction](./images/utxo-diagram.png)
```

**Links**:
```markdown
# Internal cross-references
See [Chapter 5](#chapter-5-why-bsv-scales) for more details.

# External links
Learn more at [BSV Wiki](https://wiki.bitcoinsv.io/)
```

**Callouts and notes**:
```markdown
> **Note**: This is an important consideration for production systems.

> **Warning**: Never share your private keys.

> **Tip**: Use HD wallets for better key management.
```

**Tables**:
```markdown
| Feature | BSV | BTC | ETH |
|---------|-----|-----|-----|
| Block Size | Unbounded | 1MB | ~2MB |
| TPS | 50,000+ | 7 | 15 |
| Fees | <$0.001 | $1-10 | $5-50 |
```

### Frontmatter Templates

Create `ebooks/templates/frontmatter/`:

**title.md**:
```markdown
---
title-page: true
---

# BSV Foundations

## Master Bitcoin SV Fundamentals

**1Sat University Series - Volume 1**

*First Edition*
```

**copyright.md**:
```markdown
# Copyright

Copyright © 2026 1Sat University

All rights reserved.

This work is licensed under the Creative Commons Attribution 4.0 International License. To view a copy of this license, visit http://creativecommons.org/licenses/by/4.0/

**ISBN-13**: [PLACEHOLDER]
**Edition**: First Edition, 2026
**Publisher**: 1Sat University Press

Published in the United States of America

Cover design by [Designer Name]
Interior design and typesetting by 1Sat University

While every precaution has been taken in the preparation of this book, the publisher and authors assume no responsibility for errors or omissions, or for damages resulting from the use of the information contained herein.

**Trademarks**: All terms mentioned in this book that are known to be trademarks or service marks have been appropriately capitalized. 1Sat University cannot attest to the accuracy of this information. Use of a term in this book should not be regarded as affecting the validity of any trademark or service mark.

**Website**: https://1sat.university
**Email**: hello@1sat.university
**Discord**: https://discord.gg/1sat
```

**foreword.md**:
```markdown
# Foreword: Why BSV Matters

BSV restores the original Bitcoin protocol: unbounded scaling, minimal fees, and protocol stability. This means you can build applications that other blockchains simply cannot support - millions of users, micropayments, permanent data storage.

This book covers BSV development from fundamentals to production. Each chapter combines theory with practical projects.

*— The 1Sat University Team*
```

**how-to-use.md**:
```markdown
# How to Use This Book

## Structure

Five parts:

1. **Introduction** - Core Bitcoin SV concepts
2. **Development Environment** - Tool setup
3. **Key Management** - Wallet operations
4. **Transaction Mastery** - Building and signing transactions
5. **Hands-On Projects** - Practical applications

Each chapter includes: learning objectives, conceptual explanations, code examples, exercises, and key takeaways.

## Prerequisites

- Basic programming knowledge (JavaScript or similar)
- Familiarity with command-line tools
- A computer with internet connection

## Code Examples

All code is tested and available at:
https://github.com/1sat-university/code-examples

## Community

Discord: https://discord.gg/1sat

## Conventions

- `Inline code` - Commands, functions, variables
- **Bold** - Important terms
- *Italic* - Emphasis
- > Note - Important information

## Feedback

GitHub: https://github.com/1sat-university/curriculum/issues
```

### Backmatter Templates

**glossary.md**:
```markdown
# Glossary

**1Sat Ordinals** - A protocol for creating NFTs on Bitcoin SV by tracking individual satoshis and inscribing data to them.

**BAP (Bitcoin Attestation Protocol)** - A protocol for creating decentralized identity and attestations on Bitcoin.

**BMAP (Bitcoin Mapping Protocol)** - A standard for structuring data stored in OP_RETURN outputs.

**BSV (Bitcoin SV)** - Bitcoin Satoshi Vision, a blockchain implementation following the original Bitcoin protocol.

**HD Wallet** - Hierarchical Deterministic wallet, generating keys from a master seed.

**Ordinal** - A unique identifier for each satoshi based on its position in the blockchain.

**OP_RETURN** - An opcode that allows storing arbitrary data in Bitcoin transactions.

**UTXO** - Unspent Transaction Output, the fundamental unit in Bitcoin's accounting system.

**WIF (Wallet Import Format)** - A standardized way to encode private keys for import/export.

*[Add more terms as needed]*
```

**appendix-a-resources.md**:
```markdown
# Appendix A: BSV Resources

## Official Documentation

- **BSV Wiki**: https://wiki.bitcoinsv.io/
- **Bitcoin SV Node**: https://github.com/bitcoin-sv/bitcoin-sv
- **SPV Wallet Specification**: https://github.com/bitcoin-sv-specs/

## Developer Tools

### SDKs and Libraries

**TypeScript/JavaScript**
- @bsv/sdk - Official BSV SDK
- js-1sat-ord - Ordinals library
- bitcoin-auth - Authentication library

**Go**
- go-sdk - Official Go SDK
- go-bt - Bitcoin transactions

**Python**
- bsvlib - Python BSV library

### Block Explorers

- WhatsOnChain - https://whatsonchain.com
- BSV.direct - https://bsv.direct

### Testing

- BSV TestNet Faucet - https://faucet.bitcoincloud.net/

## Community

- **Discord**: https://discord.gg/bitcoinsv
- **Reddit**: https://reddit.com/r/bitcoinsv
- **Twitter**: @BitcoinSV

## Learning Resources

- BSV Academy - https://bitcoinsv.academy/
- BSV DevCon talks - https://www.youtube.com/@BSVDevCon

## Companies Building on BSV

- 1Sat Ordinals - NFT marketplace
- Twetch - Social network
- HandCash - Consumer wallet
- UNISOT - Supply chain
```

## Publishing Workflow

### 1. Content Preparation Phase

```bash
# Review all markdown files
bun run lint:markdown

# Check for broken links
bun run check:links

# Validate code examples
bun run test:examples

# Spell check (technical dictionary)
bun run spell:check
```

### 2. Assembly Phase

```bash
# Create volume directories
mkdir -p ebooks/{volume-1,volume-2,volume-3,volume-4,complete}

# Create metadata files
for vol in volume-{1..4}; do
  cp ebooks/templates/metadata.yml.template ebooks/$vol/metadata.yml
done

# Create manifests
node scripts/generate-manifest.js --volume volume-1
```

### 3. Build Phase

```bash
# Build single volume
./scripts/build-ebooks.sh volume-1 pdf

# Build all formats for a volume
./scripts/build-ebooks.sh volume-1 all

# Build all volumes
./scripts/build-ebooks.sh all all
```

### 4. Quality Assurance Phase

```bash
# Validate PDFs
for pdf in dist/ebooks/*.pdf; do
  pdfinfo "$pdf"
done

# Validate EPUBs
for epub in dist/ebooks/*.epub; do
  epubcheck "$epub"
done

# Check file sizes
ls -lh dist/ebooks/

# Preview
open dist/ebooks/volume-1.pdf
```

### 5. Distribution Phase

**Digital distribution platforms**:
- Amazon Kindle Direct Publishing (KDP)
- Apple Books
- Google Play Books
- Gumroad (for direct sales)
- Leanpub (for beta/early access)

**Print-on-demand**:
- Amazon KDP Print
- IngramSpark
- Lulu

**Direct sales**:
- Host on 1sat.university website
- Integrate with BSV payment gateway
- Accept micropayments per chapter

## Continuous Updates

### Versioning Strategy

Use semantic versioning for content:
- **Major (1.0.0 → 2.0.0)**: Significant content restructuring, new frameworks
- **Minor (1.0.0 → 1.1.0)**: New chapters, significant additions
- **Patch (1.0.0 → 1.0.1)**: Corrections, small improvements

### Update Process

```bash
# 1. Make changes in courses/
git checkout -b update/volume-1-v1.1.0

# 2. Update metadata version
edit ebooks/volume-1/metadata.yml

# 3. Add changelog entry
echo "## Version 1.1.0\n- Added section on new SDK features" >> CHANGELOG.md

# 4. Rebuild
./scripts/build-ebooks.sh volume-1 all

# 5. Test and commit
git add .
git commit -m "Release volume-1 v1.1.0"
git push
```

### Notifying Readers

For readers who purchased previous versions:
- Email notification of updates
- Free updated file download
- Changelog highlighting new content
- "What's New" summary document

## Monetization Strategy

### Pricing Tiers

**Individual Volumes**:
- Volume 1 (Foundations): $24.99 ebook / $39.99 paperback
- Volume 2 (Building Blocks): $29.99 ebook / $44.99 paperback
- Volume 3 (Advanced): $34.99 ebook / $49.99 paperback
- Volume 4 (Production): $34.99 ebook / $49.99 paperback

**Bundle**:
- Complete Edition: $79.99 ebook / $129.99 paperback (35% savings)

**Subscription**:
- 1Sat University All Access: $19.99/month
  - All ebooks
  - Updates automatically
  - Early access to new volumes
  - Community access
  - Office hours

### Revenue Streams

1. **Direct sales** - Highest margin
2. **Platform sales** - Broader reach (Amazon, Apple)
3. **Institutional licensing** - Sell to companies, bootcamps
4. **Translation rights** - License for other languages
5. **Course bundles** - Package with video content

## Marketing Materials

### Product Descriptions

**Volume 1: BSV Foundations**

> Bitcoin SV development from the ground up. From Bitcoin basics to building your first wallet.
>
> **Topics**: Bitcoin SV architecture, transaction creation, UTXO management, key management, building wallets.
>
> **Audience**: Developers with basic programming knowledge, new to blockchain.
>
> **220 pages** | **30+ code examples** | **5 projects**

### Sample Chapter Strategy

Offer free sample chapters:
- Chapter 1: What is Bitcoin SV? (from Volume 1)
- Chapter 11: Introduction to 1Sat Ordinals (from Volume 2)
- Chapter 1: Event Streaming Architecture (from Volume 3)

This showcases quality and hooks readers into purchasing.

## Legal Considerations

### Copyright Registration

Register with US Copyright Office:
- Electronic registration: $65 per volume
- Include digital copy of final manuscript
- Register before major distribution

### ISBN Assignment

Obtain ISBNs from Bowker:
- Each format needs separate ISBN
- Volume 1 PDF: ISBN 1
- Volume 1 EPUB: ISBN 2
- Volume 1 Paperback: ISBN 3
- Buy in blocks of 10 or 100 for cost savings

### Creative Commons License

CC BY 4.0 allows:
- Commercial use
- Derivatives
- Requires attribution
- Cannot add additional restrictions

Include full license text in backmatter.

## Distribution Checklist

Before publishing any volume:

- [ ] All code examples tested and working
- [ ] Technical review completed
- [ ] Copy editing completed
- [ ] Metadata complete and accurate
- [ ] ISBNs assigned
- [ ] Cover design finalized (all sizes)
- [ ] Pricing confirmed
- [ ] Copyright registered
- [ ] Sample chapters prepared
- [ ] Product descriptions written
- [ ] Distribution platforms set up
- [ ] Payment processing configured
- [ ] Launch marketing materials ready

## Appendix: File Structure

Recommended directory structure:

```
1sat-university/
├── courses/                    # Source content
│   ├── level-1/
│   ├── level-2/
│   ├── level-3/
│   └── level-4/
├── ebooks/                     # Ebook-specific files
│   ├── volume-1/
│   │   ├── metadata.yml
│   │   ├── manifest.json
│   │   ├── cover.png
│   │   ├── frontmatter/
│   │   │   ├── title.md
│   │   │   ├── copyright.md
│   │   │   ├── foreword.md
│   │   │   └── how-to-use.md
│   │   └── backmatter/
│   │       ├── appendix-a-resources.md
│   │       ├── appendix-b-errors.md
│   │       ├── appendix-c-reference.md
│   │       ├── glossary.md
│   │       └── authors.md
│   ├── volume-2/
│   │   └── [same structure]
│   ├── volume-3/
│   │   └── [same structure]
│   ├── volume-4/
│   │   └── [same structure]
│   ├── complete/
│   │   └── [same structure]
│   └── templates/
│       ├── metadata.yml.template
│       ├── manifest.json.template
│       ├── html.template
│       └── styles.css
├── scripts/
│   ├── build-ebooks.sh
│   ├── assemble-volume.js
│   ├── generate-manifest.js
│   └── validate-ebook.js
├── dist/
│   ├── ebooks/                # Final built files
│   │   ├── volume-1.pdf
│   │   ├── volume-1.epub
│   │   ├── volume-1.mobi
│   │   └── volume-1.html
│   └── temp/                  # Build artifacts
├── ebook.config.js
├── EBOOK_PUBLISHING.md        # This file
└── CHANGELOG.md              # Version history
```

## Next Steps

1. Review volume chapter mappings
2. Create frontmatter and backmatter content
3. Design volume covers
4. Set up build toolchain
5. Test build process with Volume 1
6. Iterate based on output quality
7. Prepare for distribution

GitHub: https://github.com/1sat-university/curriculum
Discord: https://discord.gg/1sat
