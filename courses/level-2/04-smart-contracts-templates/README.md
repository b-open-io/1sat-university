# Module 4: Smart Contracts & Script Templates

![Smart Contracts](../../../assets/images/level-2/header-smart-contracts.png)

## Learning Objectives

- Understand Bitcoin Script and smart contract capabilities on BSV
- Master script fundamentals including P2PKH and P2SH patterns
- Build custom locking patterns with hash puzzles and timelocks
- Create reusable transaction templates using @bsv/sdk
- Implement production-ready escrow, atomic swap, and payment channel templates
- Test, audit, and deploy templates safely to mainnet
- Integrate protocol templates (AIP, MAP, SIGMA)

**Estimated Time:** 10-12 hours

## Prerequisites
- Completed Module 1-3 (Bitcoin fundamentals through Ordinals)
- Understanding of Bitcoin transaction structure
- Knowledge of TypeScript programming
- Familiarity with @bsv/sdk basics

## Lessons

### Lesson 4.1: Bitcoin Script Fundamentals
[→ Start Lesson](./lesson-01-script-fundamentals.md)

**Topics Covered:**
- Stack-based execution model
- Essential opcodes (stack, arithmetic, crypto, flow control)
- P2PKH (Pay to Public Key Hash) deep dive
- P2SH (Pay to Script Hash) patterns
- Script verification and debugging
- Script limits and constraints

**Duration:** 2 hours

### Lesson 4.2: Advanced Locking Patterns
[→ Start Lesson](./lesson-02-locking-patterns.md)

**Topics Covered:**
- Hash Time-Locked Contracts (HTLC)
- Absolute time locks (CHECKLOCKTIMEVERIFY)
- Relative time locks (CHECKSEQUENCEVERIFY)
- Multi-signature scripts (M-of-N)
- Escrow contracts with timeout refunds
- Atomic swap mechanics
- Composite locking patterns

**Duration:** 2.5 hours

### Lesson 4.3: TypeScript Templates
[→ Start Lesson](./lesson-03-ts-templates.md)

**Topics Covered:**
- ScriptTemplate interface design
- Built-in templates (P2PKH, PushDrop)
- Creating custom template classes
- Template composition patterns
- Error handling and validation
- Fee estimation
- Performance optimization

**Duration:** 2.5 hours

### Lesson 4.4: Common Template Patterns
[→ Start Lesson](./lesson-04-template-patterns.md)

**Topics Covered:**
- Production-ready escrow templates
- Atomic swap template implementation
- Payment channel templates
- AIP (Author Identity Protocol) integration
- MAP (Magic Attribute Protocol) metadata
- SIGMA protocol for ordinals
- Combining templates for complex contracts

**Duration:** 2.5 hours

### Lesson 4.5: Testing and Deployment
[→ Start Lesson](./lesson-05-testing-deployment.md)

**Topics Covered:**
- Unit testing with Bun
- Integration and property-based testing
- Security auditing (signatures, stack depth, common vulnerabilities)
- Deployment strategies (testnet, mainnet)
- Monitoring deployed contracts
- Documentation best practices
- Production deployment checklist

**Duration:** 2.5 hours

## Hands-On Workshops

### Workshop 4A: Custom Escrow Template
[→ Start Workshop](./workshop-escrow-template.md)

Build a production-ready escrow template with:
- 2-of-3 multisignature (buyer, seller, arbiter)
- Automatic timeout refund
- Staged fund releases
- Full test coverage
- Security audit

**Duration:** 3 hours

### Workshop 4B: Atomic Swap Implementation
[→ Start Workshop](./workshop-atomic-swap.md)

Implement atomic swap templates for:
- Cross-chain BSV/BTC swaps
- Same-chain token swaps
- Hash lock coordination
- Timeout safety mechanisms
- Complete swap protocol

**Duration:** 3 hours

### Workshop 4C: Payment Channel System
[→ Start Workshop](./workshop-payment-channels.md)

Build a Lightning-style payment channel:
- Bidirectional channels
- State updates
- Cooperative and unilateral close
- Dispute resolution
- Channel monitoring

**Duration:** 4 hours

## Module Assessment

### Quiz: Smart Contracts and Templates
[→ Take Quiz](./quiz-contracts-templates.md)

- 25 multiple choice questions
- Script execution scenarios
- Template pattern identification
- Security vulnerability recognition
- Deployment best practices
- 80% passing score

### Project: Multi-Party Escrow Platform
[→ View Project](./project-escrow-platform.md)

Build a complete escrow platform featuring:
- Multiple escrow types (2-of-3, timed, staged)
- Web interface for creating/managing escrows
- Real-time status monitoring
- Automated refunds and releases
- Transaction history and analytics
- Full test suite and documentation

**Estimated Time:** 12-15 hours
**Technologies:** @bsv/sdk, Next.js, TypeScript, Bun

## Additional Resources

