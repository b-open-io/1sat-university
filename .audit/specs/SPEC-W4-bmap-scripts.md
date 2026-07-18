# SPEC-W4: BMAP + script templates — API and protocol accuracy

## Objective
Fix script construction and protocol signing docs in smart-contract and BMAP modules so they match `@bsv/sdk` + `@1sat/templates` / actions.

## Reference code
- `@bsv/sdk` Script/OP/P2PKH/PushDrop/RPuzzle in node_modules or docs
- `/Users/satchmo/code/1sat-sdk/packages/templates/src/bitcom/` (AIP, MAP, B, SIGMA, BAP)
- `/Users/satchmo/code/1sat-sdk/packages/actions/src/signing/sigma.ts` and `aip.ts`
- `/Users/satchmo/code/1sat-sdk/packages/actions/src/social/` (BSocial = B:// + MAP + AIP)
- Orchestration premises file

## Files you may EDIT
- `courses/level-2/04-smart-contracts-templates/**`
- `courses/level-2/05-bmap-protocol/**`

## Required fixes
1. `OpCode` → `OP`; `writeBuffer` → `writeBin`
2. No `Transaction.from().change().sign(pk)` fluent bsv.js API
3. SIGMA: protocol id is `SIGMA` (not a fake Bitcoin address prefix). Algorithm field is typically `BSM` inside SIGMA wire — explain without equating SIGMA to BSM alone
4. AIP: `15PciHG22SNLQJXMoSUaWVi7WSqc7hCfva` + correct field order from templates
5. MAP prefix `1PuQa7K62MiKCtssSLKy1kh56WWU7MtUR5` (keep if correct)
6. PushDrop: match real `@bsv/sdk` PushDrop constructor/API from types
7. Prefer showing BSocial via `@1sat/actions` social post action or CLI `1sat social post` where applicable
8. Fix broken internal links (`06-bap-protocol` → `06-bap-identity`)

## Acceptance
- Grep clean of `OpCode` and fluent `.from(` builders in these two module trees
- SIGMA/AIP described distinctly and correctly

## Environment clause
STOP on blockers; no tooling workarounds.

## Final report
FINAL REPORT with files and greps.
