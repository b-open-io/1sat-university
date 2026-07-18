# Lesson 2.1: Installing Bun and Node.js

## Learning Objectives

This lesson covers:
- Why Bun is preferred for BSV development
- Installing Bun on your operating system
- Installing Node.js for compatibility
- Verifying your installation
- Basic package management commands

## Estimated Time: 30-45 minutes

---

## Why Bun for BSV Development?

**Bun** is a modern JavaScript runtime that offers significant advantages for BSV development:

- **Speed**: Up to 4x faster than Node.js for many operations
- **All-in-one**: Runtime, package manager, bundler, and test runner
- **Zero dependencies**: @bsv/sdk works perfectly with zero dependencies
- **TypeScript native**: No configuration needed
- **Drop-in replacement**: Compatible with Node.js packages

The @bsv/sdk was designed with modern JavaScript in mind, and Bun's performance characteristics make it ideal for blockchain operations that involve cryptography and transaction building.

---

## Installing Bun

### macOS and Linux

Open your terminal and run:

```bash
curl -fsSL https://bun.sh/install | bash
```

This will:
1. Download the latest Bun binary
2. Install it to `~/.bun/bin`
3. Add Bun to your PATH automatically

**Verify Installation:**

```bash
bun --version
```

You should see output like `1.1.42` or similar.

### Windows

Bun now supports Windows natively. Open PowerShell or Command Prompt:

```powershell
powershell -c "irm bun.sh/install.ps1|iex"
```

**Verify Installation:**

```cmd
bun --version
```

### Alternative Installation Methods

**Using npm (if you have Node.js already):**

```bash
npm install -g bun
```

**Using Homebrew (macOS):**

```bash
brew install bun
```

**Using Docker:**

```bash
docker pull oven/bun
docker run --rm oven/bun --version
```

---

## Installing Node.js

While Bun is our primary runtime, some tools and libraries still require Node.js for compatibility.

### macOS

**Using Homebrew (recommended):**

```bash
brew install node
```

**Using official installer:**
1. Visit https://nodejs.org
2. Download the LTS version
3. Run the installer

### Linux

**Ubuntu/Debian:**

```bash
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**Fedora/RHEL:**

```bash
curl -fsSL https://rpm.nodesource.com/setup_lts.x | sudo bash -
sudo dnf install -y nodejs
```

**Using nvm (recommended for multiple versions):**

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.0/install.sh | bash
nvm install --lts
nvm use --lts
```

### Windows

**Using official installer:**
1. Visit https://nodejs.org
2. Download the LTS version (20.x or later)
3. Run the installer with default settings

**Using Chocolatey:**

```cmd
choco install nodejs-lts
```

### Verify Node.js Installation

```bash
node --version
npm --version
```

You should see Node.js v20.x or later and npm v10.x or later.

---

## Understanding Package Managers

### Bun Package Manager

Bun includes its own package manager that's compatible with npm:

```bash
# Install dependencies from package.json
bun install

# Add a package
bun add @bsv/sdk

# Add a dev dependency
bun add -d @types/node

# Remove a package
bun remove @bsv/sdk

# Update packages
bun update
```

### npm (Node Package Manager)

npm comes with Node.js and is widely used:

```bash
# Install dependencies
npm install

# Add a package
npm install @bsv/sdk

# Add a dev dependency
npm install -D @types/node

# Remove a package
npm uninstall @bsv/sdk

# Update packages
npm update
```

### Key Differences

| Feature | Bun | npm |
|---------|-----|-----|
| Speed | Very fast | Slower |
| Lock file | `bun.lockb` (binary) | `package-lock.json` |
| Install command | `bun install` | `npm install` |
| Run scripts | `bun run dev` | `npm run dev` |
| Execute packages | `bunx` | `npx` |

**For BSV development, we recommend using Bun exclusively for best performance.**

---

## Verifying Your Setup

Create a test directory to verify everything works:

```bash
# Create a test directory
mkdir bsv-test
cd bsv-test

# Initialize a new project
bun init
```

You'll be prompted with some questions. Accept the defaults by pressing Enter.

This creates:
- `package.json` - Project metadata and dependencies
- `index.ts` - Entry point file
- `tsconfig.json` - TypeScript configuration
- `README.md` - Project documentation

### Test Bun Execution

Edit `index.ts`:

```typescript
console.log("Hello from Bun!");
console.log(`Bun version: ${Bun.version}`);
console.log(`Platform: ${process.platform}`);
```

Run it:

```bash
bun run index.ts
```

You should see:
```
Hello from Bun!
Bun version: 1.1.42
Platform: darwin
```

### Install a Test Package

```bash
bun add @bsv/sdk
```

This should complete in seconds. Verify it's in your `package.json`:

```bash
cat package.json
```

You should see `@bsv/sdk` in the dependencies.

---

## Common Installation Issues

### Issue: Command not found after installation

**Solution:** Restart your terminal or reload your shell configuration:

```bash
# For bash
source ~/.bashrc

# For zsh
source ~/.zshrc
```

### Issue: Permission denied errors

**Solution:** Never use `sudo` with Bun or npm in your home directory. If you see permission errors:

