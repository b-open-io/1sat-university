# Ebook Publishing Pipeline Research

## Summary

Research on ebook publishing tools for converting Markdown to EPUB, PDF, and HTML.

**Key Finding**: pdf-craft converts PDFs *to* Markdown/EPUB (the reverse direction). Recommended tools: Pandoc, mdBook, Quarto, HonKit.

**Accessed**: 2026-01-13

---

## Table of Contents

1. [pdf-craft Analysis](#pdf-craft-analysis)
2. [Recommended Tools](#recommended-tools)
3. [Tool Comparison Matrix](#tool-comparison-matrix)
4. [Detailed Tool Analysis](#detailed-tool-analysis)
5. [Publishing Pipeline Recommendations](#publishing-pipeline-recommendations)
6. [Automation with GitHub Actions](#automation-with-github-actions)
7. [Quality Assurance](#quality-assurance)
8. [Sources](#sources)

---

## pdf-craft Analysis

### What is pdf-craft?

[pdf-craft](https://github.com/oomol-lab/pdf-craft) is a Python-based tool that converts **PDF files into Markdown and EPUB formats** - the opposite of what you need.

### Key Capabilities

- **Direction**: PDF → Markdown/EPUB (NOT Markdown → PDF/EPUB)
- **Technology**: Uses DeepSeek OCR for text extraction from scanned documents
- **License**: MIT
- **Language**: Python (99.8% of codebase)

### Installation

```bash
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install pdf-craft
```

**Critical Dependencies**:
- Poppler (PDF parsing)
- CUDA environment (GPU acceleration for OCR)

### Usage Example

```python
from pdf_craft import transform_epub, BookMeta

# PDF to EPUB conversion
transform_epub(
    pdf_path="input.pdf",
    epub_path="output.epub",
    book_meta=BookMeta(title="Title", authors=["Author"])
)
```

### Why It's Not Suitable

pdf-craft is designed for digitizing scanned books and legacy PDFs, not for creating ebooks from Markdown source. It processes documents **end-to-end locally** without network dependencies, focusing on OCR accuracy rather than publishing workflows.

**Verdict**: ❌ Not applicable for Markdown-based curriculum publishing

---

## Recommended Tools

### 1. Pandoc (Universal Document Converter)

**Best For**: Maximum flexibility, single-file conversions, custom styling

Handles Markdown to EPUB/PDF/HTML/DOCX and dozens of other formats.

#### Installation

```bash
# macOS
brew install pandoc

# With full LaTeX support for PDF
brew install --cask mactex-no-gui
```

#### Basic Usage

```bash
# Simple Markdown to EPUB
pandoc input.md -o output.epub --metadata title="My Book"

# With TOC and syntax highlighting
pandoc input.md -o output.epub \
  --toc \
  --toc-depth=3 \
  --metadata title="My Book" \
  --metadata author="Your Name" \
  --highlight-style=pygments

# Custom CSS styling
pandoc input.md -o output.epub \
  --css=styles.css \
  --epub-cover-image=cover.png
```

#### Advanced Features

**Syntax Highlighting**:
- Built-in highlighting engine with KDE syntax definitions
- Multiple styles: pygments, tango, espresso, zenburn, kate, monochrome, breezedark, haddock
- List available languages: `pandoc --list-highlight-languages`
- List available styles: `pandoc --list-highlight-styles`
- Custom themes: `pandoc --print-highlight-style=pygments > custom.theme`

**Metadata via YAML**:
```yaml
---
title: "Bitcoin Development Course"
author: "1Sat University"
date: "2026"
lang: en-US
rights: "CC BY-SA 4.0"
---
```

**Known Issues**:
- EPUB syntax highlighting CSS appears only in first XHTML file
- Workaround: Use `--css` to ensure consistent styling across all pages

#### Customization Resources

The [Customizing Pandoc guide](https://learnbyexample.github.io/customizing-pandoc/) recommends:

- **Fonts**: DejaVu fonts for Unicode/Greek character support
- **Code Styling**: Modify background colors (`#f8f8f8`) to distinguish code blocks
- **Chapter Breaks**: Use `sectsty` and `\sectionfont{\clearpage}` for LaTeX
- **Blockquotes**: `tcolorbox` package for colored backgrounds
- **Bullet Points**: `enumitem` package for custom symbols

**Strengths**:
- Mature, widely-used, battle-tested
- Extensive format support
- Rich customization options
- Excellent documentation

**Weaknesses**:
- Steeper learning curve for advanced features
- EPUB CSS quirks require workarounds
- Single-file workflow (must manually concatenate chapters)

---

### 2. mdBook + mdbook-epub (Rust-Based Book Tool)

**Best For**: Multi-chapter books, web + EPUB output, technical documentation

[mdBook](https://rust-lang.github.io/mdBook/) creates online books from Markdown, similar to GitBook. [mdbook-epub](https://github.com/Michael-F-Bryan/mdbook-epub) adds EPUB support.

#### Installation

```bash
# Install mdBook
cargo install mdbook

# Install EPUB backend
cargo install mdbook-epub
```

#### Project Structure

```
my-book/
├── book.toml          # Configuration
├── src/
│   ├── SUMMARY.md     # Table of contents
│   ├── chapter_1.md
│   ├── chapter_2.md
│   └── ...
└── book/              # Output directory
    ├── html/          # Web version
    └── epub/          # EPUB file
```

#### Configuration (book.toml)

```toml
[book]
title = "Bitcoin Development Course"
authors = ["1Sat University"]
language = "en"
multilingual = false
src = "src"

[output.html]
default-theme = "rust"
git-repository-url = "https://github.com/yourusername/repo"

[output.epub]
use-default-css = false
additional-css = ["custom.css"]
cover-image = "cover.png"
additional-resources = ["fonts/Ubuntu-Regular.ttf"]
curly-quotes = true
```

#### SUMMARY.md (TOC)

```markdown
# Summary

[Introduction](./intro.md)

# Part 1: Fundamentals

- [Chapter 1](./chapter_1.md)
- [Chapter 2](./chapter_2.md)
  - [Section 2.1](./section_2_1.md)
  
# Part 2: Advanced Topics

- [Chapter 3](./chapter_3.md)
```

#### Build Commands

```bash
# Initialize new book
mdbook init my-book

# Serve with live reload
mdbook serve

# Build all formats
mdbook build

# Build EPUB only
mdbook build --output epub
```

#### Features

- **Automatic TOC**: Generated from `SUMMARY.md`
- **Syntax Highlighting**: Built-in with highlight.js (customizable themes)
- **Search**: Full-text search in HTML output
- **Testing**: Automated Rust code sample testing
- **Themes**: Multiple built-in themes (Auto, Light, Rust, Coal, Navy, Ayu)
- **Preprocessors**: Custom syntax extensions
- **Backends**: Multiple output formats via plugin system

#### mdbook-epub Specifics

**Status**: Experimental, not production-ready (as of 2026)

**Completed Features**:
- Valid EPUB file generation
- Table of contents
- Nested chapters
- Kindle and e-reader compatibility

**Configuration Options**:
- `use-default-css`: Use mdBook's default styles (minimal)
- `additional-css`: Custom stylesheets
- `cover-image`: Cover artwork
- `additional-resources`: Fonts, assets
- `curly-quotes`: Smart quote conversion
- `no-section-label`: Remove chapter numbers
- `footnote-backrefs`: Interactive footnotes (EPUB 3 only)

**Standalone Mode**:
```bash
mdbook-epub --standalone ./src
```

**Strengths**:
- Clean project structure
- Excellent web output
- Fast builds (Rust performance)
- Used by Rust project (battle-tested for documentation)

**Weaknesses**:
- EPUB backend still experimental
- Default EPUB stylesheet is bare-bones
- Requires Rust toolchain

---

### 3. Quarto (Scientific Publishing System)

**Best For**: Academic/scientific content, reproducible research, multi-format output

[Quarto](https://quarto.org/) is RStudio's publishing system built on Pandoc. Supports code execution, citations, and cross-references.

#### Installation

```bash
# macOS
brew install quarto

# Verify
quarto check
```

#### Project Structure

```
my-book/
├── _quarto.yml        # Configuration
├── index.qmd          # Landing page
├── intro.qmd
├── chapter1.qmd
├── chapter2.qmd
├── references.bib     # Bibliography
└── _book/             # Output directory
    ├── index.html
    ├── book.pdf
    └── book.epub
```

#### Configuration (_quarto.yml)

```yaml
project:
  type: book

book:
  title: "Bitcoin Development Course"
  author: "1Sat University"
  date: "2026-01-13"
  chapters:
    - index.qmd
    - intro.qmd
    - part1/chapter1.qmd
    - part1/chapter2.qmd
    - summary.qmd
  
  page-footer:
    left: "© 2026 1Sat University"
    right: "License: CC BY-SA 4.0"

format:
  html:
    theme: cosmo
    code-fold: false
    code-tools: true
    
  pdf:
    documentclass: scrreprt
    keep-tex: true
    
  epub:
    cover-image: cover.png
    toc: true
    toc-depth: 3
```

#### Build Commands

```bash
# Render all formats
quarto render

# Preview with live reload
quarto preview

# Render specific format
quarto render --to epub
quarto render --to pdf
quarto render --to html
```

#### Key Features

- **Code Execution**: Run Python, R, Julia, Observable JS code inline
- **Cross-References**: Link between chapters, figures, tables, equations
- **Citations**: BibTeX/CSL bibliography support
- **Callouts**: Note, warning, important, tip, caution boxes
- **Diagrams**: Mermaid, Graphviz integration
- **Math**: LaTeX math rendering
- **Multiple Outputs**: HTML, PDF, EPUB, DOCX, RevealJS slides
- **Syntax Highlighting**: Extensive language support via Pandoc

#### Example .qmd File

```markdown
---
title: "Bitcoin Transactions"
---

## Overview

Bitcoin transactions follow specific patterns [@nakamoto2008bitcoin].

```javascript
// Example transaction signing
const tx = new Transaction()
  .from(utxo)
  .to(address, satoshis)
  .sign(privateKey);
```

See @fig-transaction-flow for details.

![Transaction Flow](images/tx-flow.png){#fig-transaction-flow}

::: {.callout-note}
Always validate inputs before signing.
:::
```

**Strengths**:
- Professional output quality
- Excellent for academic/technical books
- Unified workflow for multiple formats
- Rich ecosystem (extensions, templates)
- Active development and community

**Weaknesses**:
- Heavier than mdBook/Pandoc
- Overkill for simple documentation
- Learning curve for advanced features

---

### 4. HonKit (GitBook Fork)

**Best For**: Legacy GitBook users, plugin ecosystem, familiar workflow

[HonKit](https://github.com/honkit/honkit) is a community fork of GitBook (Legacy). Maintains compatibility with GitBook plugins.

#### Installation

```bash
# Local installation (recommended)
npm init --yes
npm install honkit --save-dev
```

#### Project Structure

```
my-book/
├── book.json          # Configuration
├── README.md          # Introduction
├── SUMMARY.md         # Table of contents
├── chapter1.md
├── chapter2.md
└── _book/             # Output directory
```

#### Configuration (book.json)

```json
{
  "title": "Bitcoin Development Course",
  "author": "1Sat University",
  "description": "Learn BSV development",
  "language": "en",
  "plugins": [
    "theme-comscore",
    "github",
    "prism",
    "-highlight"
  ],
  "pluginsConfig": {
    "github": {
      "url": "https://github.com/yourusername/repo"
    }
  }
}
```

#### Build Commands

```bash
# Initialize
npx honkit init

# Serve with live reload
npx honkit serve

# Build static website
npx honkit build

# Generate PDF
npx honkit pdf ./ book.pdf

# Generate EPUB
npx honkit epub ./ book.epub

# Generate MOBI (Kindle)
npx honkit mobi ./ book.mobi
```

#### Features

- **Formats**: Website, PDF, EPUB, MOBI
- **Syntax Highlighting**: Updated highlight.js
- **Plugin Ecosystem**: Gigantic third-party ecosystem from GitBook
- **Glossary**: Built-in lexicon support
- **Variables**: Template variable support
- **Content References**: Reusable content blocks
- **Multi-Language**: Language-specific directories
- **Docker**: Pre-built containers with all dependencies

#### Plugin Compatibility

- `gitbook-plugin-*` packages (legacy GitBook)
- `honkit-plugin-*` packages
- `@scope/honkit-plugin-*` (scoped modules)

**Strengths**:
- Massive plugin ecosystem
- Familiar GitBook workflow
- Good EPUB/PDF/MOBI support
- Active maintenance

**Weaknesses**:
- Node.js ecosystem overhead
- Some plugins may be outdated
- Less modern than Quarto/mdBook

---

### 5. Calibre (ebook-convert CLI)

**Best For**: Post-processing, format conversion, ebook management

Primarily an ebook management application. The `ebook-convert` CLI handles Markdown to EPUB conversion.

#### Installation

```bash
# macOS
brew install --cask calibre
```

#### Usage

```bash
# Basic conversion
ebook-convert input.md output.epub \
  --title "My Book" \
  --authors "Author Name"

# With TOC generation
ebook-convert input.md output.epub \
  --level1-toc "//h:h1" \
  --level2-toc "//h:h2" \
  --level3-toc "//h:h3" \
  --title "Bitcoin Development Course" \
  --authors "1Sat University"

# Markdown extensions
ebook-convert input.md output.epub \
  --markdown-extensions="footnotes,tables,toc,fenced_code,codehilite"
```

#### Supported Markdown Extensions

- `footnotes`, `tables`, `toc` (enabled by default)
- `abbr`, `admonition`, `attr_list`
- `codehilite`, `def_list`, `extra`
- `fenced_code`, `legacy_attrs`, `legacy_em`
- `meta`, `nl2br`, `sane_lists`
- `smarty`, `wikilinks`

#### macOS CLI Location

```bash
/Applications/calibre.app/Contents/MacOS/ebook-convert
```

**Strengths**:
- Extensive format support
- Powerful metadata handling
- Good for batch conversions
- Integration with Calibre library management

**Weaknesses**:
- CLI is secondary to GUI
- Markdown support weaker than Pandoc
- Better as post-processing tool than primary converter

---

### 6. Sphinx (Python Documentation Generator)

**Best For**: Python projects, API documentation, technical manuals

Python's standard documentation tool. Supports Markdown via MyST-Parser.

#### Installation

```bash
pip install sphinx myst-parser
```

#### Configuration

```python
# conf.py
extensions = ['myst_parser']
source_suffix = {
    '.rst': 'restructuredtext',
    '.md': 'markdown',
}
```

#### Build EPUB

```bash
sphinx-build -b epub source/ build/
```

**Strengths**:
- Industry standard for Python projects
- Excellent API documentation features
- Strong cross-referencing
- Extensions for code execution

**Weaknesses**:
- Primarily for software documentation
- Complex setup for simple books
- Python ecosystem dependency

---

## Tool Comparison Matrix

| Feature | Pandoc | mdBook + epub | Quarto | HonKit | Calibre | Sphinx |
|---------|--------|---------------|--------|--------|---------|--------|
| **Ease of Use** | ⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐ |
| **EPUB Quality** | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ |
| **Syntax Highlighting** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐ |
| **TOC Generation** | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ |
| **Multi-Format** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ |
| **Web Output** | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ❌ | ⭐⭐⭐⭐⭐ |
| **Customization** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ |
| **Build Speed** | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐ |
| **Dependencies** | Minimal | Rust | Medium | Node.js | Python | Python |
| **Maturity** | Very Stable | Experimental | Stable | Stable | Very Stable | Very Stable |
| **Best Use Case** | Single files, max flexibility | Multi-chapter books, web focus | Academic/scientific | GitBook migration | Post-processing | API docs |

---

## Publishing Pipeline Recommendations

### Option 1: Pandoc-Based Pipeline (Maximum Control)

**Best For**: Custom styling, existing Markdown content, single-file books

```bash
#!/bin/bash
# build-ebook.sh

TITLE="Bitcoin Development Course"
AUTHOR="1Sat University"
DATE=$(date +"%Y-%m-%d")

# Combine chapters
cat metadata.yaml \
    intro.md \
    chapter-*.md \
    appendix.md > book.md

# Generate EPUB with custom styling
pandoc book.md -o book.epub \
  --toc \
  --toc-depth=3 \
  --metadata title="$TITLE" \
  --metadata author="$AUTHOR" \
  --metadata date="$DATE" \
  --highlight-style=pygments \
  --css=styles.css \
  --epub-cover-image=cover.png \
  --epub-metadata=metadata.xml

# Generate PDF via LaTeX
pandoc book.md -o book.pdf \
  --toc \
  --highlight-style=pygments \
  --pdf-engine=xelatex \
  --variable mainfont="DejaVu Serif" \
  --variable monofont="DejaVu Sans Mono"

# Generate HTML
pandoc book.md -o book.html \
  --toc \
  --standalone \
  --highlight-style=pygments \
  --css=web-styles.css

# Validate EPUB
epubcheck book.epub
```

**Pros**:
- Complete control over output
- Minimal dependencies
- Well-documented

**Cons**:
- Manual chapter concatenation
- CSS workarounds for EPUB
- Bash scripting required

---

### Option 2: mdBook + mdbook-epub Pipeline (Modern Web + EPUB)

**Best For**: Documentation-style books, web-first approach, clean structure

```bash
# Initialize project
mdbook init course
cd course

# Structure
# src/
#   SUMMARY.md
#   intro.md
#   chapter1.md
#   ...

# book.toml configuration
cat > book.toml << 'TOML'
[book]
title = "Bitcoin Development Course"
authors = ["1Sat University"]
language = "en"

[output.html]
default-theme = "rust"
git-repository-url = "https://github.com/1sat/course"
additional-css = ["custom.css"]

[output.epub]
use-default-css = false
additional-css = ["epub.css"]
cover-image = "cover.png"
curly-quotes = true
TOML

# Build all formats
mdbook build

# Serve for development
mdbook serve --open
```

**Pros**:
- Beautiful web output
- Clean project structure
- Fast builds
- Live reload

**Cons**:
- EPUB backend experimental
- Requires Rust toolchain
- Less control than Pandoc

---

### Option 3: Quarto Pipeline (Academic/Professional)

**Best For**: Academic content, code execution, professional publishing

```yaml
# _quarto.yml
project:
  type: book

book:
  title: "Bitcoin Development Course"
  author: "1Sat University"
  date: "2026-01-13"
  chapters:
    - index.qmd
    - intro.qmd
    - fundamentals.qmd
    - advanced.qmd
    - references.qmd

format:
  html:
    theme: 
      light: flatly
      dark: darkly
    code-copy: true
    code-fold: false
    
  pdf:
    documentclass: scrbook
    toc: true
    
  epub:
    cover-image: cover.png
    toc: true
```

```bash
# Render all formats
quarto render

# Preview
quarto preview

# Publish to GitHub Pages
quarto publish gh-pages
```

**Pros**:
- Professional output
- Multi-format excellence
- Rich features (citations, cross-refs)
- Active development

**Cons**:
- Larger dependency footprint
- Overkill for simple books

---

### Option 4: HonKit Pipeline (GitBook-Style)

**Best For**: GitBook users, plugin ecosystem, traditional workflow

```bash
# Initialize
npm init -y
npm install honkit --save-dev

npx honkit init

# Structure
# README.md
# SUMMARY.md
# chapter1.md
# ...

# Build all formats
npx honkit build    # HTML
npx honkit pdf      # PDF
npx honkit epub     # EPUB
```

**Pros**:
- Plugin ecosystem
- Good EPUB output
- Familiar workflow

**Cons**:
- Node.js dependencies
- Heavier than alternatives

---

### Recommended Pipeline for 1Sat University

For Markdown curricula with multiple output formats and syntax highlighting:

- **Primary**: Quarto (publishing)
- **Secondary**: mdBook (web documentation)
- **Fallback**: Pandoc (maximum control)

#### Hybrid Workflow

```bash
# Directory structure
1sat-university/
├── _quarto.yml               # Quarto config
├── book.toml                 # mdBook config
├── content/
│   ├── 01-intro.md
│   ├── 02-bitcoin-basics.md
│   ├── 03-transactions.md
│   └── ...
├── src/ -> content/          # Symlink for mdBook
├── scripts/
│   ├── build-web.sh          # mdBook HTML
│   ├── build-ebook.sh        # Quarto EPUB/PDF
│   └── validate.sh           # EPUBCheck
└── _book/                    # Output directory
    ├── html/                 # Web version (mdBook)
    ├── epub/                 # EPUB (Quarto)
    └── pdf/                  # PDF (Quarto)
```

---

## Automation with GitHub Actions

### Workflow: Multi-Format Publishing

```yaml
# .github/workflows/publish.yml
name: Build Ebooks

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v4
      
      # Install Quarto
      - name: Set up Quarto
        uses: quarto-dev/quarto-actions/setup@v2
        
      # Install mdBook
      - name: Install mdBook
        run: |
          cargo install mdbook
          cargo install mdbook-epub
          
      # Install Pandoc
      - name: Install Pandoc
        run: sudo apt-get install -y pandoc texlive-xetex
        
      # Build web version (mdBook)
      - name: Build web documentation
        run: mdbook build
        
      # Build ebooks (Quarto)
      - name: Build EPUB and PDF
        run: quarto render --to epub,pdf
        
      # Validate EPUB
      - name: Validate EPUB
        run: |
          npm install -g epubcheck
          epubcheck _book/book.epub
          
      # Upload artifacts
      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: ebooks
          path: |
            _book/**/*.epub
            _book/**/*.pdf
            
      # Deploy to GitHub Pages
      - name: Deploy to GitHub Pages
        if: github.ref == 'refs/heads/main'
        uses: peaceiris/actions-gh-pages@v4
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: _book/html
```

### Docker-Based Pipeline

```dockerfile
# Dockerfile
FROM pandoc/extra:latest

RUN apk add --no-cache \
    nodejs \
    npm \
    cargo \
    rust

RUN npm install -g honkit epubcheck
RUN cargo install mdbook mdbook-epub

WORKDIR /workspace
COPY . .

CMD ["bash", "scripts/build-all.sh"]
```

```bash
# scripts/build-all.sh
#!/bin/bash
set -e

echo "Building web version..."
mdbook build

echo "Building EPUB with Quarto..."
quarto render --to epub

echo "Building PDF with Pandoc..."
pandoc content/*.md -o book.pdf \
  --toc \
  --pdf-engine=xelatex

echo "Validating EPUB..."
epubcheck _book/book.epub

echo "Build complete!"
```

**GitHub Actions Reference**:
- [Automated Multi-Format Publishing](https://selfscrum.medium.com/automated-multi-format-publishing-with-github-cbdaec9912bf)
- Docker containers enable parallel format generation
- Typical build time: ~100 seconds for HTML, DOCX, PDF, EPUB, MOBI

---

## Quality Assurance

### EPUB Validation with EPUBCheck

[EPUBCheck](https://www.w3.org/publishing/epubcheck/) is the industry-standard validator maintained by W3C and DAISY Consortium.

#### Installation

```bash
# Via npm
npm install -g epubcheck

# Or download JAR
wget https://github.com/w3c/epubcheck/releases/download/v5.3.0/epubcheck-5.3.0.zip
unzip epubcheck-5.3.0.zip
```

#### Usage

```bash
# Basic validation
epubcheck book.epub

# Detailed output
epubcheck book.epub --mode exp

# Save report
epubcheck book.epub --out report.xml
```

#### Web Validators

- [Draft2Digital EPUB Validator](https://draft2digital.com/book/epubcheck/upload)
- [IDPF Validator](http://validator.idpf.org/) (uses EPUBCheck)
- [Epub Conversion Validator](https://www.epubconversion.com/epub-validator/)

**Note**: Many retailers require EPUBCheck validation before accepting submissions.

---

### Testing Checklist

- [ ] EPUB passes EPUBCheck validation
- [ ] TOC displays correctly
- [ ] Syntax highlighting works in code blocks
- [ ] Images load properly
- [ ] Metadata is correct (title, author, date)
- [ ] Cover image displays
- [ ] Internal links work
- [ ] Tested on multiple readers (Calibre, Apple Books, Kindle)

### Recommended EPUB Readers for Testing

- **Calibre**: Cross-platform, developer-friendly
- **Foliate**: Linux, high quality rendering
- **Apple Books**: macOS/iOS, production testing
- **Thorium Reader**: Windows/macOS/Linux, accessibility-focused

---

## Best Practices Summary

### Content Organization

1. **Use consistent heading hierarchy** (H1 for chapters, H2 for sections)
2. **Place TOC after introduction** but before main content
3. **Keep chapters in separate files** for maintainability
4. **Use relative paths for images** (e.g., `images/diagram.png`)
5. **Include metadata in YAML frontmatter**

### Styling

1. **Use CSS for formatting**, not inline styles
2. **Test on multiple e-readers** before publishing
3. **Keep designs simple** for better compatibility
4. **Use web-safe fonts** or embed custom fonts
5. **Ensure sufficient contrast** for accessibility

### Code Blocks

1. **Always specify language** for syntax highlighting:
   ```javascript
   const example = "code";
   ```
2. **Keep code blocks short** (split long examples)
3. **Test highlighting** across HTML/PDF/EPUB
4. **Use fenced code blocks** (```) not indentation

### Metadata

```yaml
---
title: "Bitcoin Development Course"
author: "1Sat University"
date: "2026-01-13"
lang: en-US
rights: "CC BY-SA 4.0"
keywords: ["bitcoin", "bsv", "development"]
---
```

### Build Process

1. **Automate builds** with scripts or CI/CD
2. **Validate outputs** with EPUBCheck
3. **Version your builds** (git tags)
4. **Test on real devices**, not just desktop apps
5. **Keep source and output separate**

---

## Sources

### Tool Documentation

- [pdf-craft GitHub Repository](https://github.com/oomol-lab/pdf-craft)
- [Pandoc User's Guide](https://pandoc.org/MANUAL.html)
- [Pandoc EPUB Creation Guide](https://pandoc.org/epub.html)
- [Pandoc Demos](https://pandoc.org/demos.html)
- [Customizing Pandoc for Beautiful PDFs and EPUBs](https://learnbyexample.github.io/customizing-pandoc/)
- [mdBook Documentation](https://rust-lang.github.io/mdBook/)
- [mdBook GitHub Repository](https://github.com/rust-lang/mdBook)
- [mdbook-epub GitHub Repository](https://github.com/Michael-F-Bryan/mdbook-epub)
- [mdbook-epub Rust Documentation](https://docs.rs/mdbook-epub/latest/mdbook_epub/)
- [Quarto Official Site](https://quarto.org/)
- [Quarto Books Documentation](https://quarto.org/docs/books/)
- [HonKit GitHub Repository](https://github.com/honkit/honkit)
- [HonKit Documentation](https://honkit.netlify.app/)
- [Calibre ebook-convert Documentation](https://manual.calibre-ebook.com/generated/en/ebook-convert.html)
- [Sphinx Documentation](https://www.sphinx-doc.org/en/master/)
- [Sphinx Markdown Support](https://www.sphinx-doc.org/en/master/usage/markdown.html)
- [Asciidoctor EPUB3 Documentation](https://docs.asciidoctor.org/epub3-converter/latest/)
- [Asciidoctor EPUB3 GitHub](https://github.com/asciidoctor/asciidoctor-epub3)

### Tutorials and Guides

- [Export Rust Markdown Documents in EPUB and PDF](https://medium.com/@808engineering/export-rust-markdown-documents-inepub-and-pdf-in-five-minutes-3a224d517ad5)
- [Pandoc from Markdown to EPUB](https://github.com/SixArm/pandoc-from-markdown-to-epub)
- [How to Create a Book with Pandoc and Markdown](https://medium.com/@sydasif78/book-creation-with-pandoc-and-markdown-893c7d72cb35)
- [mdepub: Use Pandoc and Calibre to Compile Markdown to EPUB](https://github.com/bkidwell/mdepub)
- [md2ebook: Markdown to Ebook Converter](https://github.com/brunobord/md2ebook)
- [Converting Markdown to EPUB or MOBI](https://themythicalengineer.com/converting-markdown-to-epub-mobi.html)
- [What I've Learned Making an EPUB Ebook with Quarto](https://brodrigues.co/posts/2023-03-03-quarto_books.html)
- [Writing a Book with Quarto](https://blog.stephenturner.us/p/quarto-books)
- [Markdown Formatting for Ebooks](https://medium.com/@blittler/markdown-formatting-for-ebooks-including-kindle-kobo-and-nook-ee15a5992bc)
- [Self-Publishing via Markdown](https://gist.github.com/caseywatts/3d8150fe04e0d8462cfc4d51b9856d39)

### Automation and Workflows

- [Automated Multi-Format Publishing with GitHub](https://selfscrum.medium.com/automated-multi-format-publishing-with-github-cbdaec9912bf)
- [Automating DEV.to Publishing with GitHub Actions](https://dev.to/jankoweb/automating-devto-publishing-with-github-actions-3dj0)
- [Generate & Update Markdown Content Action](https://github.com/marketplace/actions/generate-update-markdown-content)
- [Markdown Autodocs Action](https://github.com/marketplace/actions/markdown-autodocs)

### Templates and Themes

- [Eisvogel Pandoc LaTeX Template](https://github.com/Wandmalfarbe/pandoc-latex-template)
- [Eisvogel on pandoc-templates.org](https://pandoc-templates.org/template/eisvogel/)
- [pandoc-latex Docker Image](https://github.com/rstropek/pandoc-latex)

### Validation and Quality

- [EPUBCheck Official Site](https://www.w3.org/publishing/epubcheck/)
- [EPUBCheck GitHub Repository](https://github.com/w3c/epubcheck)
- [DAISY Consortium EPUBCheck](https://daisy.org/activities/projects/epubcheck/)
- [Draft2Digital EPUB Validator](https://draft2digital.com/book/epubcheck/upload)
- [EPUBCheck Apps and Tools](https://www.w3.org/publishing/epubcheck/docs/apps-and-tools/)

### Comparison and Best Practices

- [Text in, Docs Out: Popular Markdown Documentation Tools Compared](https://www.infoworld.com/article/3526306/text-in-docs-out-popular-markdown-documentation-tools-compared.html)
- [10 Best GitBook Alternatives in 2026](https://bullet.so/blog/top-gitbook-alternatives/)
- [Markdown Best Practices Guide](https://www.tomarkdown.org/guides/markdown-best-practice)
- [Markdown Best Practices for Documentation](https://www.markdowntoolbox.com/blog/markdown-best-practices-for-documentation/)
- [Scientific Writing with Markdown](https://jaantollander.com/post/scientific-writing-with-markdown/)
- [Open Source Tools to Prepare Your Ebooks for Publication](https://opensource.com/life/14/9/open-source-tools-prepare-your-ebooks-publication)

### GitHub Issues and Discussions

- [No Syntax Highlighting for Converting Markdown to EPUB](https://github.com/jgm/pandoc/issues/2172)
- [HTML to EPUB Conversion: Pandoc Removes Syntax Highlighting](https://github.com/jgm/pandoc/issues/5535)
- [mdBook: Exporting to PDF and ePub](https://github.com/rust-lang/mdBook/issues/815)
- [HonKit Markdown Syntax Differences with GitBook](https://github.com/honkit/honkit/issues/77)

---

## Conclusion

1. **Quarto** for EPUB and PDF output
2. **mdBook** for web documentation
3. **Pandoc** for custom conversions
4. **GitHub Actions** for CI/CD
5. **EPUBCheck** for validation

---

**Document Version**: 1.0  
**Last Updated**: 2026-01-13  
**Author**: Research Specialist Agent  
**License**: CC BY-SA 4.0
