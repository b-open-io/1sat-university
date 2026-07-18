# Lesson 2.5: Debugging BSV Applications

## Learning Objectives

This lesson covers:
- Common BSV development errors
- Using debugging tools effectively
- Inspecting and troubleshooting transactions
- Handling errors gracefully in production
- Debugging cryptographic operations

## Estimated Time: 45-60 minutes

---

## Common BSV Development Errors

### 1. Invalid Private Key Format

**Error:**
```
Error: Invalid WIF checksum
```

**Cause:** Attempting to import an incorrectly formatted WIF string.

**Solution:**

```typescript
import { PrivateKey } from '@bsv/sdk';

function safeImportWIF(wif: string): PrivateKey | null {
  try {
    return PrivateKey.fromWif(wif);
  } catch (error) {
    console.error('Invalid WIF format:', error);

    // Check if it might be hex instead
    if (wif.length === 64 && /^[0-9a-fA-F]+$/.test(wif)) {
      try {
        return PrivateKey.fromHex(wif);
      } catch {
        console.error('Not a valid hex key either');
      }
    }

    return null;
  }
}

// Usage
const key = safeImportWIF('L5EZftvrYa...');
if (key) {
  console.log('Key imported successfully');
} else {
  console.log('Failed to import key');
}
```

### 2. Insufficient Funds

**Error:**
```
Error: Insufficient funds to create transaction
```

**Cause:** Trying to spend more satoshis than available in UTXOs.

**Solution:**

```typescript
interface UTXO {
  txid: string;
  vout: number;
  satoshis: number;
  script: string;
}

function validateFunds(
  utxos: UTXO[],
  outputAmount: number,
  feeAmount: number
): boolean {
  const totalInput = utxos.reduce((sum, utxo) => sum + utxo.satoshis, 0);
  const totalNeeded = outputAmount + feeAmount;

  if (totalInput < totalNeeded) {
    console.error('Insufficient funds');
    console.error(`Available: ${totalInput} satoshis`);
    console.error(`Needed: ${totalNeeded} satoshis`);
    console.error(`Shortfall: ${totalNeeded - totalInput} satoshis`);
    return false;
  }

  return true;
}
```

### 3. Invalid Transaction Signature

**Error:**
```
Error: Script failed an OP_EQUALVERIFY operation
```

**Cause:** Transaction signature doesn't match or wrong signing key used.

**Solution:**

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk';

async function signTransactionSafely(
  tx: Transaction,
  privateKey: PrivateKey
): Promise<boolean> {
  try {
    await tx.sign();
    console.log(' Transaction signed successfully');
    return true;
  } catch (error) {
    console.error(' Signing failed:', error);

    // Debug information
    console.log('Debug Info:');
    console.log(`Private Key: ${privateKey.toWif()}`);
    console.log(`Public Key: ${privateKey.toPublicKey().toDER('hex')}`);

    return false;
  }
}
```

### 4. Invalid Script

**Error:**
```
Error: Invalid opcode
```

**Cause:** Malformed Bitcoin script or unsupported operation.

**Solution:**

```typescript
import { Script, OP } from '@bsv/sdk';

function createScriptSafely(): Script | null {
  try {
    const script = new Script();
    // Build your script
    return script;
  } catch (error) {
    console.error('Script creation failed:', error);
    return null;
  }
}
```

### 5. Network Errors

**Error:**
```
Error: ECONNREFUSED / Network timeout
```

**Cause:** API endpoint unreachable or network issues.

**Solution:**

```typescript
async function fetchWithRetry(
  url: string,
  maxRetries = 3
): Promise<Response | null> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return response;
    } catch (error) {
      console.error(`Attempt ${i + 1} failed:`, error);

      if (i === maxRetries - 1) {
        console.error('All retries exhausted');
        return null;
      }

      // Wait before retry (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
    }
  }

  return null;
}
```

---

## Using Console Logging Effectively

### Basic Logging

```typescript
import { PrivateKey } from '@bsv/sdk';

function debugKeyGeneration(): void {
  console.log('=== Starting key generation ===');

  const privateKey = PrivateKey.fromRandom();
  console.log(' Private key generated');

  const publicKey = privateKey.toPublicKey();
  console.log(' Public key derived');

  const address = publicKey.toAddress();
  console.log(' Address created');

  console.log('\nResults:');
  console.log('  Private Key:', privateKey.toWif());
  console.log('  Public Key:', publicKey.toDER('hex'));
  console.log('  Address:', address);

  console.log('=== Key generation complete ===\n');
}
```

### Structured Logging

```typescript
interface LogEntry {
  level: 'info' | 'warn' | 'error' | 'debug';
  timestamp: string;
  message: string;
  data?: any;
}

