# Lesson 1: Desktop Applications with Wails

## Introduction

Wails is a modern framework for building desktop applications using Go and web technologies. Unlike Electron, which bundles a full Chromium browser, Wails uses the native webview on each platform (WebKit on macOS, WebView2 on Windows, WebKitGTK on Linux). This results in significantly smaller binaries and better performance.

For BSV applications, Wails is an excellent choice because:
- Go provides excellent cryptographic primitives
- Native performance for transaction processing
- Small binary sizes (5-10MB vs 100MB+ for Electron)
- Direct access to system resources
- Familiar web development for the UI layer

## Learning Objectives

- Understand Wails architecture and its advantages for BSV applications
- Set up a Wails development environment
- Build a complete desktop wallet application
- Integrate Go BSV SDK with a React frontend
- Implement secure key storage using system keychains
- Package and distribute desktop applications

## Prerequisites

- Go 1.21+ installed
- Node.js/Bun installed
- Basic understanding of React
- Familiarity with BSV transactions and key management

## Part 1: Wails Architecture

### How Wails Works

Wails creates a bridge between Go and JavaScript, allowing you to call Go methods from your frontend code. The architecture consists of:

1. **Go Backend**: Your application logic, BSV operations, file system access
2. **Web Frontend**: React/Vue/Svelte UI running in a webview
3. **IPC Bridge**: Automatic binding of Go methods to JavaScript
4. **Native Webview**: Platform-specific browser engine

```
┌─────────────────────────────────────┐
│         Frontend (React)            │
│  ┌──────────────────────────────┐  │
│  │   UI Components              │  │
│  │   State Management           │  │
│  └──────────────┬───────────────┘  │
│                 │                   │
│                 │ IPC Bridge        │
│                 ▼                   │
│  ┌──────────────────────────────┐  │
│  │   Wails Runtime              │  │
│  └──────────────┬───────────────┘  │
└─────────────────┼───────────────────┘
                  │
┌─────────────────▼───────────────────┐
│         Backend (Go)                │
│  ┌──────────────────────────────┐  │
│  │   BSV SDK Integration        │  │
│  │   Key Management             │  │
│  │   Transaction Processing     │  │
│  │   File System Access         │  │
│  └──────────────────────────────┘  │
└─────────────────────────────────────┘
```

### Why Wails for BSV?

**Performance**: Go's speed is ideal for:
- Transaction signing and verification
- Large transaction processing
- HD wallet derivation
- Script evaluation

**Security**: Go's type safety and native compilation reduce attack surface compared to JavaScript-only solutions.

**Binary Size**: A complete BSV wallet in Wails: ~8MB vs ~150MB in Electron.

**Native Integration**: Direct access to:
- System keychain for secure key storage
- File system for wallet backups
- Notifications for transaction events
- System tray integration

## Part 2: Setting Up Wails

### Installation

```bash
# Install Wails CLI
go install github.com/wailsapp/wails/v2/cmd/wails@latest

# Verify installation
wails doctor
```

The `wails doctor` command checks for all required dependencies and helps you install missing components.

### Creating a New Project

```bash
# Create a new Wails project with React
wails init -n bsv-wallet -t react-ts

cd bsv-wallet
```

This creates a project structure:

```
bsv-wallet/
├── build/              # Build configuration and assets
│   ├── appicon.png    # Application icon
│   ├── darwin/        # macOS specific
│   └── windows/       # Windows specific
├── frontend/          # React application
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/
│   │   └── styles/
│   └── package.json
├── main.go           # Application entry point
├── app.go            # Application logic
├── wails.json        # Project configuration
└── go.mod
```

### Development Mode

```bash
# Start development server with hot reload
wails dev
```

This launches your application with:
- Frontend hot reload
- Go code recompilation on change
- DevTools access
- Live debugging

## Part 3: Building a BSV Wallet

### Project Setup

First, add the BSV SDK to your Go project:

```bash
cd bsv-wallet
go get github.com/bitcoin-sv/go-sdk
```

### Application Structure

Create a structured application:

