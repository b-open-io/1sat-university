# Lesson 2: Mobile Development Strategies

## Introduction

Mobile development for BSV applications requires careful consideration of platform capabilities, security requirements, and user experience. Unlike web applications, mobile apps face unique challenges: limited network connectivity, battery constraints, platform-specific security models, and app store requirements.

In this lesson, we'll explore three primary strategies for BSV mobile development:

1. **Progressive Web Apps (PWAs)**: Web apps with mobile-like features
2. **React Native**: Cross-platform native applications
3. **Native Development**: Platform-specific Swift/Kotlin applications

Each approach has distinct trade-offs for BSV wallet and blockchain applications.

## Learning Objectives

- Understand the strengths and limitations of each mobile development approach
- Implement a BSV wallet as a PWA
- Build a React Native BSV application
- Choose the right strategy for different use cases
- Handle mobile-specific security challenges
- Implement offline-first architecture for blockchain apps

## Prerequisites

- Understanding of React and TypeScript
- Familiarity with BSV transactions and @bsv/sdk
- Basic mobile development concepts
- Node.js/Bun development environment

## Part 1: Progressive Web Apps (PWAs)

### What is a PWA?

A Progressive Web App is a web application that uses modern web capabilities to deliver an app-like experience:

- **Installable**: Can be added to home screen
- **Offline-capable**: Works without internet connection
- **Push notifications**: Can receive notifications (Android only)
- **Fast**: Cached resources for quick loading
- **Responsive**: Adapts to any screen size

### When to Choose PWA for BSV

**Best For**:
- Simple wallet applications
- Read-only blockchain explorers
- Quick MVP/prototype development
- Users who want instant access without downloads
- Cross-platform with minimal platform-specific code

**Limitations**:
- No iOS push notifications
- Limited access to device features (NFC, Bluetooth)
- Cannot access system keychain securely
- Not available in app stores (less discoverable)
- Web-based crypto less performant than native

### Building a BSV PWA Wallet

#### Project Setup

```bash
# Create a new React project with TypeScript
bun create vite bsv-pwa-wallet --template react-ts
cd bsv-pwa-wallet

# Install dependencies
bun add @bsv/sdk idb
bun add -d vite-plugin-pwa workbox-window
```

#### Configure PWA with Vite

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'BSV Mobile Wallet',
        short_name: 'BSV Wallet',
        description: 'Secure Bitcoin SV wallet for mobile devices',
        theme_color: '#0091ea',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\.whatsonchain\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'bsv-api-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 // 1 hour
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ]
})
```

#### IndexedDB for Secure Storage

Use IndexedDB to store encrypted wallet data:

```typescript
// src/lib/storage.ts
import { openDB, DBSchema, IDBPDatabase } from 'idb'

interface WalletDB extends DBSchema {
  wallet: {
    key: string
    value: {
      id: string
      encryptedWIF: string
      address: string
      createdAt: number
    }
  }
  transactions: {
    key: string
    value: {
      txid: string
      timestamp: number
      amount: number
      type: 'send' | 'receive'
      address: string
      confirmed: boolean
    }
  }
  utxos: {
    key: string
    value: {
      txid: string
      vout: number
      satoshis: number
      script: string
    }
  }
}

let db: IDBPDatabase<WalletDB> | null = null

export async function initDB(): Promise<IDBPDatabase<WalletDB>> {
  if (db) return db

  db = await openDB<WalletDB>('bsv-wallet', 1, {
    upgrade(db) {
      // Create wallet store
      if (!db.objectStoreNames.contains('wallet')) {
        db.createObjectStore('wallet', { keyPath: 'id' })
      }

      // Create transactions store
      if (!db.objectStoreNames.contains('transactions')) {
        const txStore = db.createObjectStore('transactions', { keyPath: 'txid' })
        txStore.createIndex('timestamp', 'timestamp')
        txStore.createIndex('type', 'type')
      }

      // Create UTXOs store
      if (!db.objectStoreNames.contains('utxos')) {
        db.createObjectStore('utxos', { keyPath: ['txid', 'vout'] })
      }
    }
  })

  return db
}

