# Lesson 3: Hardware Wallet Integration

## Introduction

Hardware wallets represent the gold standard for cryptocurrency security. By keeping private keys isolated on a dedicated device, they protect against malware, phishing, and remote attacks. Popular hardware wallets like Ledger and Trezor use secure elements or secure chips to ensure private keys never leave the device.

For BSV applications, integrating hardware wallet support provides:
- Maximum security for high-value accounts
- Protection against compromised computers
- User confidence through familiar security devices
- Compliance with institutional security requirements

This lesson covers how to integrate hardware wallets into your desktop and mobile BSV applications.

## Learning Objectives

- Understand hardware wallet architecture and security models
- Integrate Ledger devices into desktop applications
- Implement hardware signing workflows for BSV transactions
- Handle errors and edge cases in hardware communication
- Build user-friendly hardware wallet UX
- Support multiple hardware wallet types

## Prerequisites

- Understanding of BSV transaction signing
- Familiarity with USB/Bluetooth communication
- Desktop or mobile development experience
- Knowledge of async/await patterns

## Part 1: Hardware Wallet Architecture

### How Hardware Wallets Work

Hardware wallets follow a simple principle: **private keys never leave the device**.

```
┌─────────────────────────────────────┐
│       Application (Desktop/Mobile)   │
│  ┌──────────────────────────────┐  │
│  │  Create Unsigned Transaction │  │
│  └──────────────┬───────────────┘  │
│                 │                   │
│                 ▼                   │
│  ┌──────────────────────────────┐  │
│  │   Send to Hardware Wallet    │  │
│  └──────────────┬───────────────┘  │
└─────────────────┼───────────────────┘
                  │ USB/Bluetooth
┌─────────────────▼───────────────────┐
│       Hardware Wallet Device        │
│  ┌──────────────────────────────┐  │
│  │   Display Transaction        │  │
│  │   User Confirms on Device    │  │
│  └──────────────┬───────────────┘  │
│                 │                   │
│  ┌──────────────▼───────────────┐  │
│  │   Sign with Private Key      │  │
│  │   (Keys never leave device)  │  │
│  └──────────────┬───────────────┘  │
│                 │                   │
│  ┌──────────────▼───────────────┐  │
│  │   Return Signed Transaction  │  │
│  └──────────────┬───────────────┘  │
└─────────────────┼───────────────────┘
                  │
┌─────────────────▼───────────────────┐
│       Application (Desktop/Mobile)   │
│  ┌──────────────────────────────┐  │
│  │   Broadcast Transaction      │  │
│  └──────────────────────────────┘  │
└─────────────────────────────────────┘
```

### Key Components

1. **Transport Layer**: USB HID, WebUSB, Bluetooth communication
2. **Protocol**: APDU (Application Protocol Data Unit) commands
3. **App**: Blockchain-specific app running on the device (e.g., "Bitcoin" app)
4. **User Confirmation**: Physical button press to confirm transactions
5. **Display**: Show transaction details for user verification

### Security Model

**What Hardware Wallets Protect Against**:
- Malware on the host computer
- Keyloggers and screen capture
- Remote attacks and phishing
- Physical theft (with PIN protection)

**What They Don't Protect Against**:
- Physical tampering (if PIN is known)
- Supply chain attacks (buy from official sources)
- User error (confirming malicious transactions)
- Loss/destruction (backup seed phrase required)

## Part 2: Ledger Integration

### Ledger Architecture

Ledger devices run a custom OS (BOLOS) with blockchain-specific apps. For BSV, the Bitcoin app is used since BSV shares the same transaction format.

### Desktop Integration with Ledger

First, install the Ledger libraries:

```bash
# For desktop applications (Electron, Wails, Tauri)
bun add @ledgerhq/hw-transport-node-hid
bun add @ledgerhq/hw-app-btc

# For web applications (PWA)
bun add @ledgerhq/hw-transport-webusb
bun add @ledgerhq/hw-app-btc
```

### Connecting to Ledger Device

