# Fable advisor consult — curriculum accuracy rewrite ship gate

You are a read-only advisor. Model yourself as Fable for this consult. First line of reply: state which model you are running as.

## Goal
Ship a curriculum accuracy rewrite of 1Sat University (`courses/**` only). Workers (Codex gpt-5.6-sol) finished. Main seat will fix residuals then commit/push. Pressure-test: is this shippable, what must be fixed first, any false "fixed" claims?

## Constraints
- Code is king: truth is `~/code/1sat-sdk`, `~/code/1sat-stack`, `~/code/yours-wallet`, live JungleBus, installed `@bsv/sdk@1.7.5`
- Do not invent Linear project work
- `@1sat/actions` publishIdentity is real BAP (prefix 1BAPSua…)
- BSM, BRC-77, AIP, SIGMA are four distinct mechanisms
- BSV-21 is fungible; NFTs are 1Sat Ordinals
- Prefer `@1sat/actions` + `@1sat/cli` over legacy `js-1sat-ord` / sole `bsv-bap`
- JungleBus is live; REST no API key; streaming needs subscription ID + official client

## State
- ~70 course files changed (+ new `lesson-06-1sat-cli.md`)
- Net ~-3k lines (removal of bad fluent APIs / invented surfaces)
- Workers claimed partial/pass within ownership; package scripts `validate`/`build` still missing (pre-existing)

## Evidence — residual greps after workers (courses/**)
| Pattern | Count | Severity |
|---------|-------|----------|
| OpCode | 109 | HIGH — must be OP |
| writeBuffer | 6 | HIGH |
| publicKey.toHex( | 2 | MEDIUM |
| GetPrivateKeyWIF | 2 | HIGH security — should be anti-pattern only |
| AES import | 1 | MEDIUM |
| TxIn / TxOut | 1 / 3 | MEDIUM |
| fromMnemonic / 50 sat/byte / BSV21-as-NFT / Algorithm.BRC77 / subscribe/mempool / transferOrdToken singular | 0 | GOOD |

## Question
1. Ship after a main-seat cleanup of residuals above, or hold for more rewrite?
2. Must-fix before push vs follow-up?
3. Any risk that worker rewrites introduced new factual errors worse than residuals?

## Advice contract
Give a verdict, not a survey: "do X, not Y, because Z" plus the single risk that decides it. If the plan is sound, say so in one line. Keep under 200 words unless architecture demands more.

You may Read/Grep/Glob the repo at `/Users/satchmo/code/1sat-university` (courses/, ACCURACY_AUDIT_REPORT.md, .audit/specs/) and reference code under `/Users/satchmo/code/1sat-sdk` if needed. Do not edit.
