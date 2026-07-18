# Quiz: Transaction Mastery

## Overview

This quiz tests your understanding of Bitcoin SV transactions, including structure, scripts, signing, and broadcasting. You must score 80% or higher to pass.

**Total Questions:** 30
**Passing Score:** 24/30 (80%)
**Time Limit:** None (self-paced)
**Attempts:** Unlimited

---

## Section 1: Transaction Structure (10 questions)

### Question 1
What are the four main components of a Bitcoin transaction?

A) Version, inputs, outputs, signature
B) Version, inputs, outputs, locktime
C) Header, inputs, outputs, merkle root
D) TXID, inputs, outputs, timestamp

<details>
<summary>Show Answer</summary>

**Answer: B** - Version, inputs, outputs, locktime

Transaction structure:
- Version (4 bytes)
- Input count + inputs
- Output count + outputs
- Locktime (4 bytes)
</details>

---

### Question 2
How is a transaction ID (TXID) calculated?

A) SHA256 hash of the transaction
B) Double SHA256 hash of the serialized transaction
C) RIPEMD160 hash of the transaction
D) SHA256 of the merkle root

<details>
<summary>Show Answer</summary>

**Answer: B** - Double SHA256 hash of the serialized transaction

TXID = SHA256(SHA256(serialized_transaction)), displayed in reverse byte order.
</details>

---

### Question 3
What is the purpose of the locktime field?

A) Limits how long a transaction can be in mempool
B) Defines when a transaction can be mined into a block
C) Sets the transaction timeout
D) Controls signature expiration

<details>
<summary>Show Answer</summary>

**Answer: B** - Defines when a transaction can be mined into a block

Locktime specifies the earliest block height or timestamp when the transaction becomes valid. Only enforced if at least one input has sequence < 0xffffffff.
</details>

---

### Question 4
What does VarInt encoding optimize?

A) Signature size
B) Hash calculation speed
C) Space usage for variable-length integers
D) Script execution speed

<details>
<summary>Show Answer</summary>

**Answer: C** - Space usage for variable-length integers

VarInt uses 1 byte for values 0-252, and additional bytes for larger values, optimizing for common small counts.
</details>

---

### Question 5
What is the current transaction version used in BSV?

A) 0
B) 1 or 2
C) 3
D) 4

<details>
<summary>Show Answer</summary>

**Answer: B** - 1 or 2

Version 1 is standard. Version 2 enables BIP68 relative timelocks.
</details>

---

### Question 6
How many satoshis are in 1 BSV?

A) 1,000,000
B) 10,000,000
C) 100,000,000
D) 1,000,000,000

<details>
<summary>Show Answer</summary>

**Answer: C** - 100,000,000 satoshis

1 BSV = 100,000,000 satoshis (same as original Bitcoin).
</details>

---

### Question 7
What does the sequence field in a transaction input control?

A) Input ordering
B) Locktime enforcement and relative timelocks
C) Fee priority
D) Input value

<details>
<summary>Show Answer</summary>

**Answer: B** - Locktime enforcement and relative timelocks

Sequence enables locktime (when < 0xffffffff) and relative timelocks in version 2 transactions (BIP68).
</details>

---

### Question 8
Can a transaction have zero inputs?

A) Yes, always
B) No, never
C) Only coinbase transactions
D) Only with special scripts

<details>
<summary>Show Answer</summary>

**Answer: C** - Only coinbase transactions

Regular transactions must have at least one input. Only coinbase (mining reward) transactions have no inputs.
</details>

---

### Question 9
What is the maximum output value in satoshis?

A) 21,000,000
B) 2,100,000,000
C) 2,100,000,000,000,000
D) Unlimited

<details>
<summary>Show Answer</summary>

**Answer: C** - 2,100,000,000,000,000 satoshis

This equals 21 million BSV, the maximum supply (21M × 100M sats/BSV).
</details>

---

### Question 10
What happens if a transaction has no outputs?

A) It's valid and burns all funds
B) It's invalid and rejected
C) Funds go to miners as fee
D) It's valid for data-only transactions

<details>
<summary>Show Answer</summary>

**Answer: B** - It's invalid and rejected

Every transaction must have at least one output.
</details>

---

## Section 2: Inputs and Outputs (8 questions)

### Question 11
What information does a transaction input contain?

A) Value, address, signature
B) Previous TXID, output index, unlocking script, sequence
C) Public key, signature, amount
D) Address, amount, script

<details>
<summary>Show Answer</summary>

**Answer: B** - Previous TXID, output index, unlocking script, sequence