```typescript
// src/lib/ledger/connection.ts
import TransportNodeHid from '@ledgerhq/hw-transport-node-hid'
import Btc from '@ledgerhq/hw-app-btc'

export class LedgerConnection {
  private transport: TransportNodeHid | null = null
  private btcApp: Btc | null = null

  async connect(): Promise<boolean> {
    try {
      // Get list of connected Ledger devices
      const devices = await TransportNodeHid.list()

      if (devices.length === 0) {
        throw new Error('No Ledger device found. Please connect your Ledger.')
      }

      // Open connection to first device
      this.transport = await TransportNodeHid.open(devices[0])

      // Create Bitcoin app instance
      this.btcApp = new Btc({ transport: this.transport, currency: 'bitcoin' })

      return true
    } catch (error) {
      console.error('Failed to connect to Ledger:', error)
      throw new Error(
        'Could not connect to Ledger device. Make sure it is unlocked and the Bitcoin app is open.'
      )
    }
  }

  async disconnect(): Promise<void> {
    if (this.transport) {
      await this.transport.close()
      this.transport = null
      this.btcApp = null
    }
  }

  getBtcApp(): Btc {
    if (!this.btcApp) {
      throw new Error('Not connected to Ledger device')
    }
    return this.btcApp
  }

  isConnected(): boolean {
    return this.transport !== null && this.btcApp !== null
  }
}
```

### Getting Public Keys and Addresses

```typescript
// src/lib/ledger/wallet.ts
import { LedgerConnection } from './connection'

export interface LedgerAccount {
  path: string
  publicKey: string
  address: string
  index: number
}

export class LedgerWallet {
  constructor(private connection: LedgerConnection) {}

  /**
   * Get address for a specific derivation path
   * Standard BSV path: m/44'/0'/0'/0/0
   */
  async getAddress(
    accountIndex: number = 0,
    addressIndex: number = 0,
    isChange: boolean = false
  ): Promise<LedgerAccount> {
    const btcApp = this.connection.getBtcApp()

    // Build derivation path
    // m/44'/0'/account'/change/addressIndex
    const path = `44'/0'/${accountIndex}'/${isChange ? 1 : 0}/${addressIndex}`

    try {
      // Get address and public key from Ledger
      const result = await btcApp.getWalletPublicKey(path, {
        verify: false, // Set to true to display on device
        format: 'legacy' // BSV uses legacy P2PKH addresses
      })

      return {
        path,
        publicKey: result.publicKey,
        address: result.bitcoinAddress,
        index: addressIndex
      }
    } catch (error) {
      console.error('Failed to get address from Ledger:', error)
      throw new Error('Failed to retrieve address from Ledger device')
    }
  }

  /**
   * Get multiple accounts for wallet UI
   */
  async getAccounts(count: number = 5): Promise<LedgerAccount[]> {
    const accounts: LedgerAccount[] = []

    for (let i = 0; i < count; i++) {
      const account = await this.getAddress(0, i)
      accounts.push(account)
    }

    return accounts
  }

  /**
   * Display address on device for verification
   */
  async verifyAddress(account: LedgerAccount): Promise<boolean> {
    const btcApp = this.connection.getBtcApp()

    try {
      const result = await btcApp.getWalletPublicKey(account.path, {
        verify: true, // Display on device for user confirmation
        format: 'legacy'
      })

      // Verify the address matches
      return result.bitcoinAddress === account.address
    } catch (error) {
      console.error('Address verification failed:', error)
      return false
    }
  }
}
```

### Signing Transactions

```typescript
// src/lib/ledger/signer.ts
import { Transaction } from '@bsv/sdk'
import { LedgerConnection } from './connection'
import { LedgerAccount } from './wallet'

export interface LedgerInput {
  txHex: string        // Previous transaction hex
  outputIndex: number  // Which output to spend
  sequence?: number    // Transaction sequence number
}

export class LedgerSigner {
  constructor(private connection: LedgerConnection) {}

