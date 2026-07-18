# Module 8: Bitcoin Authentication Systems

![Authentication](../../../assets/images/level-2/header-authentication.png)

## Learning Objectives

- Understand BSM, BRC-77, AIP, and SIGMA without conflating them
- Implement secure session management with refresh tokens
- Integrate Bitcoin authentication with OAuth flows
- Build multi-device authentication systems with key synchronization
- Apply production-grade security practices (rate limiting, CORS, security headers)

**Estimated Time:** 8-10 hours

## Prerequisites
- Completed Module 1-7 (Bitcoin fundamentals through Ordinals)
- Understanding of private/public key cryptography
- Basic knowledge of HTTP authentication and REST APIs
- Familiarity with session management concepts

## Lessons

### Lesson 8.1: Message Signing and Verification
[→ Start Lesson](./lesson-01-message-signing.md)

**Topics Covered:**
- Bitcoin Signed Message (BSM) protocol
- BRC-77 modern signing standard
- Using bitcoin-auth library for token generation
- Server-side signature verification
- Comparing BSM, BRC-77, AIP, and SIGMA
- Generating BRC-77 tokens with a BRC-100 wallet via `@1sat/actions`

### Lesson 8.2: Session Management
[→ Start Lesson](./lesson-02-session-management.md)

**Topics Covered:**
- Session token generation and validation
- Refresh token patterns
- Token expiration and rotation
- Secure storage (httpOnly cookies vs localStorage)
- Session revocation and logout

### Lesson 8.3: OAuth Integration
[→ Start Lesson](./lesson-03-oauth-integration.md)

**Topics Covered:**
- Bitcoin-auth with OAuth 2.0 flows
- Authorization code grant
- Client credentials for server-to-server auth
- JWT integration with Bitcoin signatures
- Building authentication middleware

### Lesson 8.4: Multi-Device Support
[→ Start Lesson](./lesson-04-multi-device.md)

**Topics Covered:**
- Device linking and registration
- Key synchronization patterns
- Cross-device session management
- Hardware wallet integration
- Secure key backup and recovery

### Lesson 8.5: Security Best Practices
[→ Start Lesson](./lesson-05-security-practices.md)

**Topics Covered:**
- Rate limiting strategies
- CORS configuration for Bitcoin auth
- Security headers (CSP, HSTS, etc.)
- Protection against replay attacks
- Audit logging and monitoring

## Hands-On Workshops

### Workshop 8A: Bitcoin Auth API
[→ Start Workshop](./workshop-auth-api.md)

Build a REST API with Bitcoin authentication:
- User registration with Bitcoin keys
- Login via message signing
- Protected endpoints with token validation
- Session management

**Duration:** 2 hours

### Workshop 8B: Multi-Device Auth System
[→ Start Workshop](./workshop-multi-device.md)

Implement multi-device authentication:
- Device registration flow
- QR code device linking
- Session synchronization
- Device revocation

**Duration:** 3 hours

### Workshop 8C: Production Security Hardening
[→ Start Workshop](./workshop-security-hardening.md)

Secure a production auth system:
- Rate limiting implementation
- CORS and security headers
- Attack mitigation
- Monitoring and alerting

**Duration:** 2 hours

## Module Assessment

### Quiz: Bitcoin Authentication
[→ Take Quiz](./quiz-authentication.md)

- 25 multiple choice questions
- Authentication protocols
- Security best practices
- Implementation patterns
- 80% passing score

### Project: Authenticated Web Application
[→ View Project](./project-authenticated-app.md)

Build a complete authenticated web application featuring:
- Bitcoin-based user registration and login
- Session management with refresh tokens
- Multi-device support
- OAuth integration
- Production-grade security

**Estimated Time:** 8-10 hours
**Technologies:** Next.js/Hono, `bitcoin-auth`, `@1sat/actions`, `@bsv/sdk`

## Additional Resources

