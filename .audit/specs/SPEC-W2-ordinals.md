# SPEC-W2: Level 2 Ordinals — prefer @1sat/actions / CLI

## Objective
Rewrite ordinals lessons so primary APIs match **1sat-sdk** (`@1sat/actions` ordinals/inscriptions + CLI). Treat `js-1sat-ord` as legacy secondary.

## Reference code
- `/Users/satchmo/code/1sat-sdk/packages/actions/src/ordinals/index.ts`
- `/Users/satchmo/code/1sat-sdk/packages/actions/src/inscriptions/index.ts`
- `/Users/satchmo/code/1sat-sdk/packages/cli/README.md` (ordinals + marketplace commands)
- Legacy (only for migration notes): `/Users/satchmo/code/1sat-university/node_modules/js-1sat-ord/dist/types.d.ts`
- `/Users/satchmo/code/1sat-university/.audit/specs/ORCHESTRATION.md`

## Files you may EDIT
- `courses/level-2/03-ordinals-nfts/**` only

## Required content direction
1. Primary path: wallet-native actions (`inscribe`, transfer/list/buy/cancel patterns from actions + `1sat ordinals *` CLI)
2. If keeping `js-1sat-ord` samples for historical readers:
   - Fix `sendOrdinals` to use `paymentUtxos` not `utxos`
   - Fix `purchaseOrdListing` to `{ listing: { payout, listingUtxo }, ... }`
   - MAP via config `metaData`, not `inscription.map`
   - Label as legacy library
3. Collections: use 1sat-sdk / MAP collection metadata as implemented in code — not invented `p: bsv-21` NFT JSON
4. Fix `OpCode` → `OP`, drop bsv.js fluent builders if present
5. ORDFS gateway: keep concept; verify endpoints against live `ordfs.network` patterns only if already in lesson — don't invent
6. Module numbering: if titles say "Lesson 7.x" while path is module 03, align titles to module structure or level-2 numbering consistency

## Acceptance
- Primary examples use `@1sat/actions` and/or `1sat ordinals` CLI
- Legacy js-1sat-ord sections either fixed or clearly deprecated
- No BSV-21-as-NFT claims

## Environment clause
If you hit an environment blocker, STOP and report it. Never work around it by changing build tooling.

## Final report
FINAL REPORT with files changed and remaining gaps.