  /**
   * Sign a BSV transaction with Ledger
   */
  async signTransaction(
    tx: Transaction,
    inputs: LedgerInput[],
    accounts: LedgerAccount[]
  ): Promise<Transaction> {
    const btcApp = this.connection.getBtcApp()

    try {
      // Prepare inputs for Ledger
      const ledgerInputs = inputs.map((input, index) => {
        const account = accounts[index]

        return [
          // Split previous transaction
          btcApp.splitTransaction(input.txHex),
          // Output index
          input.outputIndex,
          // Redeem script (null for P2PKH)
          null,
          // Sequence number
          input.sequence || 0xffffffff
        ]
      })

      // Get the transaction to sign
      const txHex = tx.toHex()
      const splitTx = btcApp.splitTransaction(txHex)

      // Associate derivation paths with inputs
      const paths = accounts.map(account => account.path)

      // Create signatures for each input
      const signatures = await btcApp.signP2PKHTransaction({
        inputs: ledgerInputs,
        associatedKeysets: paths,
        outputScriptHex: this.getOutputScript(tx),
        lockTime: tx.lockTime || 0,
        sigHashType: 0x41, // SIGHASH_ALL | SIGHASH_FORKID
        segwit: false,
        transactionVersion: tx.version || 1
      })

      // Apply signatures to transaction
      for (let i = 0; i < signatures.length; i++) {
        const signature = Buffer.from(signatures[i], 'hex')
        const publicKey = Buffer.from(accounts[i].publicKey, 'hex')

        // Build signature script
        const sigScript = this.buildSignatureScript(signature, publicKey)

        // Set the unlocking script on the input
        tx.inputs[i].unlockingScript = sigScript
      }

      return tx
    } catch (error) {
      console.error('Transaction signing failed:', error)
      throw new Error('Failed to sign transaction with Ledger')
    }
  }

  private getOutputScript(tx: Transaction): string {
    // Serialize output script for Ledger
    const outputs = tx.outputs || []
    let script = ''

    for (const output of outputs) {
      // Add satoshi amount (8 bytes, little-endian)
      const amount = output.satoshis || 0
      script += this.serializeAmount(amount)

      // Add script length and script
      const lockingScript = output.lockingScript?.toHex() || ''
      script += this.serializeVarInt(lockingScript.length / 2)
      script += lockingScript
    }

    return script
  }

  private buildSignatureScript(signature: Buffer, publicKey: Buffer): any {
    // This is a simplified version - use @bsv/sdk Script class in production
    // Format: <signature> <publicKey>
    return {
      toHex: () => {
        const sigLength = signature.length.toString(16).padStart(2, '0')
        const pubLength = publicKey.length.toString(16).padStart(2, '0')

        return sigLength + signature.toString('hex') +
               pubLength + publicKey.toString('hex')
      }
    }
  }

  private serializeAmount(amount: number): string {
    const buffer = Buffer.allocUnsafe(8)
    buffer.writeBigUInt64LE(BigInt(amount))
    return buffer.toString('hex')
  }

  private serializeVarInt(value: number): string {
    if (value < 0xfd) {
      return value.toString(16).padStart(2, '0')
    } else if (value <= 0xffff) {
      return 'fd' + value.toString(16).padStart(4, '0')
    } else if (value <= 0xffffffff) {
      return 'fe' + value.toString(16).padStart(8, '0')
    } else {
      return 'ff' + value.toString(16).padStart(16, '0')
    }
  }
}
```

### Wails Integration Example

```go
// app.go - Wails backend
package main

import (
    "context"
    "encoding/json"
)

type HardwareWallet struct {
    ctx context.Context
    connected bool
    address string
}

func NewHardwareWallet() *HardwareWallet {
    return &HardwareWallet{
        connected: false,
    }
}

func (hw *HardwareWallet) startup(ctx context.Context) {
    hw.ctx = ctx
}

// ConnectLedger initiates connection to Ledger device
func (hw *HardwareWallet) ConnectLedger() (bool, error) {
    // This triggers the TypeScript code to connect
    // In reality, hardware communication happens in the frontend
    hw.connected = true
    return true, nil
}

// GetLedgerAddress retrieves address from frontend
func (hw *HardwareWallet) GetLedgerAddress() string {
    return hw.address
}

// SetLedgerAddress called from frontend after getting address
func (hw *HardwareWallet) SetLedgerAddress(address string) {
    hw.address = address
}
```

```typescript
// frontend/src/lib/hardwareWallet.ts
import { ConnectLedger, SetLedgerAddress } from '../../wailsjs/go/main/HardwareWallet'
import { LedgerConnection } from './ledger/connection'
import { LedgerWallet } from './ledger/wallet'