export async function saveWallet(encryptedWIF: string, address: string): Promise<void> {
  const database = await initDB()
  await database.put('wallet', {
    id: 'primary',
    encryptedWIF,
    address,
    createdAt: Date.now()
  })
}

export async function loadWallet(): Promise<{ encryptedWIF: string; address: string } | null> {
  const database = await initDB()
  const wallet = await database.get('wallet', 'primary')
  return wallet ? { encryptedWIF: wallet.encryptedWIF, address: wallet.address } : null
}

export async function saveTransaction(tx: {
  txid: string
  timestamp: number
  amount: number
  type: 'send' | 'receive'
  address: string
  confirmed: boolean
}): Promise<void> {
  const database = await initDB()
  await database.put('transactions', tx)
}

export async function getTransactions(): Promise<Array<{
  txid: string
  timestamp: number
  amount: number
  type: 'send' | 'receive'
  address: string
  confirmed: boolean
}>> {
  const database = await initDB()
  return await database.getAll('transactions')
}
```

#### Wallet Implementation with Encryption

```typescript
// src/lib/wallet.ts
import { PrivateKey, PublicKey, P2PKHAddress, Transaction } from '@bsv/sdk'

// Simple encryption using Web Crypto API
async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder()
  const passwordBuffer = encoder.encode(password)

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  )
}

export async function encryptWIF(wif: string, password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(wif)

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))

  const key = await deriveKey(password, salt)

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    data
  )

  // Combine salt + iv + encrypted data
  const combined = new Uint8Array(salt.length + iv.length + encrypted.byteLength)
  combined.set(salt, 0)
  combined.set(iv, salt.length)
  combined.set(new Uint8Array(encrypted), salt.length + iv.length)

  // Convert to base64
  return btoa(String.fromCharCode(...combined))
}

export async function decryptWIF(encryptedData: string, password: string): Promise<string> {
  // Decode from base64
  const combined = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0))

  // Extract salt, iv, and encrypted data
  const salt = combined.slice(0, 16)
  const iv = combined.slice(16, 28)
  const encrypted = combined.slice(28)

  const key = await deriveKey(password, salt)

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    encrypted
  )

  const decoder = new TextDecoder()
  return decoder.decode(decrypted)
}

export interface WalletData {
  privateKey: PrivateKey
  address: string
}

export async function createWallet(password: string): Promise<WalletData> {
  const privateKey = PrivateKey.fromRandom()
  const publicKey = PublicKey.fromPrivateKey(privateKey)
  const address = P2PKHAddress.fromPublicKey(publicKey).toString()

  const wif = privateKey.toWif()
  const encryptedWIF = await encryptWIF(wif, password)

  // Save to IndexedDB
  const { saveWallet } = await import('./storage')
  await saveWallet(encryptedWIF, address)

  return { privateKey, address }
}

export async function unlockWallet(password: string): Promise<WalletData | null> {
  const { loadWallet } = await import('./storage')
  const stored = await loadWallet()

  if (!stored) return null

  try {
    const wif = await decryptWIF(stored.encryptedWIF, password)
    const privateKey = PrivateKey.fromWif(wif)
    const publicKey = PublicKey.fromPrivateKey(privateKey)
    const address = P2PKHAddress.fromPublicKey(publicKey).toString()

    return { privateKey, address }
  } catch (error) {
    // Wrong password
    return null
  }
}
```

#### React Components

```typescript
// src/components/WalletSetup.tsx
import { useState } from 'react'
import { createWallet } from '../lib/wallet'

