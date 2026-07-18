# Module 2: Development Environment Setup

![Development Setup](../../../assets/images/level-1/header-development-setup.png)

## Learning Objectives

This module covers:
- Setting up a BSV development environment with Bun and Node.js
- Configuring your IDE with BSV-specific extensions and tools
- The differences between @bsv/sdk (TypeScript) and go-sdk
- Installing and using the `@1sat/cli` toolchain
- Writing and running your first BSV program
- Debugging BSV applications

## Estimated Time: 5-7 hours

## Prerequisites
- Completed Module 1: Bitcoin Fundamentals
- Basic understanding of JavaScript or TypeScript
- Command line proficiency
- A computer with macOS, Linux, or Windows

## Lessons

### Lesson 2.1: Installing Bun and Node.js
[→ Start Lesson](./lesson-01-installing-bun-nodejs.md)

**Topics Covered:**
- Why Bun for BSV development
- Installing Bun on macOS, Linux, and Windows
- Node.js installation (for compatibility)
- Verifying your installation
- Package manager basics

### Lesson 2.2: IDE Setup
[→ Start Lesson](./lesson-02-ide-setup.md)

**Topics Covered:**
- VS Code vs Cursor for BSV development
- Essential extensions for blockchain development
- Code formatting with Biome
- Git integration
- Terminal configuration

### Lesson 2.3: BSV SDKs Overview
[→ Start Lesson](./lesson-03-bsv-sdks-overview.md)

**Topics Covered:**
- @bsv/sdk for TypeScript/JavaScript
- go-sdk for Go developers
- When to use each SDK
- Package installation and configuration
- Understanding SDK documentation

### Lesson 2.4: Your First BSV Program
[→ Start Lesson](./lesson-04-first-bsv-program.md)

**Topics Covered:**
- Creating a new BSV project
- Generating keypairs
- Creating a simple transaction
- Working with addresses
- Running your first program

### Lesson 2.5: Debugging BSV Applications
[→ Start Lesson](./lesson-05-debugging.md)

**Topics Covered:**
- Common BSV development errors
- Using console logging effectively
- Debugging tools in VS Code
- Transaction inspection tools
- Error handling patterns

### Lesson 2.6: The 1Sat CLI
[→ Start Lesson](./lesson-06-1sat-cli.md)

**Topics Covered:**
- Installing or running `@1sat/cli` with Bun
- Initializing and inspecting a wallet
- Sending BSV from the command line
- Listing and minting ordinals
- Inspecting BSV21 tokens and managing BAP identity
- Scanning and sweeping wallet assets

## Hands-On Workshop

### Workshop 2: "Hello BSV" Message
[→ Start Workshop](./workshop-hello-bsv.md)

This workshop covers:
- Set up a complete BSV project from scratch
- Create a transaction with embedded data
- Broadcast your first message to the BSV blockchain
- Verify your transaction on WhatsOnChain
- Read data back from the blockchain

**Duration:** 2 hours

## Module Assessment

### Quiz: Development Environment
[→ Take Quiz](./quiz-dev-environment.md)

- 15 multiple choice questions
- 80% passing score
- Unlimited attempts
- Immediate feedback

### Project: BSV Developer Toolkit
[→ View Project](./project-dev-toolkit.md)

Build a command-line toolkit that:
- Generates new keypairs with proper formatting
- Converts between WIF and hex formats
- Derives addresses from public keys
- Displays detailed key information
- Saves keys securely

**Estimated Time:** 3-4 hours

## Additional Resources

### Required Reading
- [@bsv/sdk Documentation](https://docs.bsvblockchain.org/sdk) - Official TypeScript SDK docs
- [Bun Documentation](https://bun.sh/docs) - Modern JavaScript runtime
- [BSV Technical Standards](https://tsc.bitcoinassociation.net/) - Official specifications

### Recommended Tools
- [WhatsOnChain](https://whatsonchain.com) - BSV blockchain explorer
- [1Sat Ordinals](https://1satordinals.com) - NFT marketplace and tools
- [Bitails](https://bitails.io) - Transaction builder and debugger

### Community Resources
- [BSV Discord #development](https://discord.gg/bsv) - Get help with setup
- [GitHub: @bsv/sdk](https://github.com/bitcoin-sv/ts-sdk) - Source code and examples
- [BSV Academy](https://bsvacademy.io) - Additional courses

## Module Completion Checklist

- [ ] Install Bun and Node.js successfully
- [ ] Set up IDE with recommended extensions
- [ ] Install @bsv/sdk package
- [ ] Complete all 6 lessons
- [ ] Finish the "Hello BSV" workshop
- [ ] Pass the development environment quiz (80%+)
- [ ] Submit the BSV Developer Toolkit project
- [ ] Successfully broadcast a transaction to mainnet

## What's Next

After completing this module, you'll be ready for:
- **Module 3: Key Management** - Secure cryptographic operations
- **Module 4: Transaction Mastery** - Build complex transactions
- **Module 5: Data on Bitcoin** - BMAP protocol implementation

---

Take time to get comfortable with your development environment now. A well-configured setup will save you hours of frustration later.

## Learning Path Guidance

### For Frontend Developers
Focus on: Lesson 2.1, 2.2, 2.4 with TypeScript emphasis
Skip: Go SDK sections
Extra practice: Browser-based BSV applications

### For Backend Developers
Focus on: All lessons with Go SDK exploration
Extra practice: Node.js server integration

### For Full-Stack Developers
Complete all lessons and both SDK sections
Extra practice: Cross-platform compatibility testing
