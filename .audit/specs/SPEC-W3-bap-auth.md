# SPEC-W3: BAP identity + authentication (four signing layers)

## Objective
Rewrite BAP and auth modules against **real BAP** in `@1sat/actions` and clear separation of BSM / BRC-77 / AIP / SIGMA.

## Confirmed fact (do not dilute)
`@1sat/actions` **does** create on-chain BAP identities:
- `publishIdentity`, `rotateIdentity`, `attest`, `updateProfile` / `getProfile`
- Prefix `1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT`
- AIP-signed ID records; key rotation with seq tags
- Proof consumer: `yours-wallet` `useIdentity.ts` uses `@1sat/actions` BAP helpers

Standalone `bsv-bap` is optional legacy; primary curriculum path = `@1sat/actions` + CLI `1sat identity *`.

## Reference code
- `/Users/satchmo/code/1sat-sdk/packages/actions/src/identity/index.ts`
- `/Users/satchmo/code/1sat-sdk/packages/actions/src/signing/{index,aip,authToken,sigma,bap}.ts`
- `/Users/satchmo/code/1sat-sdk/packages/templates/src/bitcom/bap.ts`
- `/Users/satchmo/code/yours-wallet/src/hooks/useIdentity.ts`
- `/Users/satchmo/code/1sat-university/node_modules/bitcoin-auth/dist/index.d.ts` (BRC-77 / BSM tokens)
- `/Users/satchmo/code/1sat-university/.audit/specs/ORCHESTRATION.md`

## Files you may EDIT
- `courses/level-2/06-bap-identity/**`
- `courses/level-2/08-authentication/**`

## Required fixes
1. Teach `publishIdentity` / CLI `1sat identity create` as the way to create BAP IDs
2. Remove invented ATTEST wire layouts that omit AIP; match actions/templates
3. Drop bare `OpCode`/fluent Transaction builders; use real patterns or high-level actions
4. Auth module: keep working `bitcoin-auth` where correct; also show `@1sat/actions` authToken / BSM if aligned
5. Explicit comparison table: **BSM vs BRC-77 vs AIP vs SIGMA** — four different things (never conflate)
6. Type42/BIP32 narrative: align with wallet identity-{N} derivation used in actions (`protocolID` sigma identity keys) — read the identity file header comments

## Acceptance
- Students leave knowing BAP is on-chain protocol via `@1sat/actions`, not "plain wallet keys"
- Four signing mechanisms named and separated
- No fake BAP OP_RETURN recipes as primary path

## Environment clause
If blocked, STOP and report. No tooling workarounds.

## Final report
FINAL REPORT: files changed, checklist, gaps.