export function WalletSetup({ onComplete }: { onComplete: (address: string) => void }) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    try {
      const wallet = await createWallet(password)
      onComplete(wallet.address)
    } catch (err) {
      setError('Failed to create wallet')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="wallet-setup">
      <h1>Create Your Wallet</h1>
      <p>Choose a strong password to encrypt your private key</p>

      <form onSubmit={handleCreate}>
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            required
            minLength={8}
          />
        </div>

        <div className="form-group">
          <label htmlFor="confirmPassword">Confirm Password</label>
          <input
            type="password"
            id="confirmPassword"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm password"
            required
          />
        </div>

        {error && <div className="error">{error}</div>}

        <button type="submit" disabled={loading}>
          {loading ? 'Creating Wallet...' : 'Create Wallet'}
        </button>
      </form>

      <div className="security-notice">
        <h3>Security Notice</h3>
        <ul>
          <li>Your password encrypts your private key locally</li>
          <li>We cannot recover your password if you lose it</li>
          <li>Use a unique, strong password</li>
          <li>Consider using a password manager</li>
        </ul>
      </div>
    </div>
  )
}
```

```typescript
// src/components/WalletDashboard.tsx
import { useState, useEffect } from 'react'
import { WalletData } from '../lib/wallet'
import { getTransactions, saveTransaction } from '../lib/storage'

interface Transaction {
  txid: string
  timestamp: number
  amount: number
  type: 'send' | 'receive'
  address: string
  confirmed: boolean
}