```go
// app.go
package main

import (
    "context"
    "encoding/json"
    "fmt"

    "github.com/bitcoin-sv/go-sdk/primitives/ec"
    "github.com/bitcoin-sv/go-sdk/script"
    "github.com/bitcoin-sv/go-sdk/transaction"
)

// App struct
type App struct {
    ctx context.Context
    wallet *Wallet
}

// Wallet represents the application wallet
type Wallet struct {
    privateKey *ec.PrivateKey
    address    string
    utxos      []UTXO
}

// UTXO represents an unspent transaction output
type UTXO struct {
    TxID   string `json:"txid"`
    Vout   uint32 `json:"vout"`
    Satoshis uint64 `json:"satoshis"`
    Script string `json:"script"`
}

// NewApp creates a new App application struct
func NewApp() *App {
    return &App{}
}

// startup is called when the app starts
func (a *App) startup(ctx context.Context) {
    a.ctx = ctx
    // Initialize wallet or load from secure storage
    a.loadOrCreateWallet()
}

// loadOrCreateWallet loads existing wallet or creates new one
func (a *App) loadOrCreateWallet() error {
    // Check if wallet exists in keychain
    // For now, create a new one
    privateKey, err := ec.NewPrivateKey()
    if err != nil {
        return fmt.Errorf("failed to generate private key: %w", err)
    }

    publicKey := privateKey.PubKey()
    address, err := script.NewAddressFromPublicKey(publicKey, true)
    if err != nil {
        return fmt.Errorf("failed to generate address: %w", err)
    }

    a.wallet = &Wallet{
        privateKey: privateKey,
        address:    address.AddressString,
        utxos:      make([]UTXO, 0),
    }

    return nil
}

// GetAddress returns the wallet address
func (a *App) GetAddress() string {
    if a.wallet == nil {
        return ""
    }
    return a.wallet.address
}

// GetBalance calculates total wallet balance
func (a *App) GetBalance() uint64 {
    if a.wallet == nil {
        return 0
    }

    var total uint64
    for _, utxo := range a.wallet.utxos {
        total += utxo.Satoshis
    }
    return total
}

// GetPrivateKeyWIF deliberately refuses to export key material.
// Exposing a WIF through the Wails bridge is a catastrophic anti-pattern:
// any frontend script or injected dependency could steal the wallet.
func (a *App) GetPrivateKeyWIF() (string, error) {
    return "", fmt.Errorf("private-key export is disabled; sign in the native layer")
}

// ImportPrivateKey imports a wallet from WIF
func (a *App) ImportPrivateKey(wif string) error {
    privateKey, err := ec.PrivateKeyFromWIF(wif)
    if err != nil {
        return fmt.Errorf("invalid WIF: %w", err)
    }

    publicKey := privateKey.PubKey()
    address, err := script.NewAddressFromPublicKey(publicKey, true)
    if err != nil {
        return fmt.Errorf("failed to generate address: %w", err)
    }

    a.wallet = &Wallet{
        privateKey: privateKey,
        address:    address.AddressString,
        utxos:      make([]UTXO, 0),
    }

    return nil
}

// RefreshUTXOs fetches UTXOs from a blockchain provider
func (a *App) RefreshUTXOs() (int, error) {
    if a.wallet == nil {
        return 0, fmt.Errorf("wallet not initialized")
    }

    // TODO: Implement API call to fetch UTXOs
    // For now, return mock data
    a.wallet.utxos = []UTXO{
        {
            TxID:     "abc123...",
            Vout:     0,
            Satoshis: 10000,
            Script:   "76a914...88ac",
        },
    }

    return len(a.wallet.utxos), nil
}

// TransactionRequest represents a send transaction request
type TransactionRequest struct {
    ToAddress string `json:"to_address"`
    Satoshis  uint64 `json:"satoshis"`
}

// SendTransaction creates and broadcasts a transaction
func (a *App) SendTransaction(request TransactionRequest) (string, error) {
    if a.wallet == nil {
        return "", fmt.Errorf("wallet not initialized")
    }

    // Validate address
    toAddress, err := script.NewAddressFromString(request.ToAddress)
    if err != nil {
        return "", fmt.Errorf("invalid address: %w", err)
    }

    // Create transaction
    tx := transaction.NewTransaction()

    // Add inputs from UTXOs
    var inputTotal uint64
    for _, utxo := range a.wallet.utxos {
        // Parse script
        lockingScript, err := script.NewFromHex(utxo.Script)
        if err != nil {
            continue
        }

        // Add input
        if err := tx.AddInput(&transaction.TransactionInput{
            SourceTXID:       utxo.TxID,
            SourceTxOutIndex: utxo.Vout,
            SourceTxOutput: &transaction.TransactionOutput{
                Satoshis:      utxo.Satoshis,
                LockingScript: lockingScript,
            },
        }); err != nil {
            return "", fmt.Errorf("failed to add input: %w", err)
        }

        inputTotal += utxo.Satoshis

        // Break if we have enough
        if inputTotal >= request.Satoshis+500 { // +500 for fee
            break
        }
    }

    // Check if we have enough funds
    if inputTotal < request.Satoshis+500 {
        return "", fmt.Errorf("insufficient funds: have %d, need %d",
            inputTotal, request.Satoshis+500)
    }

    // Add output to recipient
    recipientScript, err := script.NewP2PKHFromAddress(toAddress.AddressString)
    if err != nil {
        return "", fmt.Errorf("failed to create output script: %w", err)
    }

    tx.AddOutput(&transaction.TransactionOutput{
        Satoshis:      request.Satoshis,
        LockingScript: recipientScript,
    })

    // Add change output if needed
    change := inputTotal - request.Satoshis - 500
    if change > 0 {
        changeScript, err := script.NewP2PKHFromAddress(a.wallet.address)
        if err != nil {
            return "", fmt.Errorf("failed to create change script: %w", err)
        }

        tx.AddOutput(&transaction.TransactionOutput{
            Satoshis:      change,
            LockingScript: changeScript,
        })
    }

    // Sign transaction
    for i := range tx.Inputs {
        if err := tx.Sign(i, a.wallet.privateKey); err != nil {
            return "", fmt.Errorf("failed to sign input %d: %w", i, err)
        }
    }

    // TODO: Broadcast transaction
    txid := tx.TxID()

    return txid, nil
}
```

