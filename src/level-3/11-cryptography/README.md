# Module 11: Advanced Cryptography

![Cryptography](../../../assets/images/level-3/header-cryptography.png)

## Overview

This module covers advanced cryptographic techniques for building secure BSV applications: Sigma Protocol signatures, encrypted communications, and multi-party computation.

## Learning Objectives

After this module, you will be able to:

- Implement Sigma Protocol signatures for transaction-bound authentication
- Create threshold signature schemes for shared custody
- Apply zero-knowledge proof concepts to BSV applications
- Build encrypted communication systems using ECIES
- Design multi-party computation protocols for secure key generation

## Prerequisites

Before starting this module, you should:

- Understand Bitcoin transaction structure (Level 1)
- Be familiar with `@bsv/sdk` for transaction building (Level 1)
- Know basic public key cryptography concepts
- Have completed Module 8 (Authentication Systems) or equivalent

## Module Structure

### Lesson 1: Sigma Protocol Basics
**Duration:** 2-3 hours

Learn SIGMA transaction-bound authorship and distinguish it from BSM message
signing, BRC-77 HTTP authentication, and AIP OP_RETURN author identity.

**Key Topics:**
- Transaction-bound signatures
- BSM (Bitcoin Signed Message) algorithm
- BRC-77 request authentication as a separate signing layer
- AIP identity suffixes versus SIGMA input-bound authorship
- Using `sigma-protocol` library
- Multi-signature outputs

### Lesson 2: Threshold Signatures
**Duration:** 2-3 hours

Explore threshold signature schemes (t-of-n) where multiple parties must cooperate to sign transactions. Perfect for escrow, multi-sig wallets, and organizational security.

**Key Topics:**
- Threshold cryptography fundamentals
- Shamir's Secret Sharing
- Multi-party signing protocols
- Practical BSV implementations
- Recovery and key rotation

### Lesson 3: Zero-Knowledge Proofs
**Duration:** 2-3 hours

Understand zero-knowledge proof concepts and their practical applications on BSV. Learn when ZK proofs are useful and how to implement simple proof systems.

**Key Topics:**
- ZK proof fundamentals
- Interactive vs non-interactive proofs
- Range proofs and commitments
- Privacy-preserving transactions
- Practical BSV use cases

### Lesson 4: Encrypted Communications
**Duration:** 2-3 hours

Master ECIES (Elliptic Curve Integrated Encryption Scheme) for end-to-end encrypted messaging. Build secure communication channels using BSV keys.

**Key Topics:**
- ECDH (Elliptic Curve Diffie-Hellman)
- AES-256-GCM encryption
- Ephemeral key generation
- Message authentication
- Wallet integration

### Lesson 5: Multi-Party Computation
**Duration:** 2-3 hours

Learn multi-party computation (MPC) techniques for secure collaborative operations without revealing private data. Generate and use keys across multiple parties.

**Key Topics:**
- MPC fundamentals
- Distributed key generation
- Secure multi-party signing
- Verifiable secret sharing
- Production MPC patterns

## Weekend Project: Private Messaging System

Build a complete end-to-end encrypted messaging system on BSV:

**Requirements:**
- User registration with BAP identity
- ECIES encryption for messages
- Sigma Protocol signatures for authenticity
- On-chain message storage
- Decryption with recipient's private key

**Bonus Features:**
- Group messaging with threshold encryption
- Message expiry and auto-deletion
- Read receipts with privacy
- Zero-knowledge proof of message existence

## Tools & Libraries

You'll use these throughout the module:

```bash
# Core SDK
bun add @bsv/sdk

# Sigma Protocol
bun add sigma-protocol

# Current wallet-backed actions
bun add @1sat/actions
```

## Assessment

### Daily Quizzes (5 x 2% = 10%)
Short quizzes after each lesson to reinforce key concepts.

### Hands-on Exercises (20%)
Practical coding exercises throughout each lesson.

### Weekend Project (10%)
Build the Private Messaging System with all required features.

### Passing Score
70% or higher to pass this module.

## Additional Resources

### Documentation
- [BRC-77 Specification](https://brc.dev/77)
- [Sigma Protocol GitHub](https://github.com/bitcoin-sv/sigma-protocol)
- [@bsv/sdk Cryptography Docs](https://docs.bsvblockchain.org/sdk)

### Example Code
- `examples/` - Reference implementations for each lesson
- `exercises/` - Starter code for hands-on practice

### Community Support
- Discord: #level-3-cryptography channel
- Weekly office hours: Thursdays 2pm UTC
- Study groups: Sign up in Discord

## Tips for Success

1. **Practice cryptography safely** - Use test keys, never production wallets
2. **Understand the math** - Don't just copy code, understand the principles
3. **Test thoroughly** - Crypto bugs can be catastrophic
4. **Start simple** - Build complexity incrementally
5. **Ask questions** - Cryptography is complex, use Discord support

## Getting Started

Start with [Lesson 1: Sigma Protocol Basics](./lesson-01-sigma-protocol.md).

---

**Security Warning:** This module covers production cryptography. Always:
- Audit code before production use
- Use established libraries over custom implementations
- Test extensively with non-production keys
- Follow security best practices
- Get professional security review for production systems

One cryptographic mistake can compromise an entire system. When in doubt, ask for help.