export async function connectLedgerWallet(): Promise<string> {
  // Notify backend we're connecting
  await ConnectLedger()

  // Connect to Ledger
  const connection = new LedgerConnection()
  await connection.connect()

  // Get first address
  const wallet = new LedgerWallet(connection)
  const account = await wallet.getAddress(0, 0)

  // Store in backend
  await SetLedgerAddress(account.address)

  return account.address
}
```

## Part 3: React Native Hardware Wallet Support

### Bluetooth Integration for Mobile

Most hardware wallets support Bluetooth for mobile connectivity. Ledger Nano X is the primary option for mobile.

```bash
# Install React Native Bluetooth
bun add react-native-ble-plx
bun add @ledgerhq/react-native-hw-transport-ble
```

### Mobile Ledger Connection

```typescript
// src/lib/ledger/mobile-connection.ts
import TransportBLE from '@ledgerhq/react-native-hw-transport-ble'
import Btc from '@ledgerhq/hw-app-btc'
import { Observable, Subscription } from 'rxjs'

export class MobileLedgerConnection {
  private transport: TransportBLE | null = null
  private btcApp: Btc | null = null
  private scanSubscription: Subscription | null = null

  /**
   * Scan for available Ledger devices
   */
  scanForDevices(
    onDeviceFound: (device: any) => void,
    onError: (error: Error) => void
  ): void {
    // Request Bluetooth permissions first
    this.scanSubscription = TransportBLE.observeState({
      next: (state) => {
        if (state === 'PoweredOn') {
          // Start scanning
          TransportBLE.listen({
            next: (event) => {
              if (event.type === 'add') {
                onDeviceFound(event.descriptor)
              }
            },
            error: onError,
            complete: () => {
              console.log('Scan complete')
            }
          })
        } else {
          onError(new Error(`Bluetooth is ${state}`))
        }
      },
      error: onError
    })
  }

  stopScanning(): void {
    if (this.scanSubscription) {
      this.scanSubscription.unsubscribe()
      this.scanSubscription = null
    }
  }

  async connect(deviceId: string): Promise<boolean> {
    try {
      // Open BLE transport
      this.transport = await TransportBLE.open(deviceId)

      // Create Bitcoin app instance
      this.btcApp = new Btc({ transport: this.transport, currency: 'bitcoin' })

      return true
    } catch (error) {
      console.error('Failed to connect to Ledger:', error)
      throw new Error('Could not connect to Ledger device via Bluetooth')
    }
  }

  async disconnect(): Promise<void> {
    if (this.transport) {
      await this.transport.close()
      this.transport = null
      this.btcApp = null
    }
  }

  getBtcApp(): Btc {
    if (!this.btcApp) {
      throw new Error('Not connected to Ledger device')
    }
    return this.btcApp
  }

  isConnected(): boolean {
    return this.transport !== null && this.btcApp !== null
  }
}
```

### React Native UI for Ledger

```typescript
// src/screens/LedgerSetupScreen.tsx
import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert
} from 'react-native'
import { MobileLedgerConnection } from '../lib/ledger/mobile-connection'

interface LedgerDevice {
  id: string
  name: string
}