export function WalletDashboard({ wallet }: { wallet: WalletData }) {
  const [balance, setBalance] = useState(0)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadData()
  }, [wallet.address])

  const loadData = async () => {
    setLoading(true)
    try {
      // Load transactions from IndexedDB
      const txs = await getTransactions()
      setTransactions(txs)

      // Fetch balance from API (example using WhatsOnChain)
      const response = await fetch(
        `https://api.whatsonchain.com/v1/bsv/main/address/${wallet.address}/balance`
      )
      const data = await response.json()
      setBalance(data.confirmed + data.unconfirmed)
    } catch (error) {
      console.error('Failed to load wallet data:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="wallet-dashboard">
      <header>
        <h1>BSV Wallet</h1>
        <button onClick={loadData} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      <section className="balance-card">
        <div className="balance-label">Total Balance</div>
        <div className="balance-amount">
          {(balance / 100000000).toFixed(8)} BSV
        </div>
        <div className="balance-satoshis">
          {balance.toLocaleString()} satoshis
        </div>
      </section>

      <section className="address-section">
        <h2>Your Address</h2>
        <div className="address-display">
          <code>{wallet.address}</code>
          <button
            onClick={() => navigator.clipboard.writeText(wallet.address)}
            title="Copy address"
          >
            Copy
          </button>
        </div>
      </section>

      <section className="transactions-section">
        <h2>Recent Transactions</h2>
        {transactions.length === 0 ? (
          <p className="empty-state">No transactions yet</p>
        ) : (
          <div className="transaction-list">
            {transactions.map((tx) => (
              <div key={tx.txid} className={`transaction-item ${tx.type}`}>
                <div className="tx-type">
                  {tx.type === 'receive' ? '↓ Received' : '↑ Sent'}
                </div>
                <div className="tx-amount">
                  {tx.type === 'receive' ? '+' : '-'}
                  {(tx.amount / 100000000).toFixed(8)} BSV
                </div>
                <div className="tx-address">{tx.address}</div>
                <div className="tx-status">
                  {tx.confirmed ? '✓ Confirmed' : '⏳ Pending'}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
```

### PWA Installation and Service Worker

The service worker is automatically generated by `vite-plugin-pwa`. To register it:

```typescript
// src/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { registerSW } from 'virtual:pwa-register'

// Register service worker
const updateSW = registerSW({
  onNeedRefresh() {
    if (confirm('New version available! Reload to update?')) {
      updateSW(true)
    }
  },
  onOfflineReady() {
    console.log('App is ready to work offline')
  }
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
```

### PWA Best Practices for BSV

1. **Offline Transaction Queue**: Store pending transactions when offline, broadcast when back online
2. **Cache API Responses**: Cache UTXO and balance data with appropriate expiration
3. **Optimistic UI**: Update UI immediately, sync with blockchain asynchronously
4. **Network-First Strategy**: For critical data (balance, UTXOs), always try network first
5. **Background Sync**: Use Background Sync API to retry failed broadcasts

## Part 2: React Native for BSV

### When to Choose React Native

**Best For**:
- Apps requiring native features (biometrics, secure storage)
- Better performance than PWA
- Access to hardware wallets via Bluetooth/USB
- App store distribution required
- Professional wallet applications

**Trade-offs**:
- More complex setup and build process
- Platform-specific code required
- Larger bundle size than PWA
- Need Apple/Google developer accounts

### React Native Setup

```bash
# Create new React Native project
bunx react-native init BSVWalletNative --template react-native-template-typescript

cd BSVWalletNative

# Install BSV SDK and dependencies
bun add @bsv/sdk
bun add react-native-keychain react-native-biometrics
bun add @react-native-async-storage/async-storage
```

### Secure Storage with Biometrics

```typescript
// src/lib/secureStorage.ts
import * as Keychain from 'react-native-keychain'
import ReactNativeBiometrics from 'react-native-biometrics'

const SERVICE_NAME = 'BSVWallet'

interface BiometricResult {
  available: boolean
  biometryType: string | null
}

export async function checkBiometricAvailability(): Promise<BiometricResult> {
  const rnBiometrics = new ReactNativeBiometrics()
  const { available, biometryType } = await rnBiometrics.isSensorAvailable()

  return { available, biometryType }
}

export async function savePrivateKey(
  wif: string,
  useBiometrics: boolean = true
): Promise<boolean> {
  try {
    const options: Keychain.Options = {
      service: SERVICE_NAME,
    }

    if (useBiometrics) {
      options.accessControl = Keychain.ACCESS_CONTROL.BIOMETRY_ANY
      options.accessible = Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY
    }

    await Keychain.setGenericPassword('wallet', wif, options)
    return true
  } catch (error) {
    console.error('Failed to save private key:', error)
    return false
  }
}

export async function loadPrivateKey(
  promptMessage: string = 'Authenticate to access your wallet'
): Promise<string | null> {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: SERVICE_NAME,
      authenticationPrompt: {
        title: 'Authentication Required',
        subtitle: promptMessage,
      },
    })

    if (credentials) {
      return credentials.password
    }

    return null
  } catch (error) {
    console.error('Failed to load private key:', error)
    return null
  }
}

export async function deletePrivateKey(): Promise<boolean> {
  try {
    await Keychain.resetGenericPassword({ service: SERVICE_NAME })
    return true
  } catch (error) {
    console.error('Failed to delete private key:', error)
    return false
  }
}
```

### Wallet Manager

```typescript
// src/lib/walletManager.ts
import { PrivateKey, PublicKey, P2PKHAddress, Transaction } from '@bsv/sdk'
import { savePrivateKey, loadPrivateKey } from './secureStorage'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface WalletInfo {
  address: string
  publicKey: string
  hasPrivateKey: boolean
}

export async function createWallet(useBiometrics: boolean = true): Promise<WalletInfo> {
  const privateKey = PrivateKey.fromRandom()
  const publicKey = PublicKey.fromPrivateKey(privateKey)
  const address = P2PKHAddress.fromPublicKey(publicKey).toString()

  const wif = privateKey.toWif()
  await savePrivateKey(wif, useBiometrics)

  // Save public info
  await AsyncStorage.setItem('@wallet_address', address)
  await AsyncStorage.setItem('@wallet_publicKey', publicKey.toString())

  return {
    address,
    publicKey: publicKey.toString(),
    hasPrivateKey: true
  }
}

export async function loadWallet(): Promise<WalletInfo | null> {
  const address = await AsyncStorage.getItem('@wallet_address')
  const publicKey = await AsyncStorage.getItem('@wallet_publicKey')

  if (!address || !publicKey) return null

  // Check if we have the private key
  const wif = await loadPrivateKey()

  return {
    address,
    publicKey,
    hasPrivateKey: wif !== null
  }
}

export async function signTransaction(
  tx: Transaction,
  inputIndex: number
): Promise<boolean> {
  const wif = await loadPrivateKey('Sign this transaction')

  if (!wif) {
    throw new Error('Failed to load private key')
  }

  const privateKey = PrivateKey.fromWif(wif)

  try {
    await tx.sign(inputIndex, privateKey)
    return true
  } catch (error) {
    console.error('Transaction signing failed:', error)
    return false
  }
}
```

### React Native UI Components

```typescript
// src/screens/WalletScreen.tsx
import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Clipboard,
  Alert
} from 'react-native'
import { WalletInfo, loadWallet } from '../lib/walletManager'

export function WalletScreen() {
  const [wallet, setWallet] = useState<WalletInfo | null>(null)
  const [balance, setBalance] = useState(0)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    loadWalletData()
  }, [])

  const loadWalletData = async () => {
    const walletData = await loadWallet()
    setWallet(walletData)

    if (walletData) {
      await fetchBalance(walletData.address)
    }
  }

  const fetchBalance = async (address: string) => {
    try {
      const response = await fetch(
        `https://api.whatsonchain.com/v1/bsv/main/address/${address}/balance`
      )
      const data = await response.json()
      setBalance(data.confirmed + data.unconfirmed)
    } catch (error) {
      console.error('Failed to fetch balance:', error)
    }
  }

  const onRefresh = async () => {
    setRefreshing(true)
    await loadWalletData()
    setRefreshing(false)
  }

  const copyAddress = () => {
    if (wallet) {
      Clipboard.setString(wallet.address)
      Alert.alert('Copied', 'Address copied to clipboard')
    }
  }

  if (!wallet) {
    return (
      <View style={styles.container}>
        <Text>Loading wallet...</Text>
      </View>
    )
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Total Balance</Text>
        <Text style={styles.balanceAmount}>
          {(balance / 100000000).toFixed(8)} BSV
        </Text>
        <Text style={styles.balanceSatoshis}>
          {balance.toLocaleString()} satoshis
        </Text>
      </View>

      <View style={styles.addressCard}>
        <Text style={styles.addressLabel}>Your Address</Text>
        <TouchableOpacity onPress={copyAddress} style={styles.addressContainer}>
          <Text style={styles.address}>{wallet.address}</Text>
        </TouchableOpacity>
        <Text style={styles.copyHint}>Tap to copy</Text>
      </View>

      <View style={styles.securityCard}>
        <Text style={styles.securityLabel}>Security</Text>
        <View style={styles.securityRow}>
          <Text>Biometric Protection</Text>
          <Text style={styles.securityStatus}>
            {wallet.hasPrivateKey ? '✓ Enabled' : '✗ Disabled'}
          </Text>
        </View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16
  },
  balanceCard: {
    backgroundColor: '#0091ea',
    borderRadius: 12,
    padding: 24,
    marginBottom: 16,
    alignItems: 'center'
  },
  balanceLabel: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14,
    marginBottom: 8
  },
  balanceAmount: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 4
  },
  balanceSatoshis: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14
  },
  addressCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16
  },
  addressLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12
  },
  addressContainer: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8
  },
  address: {
    fontFamily: 'monospace',
    fontSize: 12
  },
  copyHint: {
    color: '#666',
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center'
  },
  securityCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16
  },
  securityLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12
  },
  securityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8
  },
  securityStatus: {
    color: '#4caf50',
    fontWeight: '600'
  }
})
```

### Platform-Specific Considerations

#### iOS Specific

```typescript
// ios/Podfile - Add for keychain access
target 'BSVWalletNative' do
  # ... other pods
  pod 'RNKeychain', :path => '../node_modules/react-native-keychain'