class Logger {
  private logs: LogEntry[] = [];

  log(level: LogEntry['level'], message: string, data?: any): void {
    const entry: LogEntry = {
      level,
      timestamp: new Date().toISOString(),
      message,
      data
    };

    this.logs.push(entry);

    const emoji = {
      info: 'ℹ',
      warn: '',
      error: '',
      debug: ''
    }[level];

    console.log(`${emoji} [${entry.timestamp}] ${message}`);

    if (data) {
      console.log(JSON.stringify(data, null, 2));
    }
  }

  info(message: string, data?: any): void {
    this.log('info', message, data);
  }

  warn(message: string, data?: any): void {
    this.log('warn', message, data);
  }

  error(message: string, data?: any): void {
    this.log('error', message, data);
  }

  debug(message: string, data?: any): void {
    this.log('debug', message, data);
  }

  getLogs(): LogEntry[] {
    return this.logs;
  }
}

// Usage
const logger = new Logger();

logger.info('Generating key');
const key = PrivateKey.fromRandom();
logger.debug('Key details', {
  wif: key.toWif(),
  address: key.toPublicKey().toAddress()
});
```

### Transaction Debugging

```typescript
import { Transaction } from '@bsv/sdk';

function debugTransaction(tx: Transaction): void {
  console.log('\n Transaction Debug Info');
  console.log('========================');

  try {
    console.log('Transaction ID:', tx.id('hex'));
  } catch {
    console.log('Transaction ID: Not yet available (incomplete tx)');
  }

  try {
    const hex = tx.toHex();
    console.log('Transaction Hex (first 64 chars):', hex.slice(0, 64) + '...');
    console.log('Transaction Size:', hex.length / 2, 'bytes');
  } catch (error) {
    console.log('Cannot serialize transaction:', error);
  }

  console.log('========================\n');
}
```

---

## VS Code Debugging

### Setting Up Breakpoints

1. **Open your file** (e.g., `src/index.ts`)
2. **Click left of line number** to add breakpoint (red dot appears)
3. **Press F5** to start debugging

### Debug Configuration

We created this in Lesson 2.2, but here's a reminder of `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Current File",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "bun",
      "runtimeArgs": ["--inspect-wait", "run", "${file}"],
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

### Debugging Example

Create `debug-example.ts`:

```typescript
import { PrivateKey } from '@bsv/sdk';

function generateAndDisplayKey(): void {
  // Set breakpoint here
  const privateKey = PrivateKey.fromRandom();

  // Set breakpoint here
  const publicKey = privateKey.toPublicKey();

  // Set breakpoint here
  const address = publicKey.toAddress();

  console.log('Address:', address);
}

generateAndDisplayKey();
```

**Debug Steps:**
1. Add breakpoints at each step
2. Press F5 to start debugging
3. Use debug controls:
   - **F5**: Continue to next breakpoint
   - **F10**: Step over (execute line)
   - **F11**: Step into (enter function)
   - **Shift+F11**: Step out (exit function)
   - **Shift+F5**: Stop debugging

### Inspecting Variables

In the debug panel, you can:
- **Hover** over variables to see values
- **Watch** specific expressions
- **View call stack** to see execution path
- **Inspect scope** (local, global variables)

---

## Transaction Inspection Tools

### WhatsOnChain Explorer

```typescript
/**
 * Open transaction in WhatsOnChain explorer
 */
function viewOnExplorer(txid: string): void {
  const url = `https://whatsonchain.com/tx/${txid}`;
  console.log(`View transaction: ${url}`);

  // On macOS
  // exec(`open ${url}`);

  // On Linux
  // exec(`xdg-open ${url}`);

  // On Windows
  // exec(`start ${url}`);
}
```

### API Inspection

```typescript
/**
 * Fetch and display transaction details
 */
async function inspectTransaction(txid: string): Promise<void> {
  const url = `https://api.whatsonchain.com/v1/bsv/main/tx/${txid}`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    console.log('\n Transaction Details');
    console.log('=====================');
    console.log('TxID:', data.txid);
    console.log('Block Height:', data.blockheight || 'Unconfirmed');
    console.log('Confirmations:', data.confirmations || 0);
    console.log('Size:', data.size, 'bytes');
    console.log('Inputs:', data.vin.length);
    console.log('Outputs:', data.vout.length);
    console.log('=====================\n');

    // Display inputs
    console.log('Inputs:');
    for (const input of data.vin) {
      console.log(`  - ${input.txid}:${input.vout}`);
    }

    // Display outputs
    console.log('\nOutputs:');
    for (const output of data.vout) {
      console.log(`  - ${output.value} BSV to ${output.scriptPubKey.addresses?.[0] || 'script'}`);
    }
  } catch (error) {
    console.error('Failed to fetch transaction:', error);
  }
}

