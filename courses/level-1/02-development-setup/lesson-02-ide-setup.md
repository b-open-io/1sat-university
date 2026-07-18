# Lesson 2.2: IDE Setup

## Learning Objectives

This lesson covers:
- Choosing the right IDE for BSV development
- Installing and configuring VS Code or Cursor
- Setting up extensions for blockchain development
- Configuring code formatting with Biome
- Optimizing your terminal for BSV workflows

## Estimated Time: 45-60 minutes

---

## Choosing Your IDE

### VS Code vs Cursor

Both are excellent choices for BSV development. Here's how they compare:

| Feature | VS Code | Cursor |
|---------|---------|--------|
| **Base** | Microsoft's editor | VS Code fork |
| **AI Integration** | GitHub Copilot (paid) | Built-in AI (free tier) |
| **Performance** | Excellent | Excellent |
| **Extensions** | 50,000+ | VS Code compatible |
| **BSV Support** | Full | Full |
| **Cost** | Free | Free + paid tiers |
| **Best For** | Traditional development | AI-assisted development |

**Recommendation**: Start with VS Code if you're new to development. Try Cursor if you want AI assistance while learning BSV.

---

## Installing VS Code

### macOS

**Using Homebrew:**
```bash
brew install --cask visual-studio-code
```

**Manual Installation:**
1. Visit https://code.visualstudio.com
2. Download for macOS
3. Drag to Applications folder
4. Open from Applications

### Linux

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install software-properties-common apt-transport-https wget
wget -q https://packages.microsoft.com/keys/microsoft.asc -O- | sudo apt-key add -
sudo add-apt-repository "deb [arch=amd64] https://packages.microsoft.com/repos/vscode stable main"
sudo apt install code
```

**Fedora/RHEL:**
```bash
sudo rpm --import https://packages.microsoft.com/keys/microsoft.asc
sudo sh -c 'echo -e "[code]\nname=Visual Studio Code\nbaseurl=https://packages.microsoft.com/yumrepos/vscode\nenabled=1\ngpgcheck=1\ngpgkey=https://packages.microsoft.com/keys/microsoft.asc" > /etc/yum.repos.d/vscode.repo'
sudo dnf install code
```

### Windows

1. Download from https://code.visualstudio.com
2. Run the installer
3. Select "Add to PATH" during installation
4. Launch from Start menu

### Verify Installation

```bash
code --version
```

---

## Installing Cursor

### All Platforms

1. Visit https://cursor.sh
2. Download for your OS
3. Install like VS Code
4. Launch and sign in (optional)

Cursor includes all VS Code features plus AI capabilities.

---

## Essential Extensions for BSV Development

### Core Extensions

Install these extensions for the best BSV development experience:

#### 1. **Biome** (Required)
Modern linter and formatter replacing ESLint + Prettier.

**Install:**
```bash
code --install-extension biomejs.biome
```

**Why:** Fast, zero-config linting for TypeScript. Used throughout BSV ecosystem.

#### 2. **TypeScript and JavaScript**
Usually pre-installed, but ensure it's enabled.

**Features:**
- IntelliSense
- Type checking
- Auto-imports
- Refactoring

#### 3. **Error Lens**
Shows errors inline in your code.

**Install:**
```bash
code --install-extension usernamehw.errorlens
```

**Why:** Instantly see TypeScript and linting errors without hovering.

#### 4. **GitLens**
Supercharge Git integration.

**Install:**
```bash
code --install-extension eamodio.gitlens
```

**Why:** View commit history, blame annotations, and more inline.

#### 5. **Thunder Client** (Optional)
API testing tool for BSV APIs.

**Install:**
```bash
code --install-extension rangav.vscode-thunder-client
```

**Why:** Test WhatsOnChain, 1Sat Ordinals APIs without leaving VS Code.

### Blockchain-Specific Extensions

#### 6. **Hex Editor**
View and edit binary files.

**Install:**
```bash
code --install-extension ms-vscode.hexeditor
```

**Why:** Inspect transaction hex, binary keys, and blockchain data.

#### 7. **JSON Tools**
Format and manipulate JSON data.

**Install:**
```bash
code --install-extension eriklynd.json-tools
```

**Why:** Work with transaction JSON, API responses, and configs.

### Productivity Extensions

#### 8. **Code Spell Checker**
Catch typos in code and comments.

**Install:**
```bash
code --install-extension streetsidesoftware.code-spell-checker
```

#### 9. **Todo Tree**
Track TODO comments across your project.

**Install:**
```bash
code --install-extension gruntfuggly.todo-tree
```

#### 10. **Path Intellisense**
Autocomplete file paths.

**Install:**
```bash
code --install-extension christian-kohler.path-intellisense
```

### Install All at Once

Save this as `install-extensions.sh`:

```bash
#!/bin/bash

# Core extensions
code --install-extension biomejs.biome
code --install-extension usernamehw.errorlens
code --install-extension eamodio.gitlens

# Blockchain extensions
code --install-extension ms-vscode.hexeditor
code --install-extension eriklynd.json-tools
code --install-extension rangav.vscode-thunder-client