### Main Application Entry

```go
// main.go
package main

import (
    "embed"
    "log"

    "github.com/wailsapp/wails/v2"
    "github.com/wailsapp/wails/v2/pkg/options"
    "github.com/wailsapp/wails/v2/pkg/options/assetserver"
    "github.com/wailsapp/wails/v2/pkg/options/mac"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
    // Create an instance of the app structure
    app := NewApp()

    // Create application with options
    err := wails.Run(&options.App{
        Title:  "BSV Wallet",
        Width:  1024,
        Height: 768,
        AssetServer: &assetserver.Options{
            Assets: assets,
        },
        BackgroundColour: &options.RGBA{R: 27, G: 38, B: 54, A: 1},
        OnStartup:        app.startup,
        Bind: []interface{}{
            app,
        },
        Mac: &mac.Options{
            TitleBar: &mac.TitleBar{
                TitlebarAppearsTransparent: true,
                HideTitle:                  false,
                HideTitleBar:               false,
                FullSizeContent:            true,
                UseToolbar:                 false,
                HideToolbarSeparator:       true,
            },
            About: &mac.AboutInfo{
                Title:   "BSV Wallet",
                Message: "A secure desktop wallet for Bitcoin SV",
            },
        },
    })

    if err != nil {
        log.Fatal(err)
    }
}
```

### Frontend Integration

Create a React component that uses the Go backend:

```typescript
// frontend/src/App.tsx
import { useState, useEffect } from 'react'
import { GetAddress, GetBalance, SendTransaction, RefreshUTXOs } from '../wailsjs/go/main/App'

interface TransactionForm {
  toAddress: string
  satoshis: number
}

function App() {
  const [address, setAddress] = useState<string>('')
  const [balance, setBalance] = useState<number>(0)
  const [loading, setLoading] = useState<boolean>(false)
  const [txForm, setTxForm] = useState<TransactionForm>({
    toAddress: '',
    satoshis: 0
  })

  useEffect(() => {
    loadWalletData()
  }, [])

  const loadWalletData = async () => {
    try {
      const addr = await GetAddress()
      setAddress(addr)

      const bal = await GetBalance()
      setBalance(bal)
    } catch (error) {
      console.error('Failed to load wallet data:', error)
    }
  }

  const handleRefresh = async () => {
    setLoading(true)
    try {
      await RefreshUTXOs()
      await loadWalletData()
    } catch (error) {
      console.error('Failed to refresh:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const txid = await SendTransaction({
        to_address: txForm.toAddress,
        satoshis: txForm.satoshis
      })

      alert(`Transaction sent! TXID: ${txid}`)
      setTxForm({ toAddress: '', satoshis: 0 })
      await handleRefresh()
    } catch (error) {
      alert(`Transaction failed: ${error}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container">
      <header>
        <h1>BSV Desktop Wallet</h1>
      </header>

      <section className="wallet-info">
        <div className="info-card">
          <h2>Address</h2>
          <p className="mono">{address}</p>
        </div>

        <div className="info-card">
          <h2>Balance</h2>
          <p className="balance">{balance.toLocaleString()} satoshis</p>
          <button onClick={handleRefresh} disabled={loading}>
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </section>

      <section className="send-form">
        <h2>Send Transaction</h2>
        <form onSubmit={handleSend}>
          <div className="form-group">
            <label htmlFor="toAddress">Recipient Address</label>
            <input
              type="text"
              id="toAddress"
              value={txForm.toAddress}
              onChange={(e) => setTxForm({ ...txForm, toAddress: e.target.value })}
              placeholder="1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="satoshis">Amount (satoshis)</label>
            <input
              type="number"
              id="satoshis"
              value={txForm.satoshis}
              onChange={(e) => setTxForm({ ...txForm, satoshis: Number(e.target.value) })}
              placeholder="1000"
              min="1"
              required
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Sending...' : 'Send Transaction'}
          </button>
        </form>
      </section>
    </div>
  )
}

