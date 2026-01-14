# Resource Gathering for 1Sat University

## Internal Resources (From Your Repositories)

### Core SDKs and Libraries

#### TypeScript/JavaScript
1. **ts-sdk** 
   - Location: `/Users/satchmo/code/ts-sdk`
   - Extract: Getting started guide, API documentation, examples
   - Course Usage: Level 1 & 2 - SDK basics

2. **@bsv/sdk (from various projects)**
   - Examples in: `bitcoin-auth-pwa`, `bsv-mcp`, `1sat-discord-bot`
   - Extract: Real-world usage patterns
   - Course Usage: Throughout all levels

3. **bitcoin-auth**
   - Location: `/Users/satchmo/code/bitcoin-auth`
   - Extract: Authentication patterns, API docs
   - Course Usage: Level 2 - Authentication module

4. **bitcoin-backup**
   - Location: `/Users/satchmo/code/bitcoin-backup`
   - Extract: Encryption methods, backup formats
   - Course Usage: Level 1 - Key management

#### Go
1. **go-sdk**
   - Location: `/Users/satchmo/code/go-sdk`
   - Extract: Examples folder, architectural patterns
   - Course Usage: Go developer path

2. **go-bt**
   - Referenced in go-sdk
   - Extract: Migration guides
   - Course Usage: Level 3 - Advanced patterns

### Protocol Implementations

#### BMAP (Bitcoin Data Protocol)
1. **bmap** (JS)
   - Location: `/Users/satchmo/code/bmap`
   - Extract: Protocol specification, examples
   - Course Usage: Level 2 - Data storage module

2. **go-bmap**
   - Location: `/Users/satchmo/code/go-bmap`
   - Extract: Go implementation patterns
   - Course Usage: Go path - data protocols

#### BAP (Bitcoin Attestation Protocol)
1. **bap** / **bap-legacy**
   - Location: `/Users/satchmo/code/bap`
   - Extract: Identity creation, attestation examples
   - Course Usage: Level 2 - Identity module

2. **go-bap**
   - Location: `/Users/satchmo/code/go-bap`
   - Extract: Server implementation
   - Course Usage: Level 3 - Identity services

#### Ordinals
1. **js-1sat-ord**
   - Location: `/Users/satchmo/code/js-1sat-ord`
   - Extract: Inscription examples, collection creation
   - Course Usage: Level 2 - NFT module

2. **go-1sat-ord**
   - Location: `/Users/satchmo/code/go-1sat-ord`
   - Extract: Transfer logic, inscription process
   - Course Usage: Level 3 - NFT services

### Services and Infrastructure

1. **go-junglebus**
   - Location: `/Users/satchmo/code/go-junglebus`
   - Extract: Subscription patterns, event handling
   - Course Usage: Level 3 - Real-time data

2. **bsv-mcp**
   - Location: `/Users/satchmo/code/bsv-mcp`
   - Extract: Tool implementations, MCP patterns
   - Course Usage: Level 3 - AI integration

3. **1sat-api**
   - Location: `/Users/satchmo/code/1sat-api`
   - Extract: API patterns, Redis integration
   - Course Usage: Level 4 - Production APIs

### Complete Applications

1. **bitcoin-auth-pwa**
   - Location: `/Users/satchmo/code/bitcoin-auth-pwa`
   - Extract: Complete auth flow, PWA patterns
   - Course Usage: Level 2 & 4 - Full app example

2. **1sat-discord-bot**
   - Location: `/Users/satchmo/code/1sat-discord-bot`
   - Extract: Bot architecture, command handling
   - Course Usage: Level 4 - Bot development

3. **droplit**
   - Location: `/Users/satchmo/code/droplit`
   - Extract: Multi-tenant patterns, Next.js integration
   - Course Usage: Level 4 - SaaS architecture

4. **agent-master**
   - Location: `/Users/satchmo/code/agent-master`
   - Extract: Desktop app patterns, Wails usage
   - Course Usage: Level 4 - Desktop apps

## External Resources to Acquire

### Official Documentation

1. **BSV Wiki**
   - URL: https://wiki.bitcoinsv.io/
   - Topics: Script reference, transaction format, opcodes
   - Integration: Reference links in lessons

