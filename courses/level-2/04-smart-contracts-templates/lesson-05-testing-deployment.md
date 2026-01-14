# Lesson 4.5: Testing and Deployment

## Introduction

Building smart contracts is only half the battle. Comprehensive testing, security reviews, and proper deployment strategies are essential for production systems. This lesson covers testing frameworks, common vulnerabilities, deployment patterns, and monitoring strategies.

## Learning Objectives

- Write comprehensive template tests
- Perform security audits on scripts
- Identify common vulnerabilities
- Deploy templates safely to mainnet
- Monitor deployed contracts
- Handle edge cases and errors
- Document template usage

## Testing Strategies

### Unit Testing with Bun

```typescript
import { describe, it, expect, beforeEach } from 'bun:test'
import { PrivateKey, Transaction } from '@bsv/sdk'
import { EscrowTemplate } from './EscrowTemplate'

describe('EscrowTemplate', () => {
  let escrow: EscrowTemplate
  let buyerKey: PrivateKey
  let sellerKey: PrivateKey
  let arbiterKey: PrivateKey

  beforeEach(() => {
    escrow = new EscrowTemplate()
    buyerKey = PrivateKey.fromRandom()
    sellerKey = PrivateKey.fromRandom()
    arbiterKey = PrivateKey.fromRandom()
  })

  describe('lock', () => {
    it('should create valid locking script', () => {
      const lockingScript = escrow.lock(
        buyerKey.toPublicKey().encode(true) as number[],
        sellerKey.toPublicKey().encode(true) as number[],
        arbiterKey.toPublicKey().encode(true) as number[]
      )

      expect(lockingScript).toBeDefined()
      expect(lockingScript.toHex()).toMatch(/^52/) // OP_2
    })

    it('should reject invalid public keys', () => {
      expect(() => {
        escrow.lock(
          [1, 2, 3], // Invalid key
          sellerKey.toPublicKey().encode(true) as number[],
          arbiterKey.toPublicKey().encode(true) as number[]
        )
      }).toThrow('Invalid buyer public key')
    })

    it('should create timeout refund path', () => {
      const refundBlock = 850000
      const lockingScript = escrow.lock(
        buyerKey.toPublicKey().encode(true) as number[],
        sellerKey.toPublicKey().encode(true) as number[],
        arbiterKey.toPublicKey().encode(true) as number[],
        refundBlock,
        Array.from(buyerKey.toPublicKey().toHash())
      )

      expect(lockingScript).toBeDefined()
      expect(lockingScript.toHex()).toContain('63') // OP_IF
    })

    it('should reject invalid refund parameters', () => {
      expect(() => {
        escrow.lock(
          buyerKey.toPublicKey().encode(true) as number[],
          sellerKey.toPublicKey().encode(true) as number[],
          arbiterKey.toPublicKey().encode(true) as number[],
          999999999, // Invalid block
          Array.from(buyerKey.toPublicKey().toHash())
        )
      }).toThrow('Invalid refund block')
    })
  })

  describe('unlock', () => {
    it('should create valid multisig unlock', async () => {
      const unlocker = escrow.unlock([buyerKey, sellerKey], false)

      const tx = createTestTransaction()
      const unlockingScript = await unlocker.sign(tx, 0)

      expect(unlockingScript).toBeDefined()
      expect(unlockingScript.chunks.length).toBeGreaterThan(0)
    })

    it('should create valid refund unlock', async () => {
      const unlocker = escrow.unlock([buyerKey], true)

      const tx = createTestTransaction()
      tx.lockTime = 850001 // After refund block

      const unlockingScript = await unlocker.sign(tx, 0)

      expect(unlockingScript).toBeDefined()
    })

    it('should reject wrong number of keys for multisig', () => {
      expect(() => {
        escrow.unlock([buyerKey], false) // Need 2 keys
      }).toThrow('Multisig path requires exactly 2 private keys')
    })

    it('should reject wrong number of keys for refund', () => {
      expect(() => {
        escrow.unlock([buyerKey, sellerKey], true) // Need 1 key
      }).toThrow('Refund path requires exactly 1 private key')
    })

    it('should estimate correct length', async () => {
      const multisigUnlocker = escrow.unlock([buyerKey, sellerKey], false)
      const refundUnlocker = escrow.unlock([buyerKey], true)

      const multisigLength = await multisigUnlocker.estimateLength()
      const refundLength = await refundUnlocker.estimateLength()

      expect(multisigLength).toBeGreaterThan(100)
      expect(refundLength).toBeLessThan(multisigLength)
    })
  })
})

// Helper function
function createTestTransaction(): Transaction {
  const fundingTx = new Transaction()
  const privateKey = PrivateKey.fromRandom()

  // Add a source UTXO
  fundingTx.addOutput({
    satoshis: 100000,
    lockingScript: new P2PKH().lock(privateKey.toAddress())
  })

  const tx = new Transaction()
  tx.addInput({
    sourceTransaction: fundingTx,
    sourceOutputIndex: 0
  })

  return tx
}
```