export default App
```

## Part 4: Secure Key Storage

### System Keychain Integration

For production applications, never store private keys in plain text. Use the system keychain:

```go
// keychain.go
package main

import (
    "fmt"

    "github.com/zalando/go-keyring"
)

const (
    serviceName = "BSVWallet"
    accountName = "default"
)

// SavePrivateKey saves the private key to system keychain
func SavePrivateKey(wif string) error {
    return keyring.Set(serviceName, accountName, wif)
}

// LoadPrivateKey loads the private key from system keychain
func LoadPrivateKey() (string, error) {
    wif, err := keyring.Get(serviceName, accountName)
    if err != nil {
        return "", fmt.Errorf("failed to load private key: %w", err)
    }
    return wif, nil
}

// DeletePrivateKey removes the private key from keychain
func DeletePrivateKey() error {
    return keyring.Delete(serviceName, accountName)
}
```

Add to your `go.mod`:

```bash
go get github.com/zalando/go-keyring
```

Update `app.go` to use the keychain:

```go
func (a *App) loadOrCreateWallet() error {
    // Try to load existing key
    wif, err := LoadPrivateKey()
    if err == nil {
        // Key exists, import it
        return a.ImportPrivateKey(wif)
    }

    // No existing key, create new one
    privateKey, err := ec.NewPrivateKey()
    if err != nil {
        return fmt.Errorf("failed to generate private key: %w", err)
    }

    // Save to keychain
    wif, err = privateKey.WIF()
    if err != nil {
        return fmt.Errorf("failed to encode WIF: %w", err)
    }

    if err := SavePrivateKey(wif); err != nil {
        return fmt.Errorf("failed to save key to keychain: %w", err)
    }

    publicKey := privateKey.PubKey()
    address, err := script.NewAddressFromPublicKey(publicKey, true)
    if err != nil {
        return fmt.Errorf("failed to generate address: %w", err)
    }

    a.wallet = &Wallet{
        privateKey: privateKey,
        address:    address.AddressString,
        utxos:      make([]UTXO, 0),
    }

    return nil
}
```

### Security Best Practices

1. **Never log private keys**: Ensure no sensitive data appears in logs
2. **Keep signing native**: Expose narrowly scoped methods such as `SignTransaction`, never a WIF or raw private key
3. **Use secure memory**: Consider using `golang.org/x/crypto/nacl/secretbox` for in-memory encryption
4. **Verify user intent**: Confirm transactions before signing
5. **Rate limiting**: Prevent rapid transaction signing
6. **Backup prompts**: Remind users to backup their keys

## Part 5: Building and Packaging

### Development Build

```bash
# Build for your current platform
wails build
```

This creates an optimized binary in `build/bin/`.

### Production Build

Configure `wails.json` for production:

```json
{
  "name": "bsv-wallet",
  "outputfilename": "BSV Wallet",
  "frontend:install": "npm install",
  "frontend:build": "npm run build",
  "author": {
    "name": "Your Name",
    "email": "your.email@example.com"
  },
  "info": {
    "companyName": "Your Company",
    "productName": "BSV Wallet",
    "productVersion": "1.0.0",
    "copyright": "Copyright © 2024",
    "comments": "A secure desktop wallet for Bitcoin SV"
  }
}
```

### Platform-Specific Builds

```bash
# Build for macOS (creates .app bundle)
wails build -platform darwin/universal