// Usage
await inspectTransaction('your-txid-here');
```

### Local Transaction Inspection

```typescript
import { Transaction } from '@bsv/sdk';

/**
 * Detailed transaction inspection
 */
function inspectTransactionLocally(tx: Transaction): void {
  console.log('\n Detailed Transaction Inspection');
  console.log('==================================');

  try {
    // Basic info
    console.log('Transaction ID:', tx.id('hex'));

    const hex = tx.toHex();
    console.log('Size:', hex.length / 2, 'bytes');
    console.log('Version:', tx.version);
    console.log('Lock Time:', tx.lockTime);

    // Inputs
    console.log('\nInputs:');
    for (const input of tx.inputs) {
      console.log('  Previous Output:', `${input.sourceTXID}:${input.sourceOutputIndex}`);
      console.log('  Sequence:', input.sequence);
      if (input.unlockingScript) {
        console.log('  Script Length:', input.unlockingScript.toHex().length / 2, 'bytes');
      }
    }

    // Outputs
    console.log('\nOutputs:');
    for (let i = 0; i < tx.outputs.length; i++) {
      const output = tx.outputs[i];
      console.log(`  Output ${i}:`, output.satoshis, 'satoshis');
      if (output.lockingScript) {
        console.log('  Script Length:', output.lockingScript.toHex().length / 2, 'bytes');
      }
    }

    console.log('==================================\n');
  } catch (error) {
    console.error('Inspection failed:', error);
  }
}
```

---

## Error Handling Patterns

### Try-Catch Pattern

```typescript
import { PrivateKey } from '@bsv/sdk';

function robustKeyImport(input: string): PrivateKey | null {
  // Try WIF first
  try {
    return PrivateKey.fromWif(input);
  } catch (wifError) {
    console.log('Not a valid WIF, trying hex...');

    // Try hex
    try {
      return PrivateKey.fromHex(input);
    } catch (hexError) {
      console.error('Failed to import as WIF or hex');
      console.error('WIF error:', wifError);
      console.error('Hex error:', hexError);
      return null;
    }
  }
}
```

### Result Pattern

```typescript
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

function safeKeyGeneration(): Result<PrivateKey> {
  try {
    const key = PrivateKey.fromRandom();
    return { ok: true, value: key };
  } catch (error) {
    return { ok: false, error: error as Error };
  }
}

// Usage
const result = safeKeyGeneration();

if (result.ok) {
  console.log('Success:', result.value.toWif());
} else {
  console.error('Error:', result.error.message);
}
```

### Custom Error Classes

```typescript
class BSVError extends Error {
  constructor(message: string, public code: string, public details?: any) {
    super(message);
    this.name = 'BSVError';
  }
}

class KeyImportError extends BSVError {
  constructor(message: string, details?: any) {
    super(message, 'KEY_IMPORT_ERROR', details);
    this.name = 'KeyImportError';
  }
}

class TransactionError extends BSVError {
  constructor(message: string, details?: any) {
    super(message, 'TRANSACTION_ERROR', details);
    this.name = 'TransactionError';
  }
}

// Usage
function strictKeyImport(wif: string): PrivateKey {
  try {
    return PrivateKey.fromWif(wif);
  } catch (error) {
    throw new KeyImportError('Failed to import key', { wif, error });
  }
}
```

---

## Testing and Validation

### Unit Testing with Bun

Create `test/keys.test.ts`:

```typescript
import { describe, it, expect } from 'bun:test';
import { PrivateKey } from '@bsv/sdk';

describe('Key Generation', () => {
  it('should generate a valid private key', () => {
    const key = PrivateKey.fromRandom();
    expect(key).toBeDefined();
    expect(key.toWif()).toMatch(/^[KL][1-9A-HJ-NP-Za-km-z]{51}$/);
  });

  it('should derive consistent public key', () => {
    const privateKey = PrivateKey.fromRandom();
    const publicKey1 = privateKey.toPublicKey();
    const publicKey2 = privateKey.toPublicKey();

    expect(publicKey1.toDER('hex')).toBe(publicKey2.toDER('hex'));
  });

  it('should import and export WIF correctly', () => {
    const original = PrivateKey.fromRandom();
    const wif = original.toWif();
    const imported = PrivateKey.fromWif(wif);

    expect(imported.toHex()).toBe(original.toHex());
  });
});
```

Run tests:

```bash
bun test
```

### Validation Helpers

```typescript
/**
 * Validate key format
 */