### Integration Testing

```typescript
import { describe, it, expect } from 'bun:test'
import { Transaction, PrivateKey, P2PKH } from '@bsv/sdk'
import { EscrowTemplate } from './EscrowTemplate'

describe('Escrow Integration Tests', () => {
  it('should complete full escrow cycle', async () => {
    // Setup keys
    const buyerKey = PrivateKey.fromRandom()
    const sellerKey = PrivateKey.fromRandom()
    const arbiterKey = PrivateKey.fromRandom()

    // Create escrow
    const escrow = new EscrowTemplate()
    const lockingScript = escrow.lock(
      buyerKey.toPublicKey().encode(true) as number[],
      sellerKey.toPublicKey().encode(true) as number[],
      arbiterKey.toPublicKey().encode(true) as number[]
    )

    // Create funding transaction
    const fundingTx = new Transaction()
    fundingTx.addOutput({
      lockingScript,
      satoshis: 100000 // Escrow amount
    })

    // Create spending transaction (buyer + seller release)
    const spendingTx = new Transaction()
    spendingTx.addInput({
      sourceTransaction: fundingTx,
      sourceOutputIndex: 0,
      unlockingScriptTemplate: escrow.unlock([buyerKey, sellerKey], false)
    })

    // Pay seller
    spendingTx.addOutput({
      lockingScript: new P2PKH().lock(sellerKey.toAddress()),
      satoshis: 99500 // Minus fee
    })

    // Sign and verify
    await spendingTx.sign()
    const isValid = spendingTx.verify()

    expect(isValid).toBe(true)
    console.log('✓ Escrow release successful')
  })

  it('should handle refund after timeout', async () => {
    const buyerKey = PrivateKey.fromRandom()
    const sellerKey = PrivateKey.fromRandom()
    const arbiterKey = PrivateKey.fromRandom()
    const refundBlock = 850000

    // Create escrow with timeout
    const escrow = new EscrowTemplate()
    const lockingScript = escrow.lock(
      buyerKey.toPublicKey().encode(true) as number[],
      sellerKey.toPublicKey().encode(true) as number[],
      arbiterKey.toPublicKey().encode(true) as number[],
      refundBlock,
      Array.from(buyerKey.toPublicKey().toHash())
    )

    // Create funding
    const fundingTx = new Transaction()
    fundingTx.addOutput({
      lockingScript,
      satoshis: 100000
    })

    // Create refund transaction (after timeout)
    const refundTx = new Transaction()
    refundTx.lockTime = refundBlock + 1 // After timeout

    refundTx.addInput({
      sourceTransaction: fundingTx,
      sourceOutputIndex: 0,
      sequence: 0xfffffffe, // Enable locktime
      unlockingScriptTemplate: escrow.unlock([buyerKey], true)
    })

    // Refund to buyer
    refundTx.addOutput({
      lockingScript: new P2PKH().lock(buyerKey.toAddress()),
      satoshis: 99500
    })

    // Sign and verify
    await refundTx.sign()
    const isValid = refundTx.verify()

    expect(isValid).toBe(true)
    console.log('✓ Escrow refund successful')
  })

  it('should reject invalid signatures', async () => {
    const buyerKey = PrivateKey.fromRandom()
    const sellerKey = PrivateKey.fromRandom()
    const arbiterKey = PrivateKey.fromRandom()
    const attackerKey = PrivateKey.fromRandom() // Wrong key

    const escrow = new EscrowTemplate()
    const lockingScript = escrow.lock(
      buyerKey.toPublicKey().encode(true) as number[],
      sellerKey.toPublicKey().encode(true) as number[],
      arbiterKey.toPublicKey().encode(true) as number[]
    )

    const fundingTx = new Transaction()
    fundingTx.addOutput({
      lockingScript,
      satoshis: 100000
    })

    const attackTx = new Transaction()
    attackTx.addInput({
      sourceTransaction: fundingTx,
      sourceOutputIndex: 0,
      // Attacker tries to use wrong keys
      unlockingScriptTemplate: escrow.unlock([attackerKey, sellerKey], false)
    })

    attackTx.addOutput({
      lockingScript: new P2PKH().lock(attackerKey.toAddress()),
      satoshis: 99500
    })

    // Should throw or verify false
    try {
      await attackTx.sign()
      const isValid = attackTx.verify()
      expect(isValid).toBe(false)
    } catch (error) {
      expect(error).toBeDefined()
      console.log('✓ Attack prevented:', error.message)
    }
  })
})
```

