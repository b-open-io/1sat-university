# SPEC-W1: Level 1 — @bsv/sdk accuracy + 1sat CLI

## Objective
Fix all incorrect `@bsv/sdk` APIs in Level 1 lessons and introduce `@1sat/cli` as a first-class toolchain path.

## Reference code (read these; code is king)
- Installed: `/Users/satchmo/code/1sat-university/node_modules/@bsv/sdk` (v1.7.5)
- CLI docs/source: `/Users/satchmo/code/1sat-sdk/packages/cli/README.md` and `packages/cli/src`
- Audit summary: `/Users/satchmo/code/1sat-university/ACCURACY_AUDIT_REPORT.md` (C1–C5, H1–H3)
- Orchestration premises: `/Users/satchmo/code/1sat-university/.audit/specs/ORCHESTRATION.md`

## Files you may EDIT (only these)
- `courses/level-1/**`
- Optionally one short CLI pointer in root `README.md` if it currently claims an incomplete tool list

## Do NOT touch
- `courses/level-2/**`, `courses/level-3/**`, `courses/level-4/**`, `src/**`, `book/**`, `.audit/**`

## Required fixes
1. Replace every `OpCode` with `OP` from `@bsv/sdk`
2. Replace `writeBuffer` → `writeBin` with `Utils.toArray` / `number[]`
3. Kill fluent `Transaction().from().to().change().sign(privateKey)` — use:
   - `addInput` + `unlockingScriptTemplate: new P2PKH().unlock(pk)`
   - `addOutput` / `change: true`
   - `await tx.fee()` then `await tx.sign()`
4. HD/Mnemonic: `Mnemonic.toSeed()` → `HD.fromSeed`; `derive("m/...")`; no `fromMnemonic`/`fromWords`/`toWords`/`derivePath`
5. PublicKey: `toDER('hex')` / `fromString` — not `toHex`/`fromHex`
6. SDK overview phantom exports: remove AES, TxIn, TxOut, P2RPH, P2MS, top-level Base58/toHex; document real names (`RPuzzle`, `Utils`, `SymmetricKey`, `OP`, `ARC`)
7. Fees: sat/KB; remove "50 sat/byte"
8. `Transaction.toBase64`/`fromBase64` — remove or replace with hex/binary
9. Add a lesson section or new short lesson under `02-development-setup/` covering `@1sat/cli`:
   - install: `bun add -g @1sat/cli` or `bunx @1sat/cli`
   - `1sat init`, `wallet balance|address|info|send`, `ordinals list|mint`, `tokens balances`, `identity create|info|sign`, `sweep`
   - Point to real README at 1sat-sdk packages/cli — do not invent flags
10. bitcoin-backup github URL: `https://github.com/rohenaz/bitcoin-backup` if present as bitcoin-sv

## Acceptance
- No remaining `OpCode`, `.from(utxo`, `.to(address`, `HD.fromMnemonic`, `publicKey.toHex(`, `50 satoshi per byte` in `courses/level-1/**` (grep must be clean for these patterns except historical explanations clearly marked wrong)
- At least one CLI lesson section with install + 5+ real commands from CLI README
- Content remains educational prose (not just code dumps)

## Environment clause
If you hit an environment blocker, STOP and report it. Never work around it by changing build tooling, removing dependencies, reimplementing libraries, or deleting assets.

## Final report
End with FINAL REPORT: files changed, greps run, remaining gaps.