Inputs reference previous UTXOs and provide unlocking scripts to spend them.
</details>

---

### Question 12
What is a UTXO?

A) Unique Transaction Output
B) Unspent Transaction Output
C) Universal Transaction Object
D) Unsigned Transaction Output

<details>
<summary>Show Answer</summary>

**Answer: B** - Unspent Transaction Output

UTXOs are outputs from previous transactions that haven't been spent yet.
</details>

---

### Question 13
What is the minimum value for a P2PKH output?

A) 0 satoshis
B) 1 satoshi
C) 546 satoshis (dust limit)
D) 1000 satoshis

<details>
<summary>Show Answer</summary>

**Answer: B** - 1 satoshi

While dust limits exist for relay, the protocol minimum is 1 satoshi for P2PKH outputs.
</details>

---

### Question 14
What is a change output?

A) An output that returns excess value to the sender
B) An output for modifying the transaction
C) A replacement for an existing output
D) An output for transaction fees

<details>
<summary>Show Answer</summary>

**Answer: A** - An output that returns excess value to the sender

Change outputs return the difference between inputs and (payment outputs + fee) back to the sender.
</details>

---

### Question 15
What is coin selection?

A) Choosing which coins to mine
B) Choosing which UTXOs to use as inputs
C) Selecting transaction fees
D) Picking output addresses

<details>
<summary>Show Answer</summary>

**Answer: B** - Choosing which UTXOs to use as inputs

Coin selection algorithms determine which UTXOs to spend to optimize for size, fees, or privacy.
</details>

---

### Question 16
Can OP_RETURN outputs have zero value?

A) No, minimum 1 satoshi
B) Yes, OP_RETURN can be 0 satoshis
C) Only with special permission
D) Only in coinbase transactions

<details>
<summary>Show Answer</summary>

**Answer: B** - Yes, OP_RETURN can be 0 satoshis

OP_RETURN outputs are provably unspendable and can have 0 value.
</details>

---

### Question 17
What is scriptPubKey?

A) The public key in a script
B) The locking script in an output
C) The signature script
D) The unlocking script in an input

<details>
<summary>Show Answer</summary>

**Answer: B** - The locking script in an output

scriptPubKey (locking script) defines the conditions that must be met to spend the output.
</details>

---

### Question 18
What happens if input total < output total?

A) Transaction is valid, miners lose money
B) Transaction is invalid and rejected
C) Difference is borrowed from next transaction
D) Additional inputs are automatically added

<details>
<summary>Show Answer</summary>

**Answer: B** - Transaction is invalid and rejected

Inputs must be greater than or equal to outputs. Difference becomes the fee.
</details>

---

## Section 3: Bitcoin Script (6 questions)

### Question 19
What type of execution model does Bitcoin Script use?

A) Register-based
B) Stack-based
C) Object-oriented
D) Functional

<details>
<summary>Show Answer</summary>

**Answer: B** - Stack-based

Bitcoin Script operates like a Reverse Polish Notation calculator using a stack.
</details>

---

### Question 20
What does OP_DUP do?

A) Deletes the top stack item
B) Duplicates the top stack item
C) Doubles the top stack value
D) Swaps the top two items

<details>
<summary>Show Answer</summary>

**Answer: B** - Duplicates the top stack item

OP_DUP copies the top stack item: [x] → [x, x]
</details>

---

### Question 21
What does OP_HASH160 compute?

A) SHA256 hash
B) RIPEMD160 hash
C) SHA256 followed by RIPEMD160
D) Double SHA256

<details>
<summary>Show Answer</summary>

**Answer: C** - SHA256 followed by RIPEMD160

OP_HASH160 = RIPEMD160(SHA256(data)), commonly used for public key hashing.
</details>

---

### Question 22
What is the complete P2PKH locking script?

A) OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG
B) OP_HASH160 <pubKeyHash> OP_EQUAL
C) <pubKey> OP_CHECKSIG
D) OP_DUP OP_HASH256 <pubKeyHash> OP_CHECKSIG

<details>
<summary>Show Answer</summary>

**Answer: A** - OP_DUP OP_HASH160 <pubKeyHash> OP_EQUALVERIFY OP_CHECKSIG

This is the standard Pay to Public Key Hash script.
</details>

---

### Question 23
What does OP_RETURN do?

A) Returns value from the script
B) Marks output as unspendable (for data storage)
C) Returns to the beginning of execution
D) Sends funds back to sender

<details>
<summary>Show Answer</summary>

