#!/usr/bin/env bun

/**
 * Resource Extraction Script for 1Sat University
 * 
 * This script systematically extracts educational content from
 * the various BSV repositories to build course materials.
 */

import { readdir, readFile, writeFile, mkdir, copyFile } from 'fs/promises';
import { join, relative, dirname } from 'path';
import { existsSync } from 'fs';

const SOURCE_ROOT = '/Users/satchmo/code';
const OUTPUT_ROOT = '/Users/satchmo/code/1sat-university/resources/internal';

// Repositories to extract from
const REPOSITORIES = [
  // Core libraries
  { name: 'ts-sdk', category: 'sdks', languages: ['typescript'] },
  { name: 'go-sdk', category: 'sdks', languages: ['go'] },
  { name: 'bitcoin-auth', category: 'auth', languages: ['typescript'] },
  { name: 'bitcoin-backup', category: 'auth', languages: ['typescript'] },
  
  // Protocol implementations
  { name: 'bmap', category: 'protocols', languages: ['typescript'] },
  { name: 'go-bmap', category: 'protocols', languages: ['go'] },
  { name: 'bap', category: 'protocols', languages: ['typescript'] },
  { name: 'go-bap', category: 'protocols', languages: ['go'] },
  { name: 'js-1sat-ord', category: 'ordinals', languages: ['typescript'] },
  { name: 'go-1sat-ord', category: 'ordinals', languages: ['go'] },
  
  // Services
  { name: 'go-junglebus', category: 'services', languages: ['go'] },
  { name: 'bsv-mcp', category: 'services', languages: ['typescript'] },
  { name: '1sat-api', category: 'services', languages: ['typescript'] },
  
  // Applications
  { name: 'bitcoin-auth-pwa', category: 'applications', languages: ['typescript'] },
  { name: '1sat-discord-bot', category: 'applications', languages: ['typescript'] },
  { name: 'droplit', category: 'applications', languages: ['typescript'] },
  { name: 'agent-master', category: 'applications', languages: ['go', 'typescript'] },
];

// File patterns to extract
const EXTRACT_PATTERNS = [
  'README.md',
  'CONTRIBUTING.md',
  'API.md',
  'CHANGELOG.md',
  'docs/**/*.md',
  'examples/**/*',
  'example/**/*',
  'test/**/*.test.*',
  'tests/**/*.test.*',
  '**/*.example.*',
  '**/types.ts',
  '**/types.d.ts',
  '**/interface.ts',
  '**/interfaces.ts',
];

// Files to ignore
const IGNORE_PATTERNS = [
  'node_modules',
  'dist',
  'build',
  '.git',
  'coverage',
  '.next',
  'vendor',
];

interface ExtractedResource {
  repo: string;
  category: string;
  filepath: string;
  content: string;
  language: string;
  type: 'documentation' | 'example' | 'test' | 'type-definition';
}

async function shouldExtract(filepath: string): Promise<boolean> {
  // Check if path contains any ignore patterns
  for (const pattern of IGNORE_PATTERNS) {
    if (filepath.includes(pattern)) {
      return false;
    }
  }
  
  // Check if path matches any extract patterns
  const filename = filepath.split('/').pop() || '';
  
  // Direct filename matches
  if (EXTRACT_PATTERNS.includes(filename)) {
    return true;
  }
  
  // Pattern matches
  for (const pattern of EXTRACT_PATTERNS) {
    if (pattern.includes('**')) {
      const regex = pattern
        .replace(/\*\*/g, '.*')
        .replace(/\*/g, '[^/]*')
        .replace(/\./g, '\\.');
      if (new RegExp(regex).test(filepath)) {
        return true;
      }
    }
  }
  
  return false;
}

function determineResourceType(filepath: string): ExtractedResource['type'] {
  if (filepath.includes('example')) return 'example';
  if (filepath.includes('test')) return 'test';
  if (filepath.includes('types') || filepath.includes('interface')) return 'type-definition';
  if (filepath.endsWith('.md')) return 'documentation';
  return 'example';
}

