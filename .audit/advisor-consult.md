# Advisor consult — 1Sat University accuracy audit

## Goal
We completed a read-only accuracy audit of the entire 1Sat University curriculum against installed packages (`@bsv/sdk@1.7.5`, `js-1sat-ord@0.1.82`, `bsv-bap@0.1.12`, `bitcoin-auth@0.0.4`, `bitcoin-backup@0.0.2`, `sigma-protocol@0.1.6`). No curriculum files were changed. Full report: `ACCURACY_AUDIT_REPORT.md` at repo root.

## Constraints
- Advisory only — no edits, no rewrites yet
- Failures must be informative (no “fallbacks” masking wrong APIs)
- Student-facing code should match real package APIs when claimed as runnable

## State / evidence (spot-verified at runtime)

Confirmed missing on `@bsv/sdk@1.7.5` main export: `AES`, `TxIn`, `TxOut`, `OpCode`, `P2RPH`, `P2MS`, `Base58`, `SigHash`, top-level `toHex`/`toArray`.
Confirmed present: `OP`, `ARC`, `RPuzzle`, `Utils`, `SymmetricKey`, `HD`, `Mnemonic`, `P2PKH`, `Transaction.addInput/addOutput`, `sign(): Promise<void>` (no key arg).
Confirmed: no `Transaction.from()` / `.to()` / `.change()`; no `HD.fromMnemonic`; no `PublicKey.toHex`; no `Transaction.toBase64`.

Protocol: curriculum teaches BSV21 = NFT; `js-1sat-ord` `deployBsv21Token` is fungible; official 1Sat model is BSV-21 fungible, ordinals for NFTs.

JungleBus: curriculum teaches free-form SSE URLs under `junglebus.gorillapool.io/v1/subscribe/...`; official client is subscription-ID based `@gorillapool/js-junglebus`.

## The question (decide)

1. Is the rewrite priority in the report correct?
   Proposed order: (1) canonical @bsv/sdk tx/script pattern globally, (2) BSV-20/21/ordinals protocol model, (3) HD/Mnemonic, (4) js-1sat-ord trading/MAP, (5) JungleBus single story, (6) BAP via bsv-bap, (7) SIGMA package, (8) security red flags (WIF-to-UI, 50 sat/byte).

2. Should BAP be library-only (`bsv-bap`) or dual-track (manual OP_RETURN + library)?

3. JungleBus: full rewrite now, or demote to conceptual until official client is locked?

4. Any CRITICAL findings overstated if we treat some code as pedagogical pseudocode?

5. Should `courses/` be the single source of truth and `src/` treated as stale mirror?

## Advice contract
Give a verdict, not a survey: "do X, not Y, because Z" plus the single risk that decides it. If the plan is sound, say so in one line — do not manufacture objections to justify the consult. If missing information would change the answer, name it precisely and say what each answer would imply. Keep it under 200 words unless the architecture genuinely demands more.