end
```

#### Android Specific

```xml
<!-- android/app/src/main/AndroidManifest.xml -->
<manifest>
  <uses-permission android:name="android.permission.USE_BIOMETRIC" />
  <uses-permission android:name="android.permission.USE_FINGERPRINT" />
</manifest>
```

## Part 3: Choosing the Right Strategy

### Decision Matrix

| Feature | PWA | React Native | Native |
|---------|-----|--------------|--------|
| Development Speed | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐ |
| Performance | ⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| Offline Support | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| Secure Storage | ⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| App Store | ✗ | ✓ | ✓ |
| Install Size | ~2MB | ~25MB | ~15MB |
| Hardware Access | ⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| Code Sharing | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐ |

### Use Case Recommendations

**Choose PWA when**:
- Building a simple wallet or blockchain explorer
- Want widest possible reach without download friction
- Budget or timeline is constrained
- Don't need advanced device features
- Primary users are on Android

**Choose React Native when**:
- Need app store presence
- Require biometric authentication
- Want native performance with cross-platform code
- Need push notifications on iOS
- Budget allows for mobile development

**Choose Native (Swift/Kotlin) when**:
- Building a professional wallet with maximum security
- Need cutting-edge platform features immediately
- Performance is critical (high-frequency trading)
- Want best-in-class UX for each platform
- Have platform-specific development expertise

## Hands-On Exercise

### Exercise 1: Add QR Code Scanner to PWA

Extend the PWA wallet with QR code scanning for addresses.

**Requirements**:
1. Use `html5-qrcode` library for browser-based scanning
2. Add a "Scan" button to the send form
3. Request camera permissions
4. Parse BSV addresses from QR codes
5. Handle errors gracefully

**Starter Code**:

```typescript
import { Html5Qrcode } from 'html5-qrcode'