# Productivity
code --install-extension streetsidesoftware.code-spell-checker
code --install-extension gruntfuggly.todo-tree
code --install-extension christian-kohler.path-intellisense

echo "All extensions installed!"
```

Run it:
```bash
chmod +x install-extensions.sh
./install-extensions.sh
```

---

## Configuring Biome

Biome is the modern alternative to ESLint + Prettier, designed for speed and simplicity.

### Create Biome Configuration

In your project root, create `biome.json`:

```json
{
  "$schema": "https://biomejs.dev/schemas/1.9.4/schema.json",
  "organizeImports": {
    "enabled": true
  },
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true,
      "suspicious": {
        "noExplicitAny": "warn"
      },
      "style": {
        "useConst": "error",
        "noUnusedVariables": "error"
      }
    }
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 100
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "semicolons": "always"
    }
  }
}
```

### VS Code Settings for Biome

Open VS Code settings (Cmd/Ctrl + ,), then click the {} icon for JSON. Add:

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "quickfix.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  },
  "[typescript]": {
    "editor.defaultFormatter": "biomejs.biome"
  },
  "[javascript]": {
    "editor.defaultFormatter": "biomejs.biome"
  }
}
```

### Test Biome Setup

Create `test.ts`:

```typescript
// Intentionally messy code
const  unused = 123
let x =  "hello world"
import {PrivateKey} from '@bsv/sdk'
import {Transaction} from '@bsv/sdk'

console.log(x)
```

Save the file (Cmd/Ctrl + S). Biome should automatically:
- Remove unused variable
- Fix spacing
- Organize imports
- Change `let` to `const`

Result:

```typescript
import { PrivateKey, Transaction } from '@bsv/sdk';

const x = 'hello world';

console.log(x);
```

---

## VS Code Settings for BSV Development

### Recommended Settings

Add these to your `settings.json`:

```json
{
  // Editor
  "editor.fontSize": 14,
  "editor.tabSize": 2,
  "editor.insertSpaces": true,
  "editor.rulers": [100],
  "editor.minimap.enabled": false,
  "editor.bracketPairColorization.enabled": true,
  "editor.guides.bracketPairs": true,

  // Files
  "files.autoSave": "onFocusChange",
  "files.trimTrailingWhitespace": true,
  "files.insertFinalNewline": true,

  // TypeScript
  "typescript.updateImportsOnFileMove.enabled": "always",
  "typescript.preferences.importModuleSpecifier": "relative",
  "typescript.inlayHints.parameterNames.enabled": "all",

  // Terminal
  "terminal.integrated.fontSize": 13,
  "terminal.integrated.scrollback": 10000,

  // Git
  "git.autofetch": true,
  "git.confirmSync": false,

  // Search
  "search.exclude": {
    "**/node_modules": true,
    "**/bun.lockb": true,
    "**/.git": true
  }
}
```

### Workspace Settings for BSV Projects

In your project root, create `.vscode/settings.json`:

```json
{
  "typescript.tsdk": "node_modules/typescript/lib",
  "files.associations": {
    "*.bsv": "javascript"
  },
  "search.exclude": {
    "**/node_modules": true,
    "**/dist": true,
    "**/.next": true
  }
}
```

---

## Terminal Configuration

### Integrated Terminal Setup

VS Code's integrated terminal is powerful. Configure it for BSV work:

**macOS/Linux:**
Add to `~/.zshrc` or `~/.bashrc`:

```bash
# BSV Development Aliases
alias bsv-dev='bun run dev'
alias bsv-build='bun run build'
alias bsv-test='bun test'
alias bsv-lint='bun run lint'

# Quick transaction lookup
woc() {
  open "https://whatsonchain.com/tx/$1"
}

# Quick address lookup
woca() {
  open "https://whatsonchain.com/address/$1"
}
```

**Windows (PowerShell):**
Add to `$PROFILE`:

```powershell
# BSV Development Aliases
function bsv-dev { bun run dev }
function bsv-build { bun run build }
function bsv-test { bun test }
function bsv-lint { bun run lint }

# Quick transaction lookup
function woc($txid) {
  Start-Process "https://whatsonchain.com/tx/$txid"
}
```