export function LedgerSetupScreen({ navigation }: any) {
  const [scanning, setScanning] = useState(false)
  const [devices, setDevices] = useState<LedgerDevice[]>([])
  const [connection] = useState(new MobileLedgerConnection())

  useEffect(() => {
    return () => {
      connection.stopScanning()
    }
  }, [])

  const startScan = () => {
    setScanning(true)
    setDevices([])

    connection.scanForDevices(
      (device) => {
        // Add device to list if not already present
        setDevices((prev) => {
          const exists = prev.find(d => d.id === device.id)
          if (exists) return prev

          return [...prev, {
            id: device.id,
            name: device.name || 'Ledger Device'
          }]
        })
      },
      (error) => {
        setScanning(false)
        Alert.alert('Scan Failed', error.message)
      }
    )

    // Stop scanning after 30 seconds
    setTimeout(() => {
      setScanning(false)
      connection.stopScanning()
    }, 30000)
  }

  const connectToDevice = async (deviceId: string) => {
    try {
      await connection.connect(deviceId)
      Alert.alert('Success', 'Connected to Ledger device')
      navigation.navigate('LedgerWallet', { connection })
    } catch (error: any) {
      Alert.alert('Connection Failed', error.message)
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Connect Ledger Device</Text>
      <Text style={styles.subtitle}>
        Make sure your Ledger is unlocked and the Bitcoin app is open
      </Text>

      <TouchableOpacity
        style={styles.scanButton}
        onPress={startScan}
        disabled={scanning}
      >
        {scanning ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.scanButtonText}>
            {devices.length > 0 ? 'Scan Again' : 'Start Scanning'}
          </Text>
        )}
      </TouchableOpacity>

      {scanning && (
        <Text style={styles.scanningText}>Scanning for devices...</Text>
      )}

      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.deviceItem}
            onPress={() => connectToDevice(item.id)}
          >
            <Text style={styles.deviceName}>{item.name}</Text>
            <Text style={styles.connectText}>Tap to connect</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          !scanning ? (
            <Text style={styles.emptyText}>
              No devices found. Tap "Start Scanning" to search for Ledger devices.
            </Text>
          ) : null
        }
      />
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
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 24
  },
  scanButton: {
    backgroundColor: '#0091ea',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 24
  },
  scanButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  },
  scanningText: {
    textAlign: 'center',
    color: '#666',
    marginBottom: 16
  },
  deviceItem: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12
  },
  deviceName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4
  },
  connectText: {
    fontSize: 14,
    color: '#0091ea'
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 32
  }
})
```

## Part 4: Error Handling and UX

### Common Errors and Solutions

```typescript
// src/lib/ledger/errors.ts

export enum LedgerErrorCode {
  DEVICE_NOT_FOUND = 'DEVICE_NOT_FOUND',
  APP_NOT_OPEN = 'APP_NOT_OPEN',
  USER_REJECTED = 'USER_REJECTED',
  TIMEOUT = 'TIMEOUT',
  COMMUNICATION_ERROR = 'COMMUNICATION_ERROR',
  INCOMPATIBLE_FIRMWARE = 'INCOMPATIBLE_FIRMWARE'
}

export class LedgerError extends Error {
  constructor(
    public code: LedgerErrorCode,
    message: string,
    public userMessage: string
  ) {
    super(message)
    this.name = 'LedgerError'
  }
}

export function parseLedgerError(error: any): LedgerError {
  const message = error.message || error.toString()

  // Device not found
  if (message.includes('No device found') || message.includes('cannot open device')) {
    return new LedgerError(
      LedgerErrorCode.DEVICE_NOT_FOUND,
      message,
      'No Ledger device found. Please connect your Ledger and try again.'
    )
  }

  // App not open
  if (message.includes('0x6e00') || message.includes('Ledger device: CLA_NOT_SUPPORTED')) {
    return new LedgerError(
      LedgerErrorCode.APP_NOT_OPEN,
      message,
      'Please open the Bitcoin app on your Ledger device.'
    )
  }

  // User rejected
  if (message.includes('0x6985') || message.includes('Condition of use not satisfied')) {
    return new LedgerError(
      LedgerErrorCode.USER_REJECTED,
      message,
      'Transaction rejected on device.'
    )
  }

  // Timeout
  if (message.includes('timeout')) {
    return new LedgerError(
      LedgerErrorCode.TIMEOUT,
      message,
      'Request timed out. Please try again.'
    )
  }

  // Default communication error
  return new LedgerError(
    LedgerErrorCode.COMMUNICATION_ERROR,
    message,
    'Communication with Ledger failed. Please reconnect and try again.'
  )
}
```

### User-Friendly Transaction Flow

```typescript
// src/components/HardwareTransactionFlow.tsx
import { useState } from 'react'

export enum TransactionStep {
  PREPARING = 'preparing',
  REVIEW_ON_DEVICE = 'review_on_device',
  SIGNING = 'signing',
  BROADCASTING = 'broadcasting',
  COMPLETE = 'complete',
  ERROR = 'error'
}

