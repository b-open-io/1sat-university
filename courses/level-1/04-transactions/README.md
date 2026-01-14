# Module 4: Transaction Mastery

![Transactions](../../../assets/images/level-1/header-transactions.png)

## Learning Objectives

This module covers:
- The complete structure of Bitcoin transactions
- Building transactions from scratch using @bsv/sdk
- Inputs, outputs, and the UTXO model
- Bitcoin Script opcodes
- Signing transactions with different SIGHASH types
- Calculating fees and broadcasting transactions to the network
- SPV validation and merkle proofs

## Estimated Time: 8-10 hours

## Prerequisites
- Completion of Module 1: Bitcoin Fundamentals
- Completion of Module 2: Development Environment Setup
- Completion of Module 3: Key Management
- Understanding of UTXO model and key pairs
- Bun or Node.js installed

## Transaction Building Notice

**IMPORTANT: This module teaches the foundation of all Bitcoin development.**

- Transactions are the core primitive of Bitcoin
- Everything in Bitcoin - payments, data, smart contracts - uses transactions
- Understanding transaction structure is critical for all advanced topics
- You will write code that creates real transactions on mainnet
- Start with small amounts while learning

## Lessons

### Lesson 4.1: Transaction Structure
[→ Start Lesson](./lesson-01-transaction-structure.md)

**Topics Covered:**
- Transaction version field
- Input and output arrays
- Locktime and nLockTime
- Transaction serialization format
- Transaction ID calculation
- Using @bsv/sdk Transaction class

### Lesson 4.2: Inputs and Outputs
[→ Start Lesson](./lesson-02-inputs-outputs.md)

**Topics Covered:**
- Creating transaction inputs (referencing UTXOs)
- Building transaction outputs (creating new UTXOs)
- scriptPubKey and locking scripts
- scriptSig and unlocking scripts
- Change outputs and UTXO management
- Coin selection algorithms

### Lesson 4.3: Bitcoin Script
[→ Start Lesson](./lesson-03-bitcoin-script.md)

**Topics Covered:**
- Stack-based execution model
- Common opcodes (OP_DUP, OP_HASH160, OP_CHECKSIG)
- P2PKH script breakdown
- OP_RETURN for data storage
- Script validation process
- Custom scripts with @bsv/sdk

### Lesson 4.4: Signing Transactions
[→ Start Lesson](./lesson-04-signing-transactions.md)

**Topics Covered:**
- SIGHASH types (ALL, NONE, SINGLE, ANYONECANPAY)
- Signature creation process
- Multi-signature transactions
- Signature validation
- Malleability and signature grinding
- Using .sign() method in @bsv/sdk

### Lesson 4.5: Broadcasting and Fees
[→ Start Lesson](./lesson-05-broadcasting-fees.md)

**Topics Covered:**
- Fee calculation (satoshis per kilobyte)
- Transaction size estimation
- Broadcasting to BSV network
- SPV validation and merkle proofs
- Transaction confirmation
- Error handling and retry logic

## Hands-On Workshop

### Workshop 4: P2P Transaction Builder
[→ Start Workshop](./workshop-transaction-builder.md)

This workshop covers:
- Build a command-line transaction builder
- Fetch UTXOs from WhatsOnChain API
- Create, sign, and broadcast real transactions
- Implement proper fee calculation
- Handle change outputs correctly
- Add transaction status monitoring

**Duration:** 4-5 hours

## Module Assessment

### Quiz: Transaction Mastery
[→ Take Quiz](./quiz-transactions.md)

- 30 multiple choice questions
- 80% passing score
- Covers transaction structure, scripts, and signing
- Unlimited attempts
- Immediate feedback

### Project: Advanced Transaction Builder
[→ View Project](./project-transaction-builder.md)

Build a production-ready transaction builder that:
- Supports P2PKH payments
- Implements optimal coin selection
- Calculates accurate fees
- Creates multi-output transactions
- Handles OP_RETURN data
- Broadcasts and tracks confirmations

**Estimated Time:** 5-6 hours

## Additional Resources

### Required Reading
- [Bitcoin Transaction Format](https://wiki.bitcoinsv.io/index.php/Bitcoin_Transactions)
- [Bitcoin Script Language](https://wiki.bitcoinsv.io/index.php/Script)
- [SIGHASH Flags](https://wiki.bitcoinsv.io/index.php/SIGHASH_flags)
- [@bsv/sdk Transaction Documentation](https://github.com/bitcoin-sv/ts-sdk)
- [WhatsOnChain API](https://developers.whatsonchain.com/)

### Recommended Videos
- "Bitcoin Script Deep Dive" - BSV Academy
- "Understanding Transaction Validation"
- "Building Your First Transaction"
- "Advanced Script Patterns"

### Technical Resources
- [Bitcoin SV Protocol Specification](https://github.com/bitcoin-sv-specs/protocol)
- [Script Opcodes Reference](https://wiki.bitcoinsv.io/index.php/Opcodes_used_in_Bitcoin_Script)
- [SPV and Merkle Proofs](https://wiki.bitcoinsv.io/index.php/Simplified_Payment_Verification)

### Community Resources
- [BSV Discord #development](https://discord.gg/bsv) - Transaction building help
- [BSV Devs Slack #transactions](https://bsvdevs.slack.com)
- [bitcoin-sv GitHub](https://github.com/bitcoin-sv) - SDK source code

## Module Completion Checklist

- [ ] Complete all 5 lessons
- [ ] Finish the transaction builder workshop
- [ ] Pass the transaction mastery quiz (80%+)
- [ ] Submit the advanced transaction builder project
- [ ] Successfully broadcast a transaction on mainnet
- [ ] Verify transaction in block explorer
- [ ] Understand all SIGHASH types
- [ ] Implement proper fee calculation

## Transaction Best Practices Summary

1. **Always validate inputs** - Verify UTXO existence and amounts
2. **Calculate fees correctly** - Use current network rates
3. **Handle change properly** - Never lose satoshis
4. **Test before broadcast** - Validate transaction structure
5. **Use proper SIGHASH types** - Default to SIGHASH_ALL | SIGHASH_FORKID
6. **Check transaction size** - Estimate fees accurately
7. **Monitor confirmations** - Don't assume instant finality
8. **Keep transaction IDs** - For tracking and debugging

## Level 1 Assessment Preparation

**This module completes Level 1.** After finishing:

You will be ready for the **Level 1 Final Assessment**:
- Build a complete wallet that can send and receive BSV
- Demonstrate key management, address generation, and transaction building
- Create a functional CLI or web interface
- Pass comprehensive testing requirements

## What's Next?

After completing this module and the Level 1 assessment, you will be ready for:
- **Module 5: Data on Bitcoin (BMAP)** - Store data in OP_RETURN outputs
- **Module 6: Identity (BAP)** - Create identity transactions
- **Module 7: NFTs and Ordinals** - Build ordinal transactions
- **Level 2: Building Blocks** - Advanced protocols and applications

---

**Note**: Transactions are the building blocks of everything in Bitcoin. Master this module and you will understand how all BSV applications work under the hood. Every payment, every data inscription, every smart contract - it's all transactions.

**Warning**: Always start with small amounts on mainnet. A mistake in transaction building can result in lost funds. Test thoroughly, validate all inputs, and double-check your code before broadcasting transactions with significant value.