### Official Documentation
- [bitcoin-auth npm package](https://www.npmjs.com/package/bitcoin-auth) - Core library
- [BRC-77 Specification](https://brc.dev/77) - Modern signing standard
- [BSM Protocol](https://bitcoinfiles.com/t/8c5f5a84-6a79-46b5-b14e-cbd5341e5ac4) - Legacy standard
- [Sigma Auth](https://auth.sigmaidentity.com) - Reference implementation

### Development Libraries
- [bitcoin-auth](https://www.npmjs.com/package/bitcoin-auth) - Authentication library
- [@bsv/sdk](https://www.npmjs.com/package/@bsv/sdk) - Core SDK
- [jose](https://www.npmjs.com/package/jose) - JWT utilities

### Community Resources
- [Discord: #authentication](https://discord.gg/1sat) - Developer discussions
- [GitHub Examples](https://github.com/bitcoin-sv/bitcoin-auth) - Code repositories
- [Security Best Practices](https://docs.bsvblockchain.org/security) - Guidelines

### Advanced Topics
- [Threshold Signatures](https://docs.bsvblockchain.org/threshold-signatures) - Multi-party auth
- [Hardware Wallet Integration](https://docs.bsvblockchain.org/hardware-wallets) - Secure signing
- [Zero-Knowledge Proofs](https://docs.bsvblockchain.org/zkp) - Privacy-preserving auth

## Real-World Examples

### Successful Authentication Systems
1. **Sigma Identity**
   - Bitcoin-based identity platform
   - Multi-device support
   - Social graph integration

2. **BSocial**
   - Decentralized social authentication
   - Cross-platform sessions
   - OAuth integration

3. **Yours Wallet**
   - Browser extension authentication
   - Domain whitelisting
   - Auto-disconnect security

4. **Enterprise Systems**
   - API authentication for BSV services
   - Service-to-service auth
   - Audit logging

## Module Completion Checklist

- [ ] Complete all 5 lessons
- [ ] Finish 3 hands-on workshops
- [ ] Pass the authentication quiz (80%+)
- [ ] Submit authenticated app project
- [ ] Implement both BSM and BRC-77 auth
- [ ] Build multi-device authentication
- [ ] Join authentication community discussions

## Key Concepts to Master

### Technical Concepts
- **Message Signing**: How Bitcoin signatures authenticate users
- **Token Schemes**: BSM and BRC-77 request-authentication formats
- **On-chain Authorship**: AIP and SIGMA solve different transaction-proof problems
- **Session Management**: Secure token storage and rotation
- **OAuth Flows**: Integration with existing auth systems
- **Security Headers**: Protection against common attacks

### Practical Skills
- Generating authentication tokens with bitcoin-auth
- Generating wallet-backed BRC-77 tokens with `@1sat/actions`
- Verifying signatures server-side
- Implementing session refresh logic
- Configuring CORS and rate limiting
- Building multi-device authentication

### Business Understanding
- Authentication UX best practices
- Compliance requirements (GDPR, etc.)
- Security audit considerations
- Scalability planning
- Cost of session storage

## What's Next

After completing this module, you can move on to:
- **Level 2 Assessment** - Build a social media DApp with identity and content
- **Module 9: Real-time Data** - JungleBus and streaming
- **Level 4: Production Applications** - Scaling authentication systems

---

## Four Signing Layers

| Mechanism | What it proves | Where it appears | Do not confuse it with |
|---|---|---|---|
| BSM | Control of a key over arbitrary message bytes | Compact Bitcoin Signed Message signatures; `signBsm` | An HTTP token envelope or transaction authorship protocol |
| BRC-77 | Authorship of a request-bound payload | HTTP auth tokens binding path, timestamp, and body hash | AIP or SIGMA on-chain suffixes |
| AIP | Author identity for preceding BitCom/OP_RETURN fields | `15Pci...` suffix with algorithm, address, signature | SIGMA; it does not bind authorship to a transaction input |
| SIGMA | Script authorship bound to transaction input context | `SIGMA BSM <address> <signature> <vin>` | Plain BSM; `BSM` is the algorithm inside the SIGMA protocol |

Choose the mechanism from the proof you need. BRC-77 is the primary request
authentication path in this module; AIP and SIGMA are included so their names
and signatures are never treated as interchangeable.

**Goal:** By the end of this module, you should be able to implement production-ready Bitcoin authentication for any web application, understanding both the cryptographic foundations and practical security considerations.