### Property-Based Testing

```typescript
import { describe, it, expect } from 'bun:test'
import { PrivateKey } from '@bsv/sdk'
import { EscrowTemplate } from './EscrowTemplate'

describe('Escrow Property Tests', () => {
  it('should always accept buyer + seller signatures', () => {
    const iterations = 100

    for (let i = 0; i < iterations; i++) {
      // Random keys each iteration
      const buyerKey = PrivateKey.fromRandom()
      const sellerKey = PrivateKey.fromRandom()
      const arbiterKey = PrivateKey.fromRandom()

      const escrow = new EscrowTemplate()
      const lockingScript = escrow.lock(
        buyerKey.toPublicKey().encode(true) as number[],
        sellerKey.toPublicKey().encode(true) as number[],
        arbiterKey.toPublicKey().encode(true) as number[]
      )

      expect(lockingScript).toBeDefined()
      expect(lockingScript.chunks.length).toBeGreaterThan(0)
    }

    console.log(`✓ Tested ${iterations} random key combinations`)
  })

  it('should handle all timeout values', () => {
    const testBlocks = [
      1,
      100,
      10000,
      100000,
      850000,
      499999999 // Max block height
    ]

    const buyerKey = PrivateKey.fromRandom()
    const sellerKey = PrivateKey.fromRandom()
    const arbiterKey = PrivateKey.fromRandom()

    const escrow = new EscrowTemplate()

    for (const block of testBlocks) {
      const lockingScript = escrow.lock(
        buyerKey.toPublicKey().encode(true) as number[],
        sellerKey.toPublicKey().encode(true) as number[],
        arbiterKey.toPublicKey().encode(true) as number[],
        block,
        Array.from(buyerKey.toPublicKey().toHash())
      )

      expect(lockingScript).toBeDefined()
    }

    console.log(`✓ Tested ${testBlocks.length} timeout values`)
  })
})
```

## Security Auditing

### Common Vulnerabilities

