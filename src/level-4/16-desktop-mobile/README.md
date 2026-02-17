# Module 16: Desktop and Mobile Applications

![Desktop & Mobile](../../../assets/images/level-4/header-desktop-mobile.png)

## Overview

This is the final module of 1Sat University. In this module, you'll learn how to build native desktop and mobile applications with BSV integration. The focus is on modern cross-platform development tools: Wails for desktop applications, React Native for mobile, and Progressive Web App (PWA) strategies.

This module bridges the gap between web-based BSV applications and native platforms, teaching you how to deliver secure, performant wallet and blockchain applications to users across all devices.

## Learning Objectives

By the end of this module, you will be able to:

- Build desktop applications using Wails (Go backend + web frontend)
- Understand mobile development strategies for BSV applications
- Integrate hardware wallets into desktop and mobile apps
- Deploy applications across multiple platforms from a single codebase
- Navigate app store submission processes and code signing requirements
- Implement secure key management in native applications
- Optimize performance for resource-constrained mobile devices
- Design platform-specific user experiences while sharing business logic

## Prerequisites

Before starting this module, you should have:

- Completed Level 1-3 modules or equivalent BSV development experience
- Proficiency in Go and TypeScript
- Understanding of BSV transactions, key management, and protocols
- Familiarity with React or modern frontend frameworks
- Basic understanding of mobile and desktop platform differences

## Module Structure

### Lesson 1: Desktop Applications with Wails
**Focus**: Building cross-platform desktop apps with Go + web technologies

Learn how to use Wails as a lightweight alternative to Electron, leveraging Go's performance for BSV operations while providing familiar web-based UI development. Build a complete desktop wallet application.

**Key Topics**:
- Wails architecture and setup
- Go backend with @bsv/sdk integration
- Frontend-backend communication patterns
- Native system integration (file system, notifications)
- Application packaging and distribution

### Lesson 2: Mobile Development Strategies
**Focus**: Choosing and implementing mobile solutions for BSV

Explore different approaches to mobile BSV applications, from Progressive Web Apps to React Native. Learn when to use each strategy and how to implement secure mobile wallets.

**Key Topics**:
- PWA capabilities and limitations
- React Native for native mobile apps
- BSV SDK integration in mobile environments
- Mobile-specific security considerations
- Offline-first architecture

### Lesson 3: Hardware Wallet Integration
**Focus**: Integrating hardware wallets for enhanced security

Learn how to connect desktop and mobile applications with hardware wallets like Ledger and Trezor. Understand the security model and implementation patterns for hardware-backed signing.

**Key Topics**:
- Hardware wallet communication protocols
- USB/Bluetooth connectivity
- Transaction signing workflows
- Fallback strategies and error handling
- User experience for hardware wallet users

### Lesson 4: Cross-Platform Deployment
**Focus**: Building once, deploying everywhere

Master the art of cross-platform development, learning how to share code effectively while respecting platform conventions. Compare alternatives to Electron and choose the right tool for your use case.

**Key Topics**:
- Code sharing strategies
- Platform-specific adaptations
- Wails vs Electron vs Tauri
- React Native vs Flutter for mobile
- Performance optimization per platform

### Lesson 5: App Store Distribution
**Focus**: Publishing and maintaining applications

Navigate the complex world of app distribution, from code signing to app store approval. Learn the requirements for iOS App Store, Google Play Store, Mac App Store, and Windows Store.

**Key Topics**:
- Code signing and certificates
- App store requirements and review processes
- Continuous integration for native apps
- Update mechanisms and versioning
- Legal and compliance considerations

## Projects

### Mini-Projects (Throughout Module)
- Wails desktop wallet with transaction history
- React Native mobile wallet app
- Hardware wallet integration layer
- Cross-platform settings synchronization

### Weekend Project: Desktop Wallet Application
Build a production-ready desktop wallet application using Wails that includes:
- Multi-account management
- Transaction history with BMAP data display
- 1Sat Ordinals gallery
- Hardware wallet support (optional)
- Automatic updates
- Native notifications

**Requirements**:
- Works on macOS, Windows, and Linux
- Secure key storage using system keychains
- Clean, responsive UI
- Professional packaging and installer
- Basic error reporting

## Resources

### Documentation
- [Wails Documentation](https://wails.io/)
- [React Native Documentation](https://reactnative.dev/)
- [Go BSV SDK](https://github.com/bitcoin-sv/go-sdk)
- [Electron Alternatives Comparison](https://github.com/sudhakar3697/electron-alternatives)

### Tools
- Wails CLI - Desktop app development
- React Native CLI - Mobile app development
- Xcode - iOS development and testing
- Android Studio - Android development and testing
- TestFlight - iOS beta testing
- Google Play Console - Android app distribution

### Example Applications
- Electrum SV - Desktop wallet reference
- HandCash - Mobile wallet UX patterns
- Exodus - Multi-platform wallet design

## Assessment

Your module assessment will include:

1. **Knowledge Checks** (20%)
   - Quiz questions throughout each lesson
   - Understanding of platform differences
   - Security best practices

2. **Code Implementation** (40%)
   - Desktop wallet application with Wails
   - Mobile app prototype (PWA or React Native)
   - Hardware wallet integration demo

3. **Weekend Project** (40%)
   - Complete desktop wallet application
   - Multi-platform compatibility
   - Code quality and architecture
   - Documentation and setup instructions

## Success Criteria

To successfully complete this module:

- Build and package a desktop application that runs on at least 2 platforms
- Demonstrate understanding of mobile development trade-offs
- Implement secure key management in a native context
- Successfully integrate at least one hardware wallet
- Create an installer/package ready for distribution

## Looking Ahead

After completing this module, you'll have mastered the full spectrum of BSV application development, from backend services to web applications to native desktop and mobile apps. You'll be ready to:

- Build production applications for any platform
- Make informed decisions about technology choices
- Deliver secure, user-friendly BSV experiences
- Navigate the app distribution ecosystem
- Continue learning as platforms evolve

## Time Commitment

- **Video Content**: 3-4 hours
- **Reading**: 4-5 hours
- **Hands-on Exercises**: 6-8 hours
- **Weekend Project**: 8-12 hours
- **Total**: 20-25 hours

## Getting Help

- **Discord**: #level-4-desktop-mobile channel
- **Office Hours**: Thursdays 2pm PST
- **Code Reviews**: Submit for mentor feedback
- **Peer Programming**: Match with study partners

## Building Native Apps

Native applications provide the best user experience for wallet and blockchain interactions. Whether you're building a desktop trading platform, a mobile wallet, or a cross-platform BSV tool, this module will give you the skills to deliver professional, secure applications to real users.

[→ Lesson 1: Desktop Applications with Wails](./lesson-01-desktop-wails.md)