async function extractFromRepo(repo: typeof REPOSITORIES[0]): Promise<ExtractedResource[]> {
  const resources: ExtractedResource[] = [];
  const repoPath = join(SOURCE_ROOT, repo.name);
  
  if (!existsSync(repoPath)) {
    console.warn(`⚠️  Repository not found: ${repo.name}`);
    return resources;
  }
  
  console.log(`📂 Extracting from ${repo.name}...`);
  
  async function walkDir(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      const relativePath = relative(repoPath, fullPath);
      
      if (entry.isDirectory() && !IGNORE_PATTERNS.includes(entry.name)) {
        await walkDir(fullPath);
      } else if (entry.isFile() && await shouldExtract(relativePath)) {
        try {
          const content = await readFile(fullPath, 'utf-8');
          const language = repo.languages[0]; // Primary language
          
          resources.push({
            repo: repo.name,
            category: repo.category,
            filepath: relativePath,
            content,
            language,
            type: determineResourceType(relativePath),
          });
          
          console.log(`  ✓ ${relativePath}`);
        } catch (error) {
          console.error(`  ✗ Error reading ${relativePath}:`, error);
        }
      }
    }
  }
  
  await walkDir(repoPath);
  return resources;
}

async function saveResource(resource: ExtractedResource): Promise<void> {
  const outputDir = join(
    OUTPUT_ROOT,
    resource.category,
    resource.repo,
    dirname(resource.filepath)
  );
  
  await mkdir(outputDir, { recursive: true });
  
  const outputPath = join(
    OUTPUT_ROOT,
    resource.category,
    resource.repo,
    resource.filepath
  );
  
  await writeFile(outputPath, resource.content);
}

async function generateIndex(resources: ExtractedResource[]): Promise<void> {
  const index: Record<string, any> = {
    totalResources: resources.length,
    byCategory: {},
    byType: {},
    byLanguage: {},
    repositories: [],
  };
  
  // Group resources
  for (const resource of resources) {
    // By category
    if (!index.byCategory[resource.category]) {
      index.byCategory[resource.category] = [];
    }
    index.byCategory[resource.category].push({
      repo: resource.repo,
      file: resource.filepath,
      type: resource.type,
    });
    
    // By type
    if (!index.byType[resource.type]) {
      index.byType[resource.type] = [];
    }
    index.byType[resource.type].push({
      repo: resource.repo,
      file: resource.filepath,
    });
    
    // By language
    if (!index.byLanguage[resource.language]) {
      index.byLanguage[resource.language] = [];
    }
    index.byLanguage[resource.language].push({
      repo: resource.repo,
      file: resource.filepath,
    });
  }
  
  // Repository list
  index.repositories = [...new Set(resources.map(r => r.repo))];
  
  // Save index
  await writeFile(
    join(OUTPUT_ROOT, 'index.json'),
    JSON.stringify(index, null, 2)
  );
  
  // Generate markdown index
  let markdown = '# Extracted Resources Index\n\n';
  markdown += `Total resources extracted: ${index.totalResources}\n\n`;
  
  markdown += '## By Category\n\n';
  for (const [category, items] of Object.entries(index.byCategory)) {
    markdown += `### ${category} (${(items as any[]).length} resources)\n`;
    const repos = [...new Set((items as any[]).map(i => i.repo))];
    for (const repo of repos) {
      markdown += `- **${repo}**\n`;
      const repoItems = (items as any[]).filter(i => i.repo === repo);
      for (const item of repoItems.slice(0, 5)) {
        markdown += `  - ${item.file} (${item.type})\n`;
      }
      if (repoItems.length > 5) {
        markdown += `  - ... and ${repoItems.length - 5} more\n`;
      }
    }
    markdown += '\n';
  }
  
  await writeFile(
    join(OUTPUT_ROOT, 'INDEX.md'),
    markdown
  );
}

// Main execution
async function main() {
  console.log('🎓 1Sat University Resource Extractor');
  console.log('=====================================\n');
  
  const allResources: ExtractedResource[] = [];
  
  // Create output directory
  await mkdir(OUTPUT_ROOT, { recursive: true });
  
  // Extract from each repository
  for (const repo of REPOSITORIES) {
    const resources = await extractFromRepo(repo);
    allResources.push(...resources);
    
    // Save resources
    for (const resource of resources) {
      await saveResource(resource);
    }
    
    console.log(`✓ Extracted ${resources.length} resources from ${repo.name}\n`);
  }
  
  // Generate index
  await generateIndex(allResources);
  
  console.log('\n🎉 Extraction complete!');
  console.log(`Total resources extracted: ${allResources.length}`);
  console.log(`Output directory: ${OUTPUT_ROOT}`);
}

// Run the extraction
main().catch(console.error);