# Build for Windows (creates .exe)
wails build -platform windows/amd64

# Build for Linux (creates binary)
wails build -platform linux/amd64
```

### Application Icons

Replace the default icon in `build/appicon.png` with your wallet icon (1024x1024 PNG).

Wails automatically generates all required icon sizes for each platform.

## Hands-On Exercise

### Exercise 1: Add Transaction History

Extend the wallet to store and display transaction history.

**Requirements**:
1. Create a `Transaction` struct with fields: txid, timestamp, amount, type (send/receive)
2. Add methods to save/load history from a JSON file
3. Display transaction history in the UI
4. Implement search/filter functionality

**Starter Code**:

```go
type Transaction struct {
    TXID      string    `json:"txid"`
    Timestamp time.Time `json:"timestamp"`
    Amount    uint64    `json:"amount"`
    Type      string    `json:"type"` // "send" or "receive"
    Address   string    `json:"address"`
}

func (a *App) GetTransactionHistory() ([]Transaction, error) {
    // TODO: Implement
    return nil, nil
}

func (a *App) SaveTransaction(tx Transaction) error {
    // TODO: Implement
    return nil
}
```

### Exercise 2: Implement Settings

Add a settings system with persistent storage.

**Requirements**:
1. Create a settings struct (network, API endpoint, theme)
2. Save settings to a config file
3. Add a settings UI panel
4. Apply settings throughout the application

### Exercise 3: Add Notifications

Implement native desktop notifications.

**Requirements**:
1. Notify when transactions are received
2. Notify when transactions are confirmed
3. Add notification preferences to settings
4. Use platform-specific notification APIs

**Hint**: Use the `github.com/gen2brain/beeep` package for cross-platform notifications.

## Quiz

### Question 1
What is the main advantage of Wails over Electron for BSV applications?

A) Wails supports more platforms
B) Wails has better React integration
C) Wails produces smaller binaries and uses native webviews
D) Wails doesn't require Go knowledge

**Answer**: C - Wails produces significantly smaller binaries (5-10MB vs 100MB+) by using native webviews instead of bundling Chromium.

### Question 2
Where should private keys be stored in a production desktop wallet?

A) In a JSON file in the application directory
B) In localStorage in the webview
C) In the system keychain/credential manager
D) In environment variables

**Answer**: C - System keychains provide secure, encrypted storage with OS-level protection.

### Question 3
How does the frontend communicate with the Go backend in Wails?

A) Through HTTP REST API calls
B) Through WebSocket connections
C) Through IPC bridge with auto-generated bindings
D) Through shared memory

**Answer**: C - Wails automatically generates TypeScript bindings for Go methods, providing type-safe IPC communication.

### Question 4
What is the purpose of the `//go:embed` directive in main.go?

A) To embed the Go compiler in the binary
B) To embed the frontend assets in the binary
C) To embed the Go runtime
D) To embed debugging symbols

**Answer**: B - The `//go:embed all:frontend/dist` directive embeds the built frontend files into the Go binary, creating a single executable.

### Question 5
Which command is used for development with hot reload?

A) `wails start`
B) `wails run`
C) `wails dev`
D) `wails watch`

**Answer**: C - `wails dev` starts the development server with hot reload for both frontend and backend code.

## Summary

In this lesson, you learned:

- Wails architecture and its advantages for BSV applications
- How to set up a Wails development environment
- Building a complete desktop wallet with Go backend and React frontend
- Implementing secure key storage using system keychains
- Best practices for desktop wallet security
- Building and packaging applications for multiple platforms

Wails provides an excellent foundation for BSV desktop applications, combining Go's performance and security with modern web UI development. The small binary size and native webview make it ideal for wallet applications.

## Additional Resources

- [Wails Documentation](https://wails.io/)
- [Wails Examples](https://github.com/wailsapp/wails/tree/master/v2/examples)
- [go-keyring Documentation](https://github.com/zalando/go-keyring)
- [Go BSV SDK Examples](https://github.com/bitcoin-sv/go-sdk/tree/main/examples)

## Next Steps

In the next lesson, we'll explore mobile development strategies, comparing Progressive Web Apps and React Native for BSV applications.

[→ Lesson 2: Mobile Development Strategies](./lesson-02-mobile-strategies.md)