export function validateKeyFormat(input: string): {
  valid: boolean;
  format: 'wif' | 'hex' | 'unknown';
  error?: string;
} {
  // Check WIF format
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

  // Check hex format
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
    error: 'Unrecognized format'
  };
}
```

---

## Hands-On Exercise

### Exercise 1: Build a Debug Helper

Create `src/debug-helper.ts`:

```typescript
import { Transaction, PrivateKey } from '@bsv/sdk';

export class DebugHelper {
  static inspectKey(privateKey: PrivateKey): void {
    console.log('\n Key Inspection');
    console.log('================');
    console.log('Private Key (WIF):', privateKey.toWif());
    console.log('Private Key (Hex):', privateKey.toHex());
    console.log('Public Key:', privateKey.toPublicKey().toDER('hex'));
    console.log('Address:', privateKey.toPublicKey().toAddress());
    console.log('================\n');
  }

  static inspectTransaction(tx: Transaction): void {
    console.log('\n Transaction Inspection');
    console.log('========================');

    try {
      console.log('TX ID:', tx.id('hex'));
      console.log('Size:', tx.toHex().length / 2, 'bytes');
      console.log('Inputs:', tx.inputs.length);
      console.log('Outputs:', tx.outputs.length);
    } catch (error) {
      console.log('Error:', error);
    }

    console.log('========================\n');
  }

  static logError(error: unknown): void {
    console.error('\n Error Details');
    console.error('===============');

    if (error instanceof Error) {
      console.error('Message:', error.message);
      console.error('Stack:', error.stack);
    } else {
      console.error('Unknown error:', error);
    }

    console.error('===============\n');
  }
}
```

### Exercise 2: Create Test Suite

Create comprehensive tests for your BSV utilities:

```typescript
import { describe, it, expect } from 'bun:test';
import { PrivateKey } from '@bsv/sdk';
import { validateKeyFormat } from './validation';

describe('Key Validation', () => {
  it('should accept valid WIF', () => {
    const key = PrivateKey.fromRandom();
    const result = validateKeyFormat(key.toWif());
    expect(result.valid).toBe(true);
    expect(result.format).toBe('wif');
  });

  it('should accept valid hex', () => {
    const key = PrivateKey.fromRandom();
    const result = validateKeyFormat(key.toHex());
    expect(result.valid).toBe(true);
    expect(result.format).toBe('hex');
  });

  it('should reject invalid format', () => {
    const result = validateKeyFormat('not-a-key');
    expect(result.valid).toBe(false);
    expect(result.format).toBe('unknown');
  });
});
```

---

## Knowledge Check

### Quiz Questions

1. **What is the most common cause of "Invalid WIF checksum" error?**
   - a) Network issues
   - b) Incorrect key format or corrupted key
   - c) Missing dependencies
   - d) Wrong SDK version

2. **How do you add a breakpoint in VS Code?**
   - a) Type 'breakpoint' in code
   - b) Click left of the line number
   - c) Press F9
   - d) Both b and c

3. **What keyboard shortcut steps over a line while debugging?**
   - a) F5
   - b) F10
   - c) F11
   - d) F12

4. **What pattern is recommended for error handling in production?**
   - a) Ignore errors
   - b) Try-catch with proper error logging
   - c) Let errors crash the app
   - d) Use console.log only

5. **What tool can you use to inspect transactions on the blockchain?**
   - a) npm
   - b) WhatsOnChain
   - c) VS Code
   - d) Bun

**Answers:** 1-b, 2-d, 3-b, 4-b, 5-b

---

## Summary

This lesson covered:
- Common BSV development errors and solutions
- Effective console logging techniques
- VS Code debugging with breakpoints
- Transaction inspection tools
- Error handling patterns
- Testing with Bun

You now have the tools to debug BSV applications effectively.

---

## Next Steps

Complete the [Module 2 Workshop: "Hello BSV"](./workshop-hello-bsv.md) to apply everything you've learned in a real project.

---

## Additional Resources

- [VS Code Debugging Guide](https://code.visualstudio.com/docs/editor/debugging)
- [Bun Test Runner](https://bun.sh/docs/cli/test)
- [WhatsOnChain API](https://developers.whatsonchain.com/)
- [BSV Error Codes Reference](https://wiki.bitcoinsv.io/)
