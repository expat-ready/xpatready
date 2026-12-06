qa: capability R1.54 — not scored. The BoldSign sandbox is reachable, but the copy cannot start in this session's sandbox

Lead 32's ask, 6 Dec, local qa on the Mac, main 7312709e4. R1.54 stays **Partial**, not scored.

* Free read `GET api-ca.boldsign.com/v1/document/list` = **200** with the Keychain sandbox key. No priced call.
* **No j_54 walk ran.** The isolated copy cannot start in this Claude Code session's sandbox. `tsx` gets `listen EPERM` on its Unix socket after the npm/Prisma cache and `nohup` workarounds. Stopped after 3 tries.
* Findings for the walk: BoldSign binds only with `PLATFORM_BOLDSIGN_WEBHOOK_SECRET` too (choose.ts), and the Keychain has none. A localhost copy gets no BoldSign webhook, so `tests/qa/r154-boldsign-hook-relay.mjs` (added here) delivers the real envelope's Signed and Completed events locally. j_54's W2-W7 sign only on the stand-in page, so with BoldSign bound they must be signed by hand.
* Report: `product/qa/reports/2026-12-06-capability-r154-boldsign.md`. Questions for the tech lead are in it: who runs the walk outside the sandbox, and whether the local relay is acceptable evidence.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