```typescript
// Security Checklist for Script Templates
class SecurityAuditor {
  /**
   * Check 1: Signature Verification
   * Ensure all spending paths require valid signatures
   */
  auditSignatures(script: Script): {
    hasChecksig: boolean
    hasCheckmultisig: boolean
    issues: string[]
  } {
    const issues: string[] = []
    let hasChecksig = false
    let hasCheckmultisig = false

    for (const chunk of script.chunks) {
      if (chunk.op === OP.OP_CHECKSIG) {
        hasChecksig = true
      }
      if (chunk.op === OP.OP_CHECKMULTISIG) {
        hasCheckmultisig = true
      }
    }

    if (!hasChecksig && !hasCheckmultisig) {
      issues.push('No signature verification found - anyone can spend!')
    }

    return { hasChecksig, hasCheckmultisig, issues }
  }

  /**
   * Check 2: Stack Depth
   * Verify stack doesn't exceed limits
   */
  auditStackDepth(script: Script): {
    maxDepth: number
    issues: string[]
  } {
    const issues: string[] = []
    let depth = 0
    let maxDepth = 0

    for (const chunk of script.chunks) {
      if (chunk.data) {
        depth++
      } else {
        // Estimate stack changes for opcodes
        depth += this.getStackChange(chunk.op)
      }

      maxDepth = Math.max(maxDepth, depth)

      if (depth > 10000) {
        issues.push('Stack depth exceeds 10,000 items')
      }
    }

    return { maxDepth, issues }
  }

  /**
   * Check 3: Script Size
   * Warn about large scripts (fees)
   */
  auditScriptSize(script: Script): {
    size: number
    issues: string[]
  } {
    const issues: string[] = []
    const size = script.toArray().length

    if (size > 10000) {
      issues.push(`Large script (${size} bytes) - high transaction fees`)
    }

    if (size > 100000) {
      issues.push(`Very large script (${size} bytes) - may not relay`)
    }

    return { size, issues }
  }

  /**
   * Check 4: Locktime Validation
   * Ensure proper locktime checks
   */
  auditLocktimes(script: Script): {
    hasCLTV: boolean
    hasCSV: boolean
    issues: string[]
  } {
    const issues: string[] = []
    let hasCLTV = false
    let hasCSV = false
    let hasDropAfterCLTV = false
    let hasDropAfterCSV = false

    for (let i = 0; i < script.chunks.length; i++) {
      const chunk = script.chunks[i]

      if (chunk.op === OP.OP_CHECKLOCKTIMEVERIFY) {
        hasCLTV = true
        // Check for OP_DROP after CLTV
        if (i + 1 < script.chunks.length &&
            script.chunks[i + 1].op === OP.OP_DROP) {
          hasDropAfterCLTV = true
        }
      }

      if (chunk.op === OP.OP_CHECKSEQUENCEVERIFY) {
        hasCSV = true
        // Check for OP_DROP after CSV
        if (i + 1 < script.chunks.length &&
            script.chunks[i + 1].op === OP.OP_DROP) {
          hasDropAfterCSV = true
        }
      }
    }

    if (hasCLTV && !hasDropAfterCLTV) {
      issues.push('CHECKLOCKTIMEVERIFY should be followed by OP_DROP')
    }

    if (hasCSV && !hasDropAfterCSV) {
      issues.push('CHECKSEQUENCEVERIFY should be followed by OP_DROP')
    }

    return { hasCLTV, hasCSV, issues }
  }

  /**
   * Check 5: Common Mistakes
   */
  auditCommonMistakes(script: Script): string[] {
    const issues: string[] = []

    // Check for OP_RETURN in locking script
    for (const chunk of script.chunks) {
      if (chunk.op === OP.OP_RETURN) {
        issues.push('OP_RETURN in locking script - unspendable')
      }
    }

    // Check for CHECKMULTISIG without OP_0 dummy value
    const hasCheckmultisig = script.chunks.some(c => c.op === OP.OP_CHECKMULTISIG)
    if (hasCheckmultisig) {
      issues.push('Remember: CHECKMULTISIG requires OP_0 dummy value in unlocking script')
    }

    // Check for hash comparisons without VERIFY
    for (let i = 0; i < script.chunks.length - 1; i++) {
      const chunk = script.chunks[i]
      const next = script.chunks[i + 1]

      if ((chunk.op === OP.OP_EQUAL || chunk.op === OP.OP_LESSTHAN) &&
          next.op !== OP.OP_VERIFY && next.op !== OP.OP_IF) {
        issues.push('Comparison result not consumed - may leave incorrect value on stack')
      }
    }

    return issues
  }

  /**
   * Full audit report
   */
  audit(script: Script): {
    passed: boolean
    warnings: string[]
    errors: string[]
  } {
    const warnings: string[] = []
    const errors: string[] = []

    // Run all checks
    const sigCheck = this.auditSignatures(script)
    const stackCheck = this.auditStackDepth(script)
    const sizeCheck = this.auditScriptSize(script)
    const locktimeCheck = this.auditLocktimes(script)
    const mistakeCheck = this.auditCommonMistakes(script)

    // Collect errors
    errors.push(...sigCheck.issues)
    errors.push(...stackCheck.issues.filter(i => i.includes('exceeds')))
    errors.push(...locktimeCheck.issues)

    // Collect warnings
    warnings.push(...sizeCheck.issues)
    warnings.push(...mistakeCheck)

    const passed = errors.length === 0

    return { passed, warnings, errors }
  }

  private getStackChange(opcode: number): number {
    // Simplified - actual implementation more complex
    const stackChanges: Record<number, number> = {
      [OP.OP_DUP]: 1,
      [OP.OP_DROP]: -1,
      [OP.OP_SWAP]: 0,
      [OP.OP_ADD]: -1,
      [OP.OP_EQUAL]: -1,
      [OP.OP_CHECKSIG]: -1,
      // ... etc
    }
    return stackChanges[opcode] || 0
  }
}

// Usage
const auditor = new SecurityAuditor()
const auditReport = auditor.audit(myLockingScript)

if (!auditReport.passed) {
  console.error('Security audit failed:')
  auditReport.errors.forEach(err => console.error('  ✗', err))
}

if (auditReport.warnings.length > 0) {
  console.warn('Security warnings:')
  auditReport.warnings.forEach(warn => console.warn('  ⚠', warn))
}
```

