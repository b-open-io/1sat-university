# Lesson 4: Cross-Platform Deployment

## Introduction

Building applications that run across Windows, macOS, and Linux (for desktop) or iOS and Android (for mobile) is challenging. Different platforms have unique conventions, APIs, and distribution models. Cross-platform frameworks attempt to solve this by providing a unified development experience while still delivering native performance and platform integration.

For BSV applications, choosing the right cross-platform approach affects:
- Development velocity and team structure
- Application performance and bundle size
- Access to platform-specific features
- Maintenance burden and update cycles
- User experience quality

This lesson compares popular cross-platform solutions and teaches you how to build and deploy BSV applications efficiently across all major platforms.

## Learning Objectives

- Compare Electron, Wails, and Tauri for desktop applications
- Evaluate React Native vs Flutter for mobile development
- Implement effective code sharing strategies
- Handle platform-specific adaptations gracefully
- Optimize bundle size and performance per platform
- Choose the right framework for your BSV project

## Prerequisites

- Understanding of desktop and mobile development fundamentals
- Experience with JavaScript/TypeScript and optionally Rust or Go
- Familiarity with BSV SDK integration
- Basic knowledge of build systems and tooling

## Part 1: Desktop Cross-Platform Frameworks

### Framework Comparison

| Feature | Electron | Wails | Tauri |
|---------|----------|-------|-------|
| **Backend Language** | JavaScript/Node.js | Go | Rust |
| **Frontend** | Any web tech | Any web tech | Any web tech |
| **Webview** | Chromium (bundled) | Native (WebKit/WebView2) | Native (WebKit/WebView2) |
| **Binary Size** | 100-150 MB | 5-10 MB | 3-8 MB |
| **Memory Usage** | High (100-200 MB) | Low (30-50 MB) | Low (30-50 MB) |
| **Startup Time** | Slow (1-3s) | Fast (<500ms) | Fast (<500ms) |
| **Native APIs** | Limited | Full (via Go) | Full (via Rust) |
| **Maturity** | Very mature | Moderate | Moderate |
| **Community** | Largest | Growing | Growing |
| **BSV SDK** | @bsv/sdk (Node) | go-sdk | Rust bindings needed |

### When to Use Each Framework

**Electron**:
- Large team already using Node.js/TypeScript
- Need maximum compatibility and mature ecosystem
- Bundle size and performance are not critical
- Require extensive Node.js modules
- Example: VS Code, Slack, Discord

**Wails**:
- Want Go's performance for BSV operations
- Need small binaries and fast startup
- Familiar with Go or willing to learn
- Want native system integration
- Example: Our wallet from Lesson 1

**Tauri**:
- Need absolute minimum bundle size
- Want maximum performance
- Comfortable with Rust
- Building security-critical applications
- Example: Security-focused wallets

### Detailed Comparison: Electron vs Wails vs Tauri

#### Electron Deep Dive

**Strengths**:
- Mature ecosystem with thousands of packages
- Extensive documentation and community support
- Familiar development experience (pure JavaScript)
- Wide platform support including older systems

**Weaknesses**:
- Large bundle sizes (100MB+ for simple apps)
- High memory usage
- Slow startup time
- Security concerns (need careful configuration)

**Electron BSV Wallet Example**:

```typescript
// main.ts - Electron main process
import { app, BrowserWindow, ipcMain } from 'electron'
import { PrivateKey, Transaction } from '@bsv/sdk'
import path from 'path'

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  mainWindow.loadFile('index.html')
}

// Handle transaction signing in main process
ipcMain.handle('sign-transaction', async (event, { tx, wif }) => {
  try {
    const privateKey = PrivateKey.fromWif(wif)
    const transaction = Transaction.fromHex(tx)

    // Sign transaction
    for (let i = 0; i < transaction.inputs.length; i++) {
      await transaction.sign(i, privateKey)
    }

    return {
      success: true,
      signedTx: transaction.toHex()
    }
  } catch (error: any) {
    return {
      success: false,
      error: error.message
    }
  }
})

app.whenReady().then(createWindow)
```

```typescript
// preload.ts - Secure bridge between renderer and main
import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  signTransaction: (tx: string, wif: string) =>
    ipcRenderer.invoke('sign-transaction', { tx, wif })
})
```

