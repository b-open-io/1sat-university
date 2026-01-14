# 1Sat University Course Planning Document

## Phase 1: Content Analysis & Organization

### Repository Mapping to Course Modules

#### Level 1: Foundations (Beginner)
**Goal**: Understand Bitcoin basics and set up development environment

**Source Repositories**:
- `bitcoin-auth` → Basic key management and signatures
- `bitcoin-backup` → Secure key storage fundamentals
- `ts-sdk` / `go-sdk` → SDK basics and getting started
- `bit` → Python basics for Bitcoin (alternative path)

**Modules**:
1. **Bitcoin Fundamentals**
   - What is Bitcoin SV?
   - UTXO model explained
   - Transactions and blocks
   - Why BSV scales

2. **Development Environment Setup**
   - Installing Bun, Node.js, Go
   - Setting up VS Code / Cursor
   - Git and version control
   - First "Hello Bitcoin" program

3. **Key Management Basics**
   - Private/public key pairs
   - WIF format
   - Address generation
   - Hands-on: Generate your first Bitcoin key

4. **Transaction Fundamentals**
   - Transaction structure
   - Inputs and outputs
   - Script basics
   - Creating simple transactions

#### Level 2: Building Blocks (Intermediate)
**Goal**: Master BSV protocols and build real applications

**Source Repositories**:
- `bmap` / `go-bmap` → Data storage protocol
- `bap` / `go-bap` → Identity protocol
- `js-1sat-ord` / `go-1sat-ord` → NFTs and ordinals
- `bitcoin-auth-pwa` → Authentication patterns

**Modules**:
1. **BMAP: Storing Data on Bitcoin**
   - Understanding OP_RETURN
   - BMAP protocol structure
   - Querying BMAP data
   - Project: Build a note-taking app

2. **BAP: Identity & Attestation**
   - Identity key derivation
   - Creating identity profiles
   - Attestation and verification
   - Project: Build a profile system

3. **1Sat Ordinals & NFTs**
   - 1Sat Ordinals protocol deep dive
   - Inscription types: text, HTML, image, metadata, reference
   - BSV-20 and BSV-21 fungible tokens
   - Collections and metadata schemas
   - Rare satoshis and ordinal lock features
   - Large file handling and optimization
   - Integration with 1SatOrdinals marketplace APIs
   - Project: Build complete NFT marketplace

4. **Authentication Systems**
   - Bitcoin signatures for auth
   - Session management
   - OAuth integration patterns
   - Project: Secure login system

#### Level 3: Advanced Systems (Advanced)
**Goal**: Build scalable, real-time BSV applications

**Source Repositories**:
- `go-junglebus` → Real-time data streaming
- `bsv21-overlay` → Token systems
- `go-boost` → Advanced features
- `sigma` → Cryptographic protocols
- `bsv-mcp` → AI integration

**Modules**:
1. **Real-time Data with JungleBus**
   - Event streaming architecture
   - Subscription management
   - Processing blockchain events
   - Project: Live transaction monitor

2. **Token Systems (BSV20/21)**
   - Token protocol overview
   - Creating fungible tokens
   - Token transfers and balances
   - Project: Launch a token

3. **Advanced Cryptography**
   - Sigma protocols
   - Threshold signatures
   - Zero-knowledge proofs
   - Project: Private messaging system

4. **AI Integration with MCP**
   - Model Context Protocol
   - Building MCP servers
   - AI-powered BSV tools
   - Project: AI wallet assistant

#### Level 4: Production Applications (Expert)
**Goal**: Deploy production-ready BSV applications

**Source Repositories**:
- `1sat-discord-bot` → Bot development
- `droplit` → Multi-tenant SaaS
- `1sat-api` → Production APIs
- `agent-master` → Desktop applications
- `sigmaidentity.com` → Full-stack example

**Modules**:
1. **Building Production APIs**
   - API design patterns
   - Rate limiting and security
   - Caching strategies
   - Project: Marketplace API

2. **Multi-tenant Applications**
   - Subdomain routing
   - Tenant isolation
   - Scaling considerations
   - Project: SaaS platform

3. **Bot Development**
   - Discord bot architecture
   - Command handling
   - Real-time interactions
   - Project: Trading bot