### Manual Security Review Checklist

```markdown
## Script Security Checklist

### Access Control
- [ ] All spending paths require valid signatures
- [ ] Public keys/hashes are properly validated
- [ ] No unintended anyone-can-spend paths
- [ ] Multi-signature thresholds are correct

### Time Locks
- [ ] CHECKLOCKTIMEVERIFY followed by OP_DROP
- [ ] CHECKSEQUENCEVERIFY followed by OP_DROP
- [ ] Timeout values are reasonable
- [ ] Transaction locktime/sequence set correctly

### Stack Safety
- [ ] Stack depth never exceeds 10,000
- [ ] All pushed data is within size limits
- [ ] Stack is properly cleaned up
- [ ] No stack underflow conditions

### Logic
- [ ] All conditional branches properly closed (IF/ENDIF)
- [ ] Comparison results are consumed
- [ ] OP_VERIFY used where appropriate
- [ ] No dead code after OP_RETURN

### Edge Cases
- [ ] Zero value inputs handled
- [ ] Maximum value inputs handled
- [ ] Empty data inputs handled
- [ ] Malformed signatures rejected

### Integration
- [ ] Works with standard wallets
- [ ] Compatible with block explorers
- [ ] Properly calculates fees
- [ ] Handles chain reorganizations
```

## Deployment Strategies

### Testnet First (if available)

