# 1Sat University — Curriculum Accuracy Audit

**Date:** 2026-07-18  
**Scope:** Entire course content under `courses/` (mirrored largely in `src/`)  
**Mode:** Read-only review — no curriculum edits  
**Verified against installed packages:**

| Package | Version |
|---------|---------|
| `@bsv/sdk` | 1.7.5 |
| `js-1sat-ord` | 0.1.82 |
| `bsv-bap` | 0.1.12 |
| `bitcoin-auth` | 0.0.4 |
| `bitcoin-backup` | 0.0.2 |
| `sigma-protocol` | 0.1.6 (transitive) |
| `satoshi-token` | 0.0.4 (transitive) |

**Method:** Package export checks via Bun runtime + `.d.ts` review; parallel read-only audits of L1–L4; spot re-verification of critical claims.

**Note:** `courses/` and `src/` are nearly identical. Prefer `courses/` as source of truth when both exist. A few files diverge (BAP, BMAP, bitcoin-script).

---

## Executive summary

Large portions of the curriculum were written against an older or imagined API surface (legacy `bsv.js`-style fluent builders, wrong export names, inverted BSV-20/21 semantics, fictional JungleBus REST/SSE endpoints). Core concepts (UTXOs, inscriptions, BAP intent, fees as sat/KB on BSV) are often right in prose while **code samples will not compile or run** against current dependencies.

| Severity | Approx. clusters | Student impact |
|----------|------------------|----------------|
| **CRITICAL** | ~15 | Examples fail, wrong protocol model, or dangerous economics/security |
| **HIGH** | ~20 | Misleading APIs, wrong packages, broken marketplace/token flows |
| **MEDIUM** | ~15 | Wrong URLs, inconsistent modules, incomplete types |
| **LOW** | ~10 | Style, redundant `.toString()`, numbering |

**Suggested rewrite priority (for advisors / implementers):**

1. **Canonical `@bsv/sdk` transaction + script pattern** (all levels)  
2. **BSV-20 / BSV-21 / Ordinals protocol model** (module 10 + cross-refs)  
3. **HD / Mnemonic APIs** (module 3)  
4. **js-1sat-ord** create/send/purchase/MAP/`metaData` (module 03 ordinals + 10 tokens)  
5. **JungleBus** single official client story (module 09 + L4 payments)  
6. **BAP via `bsv-bap` + AIP** (module 06)  
7. **SIGMA via `sigma-protocol`** (modules 05, 11)  
8. **Security red flags** (WIF to UI, 50 sat/byte fees)

---

## CRITICAL findings

### C1. Transaction fluent API does not exist (`@bsv/sdk`)

**Where:** `level-1/04-transactions/*` (lessons 02–05), BMAP writing, BAP OP_RETURN builders, workshops, many L2 samples.

**Claimed:**
```ts
new Transaction()
  .from(utxos)
  .to(recipientAddress, 50000)
  .change(changeAddress)
  .sign(privateKey)
```

**Actual (`@bsv/sdk@1.7.5`):** No `.from()`, `.to()`, or `.change()`.  
`sign(): Promise<void>` takes **no** private key. Keys go on each input via `unlockingScriptTemplate` (e.g. `new P2PKH().unlock(privateKey)`).

**Suggested pattern:**
```ts
tx.addInput({
  sourceTransaction: prevTx,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(privateKey),
})
tx.addOutput({ lockingScript: new P2PKH().lock(addr), satoshis: amount })
tx.addOutput({ lockingScript: new P2PKH().lock(changeAddr), change: true })
await tx.fee()
await tx.sign()
```

---

### C2. Script export is `OP`, not `OpCode` (~204 hits)

**Where:** Pervasive — script lessons, BMAP, BAP, ordinals workshop, deep-dive fundamentals.

**Claimed:** `import { Script, OpCode } from '@bsv/sdk'` + `script.writeOpCode(OpCode.OP_DUP)`  
**Also wrong:** `writeBuffer`, `writeBigNum`, `Script.OpCode`.

**Actual:**
- Export: `OP` (not `OpCode`)
- Data: `writeBin(number[])` (not `writeBuffer`)
- Numbers: `writeBn(BigNumber)` (not `writeBigNum`)
- Prefer `Utils.toArray(...)` over Node `Buffer` for portable samples