### Official Documentation
- [Bitcoin Script Reference](https://wiki.bitcoinsv.io/index.php/Script) - Complete opcode reference
- [BSV TypeScript SDK](https://docs.bsvblockchain.org/) - Official SDK documentation
- [ts-templates Repository](https://github.com/bitcoin-sv/ts-templates) - Reference implementations
- [Script Playground](https://bitcoinscript.dev/) - Interactive script testing

### Development Tools
- [Bitcoin Script Debugger](https://bitcoinscript.dev/) - Step-by-step execution
- [WhatsOnChain API](https://developers.whatsonchain.com/) - Block explorer API
- [Bun Test Runner](https://bun.sh/docs/cli/test) - Fast testing framework
- [BSV Test Framework](https://github.com/bitcoin-sv/test-framework) - Testing utilities

### Community Resources
- [BSV Developers Discord](https://discord.gg/bsv) - Developer community
- [Bitcoin SV Wiki](https://wiki.bitcoinsv.io/) - Technical documentation
- [GitHub Discussions](https://github.com/bitcoin-sv/ts-sdk/discussions) - SDK Q&A
- [Stack Overflow - BSV](https://stackoverflow.com/questions/tagged/bitcoin-sv) - Programming questions

### Protocol Specifications
- [AIP Specification](https://github.com/BitcoinFiles/AUTHOR_IDENTITY_PROTOCOL) - Author identity
- [MAP Specification](https://github.com/rohenaz/MAP) - Metadata protocol
- [BIP 65: CHECKLOCKTIMEVERIFY](https://github.com/bitcoin/bips/blob/master/bip-0065.mediawiki)
- [BIP 112: CHECKSEQUENCEVERIFY](https://github.com/bitcoin/bips/blob/master/bip-0112.mediawiki)

## Real-World Examples

### Production Smart Contracts
1. **RelayX Exchange**
   - Order book implementation
   - Atomic swap mechanics
   - Fee distribution

2. **Tokenized Platform**
   - Contract management
   - Multi-signature authorization
   - State machine contracts

3. **Haste Gaming**
   - Instant payouts
   - Fair play verification
   - Tournament mechanics

4. **Supply Chain Tracking**
   - Product provenance
   - Ownership transfers
   - Quality verification

## Template Pattern Library

### Basic Patterns
- **P2PKH**: Standard payments (lesson 4.1)
- **P2MS**: Multi-signature wallets (lesson 4.2)
- **HTLC**: Hash time-locked contracts (lesson 4.2)
- **CLTV**: Absolute time locks (lesson 4.2)
- **CSV**: Relative time locks (lesson 4.2)

### Data Patterns
- **PushDrop**: Embed data with payment (lesson 4.3)
- **OP_RETURN**: Store arbitrary data (lesson 4.1)
- **MAP**: Structured metadata (lesson 4.4)
- **AIP**: Author signatures (lesson 4.4)
- **SIGMA**: Ordinal signatures (lesson 4.4)

### Advanced Patterns
- **Escrow**: Multi-party agreements (lesson 4.4)
- **Atomic Swaps**: Cross-chain trading (lesson 4.4)
- **Payment Channels**: Instant micro-payments (lesson 4.4)
- **State Machines**: Multi-step workflows (lesson 4.2)
- **Oracle Contracts**: External data integration (lesson 4.2)

## Module Completion Checklist

- [ ] Complete all 5 lessons
- [ ] Finish 3 hands-on workshops
- [ ] Pass the smart contracts quiz (80%+)
- [ ] Submit escrow platform project
- [ ] Build at least 3 custom templates
- [ ] Write comprehensive test suites
- [ ] Perform security audit on templates
- [ ] Deploy template to mainnet
- [ ] Document template usage

## Key Concepts to Master

### Script Fundamentals
- **Stack Operations**: Push, pop, duplicate, swap, rotate
- **Arithmetic**: Addition, multiplication, comparison
- **Cryptographic**: SHA256, HASH160, signature verification
- **Control Flow**: IF/ELSE/ENDIF, VERIFY, RETURN
- **Locktime**: CHECKLOCKTIMEVERIFY, CHECKSEQUENCEVERIFY

### Template Architecture
- **ScriptTemplate Interface**: lock() and unlock() methods
- **Unlocking Script Template**: sign() and estimateLength()
- **Parameter Validation**: Input sanitization and bounds checking
- **Error Handling**: Graceful failure modes
- **Composition**: Combining multiple templates

### Security Best Practices
- **Signature Verification**: Always require valid signatures
- **Stack Safety**: Avoid underflow/overflow conditions
- **Locktime Safety**: Proper timeout ordering
- **Fee Management**: Accurate fee estimation
- **Testing**: Comprehensive coverage of edge cases

## What's Next

After completing this module, you can move on to:
- **Module 5: Real-Time Systems** - WebSocket integrations, live updates
- **Module 6: Authentication & Identity** - BAP, Sigma Identity, oauth
- **Level 3: Advanced Development** - Production applications
- **Specialized Tracks**: DeFi protocols, Gaming platforms, Enterprise solutions

---

**Tip:** Start with Bitcoin Script fundamentals and work through each lesson sequentially. The concepts build on each other, and understanding the execution model is crucial for debugging templates.

**Goal:** By the end of this module, you should be able to design, implement, test, and deploy production-ready smart contract templates that leverage BSV's unbounded scaling and data capabilities.

---

## Module Statistics

- **Lessons:** 5
- **Workshops:** 3
- **Code Examples:** 50+
- **Quiz Questions:** 25
- **Project Complexity:** Intermediate to Advanced
- **Estimated Completion:** 10-12 hours of focused study
- **Practical Skills:** Template development, security auditing, mainnet deployment
