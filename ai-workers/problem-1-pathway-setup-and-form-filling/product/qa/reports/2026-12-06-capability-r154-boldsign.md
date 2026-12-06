# qa capability R1.54: BoldSign sandbox walk on the Mac (6 Dec, Lead 32's ask)

**Verdict: not scored (no walk ran).** R1.54 stays **Partial**. Main 7312709e4. Opus 5.5 medium, local qa copy, live AI off, US$0, no priced call.

## What ran
* `lane-preflight.sh`: room to start a lane (disk 28.4 GB, load 2.49, 0 test copies).
* **Free read: `GET https://api-ca.boldsign.com/v1/document/list` = 200** with the Keychain sandbox key (`PLATFORM_BOLDSIGN_API_KEY`, read into the command's environment only, never printed). 0 documents in the sandbox account. 1 of the 50 sandbox requests allowed per hour used.

## Why no walk (stopped after 3 tries, per the brief)
The isolated copy (`studio/tools/isolated.sh`) cannot start inside this Claude Code session's macOS sandbox:
1. `~/.npm` and `~/.cache/prisma` are read-only there. Worked around with `npm_config_cache` and `XDG_CACHE_HOME` under `$TMPDIR`.
2. macOS `nohup` fails with "can't detach from console". Worked around with a `nohup` shim on PATH (scratch only).
3. **`tsx` fails with `listen EPERM … /tmp/claude-501/tsx-501/<pid>.pipe`**: the sandbox refuses to let a process listen on a Unix socket. `tsx` needs one, so the API server never starts. No workaround inside this session.
So j_54 did not run once, and no BoldSign document was sent.

## Two findings for the walk, whoever runs it
* **The BoldSign key alone does not bind BoldSign.** `api/src/front-office/signing/choose.ts` binds BoldSign only when `PLATFORM_BOLDSIGN_WEBHOOK_SECRET` is set too. Without it, the copy logs one line and signs on the stand-in, so j_54 W1 (provider BOLDSIGN) fails even with the key. The Keychain has no webhook secret. For a local walk, generate a test value (`openssl rand -hex 24`) per copy.
* **BoldSign's webhook cannot reach a localhost copy.** Completion (`signing/service.ts` applyRetainer, `any-document/completion.ts`) runs only on a webhook event: the "signed" and "completed" events move the request on, and "completed" fetches the sealed and audit files. On the Mac, `tests/qa/r154-boldsign-hook-relay.mjs` (this PR) does the webhook's job. It reads the real envelope from the sandbox (`/v1/document/properties`, 1 call) and delivers the matching Signed and Completed events to the copy's `/api/hooks/signing/boldsign`, signed with the copy's test webhook secret in BoldSign's `t=…,s0=…` format. The signed and audit files still come from the real sandbox. Only the delivery is local. The alternative is a public tunnel registered as the BoldSign webhook URL, which is the founder's call.
* j_54 as written cannot complete W2-W7 with BoldSign bound. Its `finish()` signs only on the copy's own stand-in page and refuses an off-copy link. Its browser contexts also abort `boldsign.com`. So with BoldSign bound, W2 onward fail by construction. The sandbox signing must be done by hand in the built-in browser (the door page frames BoldSign's embedded link), with the relay after each signature. j_54's minimal PDF (no page) may also be refused by BoldSign's send, which places a signature field on page 1. Use a real one-page PDF for W7.

## Lead 32's ruling on the relay (6 Dec)
The relay is acceptable for this local proof on three conditions:
1. The signed PDF and the audit file are fetched from BoldSign's real sandbox API. The relay never makes them.
2. The relay carries only the events BoldSign reports for that envelope (its signer statuses, read from `/v1/document/properties`), signed with the copy's local test secret.
3. The webhook leg is a stand-in, because a localhost copy has no public URL. **The live webhook proof is a staging item, not a missing part of R1.54.**

Neither secret is ever printed. Signers sign as Sample clients through our door's frame. BoldSign mails no one, because emails are off and signer addresses are `@signers.invalid`. A step that needs a real person's sandbox sign-in goes to the desk.

## Narrowed Done when (P-916), not yet scored
"A BoldSign sandbox signing returns the signed file and evidence into the person's documents; any uploaded PDF can be sent." The signed-copy button on the retainer card is R1.54-later (FO-5s), not a missing part.

## Sandbox budget per walk (estimate)
About 22 vendor calls: retainer list and send; for each of 2 signers, properties and embedded link; the relay's properties; the completion's properties, download and audit log; then the same for the OTHER PDF. Two walks plus this read come to about 45 of the 50 per hour.

## Questions for the Lead
1. Who runs the walk outside the sandbox? Either the founder runs the command below in their own Terminal, or a qa session runs with the sandbox relaxed for Unix-socket listen. Changing the sandbox is the founder's decision.
2. Is the local webhook relay acceptable evidence for "returns the signed file and evidence"? The alternative is a tunnel registered as the BoldSign webhook URL.

## Command for a walk outside the sandbox (run from `prototype/`)
```
export PLATFORM_BOLDSIGN_API_KEY="$(security find-generic-password -s PLATFORM_BOLDSIGN_API_KEY -w)" PLATFORM_BOLDSIGN_WEBHOOK_SECRET="$(openssl rand -hex 24)"
zsh studio/tools/isolated.sh r154 4471 start --ttl 90 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh r154 4471 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_54.ts r154 4471
```
Then sign each signer by hand at http://localhost:4471, and after each signature run `BS_KEY=… BS_HOOK=… node studio/tests/qa/r154-boldsign-hook-relay.mjs 4471 <documentId>`.
