**Verdict: ship after the main-seat cleanup — do not hold.** But the cleanup is far smaller than the residual table suggests, and the table itself is the main hazard.

Re-verified against installed `@bsv/sdk@1.7.5` types:

- **`OpCode` ×109 is a false positive.** Every hit is `script.writeOpCode(OP.…)` — a real SDK method (`Script.d.ts:76`) used correctly with the `OP` enum. Standalone `\bOpCode\b` matches: zero.
- **`GetPrivateKeyWIF` ×2 is already correct** — `lesson-01-desktop-wails.md:248-253` deliberately refuses export; it *is* the anti-pattern demo the constraint asks for.
- **`TxIn`/`TxOut` is a false positive** — the only match is prose correctly stating the SDK lacks those classes (`lesson-03-bsv-sdks-overview.md:161`).
- **AES is benign** — Node `crypto` `createCipheriv('aes-256-gcm')`, not a fake SDK import.

**Genuine must-fix (2 files, ~8 lines):** `level-3/11-cryptography/lesson-04-encrypted-communications.md` — 5× `script.writeBuffer(Buffer…)` (not an SDK method; use `writeBin`) at :431-435, 2× `publicKey.toHex()` → `toDER('hex')` at :66/:277, and sanity-check `sharedPoint.toArray()` at :69. Plus one `writeBuffer` in `level-3/12-ai-integration/lesson-02-building-mcp-servers.md:203`.

**Worker-error risk:** low — spot checks (new ORDFS lesson, SDK-overview prose, Wails lesson) are accurate and well-hedged. **The single decisive risk is the inverse: mass-replacing raw `OpCode` grep hits would break 109 correct calls.** Fix only the two files; do not sed against the residual table.
