# Project: BSV Developer Toolkit

## Project Overview

Build a command-line toolkit for BSV developers that provides utilities for key management, address operations, and transaction analysis.

**Estimated Time:** 3-4 hours

---

## Learning Objectives

By completing this project, you will:
- Apply all concepts from Module 2
- Build a production-quality CLI tool
- Practice error handling and validation
- Learn command-line argument parsing
- Create reusable BSV utilities

---

## Project Requirements

### Core Features (Required)

Your toolkit must include these commands:

1. **Key Generation**
   - Generate random private keys
   - Export in WIF and hex formats
   - Display corresponding public keys and addresses

2. **Key Import/Export**
   - Import keys from WIF
   - Import keys from hex
   - Export to multiple formats
   - Validate key formats

3. **Address Operations**
   - Derive addresses from public keys
   - Validate address formats
   - Display address information

4. **Key Conversion**
   - Convert between WIF and hex
   - Convert public key formats
   - Display all key representations

5. **Secure Storage**
   - Save keys to encrypted files
   - Load keys from files
   - List saved keys
   - Delete keys

### Bonus Features (Optional)

1. **HD Wallet Support**
   - Generate HD wallet seeds
   - Derive child keys
   - Display derivation paths

2. **Transaction Tools**
   - Estimate transaction fees
   - Calculate transaction size
   - Display transaction breakdown

3. **API Integration**
   - Check address balance
   - Fetch transaction history
   - Display UTXO information

4. **QR Code Generation**
   - Generate QR codes for addresses
   - Generate QR codes for private keys
   - Save QR codes to files

---

## Technical Specifications

### Technology Stack

- **Runtime:** Bun
- **Language:** TypeScript
- **Core Library:** @bsv/sdk
- **CLI Framework:** Native (or optional: commander.js, yargs)
- **Testing:** Bun test

### Project Structure

```
bsv-toolkit/
├── src/
│   ├── commands/
│   │   ├── generate.ts      # Key generation
│   │   ├── import.ts        # Key import
│   │   ├── export.ts        # Key export
│   │   ├── convert.ts       # Format conversion
│   │   ├── address.ts       # Address operations
│   │   └── storage.ts       # Key storage
│   ├── utils/
│   │   ├── validation.ts    # Input validation
│   │   ├── formatting.ts    # Output formatting
│   │   ├── crypto.ts        # Encryption utilities
│   │   └── errors.ts        # Error handling
│   ├── types/
│   │   └── index.ts         # Type definitions
│   ├── cli.ts               # CLI entry point
│   └── index.ts             # Main exports
├── tests/
│   ├── generate.test.ts
│   ├── import.test.ts
│   ├── convert.test.ts
│   └── validation.test.ts
├── .gitignore
├── package.json
├── tsconfig.json
├── README.md
└── LICENSE
```

---

## Step-by-Step Implementation

### Step 1: Project Setup (30 minutes)

```bash
# Create project directory
mkdir bsv-toolkit
cd bsv-toolkit

# Initialize with Bun
bun init -y

# Install dependencies
bun add @bsv/sdk

# Create directory structure
mkdir -p src/{commands,utils,types} tests
```

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "tests"]
}
```

### Step 2: Type Definitions (15 minutes)

Create `src/types/index.ts`:

```typescript
export interface KeyInfo {
  wif: string;
  hex: string;
  publicKey: string;
  address: string;
}

export interface StoredKey {
  label: string;
  wif: string;
  address: string;
  createdAt: string;
}

export interface ValidationResult {
  valid: boolean;
  format?: 'wif' | 'hex' | 'unknown';
  error?: string;
}

export interface CommandResult {
  success: boolean;
  message: string;
  data?: any;
  error?: string;
}
```

### Step 3: Validation Utilities (30 minutes)

Create `src/utils/validation.ts`:

```typescript
import { PrivateKey } from '@bsv/sdk';
import type { ValidationResult } from '../types';

export class Validator {
  /**
   * Validate private key format
   */
  static validatePrivateKey(input: string): ValidationResult {
    // Try WIF format
    if (/^[KL][1-9A-HJ-NP-Za-km-z]{51}$/.test(input)) {
      try {
        PrivateKey.fromWif(input);
        return { valid: true, format: 'wif' };
      } catch (error) {
        return {
          valid: false,
          format: 'wif',
          error: 'Invalid WIF checksum'
        };
      }
    }

    // Try hex format
    if (/^[0-9a-fA-F]{64}$/.test(input)) {
      try {
        PrivateKey.fromHex(input);
        return { valid: true, format: 'hex' };
      } catch (error) {
        return {
          valid: false,
          format: 'hex',
          error: 'Invalid hex key'
        };
      }
    }

    return {
      valid: false,
      format: 'unknown',
      error: 'Unrecognized key format'
    };
  }