```typescript
// renderer.ts - Frontend code
declare global {
  interface Window {
    electronAPI: {
      signTransaction: (tx: string, wif: string) => Promise<{
        success: boolean
        signedTx?: string
        error?: string
      }>
    }
  }
}

async function signAndSendTransaction(tx: string, wif: string) {
  const result = await window.electronAPI.signTransaction(tx, wif)

  if (result.success) {
    console.log('Transaction signed:', result.signedTx)
    // Broadcast transaction
  } else {
    console.error('Signing failed:', result.error)
  }
}
```

**Package Configuration**:

```json
// package.json
{
  "name": "bsv-electron-wallet",
  "main": "dist/main.js",
  "scripts": {
    "start": "electron .",
    "build": "electron-builder",
    "build:mac": "electron-builder --mac",
    "build:win": "electron-builder --win",
    "build:linux": "electron-builder --linux"
  },
  "build": {
    "appId": "com.yourcompany.bsvwallet",
    "productName": "BSV Wallet",
    "files": [
      "dist/**/*",
      "assets/**/*"
    ],
    "mac": {
      "category": "public.app-category.finance",
      "target": ["dmg", "zip"],
      "hardenedRuntime": true,
      "gatekeeperAssess": false,
      "entitlements": "build/entitlements.mac.plist",
      "entitlementsInherit": "build/entitlements.mac.plist"
    },
    "win": {
      "target": ["nsis", "portable"],
      "icon": "assets/icon.ico"
    },
    "linux": {
      "target": ["AppImage", "deb"],
      "category": "Finance"
    }
  },
  "dependencies": {
    "@bsv/sdk": "^1.0.0"
  },
  "devDependencies": {
    "electron": "^28.0.0",
    "electron-builder": "^24.0.0"
  }
}
```

#### Tauri Deep Dive

**Strengths**:
- Smallest bundle sizes (3-8 MB)
- Excellent performance and security
- Modern architecture with strong typing
- Active development and innovation

**Weaknesses**:
- Requires Rust knowledge
- Smaller ecosystem than Electron
- Less mature (but stable)
- BSV Rust bindings may need development

**Tauri BSV Wallet Example**:

```rust
// src-tauri/src/main.rs
#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]

use tauri::State;
use std::sync::Mutex;

// State management
struct WalletState {
    address: Mutex<Option<String>>,
}

#[tauri::command]
fn get_address(state: State<WalletState>) -> Option<String> {
    state.address.lock().unwrap().clone()
}

#[tauri::command]
fn set_address(address: String, state: State<WalletState>) {
    *state.address.lock().unwrap() = Some(address);
}

// For actual BSV integration, you would:
// 1. Create Rust bindings for BSV SDK
// 2. Or call out to a Go subprocess
// 3. Or use FFI to C/C++ BSV libraries

#[tauri::command]
async fn sign_transaction(tx_hex: String, wif: String) -> Result<String, String> {
    // TODO: Implement actual BSV signing
    // This is a placeholder
    Ok(tx_hex)
}

fn main() {
    tauri::Builder::default()
        .manage(WalletState {
            address: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            get_address,
            set_address,
            sign_transaction
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

```typescript
// src/lib/tauri-api.ts
import { invoke } from '@tauri-apps/api/tauri'

export async function getAddress(): Promise<string | null> {
  return await invoke('get_address')
}

export async function setAddress(address: string): Promise<void> {
  await invoke('set_address', { address })
}

