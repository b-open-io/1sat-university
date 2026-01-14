# 1Sat University

Educational curriculum for BSV blockchain development.

## Commands

```bash
bun run ebook:build      # Build all ebook volumes
bun run ebook:build:v1   # Build Volume 1 (Foundations)
```

## Design Aesthetic

### Visual Theme: Watercolor Technical

A hand-crafted, artistic approach to technical education. Watercolor paintings meet technical diagrams.

### Color Palette

| Name | Hex | Usage |
|------|-----|-------|
| Bitcoin Orange | `#F7931A` | Primary accent, highlights |
| Deep Navy | `#1A1A2E` | Text, dark backgrounds |
| Warm White | `#FAF9F6` | Page backgrounds |
| Soft Teal | `#4ECDC4` | Level 1 - Foundations |
| Coral Pink | `#FF6B6B` | Level 2 - Building Blocks |
| Golden Amber | `#FFB347` | Level 3 - Advanced |
| Royal Purple | `#9B59B6` | Level 4 - Production |
| Sage Green | `#87AE73` | Success states |
| Dusty Rose | `#D4A5A5` | Warnings |

### Image Style Guidelines

**General Approach:**
- Watercolor painting aesthetic with soft edges and color bleeds
- Hand-drawn feel for diagrams and flowcharts
- Pastel tones with occasional bold accents
- Organic shapes, avoid harsh geometric lines
- White/cream backgrounds with colored elements

**Module Headers (1200x400px):**
- Abstract watercolor representations of module concepts
- Subtle blockchain/technical motifs integrated organically
- Level color as dominant wash
- Module title area left clear (left or center)

**Concept Diagrams:**
- Hand-drawn style flowcharts and architecture diagrams
- Watercolor fills with ink-style outlines
- Arrows and connections feel organic, not rigid
- Labels in clean sans-serif over watercolor elements

**Icons (256x256px):**
- Simple watercolor blobs with recognizable shapes
- Single concept per icon
- Consistent stroke weight for any line work
- Transparent backgrounds

### Image Naming Convention

```
assets/images/
├── level-1/
│   ├── header-bitcoin-fundamentals.png
│   ├── header-development-setup.png
│   ├── header-key-management.png
│   └── header-transactions.png
├── level-2/
│   ├── header-ordinals-nfts.png
│   ├── header-smart-contracts.png
│   ├── header-bmap-protocol.png
│   ├── header-bap-identity.png
│   └── header-authentication.png
├── level-3/
│   ├── header-junglebus.png
│   ├── header-tokens.png
│   ├── header-cryptography.png
│   └── header-ai-integration.png
├── level-4/
│   ├── header-production-apis.png
│   ├── header-saas.png
│   ├── header-bots.png
│   └── header-desktop-mobile.png
├── concepts/
│   ├── utxo-model.png
│   ├── transaction-flow.png
│   ├── merkle-tree.png
│   ├── hd-wallet-derivation.png
│   └── ... (per-lesson as needed)
└── icons/
    ├── bitcoin.png
    ├── wallet.png
    ├── transaction.png
    └── ... (reusable icons)
```

### Prompt Templates for Image Generation

**Module Header:**
```
Watercolor painting, soft pastel [LEVEL_COLOR] wash background, abstract representation of [CONCEPT]. Hand-drawn technical elements subtly integrated. Organic flowing shapes. Clean area on [left/center] for text overlay. Educational, professional, artistic. No text in image.
```

**Concept Diagram:**
```
Hand-drawn watercolor infographic showing [CONCEPT]. Soft ink outlines with watercolor fills in [COLORS]. Arrows flow organically. Labels as clean placeholders. White background. Technical but artistic. Educational diagram style.
```

**Icon:**
```
Simple watercolor icon of [OBJECT], single color [COLOR] with soft edges, minimal design, transparent background, 256x256, artistic hand-painted feel.
```

### Content Integration

When adding images to markdown:

```markdown
![Module Title](../../assets/images/level-X/header-module-name.png)

*Caption describing the image in italics*
```

Place header images at the top of each module README.md and lesson files.

## Content Guidelines

- No AI slop: avoid "comprehensive", "robust", "seamless", "leverage"
- Direct, developer-focused writing
- Code examples use @bsv/sdk and TypeScript
- Bun over npm for all examples
- No emojis in content unless explicitly requested