---

### C3. HD / Mnemonic APIs are largely fictional

**Where:** `03-key-management/lesson-02-hd-wallets.md`, `lesson-05-recovery-mnemonics.md`

**Claimed:** `HD.fromMnemonic`, `derive(44, true)`, `derivePath("m/...")`, `toExtendedPrivateKey()`, `Mnemonic.fromWords` / `toWords`.

**Actual:**
```ts
const seed = Mnemonic.fromString(phrase).toSeed()
const master = HD.fromSeed(seed)
const child = master.derive("m/44'/0'/0'/0/0")
const xprv = master.toString()
```

`Mnemonic`: `fromRandom`, `fromString`, `fromEntropy`, `toString`, `toSeed`, `check`, `isValid` — no word-array helpers.

---

### C4. PublicKey hex APIs wrong

**Where:** Key management, first program, SDK overview.

**Claimed:** `publicKey.toHex()`, `PublicKey.fromHex()`, bare `publicKey.verify()`.

**Actual:** `toDER('hex')` / `encode(...)`, `PublicKey.fromString` / `fromDER`.  
`verify(msg, sig)` requires message + signature.

---

### C5. Fee rate “50 sat/byte” is dangerous

**Where:** `02-development-setup/lesson-04-first-bsv-program.md` (+ inconsistent sat/byte vs sat/KB elsewhere).