interface HardwareTransactionFlowProps {
  onComplete: (txid: string) => void
  onCancel: () => void
}

export function HardwareTransactionFlow({
  onComplete,
  onCancel
}: HardwareTransactionFlowProps) {
  const [step, setStep] = useState<TransactionStep>(TransactionStep.PREPARING)
  const [error, setError] = useState<string>('')

  const stepMessages = {
    [TransactionStep.PREPARING]: {
      title: 'Preparing Transaction',
      message: 'Building transaction details...',
      icon: '⚙️'
    },
    [TransactionStep.REVIEW_ON_DEVICE]: {
      title: 'Review on Device',
      message: 'Please review the transaction on your Ledger and confirm by pressing both buttons.',
      icon: '🔍'
    },
    [TransactionStep.SIGNING]: {
      title: 'Signing Transaction',
      message: 'Obtaining signature from hardware wallet...',
      icon: '✍️'
    },
    [TransactionStep.BROADCASTING]: {
      title: 'Broadcasting Transaction',
      message: 'Sending transaction to the network...',
      icon: '📡'
    },
    [TransactionStep.COMPLETE]: {
      title: 'Transaction Complete',
      message: 'Your transaction has been successfully broadcast!',
      icon: '✅'
    },
    [TransactionStep.ERROR]: {
      title: 'Transaction Failed',
      message: error,
      icon: '❌'
    }
  }

  const currentStep = stepMessages[step]

  return (
    <div className="hardware-transaction-flow">
      <div className="step-icon">{currentStep.icon}</div>
      <h2>{currentStep.title}</h2>
      <p>{currentStep.message}</p>

      {step === TransactionStep.REVIEW_ON_DEVICE && (
        <div className="device-instructions">
          <img src="/ledger-confirm.png" alt="Confirm on Ledger" />
          <p>Press both buttons simultaneously to confirm</p>
        </div>
      )}

      {step === TransactionStep.ERROR && (
        <button onClick={onCancel}>Close</button>
      )}

      {step === TransactionStep.COMPLETE && (
        <button onClick={() => onComplete('')}>View Transaction</button>
      )}
    </div>
  )
}
```

## Part 5: Multi-Hardware Wallet Support

### Abstract Hardware Wallet Interface

```typescript
// src/lib/hardware/interface.ts

export interface HardwareWalletAccount {
  path: string
  publicKey: string
  address: string
  index: number
}

export interface HardwareWalletInterface {
  // Connection
  connect(): Promise<boolean>
  disconnect(): Promise<void>
  isConnected(): boolean

  // Account Management
  getAddress(accountIndex: number, addressIndex: number): Promise<HardwareWalletAccount>
  getAccounts(count: number): Promise<HardwareWalletAccount[]>
  verifyAddress(account: HardwareWalletAccount): Promise<boolean>

  // Signing
  signTransaction(
    tx: any,
    inputs: any[],
    accounts: HardwareWalletAccount[]
  ): Promise<any>

  // Device Info
  getDeviceInfo(): Promise<{
    model: string
    firmware: string
    manufacturer: string
  }>
}
```

### Hardware Wallet Factory

```typescript
// src/lib/hardware/factory.ts
import { HardwareWalletInterface } from './interface'
import { LedgerWalletAdapter } from './ledger-adapter'
import { TrezorWalletAdapter } from './trezor-adapter'

export enum HardwareWalletType {
  LEDGER = 'ledger',
  TREZOR = 'trezor'
}

export class HardwareWalletFactory {
  static create(type: HardwareWalletType): HardwareWalletInterface {
    switch (type) {
      case HardwareWalletType.LEDGER:
        return new LedgerWalletAdapter()

      case HardwareWalletType.TREZOR:
        return new TrezorWalletAdapter()

      default:
        throw new Error(`Unsupported hardware wallet type: ${type}`)
    }
  }

