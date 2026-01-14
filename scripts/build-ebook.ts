#!/usr/bin/env bun

/**
 * 1Sat University Ebook Builder
 *
 * Builds professional EPUB and PDF ebooks from markdown course content
 * using Pandoc for conversion.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { $ } from 'bun';
import { existsSync } from 'node:fs';

interface Chapter {
  number: number;
  title: string;
  source: string;
  exercises?: boolean;
  summary?: boolean;
}

interface Part {
  number: number;
  title: string;
  chapters: Chapter[];
}

interface FrontmatterItem {
  type: string;
  title?: string;
  source?: string;
  auto?: boolean;
}

interface BackmatterItem {
  type: string;
  id?: string;
  title?: string;
  source?: string;
  auto?: boolean;
  sort?: boolean;
}

interface VolumeMetadata {
  id: string;
  title: string;
  version: string;
}

interface Manifest {
  volume: VolumeMetadata;
  frontmatter?: FrontmatterItem[];
  parts: Part[];
  backmatter?: BackmatterItem[];
  metadata?: {
    source: string;
  };
}

const PROJECT_ROOT = resolve(import.meta.dir, '..');
const OUTPUT_DIR = join(PROJECT_ROOT, 'dist/ebooks');
const TEMP_DIR = join(PROJECT_ROOT, 'dist/temp');

function log(message: string) {
  console.log(`\x1b[32m[BUILD]\x1b[0m ${message}`);
}

function warn(message: string) {
  console.log(`\x1b[33m[WARN]\x1b[0m ${message}`);
}

function error(message: string) {
  console.error(`\x1b[31m[ERROR]\x1b[0m ${message}`);
}

async function loadManifest(manifestPath: string): Promise<Manifest> {
  const content = await readFile(manifestPath, 'utf-8');
  return JSON.parse(content);
}

async function assembleContent(manifest: Manifest, manifestDir: string): Promise<string> {
  const sections: string[] = [];

  // Add frontmatter
  if (manifest.frontmatter) {
    for (const item of manifest.frontmatter) {
      if (item.type === 'toc' && item.auto) {
        continue; // Pandoc generates TOC
      }

      if (item.source) {
        const sourcePath = resolve(manifestDir, item.source);
        if (!existsSync(sourcePath)) {
          warn(`Frontmatter source not found: ${sourcePath}`);
          continue;
        }
        const content = await readFile(sourcePath, 'utf-8');
        sections.push(content);
        sections.push('\n\n\\newpage\n\n');
      }
    }
  }

  // Add parts and chapters
  for (const part of manifest.parts) {
    sections.push(`# Part ${part.number}: ${part.title}\n\n`);
    sections.push('\\newpage\n\n');

    for (const chapter of part.chapters) {
      const sourcePath = resolve(manifestDir, chapter.source);

      if (!existsSync(sourcePath)) {
        warn(`Chapter source not found: ${sourcePath}`);
        continue;
      }

      let content = await readFile(sourcePath, 'utf-8');

      // Remove YAML frontmatter if present
      content = content.replace(/^---[\s\S]*?---\n/, '');

      // Add chapter heading
      sections.push(`## Chapter ${chapter.number}: ${chapter.title}\n\n`);
      sections.push(content);
      sections.push('\n\n\\newpage\n\n');
    }
  }

  // Add backmatter
  if (manifest.backmatter) {
    for (const item of manifest.backmatter) {
      if (item.type === 'index' && item.auto) {
        continue; // Pandoc can generate index
      }

      if (item.source) {
        const sourcePath = resolve(manifestDir, item.source);
        if (!existsSync(sourcePath)) {
          warn(`Backmatter source not found: ${sourcePath}`);
          continue;
        }
        const content = await readFile(sourcePath, 'utf-8');

        if (item.type === 'appendix') {
          sections.push(`# Appendix ${item.id}: ${item.title}\n\n`);
        } else {
          sections.push(`# ${item.title}\n\n`);
        }

        sections.push(content);
        sections.push('\n\n\\newpage\n\n');
      }
    }
  }

  return sections.join('');
}

async function buildEPUB(volumeId: string, combinedMd: string, metadataPath: string, coverPath?: string) {
  log(`Building EPUB for ${volumeId}...`);

  const outputPath = join(OUTPUT_DIR, `${volumeId}.epub`);
  const tempMdPath = join(TEMP_DIR, `${volumeId}.md`);

  // Write combined markdown to temp file
  await writeFile(tempMdPath, combinedMd, 'utf-8');

  const args = [
    tempMdPath,
    '--from=markdown+smart',
    '--to=epub3',
    '--toc',
    '--toc-depth=3',
    '--epub-chapter-level=2',
    '--highlight-style=pygments',
    `--output=${outputPath}`,
  ];

  // Add metadata if exists
  if (existsSync(metadataPath)) {
    args.push(`--metadata-file=${metadataPath}`);
  }

  // Add cover if exists
  if (coverPath && existsSync(coverPath)) {
    args.push(`--epub-cover-image=${coverPath}`);
  }

  try {
    await $`pandoc ${args}`;
    log(`✓ EPUB created: ${outputPath}`);
  } catch (e) {
    error(`Failed to build EPUB: ${e}`);
    throw e;
  }
}

async function buildPDF(volumeId: string, combinedMd: string, metadataPath: string) {
  log(`Building PDF for ${volumeId}...`);

  const outputPath = join(OUTPUT_DIR, `${volumeId}.pdf`);
  const tempMdPath = join(TEMP_DIR, `${volumeId}.md`);

  // Write combined markdown to temp file
  await writeFile(tempMdPath, combinedMd, 'utf-8');

  const args = [
    tempMdPath,
    '--from=markdown+smart',
    '--to=pdf',
    '--pdf-engine=xelatex',
    '--toc',
    '--toc-depth=3',
    '--number-sections',
    '--highlight-style=pygments',
    '--variable=geometry:margin=1in',
    '--variable=fontsize:11pt',
    '--variable=documentclass:book',
    '--variable=colorlinks:true',
    `--output=${outputPath}`,
  ];

  // Add metadata if exists
  if (existsSync(metadataPath)) {
    args.push(`--metadata-file=${metadataPath}`);
  }

  try {
    await $`pandoc ${args}`;
    log(`✓ PDF created: ${outputPath}`);
  } catch (e) {
    error(`Failed to build PDF: ${e}`);
    throw e;
  }
}

async function buildVolume(manifestPath: string, formats: string[] = ['epub', 'pdf']) {
  const manifestDir = dirname(manifestPath);
  const manifest = await loadManifest(manifestPath);

  log(`Building ${manifest.volume.title} (${manifest.volume.id})`);

  // Create temp directory
  await mkdir(TEMP_DIR, { recursive: true });
  await mkdir(OUTPUT_DIR, { recursive: true });

  // Assemble content
  log('Assembling content...');
  const combinedContent = await assembleContent(manifest, manifestDir);
  log(`✓ Assembled ${manifest.parts.length} parts`);

  // Determine metadata path
  const metadataPath = manifest.metadata?.source
    ? resolve(manifestDir, manifest.metadata.source)
    : join(manifestDir, 'metadata.yml');

  // Determine cover path
  const coverPath = join(manifestDir, 'cover.png');

  // Build formats
  for (const format of formats) {
    switch (format.toLowerCase()) {
      case 'epub':
        await buildEPUB(manifest.volume.id, combinedContent, metadataPath, coverPath);
        break;
      case 'pdf':
        await buildPDF(manifest.volume.id, combinedContent, metadataPath);
        break;
      default:
        warn(`Unknown format: ${format}`);
    }
  }

  log(`✓ Build complete for ${manifest.volume.title}`);
}

// CLI
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log(`
1Sat University Ebook Builder

Usage:
  bun run scripts/build-ebook.ts <manifest-path> [formats...]

Arguments:
  manifest-path   Path to manifest JSON file
  formats         Space-separated list of formats: epub, pdf (default: both)

Examples:
  bun run scripts/build-ebook.ts ebooks/manifests/volume-1.json
  bun run scripts/build-ebook.ts ebooks/manifests/volume-1.json epub
  bun run scripts/build-ebook.ts ebooks/manifests/volume-1.json epub pdf

Requirements:
  - pandoc must be installed (brew install pandoc)
  - For PDF: xelatex (brew install --cask mactex)
  `);
  process.exit(1);
}

const manifestPath = resolve(PROJECT_ROOT, args[0]);
const formats = args.length > 1 ? args.slice(1) : ['epub', 'pdf'];

if (!existsSync(manifestPath)) {
  error(`Manifest not found: ${manifestPath}`);
  process.exit(1);
}

try {
  await buildVolume(manifestPath, formats);
  log('All done!');
} catch (e) {
  error(`Build failed: ${e}`);
  process.exit(1);
}