  /**
   * Validate BSV address
   */
  static validateAddress(address: string): boolean {
    // BSV addresses start with 1 or 3
    return /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address);
  }

  /**
   * Validate label (for storage)
   */
  static validateLabel(label: string): boolean {
    // Alphanumeric, dashes, underscores only
    return /^[a-zA-Z0-9_-]{1,50}$/.test(label);
  }
}
```

### Step 4: Formatting Utilities (20 minutes)

Create `src/utils/formatting.ts`:

```typescript
export class Formatter {
  /**
   * Format address for display
   */
  static formatAddress(address: string, truncate = false): string {
    if (!truncate || address.length <= 20) {
      return address;
    }
    return `${address.slice(0, 8)}...${address.slice(-8)}`;
  }

  /**
   * Format key display
   */
  static formatKey(key: string, type: 'wif' | 'hex', reveal = false): string {
    if (reveal) {
      return key;
    }
    return `${key.slice(0, 8)}...${key.slice(-8)} (hidden)`;
  }

  /**
   * Format table row
   */
  static formatTableRow(
    columns: string[],
    widths: number[]
  ): string {
    return columns
      .map((col, i) => col.padEnd(widths[i]))
      .join(' | ');
  }

  /**
   * Format success message
   */
  static success(message: string): string {
    return `✅ ${message}`;
  }

  /**
   * Format error message
   */
  static error(message: string): string {
    return `❌ ${message}`;
  }

  /**
   * Format info message
   */
  static info(message: string): string {
    return `ℹ️  ${message}`;
  }
}
```

### Step 5: Key Generation Command (30 minutes)

Create `src/commands/generate.ts`:

```typescript
import { PrivateKey } from '@bsv/sdk';
import type { CommandResult, KeyInfo } from '../types';
import { Formatter } from '../utils/formatting';

export class GenerateCommand {
  /**
   * Generate a new random key
   */
  static execute(count = 1, reveal = false): CommandResult {
    try {
      if (count < 1 || count > 100) {
        return {
          success: false,
          message: 'Count must be between 1 and 100',
          error: 'Invalid count'
        };
      }

      const keys: KeyInfo[] = [];

      for (let i = 0; i < count; i++) {
        const privateKey = PrivateKey.fromRandom();
        const publicKey = privateKey.toPublicKey();

        keys.push({
          wif: privateKey.toWif(),
          hex: privateKey.toHex(),
          publicKey: publicKey.toHex(),
          address: publicKey.toAddress()
        });
      }

      // Display results
      console.log(`\n${Formatter.success(`Generated ${count} key(s)`)}\n`);

      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];

        console.log(`Key ${i + 1}:`);
        console.log(`  Address:     ${key.address}`);
        console.log(`  WIF:         ${Formatter.formatKey(key.wif, 'wif', reveal)}`);
        console.log(`  Hex:         ${Formatter.formatKey(key.hex, 'hex', reveal)}`);
        console.log(`  Public Key:  ${key.publicKey.slice(0, 20)}...`);
        console.log('');
      }