function QRScanner({ onScan }: { onScan: (address: string) => void }) {
  // TODO: Implement QR scanner
  return <div>QR Scanner Component</div>
}
```

### Exercise 2: Implement Push Notifications in React Native

Add transaction notifications to the React Native app.

**Requirements**:
1. Use Firebase Cloud Messaging
2. Register device token on wallet creation
3. Listen for incoming transactions
4. Display notification with transaction details
5. Navigate to transaction when tapped

### Exercise 3: Offline Transaction Queue

Build an offline-first transaction queue for PWA.

**Requirements**:
1. Store transactions in IndexedDB when offline
2. Automatically retry when connection restored
3. Show pending status in UI
4. Handle failures gracefully
5. Use Background Sync API if available

## Quiz

### Question 1
What is the main limitation of PWAs for iOS devices?

A) Cannot access IndexedDB
B) No push notifications support
C) Cannot be installed to home screen
D) Cannot use Web Crypto API

**Answer**: B - iOS does not support push notifications for PWAs, only for native apps.

### Question 2
Which storage option provides the best security for private keys in React Native?

A) AsyncStorage
B) SQLite database
C) Keychain with biometric protection
D) Encrypted file in app directory

**Answer**: C - Keychain with biometric protection uses hardware-backed security and requires user authentication.

### Question 3
What is the primary advantage of PWAs over React Native for BSV applications?

A) Better performance
B) Access to app stores
C) No installation required, instant access
D) Hardware wallet support

**Answer**: C - PWAs can be accessed immediately through a browser without installation, reducing friction for users.

### Question 4
Which caching strategy is best for BSV balance queries in a PWA?

A) Cache-only
B) Network-only
C) Network-first with cache fallback
D) Cache-first with network fallback

**Answer**: C - Network-first ensures you get the latest balance when online, but falls back to cache when offline.

### Question 5
What is the recommended approach for transaction signing in mobile apps?

A) Store private key in app state
B) Prompt for password on each signature
C) Use biometric authentication with secure keychain
D) Send to server for signing

**Answer**: C - Biometric authentication provides security and convenience, while keychain ensures private keys are protected.

## Summary

In this lesson, you learned:

- The three main mobile development strategies for BSV applications
- How to build a PWA wallet with offline support and encryption
- Implementing React Native apps with biometric security
- Platform-specific considerations for iOS and Android
- Decision criteria for choosing the right mobile strategy
- Best practices for mobile wallet security

Mobile BSV applications require careful balance between security, performance, and user experience. PWAs offer quick development and wide reach, while React Native provides native features and app store distribution. Choose based on your specific requirements and constraints.

## Additional Resources

- [PWA Documentation](https://web.dev/progressive-web-apps/)
- [Vite PWA Plugin](https://vite-pwa-org.netlify.app/)
- [React Native Documentation](https://reactnative.dev/)
- [React Native Keychain](https://github.com/oblador/react-native-keychain)
- [React Native Biometrics](https://github.com/SelfLender/react-native-biometrics)

## Next Steps

In the next lesson, we'll explore hardware wallet integration, learning how to connect desktop and mobile apps with devices like Ledger and Trezor for maximum security.

[→ Lesson 3: Hardware Wallet Integration](./lesson-03-hardware-wallets.md)