**Why wrong:** BSV fees are typically **sat/KB**. SDK fee model aligns with ~1 sat/KB class rates. 50 sat/**byte** ≈ 50,000× typical mainnet rates.

**Suggested:** Teach sat/KB + `await tx.fee()` / `SatoshisPerKilobyte`.

---

### C6. BSV-20 vs BSV-21 protocol model inverted

**Where:** Entire `level-3/10-tokens/` (lessons 01–03, README, workshops titles).

**Claimed:** BSV20 = fungible; BSV21 = NFTs (ERC-721-like).

**Actual (1Sat + `js-1sat-ord`):**
- **BSV-20:** older tick-based **fungible** (deprecated path)
- **BSV-21:** preferred **fungible** (`id` = genesis outpoint); wire field still `"p": "bsv-20"` in many inscription formats
- **NFTs:** 1Sat Ordinals + MAP collection metadata — not “BSV-21 NFTs”

`deployBsv21Token` deploys fungible tokens. Lesson titles and comparison tables need rewrite.

---

### C7. JungleBus API surface appears invented

**Where:** `level-3/09-junglebus/*`; reused in L4 SaaS/payment monitors.

**Claimed:** Free-form SSE/REST such as  
`https://junglebus.gorillapool.io/v1/subscribe/mempool`, `/v1/subscribe/address/{address}`, `/v1/subscribe?protocol=map`.

**Actual client pattern (`@gorillapool/js-junglebus`):** dashboard subscription IDs +  
`client.Subscribe(subId, fromBlock, onPublish, onStatus, onError, onMempool)`.

L4 invents a third shape: `jungleBus.subscribe({ addresses, fromBlock: 'tip' })` — also wrong.

---

### C8. `js-1sat-ord` trading configs wrong

**Where:** `03-ordinals-nfts/lesson-04-trading-transfers.md`, token DEX lesson.

| Claim | Actual |
|-------|--------|
| `sendOrdinals({ utxos, destinations: [{ ordinals }] })` | `paymentUtxos`; destinations are `{ address, inscription? }` only |
| `purchaseOrdListing({ listingUtxo, ... })` | Needs `listing: { payout, listingUtxo }` |
| Token DEX using `createOrdListings` | Use `createOrdTokenListings` / `purchaseOrdTokenListing` |
| `inscription: { map: ... }` | MAP is config `metaData`, not on `Inscription` |

---

### C9. SIGMA protocol facts wrong

**Where:** BMAP lessons (fake address prefixes), `11-cryptography/lesson-01-sigma-protocol.md`.

**Actual (`sigma-protocol@0.1.6`):**
- Protocol id: ASCII **`SIGMA`**, not a Bitcoin address prefix
- Algorithm enum: **`BSM` only** (no `BRC77`, no `BITCOIN_ECDSA` in package)
- API: `sign(privateKey)`, `verify()`, structure includes VIN

---

### C10. BAP taught without `bsv-bap`; OP_RETURN layout invented

**Where:** `06-bap-identity/*`

Manual builders omit proper **AIP** trailing signature format; ATTEST field order differs from library; curriculum rarely imports `BAP` / `MasterID` / Type42 `{ rootPk }`.

**Suggested:** `new BAP({ rootPk: wif })` + library transaction helpers; document BIP32 xprv path as deprecated.

---

## HIGH findings

### H1. SDK overview phantom exports

**File:** `02-development-setup/lesson-03-bsv-sdks-overview.md`

| Taught | Actual |
|--------|--------|
| `AES` | Use `SymmetricKey` / `ECIES` / `EncryptedMessage` |
| `TxIn`, `TxOut` | Input/output interfaces on `Transaction`, not those class names |
| `P2RPH` | `RPuzzle` |
| `P2MS` | Not exported as template (build script or custom) |
| `Base58`, `Base64`, `toHex`, `toArray` top-level | Under `Utils.*` |

---

### H2. `SigHash` export missing

**Where:** signing lessons.  
**Actual:** `TransactionSignature.SIGHASH_ALL`, `SIGHASH_FORKID`, etc. Apply via `P2PKH.unlock(pk, signOutputs, anyoneCanPay)`.

---

### H3. No `Address` class; no `lockingScript.toAddress()`

**Where:** WIF/address lessons.

---

### H4. Token API name / type mismatches

- `transferOrdToken` → **`transferOrdTokens`**
- `mintBsv20Token` does not exist
- `deployBsv21Token` returns `ChangeResult` (no `tokenId` field); id is `${txid}_vout`
- `decimals` required on transfers; `icon` required on deploy
- `TokenUtxo.amt` is **string** (use `satoshi-token` or careful string/BigInt math)

---

### H5. PushDrop signature wrong

**Where:** smart contract templates.  
Needs wallet, `fields: number[][]`, `protocolID: [SecurityLevel, string]`, `lockPosition?: 'before'|'after'`.

---

### H6. ARC broadcast result shape

`BroadcastResponse`: `{ status: 'success', txid, message, ... }` — not `txStatus`.

---

### H7. Incomplete inputs for real `fee()` / `sign()`

Many examples use bare `sourceTXID` without `sourceTransaction` or unlock-time satoshis/script — often insufficient for SDK fee/sighash.

---

### H8. Dead / wrong documentation URLs

Examples:
- `docs.1satordinals.com/bsv21` (404) → prefer `/fungible-tokens/bsv-21`
- `github.com/bitcoin-sv/bitcoin-backup` → `rohenaz/bitcoin-backup`
- `github.com/shruggr/js-1sat-ord` → `BitcoinSchema/js-1sat-ord`
- Sigma Identity: package default `https://api.sigmaidentity.com/v1` vs curriculum `/api/v1`

---

### H9. MCP tool registration shape inconsistent / outdated

Lesson 01 object-style `server.tool({ execute })` vs positional registration; verify against current `@modelcontextprotocol/sdk`.

---

### H10. Wails `GetPrivateKeyWIF` exposed to frontend IPC

**Where:** `16-desktop-mobile/lesson-01-desktop-wails.md`  
**Risk:** XSS/webview compromise dumps wallet. Teach sign-in-Go only.

---

### H11. Fake npm packages for TSS / ZK / MPC

`@tss-lib/tss`, `@zengo-x/multi-party-ecdsa`, `@binance-chain/tss-lib` as npm, `bulletproofs`, `@bopen-io/templates` — not reliable student install targets.

---

### H12. Go SDK module path stale

`github.com/bitcoin-sv/go-sdk` → current ecosystem often `github.com/bsv-blockchain/go-sdk` (confirm at rewrite time).

---

## MEDIUM findings

| ID | Issue |
|----|--------|
| M1 | `Transaction.toBase64` / `fromBase64` do not exist |
| M2 | `PrivateKey.fromString` does not auto-detect WIF → use `fromWif` |
| M3 | Uncompressed WIF via `toWif()` not supported (compressed K/L only) |
| M4 | bitcoin-backup: PBKDF2 hash documented as SHA-512; confirm package (README: SHA-256); `OneSatBackup.identityPk` required not optional |
| M5 | Module numbering: path `03-ordinals` titled “Lesson 7.x” |
| M6 | Broken internal links (`06-bap-protocol` → `06-bap-identity`; missing workshop/quiz files) |
| M7 | L3 vs L4 JungleBus three incompatible API stories |
| M8 | Root `package.json`: placeholder repo URL; scripts reference missing `build-course.ts` / `validate-content.ts` etc. |
| M9 | `HD` marked deprecated in SDK in favor of BRC-42 — curriculum should note migration path |
| M10 | Heavy `Buffer` usage (427 hits) — works in Bun/Node; browser samples should use `Utils` / `Uint8Array` |
| M11 | `payChange` treated as number; it is `Utxo \| undefined` |
| M12 | Template-literal bug: single-quoted string with `${txid}` won’t interpolate |

---

## LOW findings

- Redundant `toAddress().toString()` (`toAddress()` already returns `string`)
- Demo WIFs/addresses not always labeled fake
- `npm` examples vs project preference for Bun
- Size claims Wails vs Electron are marketing-ish

---

## What is largely correct (preserve)

- UTXO model narrative and many conceptual diagrams
- `PrivateKey.fromRandom` / `fromWif` / `toWif` / `toPublicKey` / `toAddress`
- `P2PKH.lock(address)` / `unlock(privateKey)` intent
- `Transaction.fromHex` / `toHex` / `id('hex')` / `addInput` / `addOutput` when used correctly (e.g. parts of UTXO lesson)
- `createOrdinals` high-level config shape (`utxos`, `destinations`, `paymentPk`) — often OK
- Bitcom prefixes: MAP, B://, AIP, BAP addresses
- `bitcoin-auth` `getAuthToken` / `verifyAuthToken` / `parseAuthToken` (module 08 largely aligned)
- `bitcoin-backup` encrypt/decrypt flow and 600k PBKDF2 default
- ORDFS concept + `ordfs.network` as gateway idea
- Wails/Hono/discord.js/grammy as real stacks (with security caveats)
- Prefer Bun + TypeScript + `@bsv/sdk` as primary stack

---

## Suggested canonical snippets (for rewrite agents)

### Keys + HD
```ts
import { PrivateKey, PublicKey, HD, Mnemonic, Utils } from '@bsv/sdk'

const pk = PrivateKey.fromRandom()
const wif = pk.toWif()
const addr = pk.toAddress()
const pubHex = pk.toPublicKey().toDER('hex')

const mnemonic = Mnemonic.fromRandom()
const master = HD.fromSeed(mnemonic.toSeed())
const child = master.derive("m/44'/0'/0'/0/0")
```

### P2PKH payment
```ts
import { Transaction, PrivateKey, P2PKH } from '@bsv/sdk'

const tx = new Transaction()
tx.addInput({
  sourceTransaction: prevTx,
  sourceOutputIndex: 0,
  unlockingScriptTemplate: new P2PKH().unlock(paymentPk),
})
tx.addOutput({ lockingScript: new P2PKH().lock(toAddr), satoshis: 1000 })
tx.addOutput({ lockingScript: new P2PKH().lock(paymentPk.toAddress()), change: true })
await tx.fee()
await tx.sign()
```

### OP_RETURN data
```ts
import { Script, OP, Utils } from '@bsv/sdk'

const dataScript = new Script()
  .writeOpCode(OP.OP_FALSE)
  .writeOpCode(OP.OP_RETURN)
  .writeBin(Utils.toArray('hello', 'utf8'))
```

### Ordinal mint
```ts
import { createOrdinals, fetchPayUtxos } from 'js-1sat-ord'
import { PrivateKey } from '@bsv/sdk'

const paymentPk = PrivateKey.fromWif(payWif)
const { tx } = await createOrdinals({
  utxos: await fetchPayUtxos(paymentPk.toAddress()),
  destinations: [{
    address: ordAddress,
    inscription: { dataB64, contentType: 'text/plain' },
  }],
  paymentPk,
  metaData: { app: '1sat-university', type: 'ord', name: 'demo' },
})
```

---

## Advisor consult notes

Questions for second opinion:

1. Is rewrite priority order correct, or should protocol model (C6) come before SDK fluent-API fixes?
2. Should BAP module be rewritten around `bsv-bap` only, or dual-track “manual OP_RETURN + library”?
3. Severity of JungleBus: rewrite vs demote to “conceptual only” until client docs are locked?
4. Any CRITICAL items overstated relative to pedagogical pseudocode tolerance?

---

## Appendix: Verification commands used

```bash
bun -e 'import * as sdk from "@bsv/sdk"; console.log(Object.keys(sdk).sort())'
# Confirmed missing: AES, TxIn, TxOut, OpCode, P2RPH, P2MS, Base58, SigHash, Arc (use ARC)
# Confirmed present: OP, ARC, RPuzzle, Utils, SymmetricKey, HD, Mnemonic, BSM, P2PKH, ...
```

Package types under `node_modules/*/dist/*.d.ts` and `@bsv/sdk` docs were used for method signatures.
)

---

## Advisor second opinion (codex / gpt-5.6-sol, 2026-07-18)

**Verdict:** Keep the proposed rewrite priority. Fix canonical `@bsv/sdk` transaction/script patterns globally first, then immediately correct the BSV-20/21/Ordinals model — widest blast radius.

| Decision | Advisor ruling |
|----------|----------------|
| Priority order | Keep as proposed (SDK patterns → protocol model → …) |
| BAP | **Library-first** (`bsv-bap`). Manual OP_RETURN/AIP only as annotated wire anatomy, not a second runnable path |
| JungleBus | **Demote to conceptual** until a pinned `@gorillapool/js-junglebus` version + subscription-ID provisioning is runtime-tested; rewrite fully only if that is approved |
| CRITICAL severity | Keep for false protocol semantics, dangerous fees/WIF exposure, and runnable-looking broken code. Downgrade compile failures only when explicitly labeled non-runnable pseudocode |
| `courses/` vs `src/` | **`courses/` sole authored source.** Treat `src/` as generated output with deterministic sync/check; do not maintain two editable curricula |

**Deciding risk:** Student trust — examples that look runnable but teach nonexistent or unsafe APIs undermine the entire curriculum.

**Missing info that changes one decision:** Whether a specific JungleBus client version and subscription-provisioning process are approved for teaching. If yes → full rewrite now; if no → keep conceptual.

---

## Follow-up corrections (2026-07-18, user + code)

### Linear
No 1Sat University project exists. User chose **not** to create one. Work proceeds via orchestration only.

### BAP confirmation — `@1sat/actions` creates real BAP identities
**Yes, real on-chain BAP**, not plain identity keys:
- `publishIdentity` publishes BAP ID with bitcom prefix `1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT`, AIP-signed, basket `bap`
- Also: `rotateIdentity`, `attest` (ATTEST), profile ALIAS via `updateProfile`/`getProfile`
- BAP ID derivation documented in `packages/actions/src/identity/index.ts`
- Production consumer: `yours-wallet` `useIdentity.ts` imports these from `@1sat/actions`
- CLI: `1sat identity create|info|sign`

**Implication:** Prefer `@1sat/actions` (+ CLI) as primary BAP path. Do not drop BAP protocol. `bsv-bap` becomes legacy/standalone optional, not the only story.

### Signing four-way (user correction)
BSM, BRC-77, AIP, and SIGMA are **four different mechanisms**. 1sat-sdk keeps them in separate modules under `packages/actions/src/signing/`.

### JungleBus (user correction)
Live service; REST works without API key. Teach real clients + REST, not "conceptual only." Free-form SSE URL invention in curriculum remains wrong; official client + subscription ID is correct for streaming.

### Migrations
- `js-1sat-ord` largely migrated into 1sat-sdk actions/CLI — curriculum should prefer 1sat-sdk
- `@1sat/cli` (`1sat`) exists and was missing from university docs — add

### Orchestration
Five Codex workers (`gpt-5.6-sol`) dispatched with SPECs under `.audit/specs/SPEC-W1`…`W5`. Main retains review/merge ownership.