2. **Bitcoin Whitepaper**
   - URL: https://bitcoinsv.com/bitcoin-white-paper/
   - Usage: Required reading for Module 1
   - Integration: Annotated version with explanations

3. **BRC Specifications**
   - From: bsv-mcp resources
   - Topics: All BRC standards
   - Integration: Deep dives in Level 2-3

### Video Content

1. **BSV Academy**
   - URL: https://bitcoinsv.academy/
   - Extract: Course structure, visual explanations
   - Integration: Supplementary videos

2. **BSV DevCon Talks**
   - Search: YouTube "BSV DevCon"
   - Topics: Advanced implementations, case studies
   - Integration: Level 3-4 case studies

3. **CoinGeek Conferences**
   - Developer-focused sessions
   - Real-world use cases
   - Integration: Industry perspectives

### Community Resources

1. **BSV Discord**
   - Invite link needed
   - Usage: Student support channel
   - Integration: Office hours

2. **GitHub Examples**
   - Search: topic:bitcoinsv
   - Extract: Real-world code examples
   - Integration: Additional exercises

3. **BSV Developers Slack**
   - Access: Through BSV association
   - Usage: Expert Q&A
   - Integration: Guest lectures

### Tools and Services

1. **WhatsOnChain API**
   - Docs: https://developers.whatsonchain.com/
   - Usage: Blockchain queries
   - Integration: All practical exercises

2. **GorillaPool APIs** 
   - JungleBus documentation
   - Integration: Level 3 streaming

3. **1SatOrdinals Resources**
   - **Documentation**: https://docs.1satordinals.com/
   - **Marketplace**: https://1satordinals.com/
   - **API documentation**: Ordinals indexing and trading APIs
   - **Integration**: Complete Module 7 content
   - **Key Topics**:
     - Protocol Specification
     - Inscription Types (Text, HTML, Reference, Metadata)
     - Fungible Tokens (BSV-20, BSV-21)
     - Ordinal Resolution and Indexing
     - Large File Handling
     - Ordinal Lock and Security Features
     - Public APIs and Development Libraries
     - Test Vectors for Implementation

## Content Extraction Plan

### Week 1: Documentation Extraction
- [ ] Extract all README files from repos
- [ ] Compile API documentation
- [ ] Collect code examples
- [ ] Organize by difficulty level

### Week 2: Code Example Preparation
- [ ] Clean up example code
- [ ] Add educational comments
- [ ] Create starter/solution pairs
- [ ] Test in fresh environments

### Week 3: External Resource Integration
- [ ] Download and organize videos
- [ ] Create transcripts for key talks
- [ ] Build resource library
- [ ] Get permissions where needed

### Week 4: Gap Analysis
- [ ] Identify missing topics
- [ ] Find additional resources
- [ ] Create original content for gaps
- [ ] Peer review all materials

## Resource Organization Structure

```
1sat-university/
├── resources/
│   ├── internal/          # From your repos
│   │   ├── code-examples/
│   │   ├── documentation/
│   │   └── api-references/
│   ├── external/          # Third-party
│   │   ├── videos/
│   │   ├── articles/
│   │   └── specifications/
│   └── tools/             # Development tools
│       ├── templates/
│       ├── boilerplates/
│       └── testing/
```

## Quality Checklist for Resources

### Code Examples
- [ ] Runs without errors
- [ ] Well commented
- [ ] Follows best practices
- [ ] Includes error handling
- [ ] Has test coverage

### Documentation
- [ ] Clear and concise
- [ ] Up to date
- [ ] Includes examples
- [ ] Properly formatted
- [ ] Reviewed for accuracy

### Videos
- [ ] Good audio quality
- [ ] Relevant content
- [ ] Appropriate length
- [ ] Includes captions
- [ ] Downloadable for offline

## Licensing and Attribution

### Your Repositories
- Most use MIT or Open BSV license
- Can freely use and modify
- Maintain attribution

### External Content
- Check each resource's license
- Get permission for proprietary content
- Provide proper attribution
- Consider fair use for education

## Progress Tracking

### Completed
- [x] Repository inventory
- [x] Resource categorization
- [x] Initial planning

### In Progress
- [ ] Documentation extraction
- [ ] Code example preparation
- [ ] External resource gathering

### To Do
- [ ] Video content acquisition
- [ ] Community partnership setup
- [ ] Tool integration testing
- [ ] Final review and organization