### Terminal Shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl + ` | Toggle terminal |
| Cmd/Ctrl + Shift + ` | New terminal |
| Cmd/Ctrl + \ | Split terminal |
| Cmd/Ctrl + W | Close terminal |

---

## Keyboard Shortcuts for BSV Development

### Essential Shortcuts

| Shortcut | Action | Why It Matters |
|----------|--------|----------------|
| **Cmd/Ctrl + P** | Quick file open | Navigate large BSV projects |
| **Cmd/Ctrl + Shift + F** | Search in files | Find transaction code |
| **F12** | Go to definition | Jump to @bsv/sdk source |
| **Shift + F12** | Find all references | See where keys are used |
| **Cmd/Ctrl + .** | Quick fix | Auto-import BSV classes |
| **Alt + Up/Down** | Move line | Reorder transaction steps |
| **Cmd/Ctrl + /** | Toggle comment | Comment out debugging code |
| **Cmd/Ctrl + Shift + P** | Command palette | Access all commands |

### Custom Keybindings

Open Keyboard Shortcuts (Cmd/Ctrl + K, Cmd/Ctrl + S), then add:

```json
[
  {
    "key": "cmd+shift+b",
    "command": "workbench.action.tasks.build"
  },
  {
    "key": "cmd+shift+t",
    "command": "workbench.action.tasks.test"
  }
]
```

---

## Debugging Configuration

### Create launch.json

In `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Bun: Run File",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "bun",
      "runtimeArgs": ["run", "${file}"],
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    },
    {
      "name": "Bun: Debug File",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "bun",
      "runtimeArgs": ["--inspect-wait", "run", "${file}"],
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    },
    {
      "name": "Bun: Test Current File",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "bun",
      "runtimeArgs": ["test", "${file}"],
      "console": "integratedTerminal"
    }
  ]
}
```

Now you can debug BSV code with breakpoints!

---

## Hands-On Exercise

### Exercise 1: Complete Setup

1. **Install VS Code or Cursor**
2. **Install all recommended extensions**
3. **Create a test project:**

```bash
mkdir bsv-ide-test
cd bsv-ide-test
bun init -y
bun add @bsv/sdk
```

4. **Create `biome.json`** (use config from above)
5. **Create `.vscode/settings.json`** (use config from above)
6. **Create `.vscode/launch.json`** (use config from above)

### Exercise 2: Test Your Setup

Create `test-setup.ts`:

```typescript
import { PrivateKey, Transaction, P2PKH } from '@bsv/sdk';

// Test formatting and imports
const privateKey = PrivateKey.fromRandom();
const publicKey = privateKey.toPublicKey();
const address = publicKey.toAddress();

console.log('Setup Test Results:');
console.log('==================');
console.log(`Address: ${address}`);
console.log(`WIF: ${privateKey.toWif()}`);
console.log(`Pub Key: ${publicKey.toDER('hex')}`);

// Test breakpoint here
debugger;

console.log('All tests passed! Your IDE is ready for BSV development.');
```

**Test Steps:**
1. Save the file (should auto-format)
2. Click left of line numbers to add breakpoint at `debugger`
3. Press F5 to start debugging
4. Step through with F10
5. Inspect variables in Debug panel

### Exercise 3: Test Extensions

1. **Biome**: Save messy code, watch it format
2. **Error Lens**: Add a TypeScript error, see inline warning
3. **GitLens**: View file history (if in Git repo)
4. **Hex Editor**: Right-click a file, "Open With... Hex Editor"
5. **Thunder Client**: Test WhatsOnChain API:
   - GET `https://api.whatsonchain.com/v1/bsv/main/chain/info`

---

## Troubleshooting

### Extensions Not Working

1. Reload window: Cmd/Ctrl + Shift + P > "Reload Window"
2. Check extension is enabled: View > Extensions
3. Reinstall extension: Uninstall then reinstall

### Biome Not Formatting

1. Check default formatter: Settings > "Default Formatter" = "Biome"
2. Check format on save: Settings > "Format On Save" = true
3. Restart VS Code

### Terminal Issues

1. Check terminal shell: Settings > "Terminal > Integrated > Default Profile"
2. Reload terminal: Trash icon in terminal panel
3. Restart VS Code

---

## Knowledge Check

### Quiz Questions

1. **What is the recommended formatter for BSV projects?**
   - a) Prettier
   - b) ESLint
   - c) Biome
   - d) StandardJS

2. **Which shortcut opens the Quick Open file search?**
   - a) Cmd/Ctrl + F
   - b) Cmd/Ctrl + P
   - c) Cmd/Ctrl + O
   - d) Cmd/Ctrl + E

3. **What does the Error Lens extension do?**
   - a) Fixes errors automatically
   - b) Shows errors inline in code
   - c) Prevents errors from occurring
   - d) Logs errors to console

4. **Where should project-specific VS Code settings go?**
   - a) User settings.json
   - b) .vscode/settings.json
   - c) biome.json
   - d) package.json

5. **Which extension is best for testing BSV APIs?**
   - a) Postman
   - b) REST Client
   - c) Thunder Client
   - d) HTTP Client

**Answers:** 1-c, 2-b, 3-b, 4-b, 5-c

---

## Summary

This lesson covered:
- Choosing and installing VS Code or Cursor
- Extensions for BSV development
- Biome configuration for code formatting
- VS Code settings optimization
- Terminal configuration and shortcuts
- Debugging setup for BSV applications

Your IDE is now configured for BSV development.

---

## Next Steps

Continue to [Lesson 2.3: BSV SDKs Overview](./lesson-03-bsv-sdks-overview.md) to learn about the available SDKs for BSV development.

---

## Additional Resources

- [VS Code Documentation](https://code.visualstudio.com/docs)
- [Biome Documentation](https://biomejs.dev)
- [VS Code Keyboard Shortcuts PDF](https://code.visualstudio.com/shortcuts/keyboard-shortcuts-macos.pdf)
- [Thunder Client Documentation](https://www.thunderclient.com/docs)

