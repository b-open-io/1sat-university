# 1Sat University Ebook Build System

Build EPUB and PDF ebooks from the curriculum.

## Quick Start

### Prerequisites

Install pandoc:

```bash
# macOS
brew install pandoc

# For PDF generation, also install:
brew install --cask mactex
```

### Build Volume 1

```bash
# Build both EPUB and PDF
bun run ebook:build:v1

# Build only EPUB
bun run ebook:build:v1:epub

# Build only PDF
bun run ebook:build:v1:pdf
```

Output files will be in `dist/ebooks/`:
- `volume-1.epub` - EPUB format
- `volume-1.pdf` - PDF format

## Directory Structure

```
ebooks/
├── README.md                           # This file
├── manifests/                          # Volume build manifests
│   └── volume-1.json                   # Volume 1 configuration
└── volume-1/                           # Volume 1 content
    ├── metadata.yml                    # Book metadata
    ├── frontmatter/                    # Front matter content
    │   ├── title.md
    │   ├── copyright.md
    │   ├── about.md
    │   ├── foreword.md
    │   └── how-to-use.md
    └── backmatter/                     # Back matter content
        ├── appendix-a-resources.md
        ├── glossary.md
        └── authors.md
```

## How It Works

1. **Manifest** (`manifests/volume-1.json`) defines volume structure: metadata, frontmatter, chapters, backmatter

2. **Build script** (`scripts/build-ebook.ts`) assembles content and calls pandoc

3. **Pandoc** generates EPUB/PDF with TOC, syntax highlighting, and chapter breaks

## Customizing Volume 1

### Adding Chapters

Edit `manifests/volume-1.json` to add chapters to a part:

```json
{
  "number": 6,
  "title": "Your New Chapter",
  "source": "../../courses/level-1/section/lesson.md"
}
```

### Editing Frontmatter

Modify files in `volume-1/frontmatter/`:
- `title.md` - Title page
- `copyright.md` - Copyright notice
- `about.md` - About 1Sat University
- `foreword.md` - Foreword content
- `how-to-use.md` - How to use the book

### Editing Backmatter

Modify files in `volume-1/backmatter/`:
- `appendix-a-resources.md` - BSV resources
- `glossary.md` - Term definitions
- `authors.md` - About the authors

### Updating Metadata

Edit `volume-1/metadata.yml` to change:
- Title and subtitle
- Author information
- Publication date
- Version number
- Keywords and subjects

## Creating Additional Volumes

```bash
# Copy structure
cp -r ebooks/volume-1 ebooks/volume-2
cp ebooks/manifests/volume-1.json ebooks/manifests/volume-2.json

# Update manifest with new content
# Update metadata.yml

# Add to package.json:
"ebook:build:v2": "bun run scripts/build-ebook.ts ebooks/manifests/volume-2.json"
```

## Output Formats

- **EPUB**: Standard ebook format, reflowable text, validates with epubcheck
- **PDF**: Print-ready, fixed layout, syntax highlighted code

## Troubleshooting

| Error | Fix |
|-------|-----|
| `pandoc: command not found` | `brew install pandoc` |
| PDF generation fails | `brew install --cask mactex` |
| Source file not found | Check manifest paths |
| Empty/malformed output | Verify files exist and YAML is valid |

## Advanced Usage

- **Custom pandoc options**: Modify `scripts/build-ebook.ts`
- **Cover images**: Place `cover.png` in volume directory
- **Multiple formats**: `bun run scripts/build-ebook.ts ebooks/manifests/volume-1.json epub pdf`

## Publishing Workflow

1. Prepare content
2. Update metadata
3. Build ebooks
4. Review output
5. Validate with epubcheck
6. Distribute

## Distribution Platforms

Amazon KDP, Apple Books, Google Play Books, Gumroad, Leanpub

## License

CC BY 4.0

## Support

- GitHub: https://github.com/1sat-university/curriculum
- Discord: https://discord.gg/1sat