```bash
# Fix npm permissions
mkdir ~/.npm-global
npm config set prefix '~/.npm-global'
echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.bashrc
source ~/.bashrc
```

### Issue: Bun install hangs on Windows

**Solution:** Try running PowerShell as Administrator or use Windows Subsystem for Linux (WSL):

```bash
wsl --install
```

### Issue: Old Node.js version

**Solution:** Update Node.js using nvm:

```bash
nvm install --lts
nvm use --lts
nvm alias default lts/*
```

---

## Best Practices

1. **Use Bun for new projects**: Start fresh projects with Bun for best performance
2. **Keep both runtimes**: Some tools require Node.js, so keep both installed
3. **Update regularly**: Keep Bun and Node.js updated for security and features
4. **Use lockfiles**: Commit `bun.lockb` or `package-lock.json` to version control
5. **Avoid mixing**: Don't mix `bun install` and `npm install` in the same project

---

## Quick Reference

### Essential Bun Commands

```bash
bun --version              # Check version
bun init                   # Initialize new project
bun install               # Install dependencies
bun add <package>         # Add dependency
bun add -d <package>      # Add dev dependency
bun remove <package>      # Remove dependency
bun run <script>          # Run package.json script
bun <file.ts>             # Execute TypeScript file
bunx <package>            # Run package without installing
bun test                  # Run tests
bun build                 # Bundle code
```

### Essential npm Commands

```bash
npm --version             # Check version
npm init                  # Initialize new project
npm install              # Install dependencies
npm install <package>    # Add dependency
npm install -D <package> # Add dev dependency
npm uninstall <package>  # Remove dependency
npm run <script>         # Run package.json script
npx <package>            # Run package without installing
npm test                 # Run tests
```

---

## Hands-On Exercise

### Exercise 1: Create a BSV Project

1. Create a new directory called `my-first-bsv`:
```bash
mkdir my-first-bsv
cd my-first-bsv
```

2. Initialize with Bun:
```bash
bun init -y
```

3. Install @bsv/sdk:
```bash
bun add @bsv/sdk
```

4. Create `test-bsv.ts`:
```typescript
import { PrivateKey } from '@bsv/sdk';

console.log("Testing @bsv/sdk installation...");

// Generate a random private key
const privateKey = PrivateKey.fromRandom();
console.log("Generated private key (WIF):", privateKey.toWif());

// Derive public key
const publicKey = privateKey.toPublicKey();
console.log("Public key (hex):", publicKey.toDER('hex'));

// Derive address
const address = publicKey.toAddress();
console.log("BSV address:", address);
```

5. Run it:
```bash
bun test-bsv.ts
```

**Expected Output:**
```
Testing @bsv/sdk installation...
Generated private key (WIF): L5EZftvrYa...
Public key (hex): 02f3d4e8a1b...
BSV address: 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa
```

### Exercise 2: Compare Performance

Create `benchmark.ts`:

```typescript
console.time("Bun startup");
import { PrivateKey } from '@bsv/sdk';

for (let i = 0; i < 1000; i++) {
  PrivateKey.fromRandom();
}
console.timeEnd("Bun startup");
```

Run with Bun:
```bash
bun benchmark.ts
```

Try with Node.js:
```bash
node benchmark.ts
```

Notice the speed difference!

---

## Knowledge Check

### Quiz Questions

1. **What is the main advantage of Bun over Node.js for BSV development?**
   - a) Better TypeScript support
   - b) Significantly faster performance
   - c) More packages available
   - d) Easier to install

2. **Which command installs Bun on macOS/Linux?**
   - a) `npm install -g bun`
   - b) `brew install bun`
   - c) `curl -fsSL https://bun.sh/install | bash`
   - d) All of the above

3. **What is the Bun equivalent of `npm install`?**
   - a) `bun get`
   - b) `bun install`
   - c) `bun add`
   - d) `bun fetch`

4. **Why do we still need Node.js if we use Bun?**
   - a) Bun doesn't work with @bsv/sdk
   - b) Some tools require Node.js for compatibility
   - c) Node.js is faster than Bun
   - d) We don't need Node.js

5. **What file does Bun create for dependency locking?**
   - a) `package-lock.json`
   - b) `yarn.lock`
   - c) `bun.lockb`
   - d) `dependencies.lock`

**Answers:** 1-b, 2-d, 3-b, 4-b, 5-c

---

## Summary

This lesson covered:
- Why Bun is the preferred runtime for BSV development
- Installing Bun on different operating systems
- Installing Node.js for compatibility
- Package manager commands for both Bun and npm
- Verifying your installation with @bsv/sdk

You now have a working development environment for BSV development.

---

## Next Steps

Continue to [Lesson 2.2: IDE Setup](./lesson-02-ide-setup.md) to configure your code editor with BSV-specific tools and extensions.

---

## Additional Resources

- [Bun Official Documentation](https://bun.sh/docs)
- [Node.js Official Documentation](https://nodejs.org/docs)
- [@bsv/sdk GitHub Repository](https://github.com/bitcoin-sv/ts-sdk)
- [Package Manager Comparison](https://bun.sh/docs/cli/install)

