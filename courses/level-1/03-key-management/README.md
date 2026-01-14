# Module 3: Key Management

![Key Management](../../../assets/images/level-1/header-key-management.png)

## Learning Objectives

This module covers:
- Private/public key cryptography and how it secures Bitcoin
- Generating and managing cryptographic keys using @bsv/sdk
- HD wallet derivation following BIP32/44 standards
- WIF format and different address types
- Secure key storage and backup using bitcoin-backup
- Creating and restoring wallets from mnemonic phrases

## Estimated Time: 6-8 hours

## Prerequisites
- Completion of Module 1: Bitcoin Fundamentals
- Completion of Module 2: Development Environment Setup
- Basic understanding of cryptography concepts
- Bun or Node.js installed

## Security Notice

**CRITICAL: This module deals with private keys - the foundation of Bitcoin security.**

- Private keys control access to funds - losing them means losing your Bitcoin
- Never share private keys with anyone
- Never commit private keys to version control
- Always use secure backup methods
- Practice with small amounts on mainnet first

## Lessons

### Lesson 3.1: Private and Public Key Pairs
[→ Start Lesson](./lesson-01-private-public-keys.md)

**Topics Covered:**
- Elliptic curve cryptography (secp256k1)
- Generating private keys securely
- Deriving public keys from private keys
- Key compression and formats
- Using @bsv/sdk PrivateKey and PublicKey classes

### Lesson 3.2: HD Wallets and Derivation
[→ Start Lesson](./lesson-02-hd-wallets.md)

**Topics Covered:**
- Hierarchical Deterministic (HD) wallet concept
- BIP32 extended keys (xprv, xpub)
- BIP44 derivation paths
- Creating child keys from master keys
- Use cases for key derivation

### Lesson 3.3: WIF and Address Formats
[→ Start Lesson](./lesson-03-wif-addresses.md)

**Topics Covered:**
- Wallet Import Format (WIF) specification
- Base58Check encoding
- P2PKH addresses
- Different address types and their uses
- Converting between formats with @bsv/sdk

### Lesson 3.4: Secure Key Storage
[→ Start Lesson](./lesson-04-secure-storage.md)

**Topics Covered:**
- bitcoin-backup library for encryption
- AES-256-GCM encryption standards
- Type 42 backup format
- PBKDF2 key derivation
- Secure passphrase practices

### Lesson 3.5: Recovery and Mnemonics
[→ Start Lesson](./lesson-05-recovery-mnemonics.md)

**Topics Covered:**
- BIP39 mnemonic phrases
- Seed generation from mnemonics
- Recovery procedures
- Multi-signature basics
- Key rotation strategies

## Hands-On Workshop

### Workshop 3: Building a Wallet Library
[→ Start Workshop](./workshop-wallet-library.md)

This workshop covers:
- Create a TypeScript wallet class
- Implement key generation and derivation
- Add secure backup and recovery features
- Build a CLI tool for wallet management
- Test wallet operations on mainnet

**Duration:** 3-4 hours

## Module Assessment

### Quiz: Key Management Fundamentals
[→ Take Quiz](./quiz-key-management.md)

- 25 multiple choice questions
- 80% passing score
- Covers all security best practices
- Unlimited attempts
- Immediate feedback

### Project: Personal Wallet Manager
[→ View Project](./project-wallet-manager.md)

Build a secure wallet management application that:
- Generates new wallets with HD derivation
- Exports/imports wallets using encrypted backups
- Supports mnemonic phrase recovery
- Displays addresses for different derivation paths
- Includes comprehensive security features

**Estimated Time:** 4-5 hours

## Additional Resources

### Required Reading
- [BIP32: Hierarchical Deterministic Wallets](https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki)
- [BIP39: Mnemonic Code for Generating Keys](https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki)
- [BIP44: Multi-Account Hierarchy](https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki)
- [@bsv/sdk Documentation](https://github.com/bitcoin-sv/ts-sdk)
- [bitcoin-backup Documentation](https://github.com/bitcoin-sv/bitcoin-backup)

### Recommended Videos
- "Understanding Bitcoin Keys" - BSV Academy
- "HD Wallets Explained" - Technical deep dive
- "Security Best Practices for Bitcoin Developers"

### Security Resources
- [OWASP Cryptographic Storage](https://owasp.org/www-project-cheat-sheets/cheatsheets/Cryptographic_Storage_Cheat_Sheet)
- [Key Management Best Practices](https://csrc.nist.gov/publications/detail/sp/800-57-part-1/rev-5/final)

### Community Resources
- [BSV Discord #development](https://discord.gg/bsv) - Get help with key management
- [BSV Devs Slack #security](https://bsvdevs.slack.com) - Security discussions
- [bitcoin-sv GitHub](https://github.com/bitcoin-sv) - Source code and examples

## Module Completion Checklist

- [ ] Complete all 5 lessons
- [ ] Finish the wallet library workshop
- [ ] Pass the key management quiz (80%+)
- [ ] Submit the wallet manager project
- [ ] Read all BIP specifications (32, 39, 44)
- [ ] Practice creating encrypted backups
- [ ] Test wallet recovery procedures
- [ ] Review security best practices checklist

## Security Best Practices Summary

1. **Never expose private keys** - Keep them encrypted at rest
2. **Use strong passphrases** - Minimum 12 characters, mixed case, symbols
3. **Backup your backups** - Multiple secure locations
4. **Test recovery procedures** - Before storing significant funds
5. **Use HD wallets** - Never reuse addresses
6. **Separate hot/cold storage** - Keep most funds in cold storage
7. **Audit your code** - Security review before production
8. **Stay updated** - Follow security advisories

## What's Next

After completing this module, you'll be ready for:
- **Module 4: Transaction Mastery** - Build and sign transactions with your keys
- **Module 5: Data on Bitcoin (BMAP)** - Use keys to sign data transactions
- **Module 6: Identity (BAP)** - Create identity keys and attestations

---

Security is not optional in Bitcoin development. A single mistake with key management can result in permanent loss of funds. Always practice with small amounts first.
