# Curriculum accuracy rewrite — orchestration

**Main seat:** Grok (this session)  
**Workers:** Codex CLI, model `gpt-5.6-sol` (user preference)  
**Repo:** `/Users/satchmo/code/1sat-university`  
**Source of truth:** code in sibling repos (not old docs, not curriculum prose)

## Confirmed premises (do not re-litigate)

### BAP: `@1sat/actions` creates real BAP identities
Evidence: `~/code/1sat-sdk/packages/actions/src/identity/index.ts`
- `publishIdentity` — on-chain BAP ID record, basket `bap`, tags `type:id`
- Wire uses `BAP_BITCOM_ADDRESS` / templates `BAP_PROTOCOL_PREFIX` = `1BAPSuaPnfGnSBM3GLV9yhxUdYe4vGbdMT`
- AIP-signed ID, `rotateIdentity`, `attest` (ATTEST), profile ALIAS via `updateProfile`
- BAP ID = `base58(ripemd160(sha256(identity-0.address)))`
- Consumer: `~/code/yours-wallet/src/hooks/useIdentity.ts` imports `computeBapId`, `resolveBapId`, `updateProfile`, `getProfile` from `@1sat/actions`

**Do not drop BAP as a protocol.** Prefer teaching `@1sat/actions` (+ CLI `1sat identity *`) over reinventing OP_RETURN or sole reliance on standalone `bsv-bap`. Mention `bsv-bap` only as legacy standalone library if needed.

### Four distinct signing mechanisms
| Name | Role | Code |
|------|------|------|
| BSM | Bitcoin Signed Message | `@1sat/actions` `signBsm`, `@bsv/sdk` `BSM` |
| BRC-77 | HTTP auth token payload | `signing/authToken.ts`, `bitcoin-auth` |
| AIP | OP_RETURN author identity suffix (`15Pci…`) | `signing/aip.ts`, `@1sat/templates` AIP |
| SIGMA | Script authorship bound to tx inputs | `signing/sigma.ts`, algorithm field often `BSM` *inside* SIGMA — still not "the same as BSM" |

### Ordinals / tokens
Prefer `@1sat/actions` ordinals/inscriptions/tokens + CLI. `js-1sat-ord` is legacy/migrated path — may mention for historical code, not as primary API.

### JungleBus
Live service, no API key for REST. Teach:
- REST: `https://junglebus.gorillapool.io/v1/block_header/tip`, `/v1/transaction/get/{txid}`, `/v1/address/get/{addr}`
- Clients: `@gorillapool/js-junglebus` / `go-junglebus` with **subscription ID** from dashboard
Reference: `~/code/go-junglebus/examples/*`, `~/code/1sat-stack/pkg/jbsync`, `~/code/1sat-run-import/cmd/subscribe.js`

### CLI
`@1sat/cli` binary `1sat` — install `bun add -g @1sat/cli`. Document in L1 setup. See `~/code/1sat-sdk/packages/cli/README.md`.

### @bsv/sdk@1.7.5 export truth
- `OP` not `OpCode`; `writeBin` not `writeBuffer`
- No fluent `.from().to().change().sign(pk)` — use `addInput` + unlock template + `await fee()` + `await sign()`
- `Utils.toHex` / `Utils.toArray`; `RPuzzle` not `P2RPH`; no top-level `AES`/`TxIn`/`TxOut`/`SigHash`
- Fees: sat/KB not 50 sat/byte
- BSV-21 = fungible; NFTs = 1Sat Ordinals

## File ownership (disjoint)

| Worker | May EDIT only |
|--------|----------------|
| W1 | `courses/level-1/**`, `README.md` (CLI mention only if natural) |
| W2 | `courses/level-2/03-ordinals-nfts/**` |
| W3 | `courses/level-2/06-bap-identity/**`, `courses/level-2/08-authentication/**` |
| W4 | `courses/level-2/04-smart-contracts-templates/**`, `courses/level-2/05-bmap-protocol/**` |
| W5 | `courses/level-3/**`, `courses/level-4/**` |

Do **not** edit `src/` (mirror; main will sync later), `book/`, `node_modules/`, `ACCURACY_AUDIT_REPORT.md`, `.audit/`.

## Style
- Match existing markdown tone: direct, developer-focused, no AI slop words
- Bun over npm in examples
- Prefer runnable TypeScript that matches current package APIs
- Label any intentional pseudocode as non-runnable
- No emojis unless already present in file

## Environment clause
If you hit an environment blocker, STOP and report it. Never work around by changing tooling or inventing package APIs.

## Final report
End with FINAL REPORT: files changed, acceptance checklist, anything incomplete.