```typescript
// Configure for testnet
const TESTNET_CONFIG = {
  network: 'testnet',
  apiUrl: 'https://api.whatsonchain.com/v1/bsv/test',
  faucetUrl: 'https://testnet.satoshisvision.network/faucet'
}

// Deploy to testnet
async function deployToTestnet(template: ScriptTemplate) {
  console.log('Deploying to testnet...')

  // Get testnet coins from faucet
  const testKey = PrivateKey.fromRandom()
  console.log('Test address:', testKey.toAddress())
  console.log('Get testnet coins from:', TESTNET_CONFIG.faucetUrl)

  // Wait for user to fund address
  await waitForFunding(testKey.toAddress())

  // Create test transaction
  const tx = new Transaction()
  // ... build transaction with template ...

  // Broadcast to testnet
  const result = await broadcastToTestnet(tx)
  console.log('Testnet TX:', result.txid)

  return result
}
```

### Mainnet Deployment

```typescript
// Mainnet deployment with safety checks
async function deployToMainnet(
  template: ScriptTemplate,
  config: {
    dryRun?: boolean
    maxFee?: number
    requireConfirmation?: boolean
  }
) {
  // Safety check 1: Audit script
  const auditor = new SecurityAuditor()
  const audit = auditor.audit(template.lock(/* params */))

  if (!audit.passed) {
    throw new Error(`Security audit failed: ${audit.errors.join(', ')}`)
  }

  if (audit.warnings.length > 0) {
    console.warn('⚠ Security warnings:')
    audit.warnings.forEach(w => console.warn('  ', w))
  }

  // Safety check 2: Dry run
  if (config.dryRun) {
    console.log('DRY RUN - Not broadcasting')
    return { txid: 'dry-run', dryRun: true }
  }

  // Safety check 3: Fee limit
  const estimatedFee = calculateFee(template)
  if (config.maxFee && estimatedFee > config.maxFee) {
    throw new Error(`Fee ${estimatedFee} exceeds limit ${config.maxFee}`)
  }

  // Safety check 4: User confirmation
  if (config.requireConfirmation) {
    console.log('\n⚠ MAINNET DEPLOYMENT')
    console.log('Estimated fee:', estimatedFee, 'satoshis')
    console.log('Script size:', template.lock(/* params */).toArray().length, 'bytes')

    const confirmed = await confirm('Deploy to mainnet?')
    if (!confirmed) {
      throw new Error('Deployment cancelled by user')
    }
  }

  // Deploy
  const tx = buildTransaction(template)
  const result = await tx.broadcast()

  console.log('✓ Deployed to mainnet')
  console.log('  TXID:', result.txid)
  console.log('  Explorer:', `https://whatsonchain.com/tx/${result.txid}`)

  return result
}

// Helper: Calculate transaction fee
function calculateFee(template: ScriptTemplate): number {
  const tx = buildTransaction(template)
  const sizeBytes = tx.toHex().length / 2
  const feeRate = 50 // satoshis per KB (current rate)
  return Math.ceil(sizeBytes * feeRate / 1000)
}
```

### Deployment Checklist

```typescript
class DeploymentChecklist {
  private checks: Map<string, boolean> = new Map()

  async run(template: ScriptTemplate): Promise<boolean> {
    console.log('Running deployment checklist...\n')

    await this.check('Unit tests pass', async () => {
      // Run test suite
      const result = await runTests()
      return result.passed
    })

    await this.check('Integration tests pass', async () => {
      const result = await runIntegrationTests()
      return result.passed
    })

    await this.check('Security audit passes', async () => {
      const auditor = new SecurityAuditor()
      const audit = auditor.audit(template.lock(/* params */))
      return audit.passed
    })

    await this.check('Documentation complete', async () => {
      return checkDocumentation(template)
    })

    await this.check('Fee calculation correct', async () => {
      const fee = calculateFee(template)
      return fee > 0 && fee < 100000 // Sanity check
    })

    await this.check('Testnet deployment successful', async () => {
      // Check if testnet deployment exists
      return hasTestnetDeployment(template)
    })

    await this.check('Edge cases handled', async () => {
      return runEdgeCaseTests(template)
    })

    await this.check('Monitoring configured', async () => {
      return hasMonitoring(template)
    })

    // Report results
    console.log('\nChecklist Results:')
    let allPassed = true
    for (const [check, passed] of this.checks) {
      console.log(passed ? '✓' : '✗', check)
      if (!passed) allPassed = false
    }

    return allPassed
  }