4. **Desktop Applications**
   - Wails framework
   - Cross-platform deployment
   - Native integrations
   - Project: Wallet desktop app

## Phase 2: Content Creation Strategy

### Content Types

1. **Written Tutorials**
   - Step-by-step guides
   - Code explanations
   - Best practices
   - Common pitfalls

2. **Video Lectures**
   - Concept explanations
   - Live coding sessions
   - Architecture discussions
   - Q&A sessions

3. **Interactive Workshops**
   - Hands-on exercises
   - Pair programming
   - Code reviews
   - Debugging sessions

4. **Projects**
   - Guided projects
   - Open-ended challenges
   - Real-world applications
   - Portfolio builders

### Content Sources

#### Internal (Your Repositories)
- README files → Extract and expand
- Code examples → Clean up and annotate
- Test files → Convert to exercises
- Documentation → Reorganize for learning

#### External Resources to Research
1. **BSV Wiki** → Technical specifications
2. **Bitcoin Association** → Educational materials
3. **BSV DevCon talks** → Video content
4. **Community tutorials** → Curated list
5. **BRC specifications** → Protocol deep dives

### Quality Standards

1. **Code Quality**
   - All code must run without errors
   - Follow consistent style guide
   - Include comprehensive comments
   - Provide both TypeScript and Go examples where applicable

2. **Documentation**
   - Clear learning objectives
   - Prerequisites stated
   - Estimated completion time
   - Links to additional resources

3. **Exercises**
   - Clear instructions
   - Starter code provided
   - Solution available
   - Multiple difficulty levels

## Phase 3: Implementation Plan

### Week 1-2: Foundation Setup
- [ ] Create course template structure
- [ ] Set up automated testing for code examples
- [ ] Design consistent visual style
- [ ] Create student onboarding flow

### Week 3-4: Level 1 Content
- [ ] Write Bitcoin fundamentals module
- [ ] Create environment setup guides
- [ ] Develop first hands-on exercises
- [ ] Record introduction videos

### Week 5-8: Level 2 Content
- [ ] Document BMAP protocol with examples
- [ ] Create BAP identity workshop
- [ ] Build ordinals tutorial series
- [ ] Develop authentication templates

### Week 9-12: Level 3 Content
- [ ] JungleBus streaming guides
- [ ] Token creation workshop
- [ ] Advanced crypto tutorials
- [ ] MCP integration examples

### Week 13-16: Level 4 Content
- [ ] Production deployment guides
- [ ] Performance optimization
- [ ] Security best practices
- [ ] Case study analyses

### Week 17-18: Polish & Launch
- [ ] Beta testing with students
- [ ] Incorporate feedback
- [ ] Final review and edits
- [ ] Launch preparation

## Phase 4: Maintenance & Growth

### Continuous Improvement
1. **Student Feedback Loop**
   - Regular surveys
   - Office hours
   - Community forum
   - Update based on common questions

2. **Content Updates**
   - Track BSV ecosystem changes
   - Update deprecated methods
   - Add new features
   - Refresh examples

3. **Community Building**
   - Student showcase
   - Alumni network
   - Job board
   - Mentorship program

### Success Metrics

1. **Completion Rates**
   - Track module completion
   - Identify drop-off points
   - Optimize difficult sections

2. **Student Projects**
   - Quality of submissions
   - Innovation demonstrated
   - Real-world deployment

3. **Community Growth**
   - Active participants
   - Questions answered
   - Contributions made

4. **Industry Impact**
   - Jobs obtained
   - Projects launched
   - Ecosystem contributions

## Next Steps

1. **Immediate Actions**
   - Create detailed outline for Level 1, Module 1
   - Set up GitHub repository for course code
   - Design course website structure
   - Recruit beta testers

2. **Resource Gathering**
   - Compile existing documentation
   - Identify knowledge gaps
   - Contact community experts
   - Gather visual assets

3. **Team Building**
   - Identify subject matter experts
   - Find video editors
   - Recruit teaching assistants
   - Build review board

This comprehensive course will transform beginners into proficient BSV developers, equipped with both theoretical knowledge and practical skills to build the next generation of Bitcoin applications.