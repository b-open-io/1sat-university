# 1Sat University Course Structure

## Visual Learning Path

```mermaid
graph TB
    Start([Start Here]) --> L1[Level 1: Foundations]
    
    L1 --> L1M1[Module 1: Bitcoin Fundamentals]
    L1 --> L1M2[Module 2: Dev Environment]
    L1 --> L1M3[Module 3: Key Management]
    L1 --> L1M4[Module 4: Transactions]
    
    L1M1 & L1M2 & L1M3 & L1M4 --> L1P[Level 1 Project: Basic Wallet]
    
    L1P --> L2[Level 2: Building Blocks]
    
    L2 --> L2M1[Module 5: BMAP Protocol]
    L2 --> L2M2[Module 6: BAP Identity]
    L2 --> L2M3[Module 7: Ordinals/NFTs]
    L2 --> L2M4[Module 8: Authentication]
    
    L2M1 & L2M2 & L2M3 & L2M4 --> L2P[Level 2 Project: Social DApp]
    
    L2P --> L3[Level 3: Advanced Systems]
    
    L3 --> L3M1[Module 9: JungleBus Streaming]
    L3 --> L3M2[Module 10: Token Systems]
    L3 --> L3M3[Module 11: Cryptography]
    L3 --> L3M4[Module 12: AI Integration]
    
    L3M1 & L3M2 & L3M3 & L3M4 --> L3P[Level 3 Project: Microservice]
    
    L3P --> L4[Level 4: Production Apps]
    
    L4 --> L4M1[Module 13: Production APIs]
    L4 --> L4M2[Module 14: Multi-tenant SaaS]
    L4 --> L4M3[Module 15: Bots & Automation]
    L4 --> L4M4[Module 16: Desktop/Mobile]
    
    L4M1 & L4M2 & L4M3 & L4M4 --> FP[Final Project]
    
    FP --> Cert([BSV Developer Certificate])
    
    style Start fill:#90EE90
    style Cert fill:#FFD700
    style L1 fill:#E8F5E9
    style L2 fill:#FFF3E0
    style L3 fill:#FFEBEE
    style L4 fill:#E8EAF6
```

## Module Dependencies

### Prerequisites Flow

```
Programming Basics
┃
┗━▶ Module 1: Bitcoin Fundamentals
    ┃
    ┣━▶ Module 2: Dev Environment
    ┃   ┃
    ┃   ┗━▶ Module 4: Transactions
    ┃       ┃
    ┗━━━━━━━┻━▶ Module 5: BMAP Protocol
    ┃           ┃
    ┗━▶ Module 3: Key Management
        ┃
        ┣━▶ Module 6: BAP Identity
        ┃   ┃
        ┃   ┗━▶ Module 8: Authentication
        ┃
        ┗━▶ Module 7: Ordinals/NFTs
            ┃
            ┗━▶ Module 10: Token Systems
```

## Learning Path Options

### 1. Standard Path (16 weeks)
```
Week 1-4:   Level 1 (Foundations)
Week 5-8:   Level 2 (Building Blocks)
Week 9-12:  Level 3 (Advanced Systems)
Week 13-16: Level 4 (Production Apps)
```

### 2. Fast Track (8 weeks)
```
Week 1-2: Level 1 (Condensed)
Week 3-4: Level 2 (Core Only)
Week 5-6: Level 3 (Essentials)
Week 7-8: Final Project
```

### 3. Weekend Warrior (32 weeks)
```
2 weekends per module
Extra practice time
Flexible scheduling
Extended project deadlines
```

## Technology Stack by Level

### Level 1: Foundation Tools
- **Languages**: JavaScript/TypeScript basics
- **Tools**: Bun/Node.js, Git, VS Code
- **Libraries**: @bsv/sdk (basics)
- **Services**: WhatsOnChain API

### Level 2: Protocol Libraries
- **Protocols**: BMAP, BAP, Ordinals
- **Libraries**: bitcoin-auth, js-1sat-ord
- **Frameworks**: Next.js (introduction)
- **Databases**: Redis basics

### Level 3: Advanced Infrastructure
- **Streaming**: JungleBus, SSE
- **Languages**: Go (optional path)
- **Libraries**: go-sdk, go-junglebus
- **AI/ML**: MCP, LangChain basics

### Level 4: Production Stack
- **Frameworks**: Full Next.js, Elysia, Wails
- **Infrastructure**: Docker, Vercel, Railway
- **Databases**: PostgreSQL, Redis (advanced)
- **Monitoring**: Logging, metrics, alerts

## Project Progression

### Level 1 Project: Basic Wallet
**Skills Demonstrated**:
- Key generation and management
- Address creation
- Balance checking
- Simple transactions

**Deliverables**:
- CLI wallet tool
- 10+ unit tests
- Documentation

### Level 2 Project: Social DApp
**Skills Demonstrated**:
- BMAP data storage
- BAP identity
- User authentication
- Frontend integration

**Deliverables**:
- Working web app
- User profiles
- Post creation/viewing
- Deploy to Vercel

### Level 3 Project: Microservice
**Skills Demonstrated**:
- Real-time data processing
- API design
- Performance optimization
- Error handling

**Deliverables**:
- Production API
- WebSocket support
- Rate limiting
- Monitoring setup

### Final Project: Your Choice
**Options**:
1. NFT Marketplace
2. DEX Platform
3. Gaming Platform
4. Enterprise Solution
5. Novel Use Case

**Requirements**:
- Full stack implementation
- Production deployment
- Documentation
- Video demo
- Open source

## Assessment Criteria

### Code Quality (40%)
- Clean, readable code
- Proper error handling
- Security best practices
- Performance optimization
- Test coverage

### Functionality (30%)
- Features work as intended
- Edge cases handled
- User experience
- Innovation

### Documentation (20%)
- Clear README
- API documentation
- Code comments
- Architecture decisions

### Deployment (10%)
- Successfully deployed
- Monitoring in place
- CI/CD setup
- Security hardened

## Support Structure

### For Each Module
- 📹 Video lectures (2-3 hours)
- 📝 Written tutorials
- 💻 Code examples
- 🎯 Hands-on exercises
- ❓ Quiz questions
- 🛠️ Project templates
- 🗣️ Discord channel
- 👨‍🏫 Office hours

### Community Resources
- **Discord Server**: 24/7 support
- **Study Groups**: Matched by timezone
- **Peer Reviews**: Learn from others
- **Showcase Events**: Present projects
- **Job Board**: Exclusive opportunities
- **Alumni Network**: Ongoing support

## Success Metrics

### Individual Progress
- Module completion rate
- Quiz scores
- Project quality
- Peer feedback
- Time to completion

### Course Success
- 80% completion rate target
- 90% satisfaction score
- 70% job placement (6 months)
- Active alumni community
- Industry partnerships

## Next Steps After Certification

### Career Paths
1. **BSV Developer** at blockchain companies
2. **Blockchain Consultant** for enterprises
3. **Startup Founder** in BSV ecosystem
4. **Protocol Developer** for core infrastructure
5. **DApp Developer** for consumer applications

### Continued Learning
- Advanced workshops
- Conference speaking
- Open source contributions
- Mentoring new students
- Research projects

### Industry Connections
- Hiring partner network
- Internship programs
- Project funding opportunities
- Conference discounts
- Accelerator introductions

---

**Ready to start your journey?**

🚀 The path from Bitcoin basics to production applications awaits!

Each level builds on the previous one, ensuring you have a solid foundation before moving to advanced topics. By the end, you'll be ready to build anything on BSV.