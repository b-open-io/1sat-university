# Quiz: Development Environment Setup

## Instructions

- **Total Questions:** 20
- **Passing Score:** 80% (16/20 correct)
- **Time Limit:** None (take your time)
- **Attempts:** Unlimited
- **Feedback:** Immediate

Answer all questions to the best of your ability. This quiz tests your understanding of BSV development environment setup, tools, and basic concepts.

---

## Questions

### Question 1
**What is the main advantage of using Bun over Node.js for BSV development?**

- a) Better package availability
- b) Significantly faster performance and built-in TypeScript support
- c) Easier installation process
- d) More community support

<details>
<summary>Show Answer</summary>

**Answer: b) Significantly faster performance and built-in TypeScript support**

Bun is up to 4x faster than Node.js and includes native TypeScript support, making it ideal for BSV development with @bsv/sdk.
</details>

---

### Question 2
**Which command installs @bsv/sdk using Bun?**

- a) `bun get @bsv/sdk`
- b) `bun install @bsv/sdk`
- c) `bun add @bsv/sdk`
- d) `bun fetch @bsv/sdk`

<details>
<summary>Show Answer</summary>

**Answer: c) `bun add @bsv/sdk`**

The correct command is `bun add @bsv/sdk`. This is equivalent to `npm install @bsv/sdk`.
</details>

---

### Question 3
**What is the recommended code formatter for BSV projects?**

- a) Prettier
- b) ESLint
- c) Biome
- d) StandardJS

<details>
<summary>Show Answer</summary>

**Answer: c) Biome**

Biome is the modern alternative to ESLint + Prettier, offering faster performance and zero configuration.
</details>

---

### Question 4
**Which file does Bun create for dependency locking?**

- a) `package-lock.json`
- b) `yarn.lock`
- c) `bun.lockb`
- d) `dependencies.lock`

<details>
<summary>Show Answer</summary>

**Answer: c) `bun.lockb`**

Bun creates a binary lockfile called `bun.lockb` for faster installation and better security.
</details>

---

### Question 5
**What does WIF stand for in the context of BSV?**

- a) Wallet Identification Format
- b) Wallet Import Format
- c) Wire Import Format
- d) Web Import Format

<details>
<summary>Show Answer</summary>

**Answer: b) Wallet Import Format**

WIF (Wallet Import Format) is the standard format for representing private keys in a human-readable way.
</details>

---

### Question 6
**Which VS Code extension is essential for BSV development?**

- a) Python
- b) Docker
- c) Biome
- d) All of the above

<details>
<summary>Show Answer</summary>

**Answer: c) Biome**

Biome is the essential extension for BSV development, providing linting and formatting specifically used in the BSV ecosystem.
</details>

---

### Question 7
**What method converts a PublicKey to a BSV address?**

- a) `publicKey.getAddress()`
- b) `publicKey.address()`
- c) `publicKey.toAddress()`
- d) `publicKey.deriveAddress()`

<details>
<summary>Show Answer</summary>

**Answer: c) `publicKey.toAddress()`**

The @bsv/sdk uses `toAddress()` method to derive a BSV address from a public key.
</details>

---

### Question 8
**Which SDK should you use for building a React web application?**

- a) go-sdk
- b) @bsv/sdk
- c) bsv-python
- d) Any of the above

<details>
<summary>Show Answer</summary>

**Answer: b) @bsv/sdk**

@bsv/sdk is the TypeScript/JavaScript SDK that works in browsers and is perfect for React applications.
</details>

---

### Question 9
**Which unit does `SatoshisPerKilobyte` use for transaction fees?**

- a) BSV per input
- b) Satoshis per output
- c) Satoshis per kilobyte
- d) US dollars per transaction

<details>
<summary>Show Answer</summary>

**Answer: c) Satoshis per kilobyte**

The SDK fee model accepts a rate in satoshis per 1,000 bytes. Applications
should obtain an accepted rate from their wallet, broadcaster, or miner.
</details>

---

### Question 10
**How do you add a breakpoint in VS Code?**

- a) Type 'breakpoint' in the code
- b) Click to the left of the line number
- c) Press F9
- d) Both b and c

<details>
<summary>Show Answer</summary>

**Answer: d) Both b and c**

You can add breakpoints by clicking left of the line number or pressing F9.
</details>

---

### Question 11
**What keyboard shortcut steps over a line while debugging in VS Code?**

- a) F5
- b) F10
- c) F11
- d) F12

<details>
<summary>Show Answer</summary>

**Answer: b) F10**

F10 steps over a line (executes the line without entering functions), while F11 steps into functions.
</details>

---

### Question 12
**Which online tool can you use to inspect BSV transactions?**

- a) Blockchain.com
- b) Etherscan
- c) WhatsOnChain
- d) Blockchair