  private async check(name: string, fn: () => Promise<boolean>) {
    try {
      const result = await fn()
      this.checks.set(name, result)
    } catch (error) {
      console.error(`  ✗ ${name}:`, error.message)
      this.checks.set(name, false)
    }
  }
}

// Usage
const checklist = new DeploymentChecklist()
const ready = await checklist.run(myTemplate)

if (!ready) {
  throw new Error('Deployment checklist failed - not deploying')
}
```

## Monitoring Deployed Contracts

### Transaction Monitoring

```typescript
class ContractMonitor {
  private contractAddress: string
  private alertThreshold: number

  constructor(address: string, alertThreshold: number = 1000000) {
    this.contractAddress = address
    this.alertThreshold = alertThreshold
  }

  /**
   * Monitor contract balance
   */
  async monitorBalance(): Promise<void> {
    const balance = await this.getBalance()

    if (balance > this.alertThreshold) {
      this.alert(`High balance: ${balance} satoshis`)
    }

    console.log(`Contract balance: ${balance} satoshis`)
  }

  /**
   * Monitor contract spending
   */
  async monitorSpending(): Promise<void> {
    const history = await this.getHistory()

    for (const tx of history) {
      if (this.isSuspicious(tx)) {
        this.alert(`Suspicious transaction: ${tx.txid}`)
      }
    }
  }

  /**
   * Monitor for specific patterns
   */
  async monitorPatterns(pattern: {
    minAmount?: number
    maxAmount?: number
    requiredSigners?: string[]
  }): Promise<void> {
    const recent = await this.getRecentTransactions()

    for (const tx of recent) {
      if (pattern.minAmount && tx.amount < pattern.minAmount) {
        this.alert(`Transaction below minimum: ${tx.txid}`)
      }

      if (pattern.maxAmount && tx.amount > pattern.maxAmount) {
        this.alert(`Transaction above maximum: ${tx.txid}`)
      }

      if (pattern.requiredSigners) {
        const signers = this.extractSigners(tx)
        const hasRequired = pattern.requiredSigners.every(s =>
          signers.includes(s)
        )

        if (!hasRequired) {
          this.alert(`Missing required signer: ${tx.txid}`)
        }
      }
    }
  }

  private async getBalance(): Promise<number> {
    const response = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/address/${this.contractAddress}/balance`
    )
    const data = await response.json()
    return data.confirmed + data.unconfirmed
  }

  private async getHistory(): Promise<any[]> {
    const response = await fetch(
      `https://api.whatsonchain.com/v1/bsv/main/address/${this.contractAddress}/history`
    )
    return await response.json()
  }

  private async getRecentTransactions(): Promise<any[]> {
    const history = await this.getHistory()
    // Return last 24 hours
    const oneDayAgo = Date.now() / 1000 - 86400
    return history.filter(tx => tx.time > oneDayAgo)
  }

  private isSuspicious(tx: any): boolean {
    // Implement suspicious activity detection
    // Example: Large sudden withdrawals, unusual patterns, etc.
    return false
  }

  private extractSigners(tx: any): string[] {
    // Extract addresses that signed transaction
    return []
  }

  private alert(message: string): void {
    console.error('🚨 ALERT:', message)
    // Send notification (email, SMS, webhook, etc.)
  }
}

// Usage
const monitor = new ContractMonitor(
  '1ContractAddressXXXXXXXXXXXXXXXXXX',
  5000000 // Alert if balance exceeds 0.05 BSV
)