**Answer: B** - Marks output as unspendable (for data storage)

OP_RETURN makes outputs provably unspendable, used for storing data on-chain.
</details>

---

### Question 24
What does OP_CHECKSIG verify?

A) Transaction size
B) Signature against public key and transaction data
C) Script syntax
D) Output value

<details>
<summary>Show Answer</summary>

**Answer: B** - Signature against public key and transaction data

OP_CHECKSIG verifies an ECDSA signature matches the public key and signed transaction data.
</details>

---

## Section 4: Signing and SIGHASH (4 questions)

### Question 25
What is the default SIGHASH type in BSV?

A) SIGHASH_ALL
B) SIGHASH_NONE
C) SIGHASH_ALL | SIGHASH_FORKID
D) SIGHASH_SINGLE

<details>
<summary>Show Answer</summary>

**Answer: C** - SIGHASH_ALL | SIGHASH_FORKID (0x41)

SIGHASH_FORKID provides replay protection and is required in BSV.
</details>

---

### Question 26
What does SIGHASH_ALL sign?

A) Only inputs
B) Only outputs
C) All inputs and all outputs
D) One input and one output

<details>
<summary>Show Answer</summary>

**Answer: C** - All inputs and all outputs

SIGHASH_ALL commits to the entire transaction structure.
</details>

---

### Question 27
What does SIGHASH_ANYONECANPAY do?

A) Anyone can spend the output
B) Signs only one input instead of all inputs
C) Anyone can add inputs
D) Removes signature requirement

<details>
<summary>Show Answer</summary>

**Answer: B** - Signs only one input instead of all inputs

ANYONECANPAY is a modifier that signs only the current input, allowing others to add more inputs.
</details>

---

### Question 28
What is a use case for SIGHASH_SINGLE?

A) Standard payments
B) Crowdfunding where each input is tied to specific output
C) Donations
D) Fee optimization

<details>
<summary>Show Answer</summary>

**Answer: B** - Crowdfunding where each input is tied to specific output

SIGHASH_SINGLE signs all inputs but only the corresponding output at the same index.
</details>

---

## Section 5: Fees and Broadcasting (2 questions)

### Question 29
How are transaction fees calculated?

A) Fixed per transaction
B) Based on transaction value
C) `ceil(transaction bytes × satoshis per kilobyte / 1000)`
D) Random based on network congestion

<details>
<summary>Show Answer</summary>

**Answer: C** - `ceil(transaction bytes × satoshis per kilobyte / 1000)`

Fees are based on transaction size, not transaction value. Use the rate
accepted by the wallet, broadcaster, or miner.
</details>

---

### Question 30
What is SPV?

A) Signature Verification Protocol
B) Simplified Payment Verification
C) Secure Payment Validation
D) Standard Protocol Version

<details>
<summary>Show Answer</summary>

**Answer: B** - Simplified Payment Verification

SPV allows lightweight clients to verify transactions using merkle proofs without downloading the full blockchain.
</details>

---

## Scoring Guide

Count your correct answers:

- **27-30 (90-100%)**: Excellent! You have mastered Bitcoin transactions.
- **24-26 (80-89%)**: Good! You pass. Review missed topics.
- **21-23 (70-79%)**: Close! Study more and retake.
- **Below 21 (< 70%)**: Review lessons and try again.

---

## Next Steps

After passing this quiz:

1. Complete the [P2P Transaction Builder Workshop](./workshop-transaction-builder.md)
2. Build the [Advanced Transaction Builder Project](./project-transaction-builder.md)
3. Prepare for the Level 1 Final Assessment

---

## Additional Study Resources

If you need to review:

- **< 70%**: Review all lessons in this module
- **70-79%**: Focus on sections where you missed questions
- **80-89%**: Review specific topics you found challenging
- **90-100%**: You're ready for the workshop and project!

**Topics by Section:**
- Section 1: [Lesson 4.1 - Transaction Structure](./lesson-01-transaction-structure.md)
- Section 2: [Lesson 4.2 - Inputs and Outputs](./lesson-02-inputs-outputs.md)
- Section 3: [Lesson 4.3 - Bitcoin Script](./lesson-03-bitcoin-script.md)
- Section 4: [Lesson 4.4 - Signing Transactions](./lesson-04-signing-transactions.md)
- Section 5: [Lesson 4.5 - Broadcasting and Fees](./lesson-05-broadcasting-fees.md)

---

**Remember:** Understanding transactions is fundamental to all Bitcoin development. Take your time to master these concepts before moving forward.