<details>
<summary>Show Answer</summary>

**Answer: c) WhatsOnChain**

WhatsOnChain is the primary blockchain explorer for BSV, offering detailed transaction and block information.
</details>

---

### Question 13
**What is the primary advantage of go-sdk over @bsv/sdk?**

- a) Works in browsers
- b) Better TypeScript support
- c) Higher performance for backend services
- d) Larger package ecosystem

<details>
<summary>Show Answer</summary>

**Answer: c) Higher performance for backend services**

go-sdk offers superior performance for backend services, microservices, and high-throughput applications.
</details>

---

### Question 14
**Which command initializes a new Bun project?**

- a) `bun new`
- b) `bun create`
- c) `bun init`
- d) `bun start`

<details>
<summary>Show Answer</summary>

**Answer: c) `bun init`**

`bun init` creates a new project with package.json, tsconfig.json, and basic file structure.
</details>

---

### Question 15
**What does the `--watch` flag do in Bun?**

- a) Watches for file changes and restarts
- b) Displays a progress bar
- c) Enables debug mode
- d) Shows detailed logs

<details>
<summary>Show Answer</summary>

**Answer: a) Watches for file changes and restarts**

The `--watch` flag makes Bun automatically reload your application when files change during development.
</details>

---

### Question 16
**What is a UTXO?**

- a) Universal Transaction XML Object
- b) Unspent Transaction Output
- c) User Transfer XML Object
- d) Unified Transaction Exchange Object

<details>
<summary>Show Answer</summary>

**Answer: b) Unspent Transaction Output**

UTXO (Unspent Transaction Output) represents spendable coins in the Bitcoin system.
</details>

---

### Question 17
**Where is the comprehensive documentation for @bsv/sdk located?**

- a) npm package README only
- b) Official website only
- c) llms.txt in the GitHub repository
- d) No documentation exists

<details>
<summary>Show Answer</summary>

**Answer: c) llms.txt in the GitHub repository**

The most comprehensive documentation for @bsv/sdk is in the llms.txt file in the GitHub repo.
</details>

---

### Question 18
**Should you ever share your private key?**

- a) Yes, for collaboration
- b) Only with trusted parties
- c) Never
- d) Only the WIF format is safe to share

<details>
<summary>Show Answer</summary>

**Answer: c) Never**

Private keys should NEVER be shared with anyone under any circumstances. Anyone with your private key can spend your coins.
</details>

---

### Question 19
**What is the typical size of a simple BSV transaction?**

- a) 100 bytes
- b) 250 bytes
- c) 500 bytes
- d) 1000 bytes

<details>
<summary>Show Answer</summary>

**Answer: b) 250 bytes**

A typical simple transaction (1-2 inputs, 2 outputs) is around 250 bytes.
</details>

---

### Question 20
**Which pattern is recommended for error handling in production BSV applications?**

- a) Ignore errors silently
- b) Try-catch with proper error logging and recovery
- c) Let errors crash the application
- d) Use console.log only

<details>
<summary>Show Answer</summary>

**Answer: b) Try-catch with proper error logging and recovery**

Production applications should use try-catch blocks with comprehensive error logging and graceful error recovery.
</details>

---

## Scoring Guide

**20/20:** Outstanding! You have excellent understanding of BSV development setup.

**16-19:** Good job! You're ready to move forward with minor review.

**12-15:** Passing, but review the lessons you missed before continuing.

**Below 12:** Please review the module lessons before continuing.

---

## Review Your Results

Count your correct answers and compare to the scoring guide above.

### Common Areas to Review

**If you missed questions about Bun:**
- Review Lesson 2.1: Installing Bun and Node.js
- Practice using Bun commands

**If you missed questions about IDEs:**
- Review Lesson 2.2: IDE Setup
- Set up VS Code with all extensions

**If you missed questions about SDKs:**
- Review Lesson 2.3: BSV SDKs Overview
- Read the @bsv/sdk llms.txt file

**If you missed questions about basics:**
- Review Lesson 2.4: Your First BSV Program
- Complete the hands-on exercises

**If you missed questions about debugging:**
- Review Lesson 2.5: Debugging BSV Applications
- Practice with breakpoints in VS Code

---

## Next Steps

 **Passed the quiz?** Great! Continue to the Module 2 Project: BSV Developer Toolkit

 **Need to review?** That's okay! Go back to specific lessons and retake the quiz when ready.

---

## Additional Practice

Try these exercises to reinforce your knowledge:

1. **Set up a new BSV project from scratch** without referring to notes
2. **Generate 10 keypairs** and save them to files
3. **Create a transaction** and inspect it with debugging tools
4. **Read the @bsv/sdk llms.txt** file thoroughly
5. **Configure VS Code** with all recommended extensions