export async function signTransaction(
  txHex: string,
  wif: string
): Promise<string> {
  return await invoke('sign_transaction', { txHex, wif })
}
```

```json
// src-tauri/tauri.conf.json
{
  "build": {
    "beforeDevCommand": "bun run dev",
    "beforeBuildCommand": "bun run build",
    "devPath": "http://localhost:5173",
    "distDir": "../dist"
  },
  "package": {
    "productName": "BSV Wallet",
    "version": "1.0.0"
  },
  "tauri": {
    "allowlist": {
      "all": false,
      "shell": {
        "all": false
      },
      "dialog": {
        "all": true
      }
    },
    "bundle": {
      "active": true,
      "targets": ["dmg", "app", "nsis", "appimage"],
      "identifier": "com.yourcompany.bsvwallet",
      "icon": [
        "icons/32x32.png",
        "icons/128x128.png",
        "icons/icon.icns",
        "icons/icon.ico"
      ]
    },
    "security": {
      "csp": "default-src 'self'; script-src 'self'"
    },
    "windows": [
      {
        "title": "BSV Wallet",
        "width": 1024,
        "height": 768
      }
    ]
  }
}
```

#### Wails Advantages for BSV

We covered Wails extensively in Lesson 1. Key advantages:

- **Go BSV SDK**: Native access to the full Go BSV SDK
- **Performance**: Go's compiled performance for cryptographic operations
- **Size**: 5-10 MB binaries vs 100 MB+ for Electron
- **Learning Curve**: Simpler than Rust for most developers
- **System Integration**: Easy access to OS APIs through Go

## Part 2: Mobile Cross-Platform Frameworks

### Framework Comparison

| Feature | React Native | Flutter | PWA |
|---------|--------------|---------|-----|
| **Language** | JavaScript/TypeScript | Dart | JavaScript/TypeScript |
| **Rendering** | Native components | Custom (Skia) | Web (HTML/CSS) |
| **Performance** | Good (near-native) | Excellent (60 fps) | Moderate |
| **App Size** | 20-30 MB | 15-20 MB | 1-3 MB |
| **Hot Reload** | Yes | Yes | Yes |
| **Native APIs** | Via bridges | Via platform channels | Limited |
| **App Stores** | Yes | Yes | No |
| **BSV SDK** | @bsv/sdk | Dart bindings needed | @bsv/sdk |
| **Maturity** | Very mature | Mature | Emerging |

### React Native vs Flutter

#### React Native Deep Dive

**Strengths**:
- Large JavaScript ecosystem
- Native UI components (platform-specific look)
- Direct use of @bsv/sdk
- Strong community and third-party packages
- Familiar to web developers

**Weaknesses**:
- Bridge performance overhead
- Platform-specific bugs can be tricky
- Requires some native development knowledge
- Occasional version compatibility issues

**React Native BSV Wallet Structure**:

```typescript
// src/services/wallet.service.ts
import { PrivateKey, PublicKey, P2PKHAddress, Transaction } from '@bsv/sdk'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Keychain from 'react-native-keychain'

export class WalletService {
  private static instance: WalletService
  private privateKey: PrivateKey | null = null
  private address: string | null = null

  private constructor() {}

  static getInstance(): WalletService {
    if (!WalletService.instance) {
      WalletService.instance = new WalletService()
    }
    return WalletService.instance
  }

  async initialize(): Promise<boolean> {
    // Try to load existing wallet
    const stored = await this.loadFromKeychain()
    if (stored) {
      this.privateKey = PrivateKey.fromWif(stored)
      const publicKey = PublicKey.fromPrivateKey(this.privateKey)
      this.address = P2PKHAddress.fromPublicKey(publicKey).toString()
      return true
    }
    return false
  }

  async createWallet(): Promise<string> {
    this.privateKey = PrivateKey.fromRandom()
    const publicKey = PublicKey.fromPrivateKey(this.privateKey)
    this.address = P2PKHAddress.fromPublicKey(publicKey).toString()

    // Save to keychain
    await this.saveToKeychain(this.privateKey.toWif())

    return this.address
  }

  async signTransaction(tx: Transaction): Promise<Transaction> {
    if (!this.privateKey) {
      throw new Error('Wallet not initialized')
    }

    for (let i = 0; i < tx.inputs.length; i++) {
      await tx.sign(i, this.privateKey)
    }

    return tx
  }

  private async saveToKeychain(wif: string): Promise<void> {
    await Keychain.setGenericPassword('wallet', wif, {
      service: 'BSVWallet',
      accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_ANY,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY
    })
  }

  private async loadFromKeychain(): Promise<string | null> {
    try {
      const credentials = await Keychain.getGenericPassword({
        service: 'BSVWallet'
      })
      return credentials ? credentials.password : null
    } catch {
      return null
    }
  }

