# SPEC-W5: Level 3–4 — Tokens, JungleBus, crypto separation, L4 fallout

## Objective
1. Fix BSV-20 / BSV-21 / NFT protocol model
2. Rewrite JungleBus as live service with real clients + REST (no invented SSE routes)
3. Fix SIGMA lesson to match four-layer signing model
4. Fix L4 payment/monitor JungleBus code and security anti-patterns called out in audit

## Reference code
### Tokens / ordinals
- `/Users/satchmo/code/1sat-sdk/packages/actions/src/tokens/index.ts` (BSV21 deploy/transfer; SIGMA optional)
- CLI tokens section in `/Users/satchmo/code/1sat-sdk/packages/cli/README.md`
- Legacy js-1sat-ord types if needed: university `node_modules/js-1sat-ord`

### JungleBus (live)
- REST (no key): `https://junglebus.gorillapool.io/v1/block_header/tip` etc.
- `/Users/satchmo/code/go-junglebus/examples/subscribe/main.go` — needs subscription ID
- `/Users/satchmo/code/1sat-stack/pkg/jbsync/subscriber.go`
- `/Users/satchmo/code/1sat-run-import/cmd/subscribe.js` — `@gorillapool/js-junglebus`
- `/Users/satchmo/code/ordfieldsreward/src/index.ts`

### Crypto
- `/Users/satchmo/code/1sat-sdk/packages/actions/src/signing/*`
- `sigma-protocol` package if still referenced — do not invent BRC77 algorithm on Sigma class

## Files you may EDIT
- `courses/level-3/**`
- `courses/level-4/**`

## Required fixes

### Tokens (10-tokens)
- BSV-21 = **fungible** (not NFT)
- NFTs = 1Sat Ordinals + MAP collections
- Prefer `@1sat/actions` / CLI; legacy `js-1sat-ord` only if fixed:
  - `transferOrdTokens` (plural), required `decimals`, deploy return = ChangeResult not `{tokenId}`
  - token listings: `createOrdTokenListings` / `purchaseOrdTokenListing`
- Fix dead docs URLs (use real 1sat docs paths when known; else remove 404s)

### JungleBus (09 + L4 reuses)
- Delete free-form EventSource URLs like `/v1/subscribe/address/...` as primary API
- Teach: REST without key + official client with subscription ID
- L4 `14-saas` payment monitor: match real client API (`Subscribe(subId, fromBlock, ...)`) not fictional `subscribe({addresses})`

### Cryptography (11)
- Lesson on SIGMA must not claim Algorithm.BRC77 on sigma-protocol package
- Cross-link: BSM, BRC-77, AIP, SIGMA as four different tools
- Drop fake npm TSS packages as install targets or mark speculative research only

### Security
- Wails `GetPrivateKeyWIF` to frontend: mark catastrophic anti-pattern; sign in native layer only

## Acceptance
- No "BSV21 = NFT" claims remain
- JungleBus lessons run against real client/REST patterns
- L4 JungleBus snippets not inventing third API
- Crypto lessons separate the four signing mechanisms

## Environment clause
STOP on blockers.

## Final report
FINAL REPORT.