      return {
        success: true,
        message: `Generated ${count} key(s) successfully`,
        data: keys
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to generate keys',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
```

### Step 6: Key Import Command (30 minutes)

Create `src/commands/import.ts`:

```typescript
import { PrivateKey } from '@bsv/sdk';
import type { CommandResult, KeyInfo } from '../types';
import { Validator } from '../utils/validation';
import { Formatter } from '../utils/formatting';

export class ImportCommand {
  /**
   * Import a private key
   */
  static execute(input: string, reveal = false): CommandResult {
    try {
      // Validate input
      const validation = Validator.validatePrivateKey(input);

      if (!validation.valid) {
        return {
          success: false,
          message: 'Invalid private key',
          error: validation.error
        };
      }

      // Import key
      const privateKey = validation.format === 'wif'
        ? PrivateKey.fromWif(input)
        : PrivateKey.fromHex(input);

      const publicKey = privateKey.toPublicKey();

      const keyInfo: KeyInfo = {
        wif: privateKey.toWif(),
        hex: privateKey.toHex(),
        publicKey: publicKey.toHex(),
        address: publicKey.toAddress()
      };

      // Display results
      console.log(`\n${Formatter.success('Key imported successfully')}\n`);
      console.log(`Format:       ${validation.format?.toUpperCase()}`);
      console.log(`Address:      ${keyInfo.address}`);
      console.log(`WIF:          ${Formatter.formatKey(keyInfo.wif, 'wif', reveal)}`);
      console.log(`Hex:          ${Formatter.formatKey(keyInfo.hex, 'hex', reveal)}`);
      console.log(`Public Key:   ${keyInfo.publicKey.slice(0, 20)}...`);
      console.log('');

      return {
        success: true,
        message: 'Key imported successfully',
        data: keyInfo
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to import key',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
```

### Step 7: Format Conversion Command (30 minutes)

Create `src/commands/convert.ts`:

```typescript
import { PrivateKey } from '@bsv/sdk';
import type { CommandResult } from '../types';
import { Validator } from '../utils/validation';
import { Formatter } from '../utils/formatting';

export class ConvertCommand {
  /**
   * Convert key between formats
   */
  static execute(
    input: string,
    toFormat: 'wif' | 'hex',
    reveal = false
  ): CommandResult {
    try {
      // Validate input
      const validation = Validator.validatePrivateKey(input);

      if (!validation.valid) {
        return {
          success: false,
          message: 'Invalid private key',
          error: validation.error
        };
      }

      // Import key
      const privateKey = validation.format === 'wif'
        ? PrivateKey.fromWif(input)
        : PrivateKey.fromHex(input);

      // Convert
      const output = toFormat === 'wif'
        ? privateKey.toWif()
        : privateKey.toHex();

      // Display results
      console.log(`\n${Formatter.success('Conversion successful')}\n`);
      console.log(`From:  ${validation.format?.toUpperCase()}`);
      console.log(`To:    ${toFormat.toUpperCase()}`);
      console.log(`\nResult: ${Formatter.formatKey(output, toFormat, reveal)}`);
      console.log('');

      return {
        success: true,
        message: 'Conversion successful',
        data: { output, format: toFormat }
      };
    } catch (error) {
      return {
        success: false,
        message: 'Conversion failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
```

### Step 8: CLI Entry Point (45 minutes)

Create `src/cli.ts`:

```typescript
#!/usr/bin/env bun

import { GenerateCommand } from './commands/generate';
import { ImportCommand } from './commands/import';
import { ConvertCommand } from './commands/convert';

const args = process.argv.slice(2);
const command = args[0];

// Display help
function displayHelp() {
  console.log(`
BSV Developer Toolkit
=====================

Usage: bsv-toolkit <command> [options]

Commands:
  generate [count]           Generate new private key(s)
  import <key>              Import a private key (WIF or hex)
  convert <key> <format>    Convert key format (wif or hex)
  help                      Display this help message

Options:
  --reveal                  Show full keys (security warning)

Examples:
  bsv-toolkit generate
  bsv-toolkit generate 5
  bsv-toolkit import L5EZftvrYa...
  bsv-toolkit convert L5EZftvrYa... hex
  bsv-toolkit convert abc123... wif --reveal

Security Warning:
  Private keys are hidden by default. Use --reveal to display full keys.
  NEVER share your private keys!
`);
}

// Parse options
const reveal = args.includes('--reveal');

// Execute command
switch (command) {
  case 'generate': {
    const count = parseInt(args[1]) || 1;
    GenerateCommand.execute(count, reveal);
    break;
  }

  case 'import': {
    const key = args[1];
    if (!key) {
      console.error('❌ Error: Key required\nUsage: bsv-toolkit import <key>');
      process.exit(1);
    }
    ImportCommand.execute(key, reveal);
    break;
  }

  case 'convert': {
    const key = args[1];
    const format = args[2] as 'wif' | 'hex';

    if (!key || !format) {
      console.error('❌ Error: Key and format required\nUsage: bsv-toolkit convert <key> <format>');
      process.exit(1);
    }

    if (format !== 'wif' && format !== 'hex') {
      console.error('❌ Error: Format must be "wif" or "hex"');
      process.exit(1);
    }

    ConvertCommand.execute(key, format, reveal);
    break;
  }

  case 'help':
  case undefined:
    displayHelp();
    break;

  default:
    console.error(`❌ Unknown command: ${command}`);
    displayHelp();
    process.exit(1);
}
```

### Step 9: Package Configuration (15 minutes)

Update `package.json`:

```json
{
  "name": "bsv-toolkit",
  "version": "1.0.0",
  "description": "BSV Developer Toolkit - Essential utilities for BSV development",
  "main": "dist/index.js",
  "bin": {
    "bsv-toolkit": "./src/cli.ts"
  },
  "scripts": {
    "dev": "bun src/cli.ts",
    "build": "bun build src/cli.ts --outdir dist --target node",
    "test": "bun test",
    "lint": "biome check .",
    "lint:fix": "biome check --apply ."
  },
  "keywords": ["bsv", "bitcoin", "toolkit", "cli", "crypto"],
  "author": "Your Name",
  "license": "MIT",
  "dependencies": {
    "@bsv/sdk": "^1.0.0"
  },
  "devDependencies": {
    "@types/bun": "latest"
  }
}
```

Make CLI executable:

```bash
chmod +x src/cli.ts
```

### Step 10: Testing (30 minutes)

Create `tests/generate.test.ts`:

```typescript
import { describe, it, expect } from 'bun:test';
import { GenerateCommand } from '../src/commands/generate';

describe('GenerateCommand', () => {
  it('should generate a single key', () => {
    const result = GenerateCommand.execute(1, false);
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('should generate multiple keys', () => {
    const result = GenerateCommand.execute(5, false);
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(5);
  });

  it('should fail with invalid count', () => {
    const result = GenerateCommand.execute(0, false);
    expect(result.success).toBe(false);
  });

  it('should generate unique keys', () => {
    const result = GenerateCommand.execute(10, false);
    const addresses = result.data.map((k: any) => k.address);
    const unique = new Set(addresses);
    expect(unique.size).toBe(10);
  });
});
```

Run tests:

```bash
bun test
```

---

## Testing Your Toolkit

### Basic Tests

```bash
# Generate a key
bun src/cli.ts generate

# Generate 5 keys
bun src/cli.ts generate 5

# Import a key (use a generated WIF)
bun src/cli.ts import L5EZftvrYa...

# Convert WIF to hex
bun src/cli.ts convert L5EZftvrYa... hex --reveal

# Convert hex to WIF
bun src/cli.ts convert abc123... wif
```

---

## Project Deliverables

### Required Files

1. ✅ Complete source code in `src/` directory
2. ✅ Tests in `tests/` directory
3. ✅ `README.md` with:
   - Project description
   - Installation instructions
   - Usage examples
   - Command reference
4. ✅ `package.json` with scripts
5. ✅ Working CLI tool

### Optional Enhancements

Implement at least 2 of these:

1. **Address command** - Display detailed address information
2. **Storage commands** - Save/load keys to/from files
3. **Balance checker** - Check address balance via API
4. **QR code generator** - Generate QR codes for addresses
5. **Batch operations** - Process multiple keys from a file

---

## Grading Rubric

### Functionality (50 points)

- [15] Generate command works correctly
- [15] Import command handles both formats
- [10] Convert command converts between formats
- [10] Error handling and validation

### Code Quality (30 points)

- [10] Clean, readable code
- [10] Proper TypeScript types
- [5] Good error messages
- [5] Comments and documentation

### Testing (20 points)

- [10] Unit tests written
- [10] All tests pass

### Bonus (10 points)

- [5] README.md comprehensive
- [5] Implemented optional features

**Total: 110 points possible**

---

## Submission Guidelines

1. **Create a GitHub repository** for your project
2. **Commit your code** with meaningful commit messages
3. **Include a demo video** (optional but recommended)
4. **Submit the repository URL**

---

## Example README.md

```markdown
# BSV Developer Toolkit

A comprehensive command-line toolkit for BSV development.

## Installation

```bash
bun install
```

## Usage

### Generate Keys
```bash
bun src/cli.ts generate [count]
```

### Import Key
```bash
bun src/cli.ts import <key>
```

### Convert Format
```bash
bun src/cli.ts convert <key> <format>
```

## Testing

```bash
bun test
```

## License

MIT
```

---

## Tips for Success

1. **Start with core features** before attempting bonus features
2. **Test frequently** as you build each command
3. **Handle errors gracefully** with helpful messages
4. **Document your code** as you write it
5. **Ask for help** in the Discord community if stuck

---

## Resources

- [@bsv/sdk Documentation](https://github.com/bitcoin-sv/ts-sdk)
- [Bun CLI Documentation](https://bun.sh/docs/cli/run)
- [TypeScript Best Practices](https://www.typescriptlang.org/docs/)