  getAddress(): string | null {
    return this.address
  }
}
```

```typescript
// src/screens/HomeScreen.tsx
import React, { useEffect, useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { WalletService } from '../services/wallet.service'

export function HomeScreen({ navigation }: any) {
  const [address, setAddress] = useState<string | null>(null)
  const [balance, setBalance] = useState<number>(0)
  const wallet = WalletService.getInstance()

  useEffect(() => {
    initializeWallet()
  }, [])

  const initializeWallet = async () => {
    const initialized = await wallet.initialize()
    if (initialized) {
      setAddress(wallet.getAddress())
      await fetchBalance()
    } else {
      navigation.navigate('Setup')
    }
  }

  const fetchBalance = async () => {
    const addr = wallet.getAddress()
    if (!addr) return

    try {
      const response = await fetch(
        `https://api.whatsonchain.com/v1/bsv/main/address/${addr}/balance`
      )
      const data = await response.json()
      setBalance(data.confirmed + data.unconfirmed)
    } catch (error) {
      console.error('Failed to fetch balance:', error)
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>BSV Wallet</Text>

      {address && (
        <>
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>Balance</Text>
            <Text style={styles.balanceAmount}>
              {(balance / 100000000).toFixed(8)} BSV
            </Text>
          </View>

          <View style={styles.addressCard}>
            <Text style={styles.addressLabel}>Address</Text>
            <Text style={styles.address}>{address}</Text>
          </View>

          <TouchableOpacity
            style={styles.sendButton}
            onPress={() => navigation.navigate('Send')}
          >
            <Text style={styles.sendButtonText}>Send BSV</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5'
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 24
  },
  balanceCard: {
    backgroundColor: '#0091ea',
    padding: 24,
    borderRadius: 12,
    marginBottom: 16
  },
  balanceLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14
  },
  balanceAmount: {
    color: '#fff',
    fontSize: 32,
    fontWeight: 'bold'
  },
  addressCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16
  },
  addressLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8
  },
  address: {
    fontFamily: 'monospace',
    fontSize: 12
  },
  sendButton: {
    backgroundColor: '#4caf50',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center'
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  }
})
```

#### Flutter Deep Dive

**Strengths**:
- Excellent performance (60 fps animations)
- Consistent UI across platforms
- Fast development with hot reload
- Growing ecosystem
- Google backing

**Weaknesses**:
- Dart language less common
- Need to create BSV Dart bindings
- Larger initial learning curve
- Custom UI may feel non-native

**Flutter BSV Wallet Example**:

```dart
// lib/services/wallet_service.dart
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class WalletService {
  static final WalletService _instance = WalletService._internal();
  factory WalletService() => _instance;
  WalletService._internal();

  final _storage = const FlutterSecureStorage();
  String? _address;

  Future<bool> initialize() async {
    final wif = await _storage.read(key: 'wallet_wif');
    if (wif != null) {
      // TODO: Import wallet from WIF using BSV Dart bindings
      // For now, just load address
      _address = await _storage.read(key: 'wallet_address');
      return true;
    }
    return false;
  }

  Future<String> createWallet() async {
    // TODO: Generate keys using BSV Dart bindings
    // For demonstration, using placeholder
    const address = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
    const wif = 'KxFC1jmwwCoACiCAWZ3eXa96mBM6tb3TYzGmf6YwgdGWZgawvrtJ';

    await _storage.write(key: 'wallet_wif', value: wif);
    await _storage.write(key: 'wallet_address', value: address);

    _address = address;
    return address;
  }

  String? get address => _address;

  Future<int> getBalance() async {
    if (_address == null) return 0;

    // Fetch from API
    // Implementation similar to React Native version
    return 0;
  }
}
```

```dart
// lib/screens/home_screen.dart
import 'package:flutter/material.dart';
import '../services/wallet_service.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({Key? key}) : super(key: key);

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _walletService = WalletService();
  String? _address;
  int _balance = 0;

  @override
  void initState() {
    super.initState();
    _initializeWallet();
  }

  Future<void> _initializeWallet() async {
    final initialized = await _walletService.initialize();
    if (initialized) {
      setState(() {
        _address = _walletService.address;
      });
      await _fetchBalance();
    } else {
      // Navigate to setup
      if (mounted) {
        Navigator.pushReplacementNamed(context, '/setup');
      }
    }
  }

  Future<void> _fetchBalance() async {
    final balance = await _walletService.getBalance();
    setState(() {
      _balance = balance;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('BSV Wallet'),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              color: Colors.blue,
              child: Padding(
                padding: const EdgeInsets.all(24.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Balance',
                      style: TextStyle(
                        color: Colors.white.withOpacity(0.8),
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '${(_balance / 100000000).toStringAsFixed(8)} BSV',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 32,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Address',
                      style: TextStyle(
                        fontSize: 14,
                        color: Colors.grey,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      _address ?? '',
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: () {
                Navigator.pushNamed(context, '/send');
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.green,
                padding: const EdgeInsets.all(16),
              ),
              child: const Text(
                'Send BSV',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
```

## Part 3: Code Sharing Strategies

### Shared Business Logic

The key to efficient cross-platform development is sharing as much code as possible while respecting platform differences.

#### Three-Layer Architecture

```
┌─────────────────────────────────────┐
│     Platform-Specific UI Layer      │
│  (React, Flutter widgets, SwiftUI)  │
└────────────┬────────────────────────┘
             │
┌────────────▼────────────────────────┐
│      Platform Abstraction Layer     │
│   (Adapters, platform interfaces)   │
└────────────┬────────────────────────┘
             │
┌────────────▼────────────────────────┐
│       Shared Business Logic         │
│   (BSV operations, state, rules)    │
└─────────────────────────────────────┘
```

#### Shared TypeScript Core

Create a shared package for BSV business logic:

```typescript
// packages/bsv-core/src/wallet.ts
import { PrivateKey, PublicKey, P2PKHAddress, Transaction } from '@bsv/sdk'

export interface WalletStorage {
  saveWIF(wif: string): Promise<void>
  loadWIF(): Promise<string | null>
  deleteWIF(): Promise<void>
}

export class BSVWallet {
  private privateKey: PrivateKey | null = null
  private address: string | null = null

  constructor(private storage: WalletStorage) {}

  async initialize(): Promise<boolean> {
    const wif = await this.storage.loadWIF()
    if (wif) {
      this.importFromWIF(wif)
      return true
    }
    return false
  }

  async create(): Promise<string> {
    this.privateKey = PrivateKey.fromRandom()
    const publicKey = PublicKey.fromPrivateKey(this.privateKey)
    this.address = P2PKHAddress.fromPublicKey(publicKey).toString()

    await this.storage.saveWIF(this.privateKey.toWif())
    return this.address
  }

  private importFromWIF(wif: string): void {
    this.privateKey = PrivateKey.fromWif(wif)
    const publicKey = PublicKey.fromPrivateKey(this.privateKey)
    this.address = P2PKHAddress.fromPublicKey(publicKey).toString()
  }

  getAddress(): string | null {
    return this.address
  }

  async signTransaction(tx: Transaction): Promise<Transaction> {
    if (!this.privateKey) {
      throw new Error('Wallet not initialized')
    }

    for (let i = 0; i < tx.inputs.length; i++) {
      await tx.sign(i, this.privateKey)
    }

    return tx
  }

  async backup(): Promise<string> {
    if (!this.privateKey) {
      throw new Error('Wallet not initialized')
    }
    return this.privateKey.toWif()
  }
}
```

#### Platform-Specific Adapters

**React Native Adapter**:

```typescript
// apps/mobile/src/adapters/storage.adapter.ts
import * as Keychain from 'react-native-keychain'
import { WalletStorage } from '@bsv-wallet/core'

export class ReactNativeStorage implements WalletStorage {
  async saveWIF(wif: string): Promise<void> {
    await Keychain.setGenericPassword('wallet', wif, {
      service: 'BSVWallet',
      accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_ANY
    })
  }

  async loadWIF(): Promise<string | null> {
    try {
      const credentials = await Keychain.getGenericPassword({
        service: 'BSVWallet'
      })
      return credentials ? credentials.password : null
    } catch {
      return null
    }
  }

  async deleteWIF(): Promise<void> {
    await Keychain.resetGenericPassword({ service: 'BSVWallet' })
  }
}
```

**Web/PWA Adapter**:

```typescript
// apps/web/src/adapters/storage.adapter.ts
import { openDB, IDBPDatabase } from 'idb'
import { WalletStorage } from '@bsv-wallet/core'

export class IndexedDBStorage implements WalletStorage {
  private db: IDBPDatabase | null = null

  async init(): Promise<void> {
    this.db = await openDB('bsv-wallet', 1, {
      upgrade(db) {
        db.createObjectStore('wallet')
      }
    })
  }

  async saveWIF(wif: string): Promise<void> {
    if (!this.db) await this.init()
    await this.db!.put('wallet', wif, 'wif')
  }

  async loadWIF(): Promise<string | null> {
    if (!this.db) await this.init()
    const wif = await this.db!.get('wallet', 'wif')
    return wif || null
  }

  async deleteWIF(): Promise<void> {
    if (!this.db) await this.init()
    await this.db!.delete('wallet', 'wif')
  }
}
```

**Desktop (Wails) Adapter**:

```go
// Backend handles storage directly with OS keychain
// Frontend just calls Go methods
```

```typescript
// apps/desktop/src/adapters/storage.adapter.ts
import { SaveWIF, LoadWIF, DeleteWIF } from '../../wailsjs/go/main/App'
import { WalletStorage } from '@bsv-wallet/core'

export class WailsStorage implements WalletStorage {
  async saveWIF(wif: string): Promise<void> {
    await SaveWIF(wif)
  }

  async loadWIF(): Promise<string | null> {
    return await LoadWIF()
  }

  async deleteWIF(): Promise<void> {
    await DeleteWIF()
  }
}
```

### Monorepo Setup

Use a monorepo to share code across platforms:

```
bsv-wallet/
├── packages/
│   └── core/              # Shared business logic
│       ├── src/
│       │   ├── wallet.ts
│       │   ├── transaction.ts
│       │   └── storage.ts
│       └── package.json
├── apps/
│   ├── desktop/           # Wails application
│   ├── mobile/            # React Native
│   └── web/               # PWA
└── package.json           # Workspace root
```

```json
// package.json (root)
{
  "name": "bsv-wallet-monorepo",
  "private": true,
  "workspaces": [
    "packages/*",
    "apps/*"
  ],
  "scripts": {
    "build:core": "cd packages/core && bun run build",
    "dev:web": "cd apps/web && bun run dev",
    "dev:mobile": "cd apps/mobile && bun run start",
    "dev:desktop": "cd apps/desktop && wails dev"
  }
}
```

## Hands-On Exercise

### Exercise 1: Convert Electron App to Wails

Take an existing Electron BSV wallet and convert it to Wails.

**Requirements**:
1. Move BSV operations from Node.js to Go
2. Implement IPC bridge for frontend communication
3. Replace Electron APIs with Wails equivalents
4. Compare bundle sizes before and after
5. Benchmark performance differences

### Exercise 2: Create Shared Wallet Core

Build a shared wallet library that works across web, mobile, and desktop.

**Requirements**:
1. Create platform-agnostic wallet interface
2. Implement adapters for each platform
3. Write tests that run on all platforms
4. Handle platform-specific features gracefully
5. Document integration guide for each platform

### Exercise 3: Build Tauri BSV Wallet

Create a minimal BSV wallet using Tauri and compare with Wails.

**Requirements**:
1. Set up Tauri project with React frontend
2. Implement basic wallet operations in Rust
3. Create TypeScript bindings
4. Build for macOS, Windows, and Linux
5. Compare bundle size, startup time, and memory usage

## Quiz

### Question 1
What is the primary advantage of Wails over Electron?

A) More features
B) Larger community
C) Smaller bundle size and native webview
D) Better TypeScript support

**Answer**: C - Wails uses native webviews and produces binaries 10-20x smaller than Electron.

### Question 2
Which framework provides the best performance for complex animations on mobile?

A) React Native
B) Flutter
C) PWA
D) They're all equivalent

**Answer**: B - Flutter renders at 60 fps consistently using Skia, while React Native has bridge overhead and PWAs are limited by browser performance.

### Question 3
What is the recommended way to share code between web and mobile BSV apps?

A) Copy-paste code between projects
B) Create a shared npm package with platform adapters
C) Use conditional compilation
D) Don't share code, rewrite for each platform

**Answer**: B - A shared package with platform-specific adapters provides maximum code reuse while respecting platform differences.

### Question 4
Which desktop framework requires learning a new programming language?

A) Electron (requires learning JavaScript)
B) Wails (requires learning Go)
C) Tauri (requires learning Rust)
D) Both B and C

**Answer**: D - Both Wails (Go) and Tauri (Rust) require learning their respective backend languages, while Electron uses JavaScript/Node.js.

### Question 5
For maximum security in a desktop BSV wallet, which framework is best?

A) Electron
B) Wails
C) Tauri
D) All are equally secure

**Answer**: C - Tauri has the strongest security model with its permissions system and Rust's memory safety, though all can be made secure with proper configuration.

## Summary

In this lesson, you learned:

- Comparing Electron, Wails, and Tauri for desktop cross-platform development
- Evaluating React Native vs Flutter for mobile applications
- Implementing effective code sharing strategies with monorepos
- Building platform-specific adapters for shared business logic
- Making informed framework choices based on project requirements

Choosing the right cross-platform framework depends on your team's skills, performance requirements, and project constraints. For BSV applications, Wails offers an excellent balance of performance, bundle size, and developer experience for desktop, while React Native provides the most straightforward path for mobile development with direct access to @bsv/sdk.

## Additional Resources

- [Electron Documentation](https://www.electronjs.org/)
- [Wails Documentation](https://wails.io/)
- [Tauri Documentation](https://tauri.app/)
- [React Native Documentation](https://reactnative.dev/)
- [Flutter Documentation](https://flutter.dev/)

## Next Steps

In the final lesson, we'll cover app store distribution, code signing, and deployment strategies to get your BSV applications into users' hands.

[→ Lesson 5: App Store Distribution](./lesson-05-app-distribution.md)