// Run monitoring every 5 minutes
setInterval(async () => {
  await monitor.monitorBalance()
  await monitor.monitorSpending()
  await monitor.monitorPatterns({
    maxAmount: 1000000, // 0.01 BSV max per transaction
    requiredSigners: ['1BuyerAddressXXX', '1SellerAddressXXX']
  })
}, 5 * 60 * 1000)
```

## Documentation Best Practices

### Template Documentation

```typescript
/**
 * EscrowTemplate - 2-of-3 multisignature escrow with optional timeout refund
 *
 * @description
 * Creates an escrow contract requiring 2 of 3 signatures to release funds.
 * Optionally includes a timeout after which the buyer can reclaim funds unilaterally.
 *
 * @example
 * ```typescript
 * const escrow = new EscrowTemplate()
 *
 * // Create escrow with 30-day timeout
 * const lock = escrow.lock(
 *   buyerPubKey,
 *   sellerPubKey,
 *   arbiterPubKey,
 *   currentBlock + 4320, // ~30 days
 *   buyerPubKeyHash
 * )
 *
 * // Release funds (buyer + seller)
 * const release = escrow.unlock([buyerKey, sellerKey], false)
 *
 * // Refund after timeout
 * const refund = escrow.unlock([buyerKey], true)
 * ```
 *
 * @security
 * - Buyer timeout must be significantly longer than expected transaction time
 * - All three public keys must be from independent parties
 * - Arbiter should be neutral third party
 *
 * @fees
 * - Locking script: ~150 bytes
 * - Unlocking (multisig): ~150 bytes
 * - Unlocking (refund): ~110 bytes
 *
 * @see https://github.com/your-repo/templates/blob/main/docs/escrow.md
 */
class EscrowTemplate extends BaseTemplate {
  // Implementation...
}
```

## Hands-On Exercises

### Exercise 1: Test Coverage

Achieve 100% test coverage for the AtomicSwapTemplate:
- Unit tests for lock() and unlock()
- Integration tests for full swap cycle
- Property tests for random inputs
- Security audit tests

### Exercise 2: Deployment Pipeline

Create an automated deployment pipeline:
- Run tests
- Security audit
- Testnet deployment
- Verification
- Mainnet deployment with approval

### Exercise 3: Monitoring Dashboard

Build a monitoring dashboard for deployed contracts:
- Real-time balance tracking
- Transaction history
- Alert system
- Analytics and reporting

## Quiz

1. What should always follow CHECKLOCKTIMEVERIFY?
   a) OP_VERIFY
   b) OP_DROP
   c) OP_CHECKSIG
   d) OP_IF

2. What is the maximum stack depth in BSV?
   a) 1,000
   b) 10,000
   c) 100,000
   d) Unlimited

3. Why test on testnet first?
   a) Cheaper fees
   b) No real money at risk
   c) Faster confirmation
   d) All of the above

4. What indicates a security issue in a locking script?
   a) No signature verification
   b) Large script size
   c) Complex logic
   d) Multiple branches

5. When should you deploy to mainnet?
   a) Immediately after coding
   b) After unit tests pass
   c) After full checklist completes
   d) After testnet only

## Key Takeaways

1. **Comprehensive testing prevents costly bugs** in production
2. **Security audits catch vulnerabilities** before deployment
3. **Testnet deployment is essential** for validation
4. **Deployment checklists ensure readiness** for mainnet
5. **Monitoring detects issues early** after deployment
6. **Documentation helps users** integrate templates correctly
7. **Automation reduces human error** in deployment

## Module Complete

You've completed the Smart Contracts and Script Templates module. You now have the skills to:

- Understand Bitcoin Script execution
- Build custom locking patterns
- Create reusable template classes
- Test templates comprehensively
- Deploy safely to mainnet
- Monitor deployed contracts

[→ Return to Module Overview](./README.md)

---

## Additional Resources

- [Bitcoin Script Debugger](https://bitcoinscript.dev/) - Online testing tool
- [BSV Test Framework](https://github.com/bitcoin-sv/test-framework) - Testing utilities
- [WhatsOnChain API](https://developers.whatsonchain.com/) - Block explorer API
- [Script Security Guide](https://wiki.bitcoinsv.io/index.php/Script_security) - Security best practices