  static async detect(): Promise<HardwareWalletType[]> {
    const available: HardwareWalletType[] = []

    // Try to detect Ledger
    try {
      const ledger = new LedgerWalletAdapter()
      if (await ledger.connect()) {
        available.push(HardwareWalletType.LEDGER)
        await ledger.disconnect()
      }
    } catch (e) {
      // Ledger not available
    }

    // Try to detect Trezor
    try {
      const trezor = new TrezorWalletAdapter()
      if (await trezor.connect()) {
        available.push(HardwareWalletType.TREZOR)
        await trezor.disconnect()
      }
    } catch (e) {
      // Trezor not available
    }

    return available
  }
}
```

## Hands-On Exercise

### Exercise 1: Device Selection UI

Build a component that detects and allows users to select from multiple hardware wallets.

**Requirements**:
1. Scan for all connected hardware wallets
2. Display device information (type, model, firmware)
3. Allow user to select which device to use
4. Handle connection errors gracefully
5. Remember user's preferred device

### Exercise 2: Multi-Signature with Hardware Wallets

Implement a 2-of-3 multisig transaction where at least one signature comes from a hardware wallet.

**Requirements**:
1. Create a 2-of-3 multisig address
2. Build a transaction spending from multisig
3. Collect signature from hardware wallet
4. Collect second signature (software or another hardware wallet)
5. Broadcast the fully signed transaction

### Exercise 3: Address Verification Flow

Create a complete address verification flow to protect against address substitution attacks.

**Requirements**:
1. Generate address in your application
2. Display address to user
3. Trigger device display of the same address
4. User confirms addresses match
5. Save verified address with confirmation status

## Quiz

### Question 1
Why are private keys never extracted from hardware wallets?

A) Hardware wallets don't have enough memory
B) It's technically impossible to extract them
C) It would defeat the security purpose of hardware wallets
D) Blockchain protocols don't allow it

**Answer**: C - The entire security model of hardware wallets depends on private keys never leaving the secure element. Extracting them would eliminate the protection against malware and remote attacks.

### Question 2
What protocol do hardware wallets use for communication?

A) HTTP/HTTPS
B) APDU (Application Protocol Data Unit)
C) WebSocket
D) gRPC

**Answer**: B - Hardware wallets use APDU commands, a standard protocol for smart card communication, to exchange data with host applications.

### Question 3
Which error code (0x6985) indicates on a Ledger device?

A) App not open
B) User rejected the transaction
C) Device locked
D) Communication timeout

**Answer**: B - Error code 0x6985 means "Condition of use not satisfied," which indicates the user rejected the transaction on the device.

### Question 4
What is the primary advantage of hardware wallets over software wallets?

A) Faster transaction signing
B) Support for more cryptocurrencies
C) Private keys are isolated from the internet
D) Easier backup and recovery

**Answer**: C - Hardware wallets keep private keys isolated in a secure element, protecting against malware, keyloggers, and remote attacks.

### Question 5
What must users do to confirm a transaction on a Ledger device?

A) Enter their PIN
B) Press both buttons simultaneously
C) Scan their fingerprint
D) Verbally confirm

**Answer**: B - Ledger devices require users to press both buttons together to confirm transactions, ensuring physical presence and intent.

## Summary

In this lesson, you learned:

- Hardware wallet architecture and security models
- Integrating Ledger devices into desktop applications
- Implementing Bluetooth hardware wallet support for mobile
- Building user-friendly hardware transaction flows
- Handling errors and edge cases in hardware communication
- Supporting multiple hardware wallet types with abstraction

Hardware wallets provide the highest level of security for BSV applications. While integration requires careful attention to error handling and UX, the security benefits make them essential for professional wallet applications and high-value use cases.

## Additional Resources

- [Ledger Developer Documentation](https://developers.ledger.com/)
- [Ledger JS Libraries](https://github.com/LedgerHQ/ledger-live/tree/develop/libs/ledgerjs)
- [Trezor Connect](https://github.com/trezor/connect)
- [Hardware Wallet Security Best Practices](https://blog.ledger.com/security-practices/)

## Next Steps

In the next lesson, we'll explore cross-platform deployment strategies, comparing Wails, Electron, and Tauri for desktop applications, and React Native vs Flutter for mobile.

[→ Lesson 4: Cross-Platform Deployment](./lesson-04-cross-platform.md)
