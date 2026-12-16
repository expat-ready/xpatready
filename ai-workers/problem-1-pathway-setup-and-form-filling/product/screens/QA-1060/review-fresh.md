# QA-1060 fresh review of the whole head (REVIEW.md §6)

PR #6213, branch `claude/runtime-qa1060-decoy-shape`, head `fea64d1d8cb9a5c0424147b8f6797c05d86a2a80`. I reviewed the
diff `origin/main...fea64d1d8` (10 files, 5 of them code). QA-1060 is R1.5 passkey sign-in, BR-5 ("the same answer for
every email"): the made-up "decoy" options for an unknown email must look like a real staff start, `rpId` and `timeout`
included, from the first call on a fresh server.

I am a fresh reviewer: I had no earlier round on this PR. I formed my own view and read the round 1 and 2 notes only to
avoid repeating them. **Risky PR** (sign-in and permissions, `platform/identity/`, plus the settings loader), so REVIEW.md
§5 applies.

**0 Important, 1 Nit, 0 Pre-existing**

## What I ran (scratch worktree at fea64d1d8, removed afterwards)
* `check_qa1060_passkey_decoy_shape.ts`: **11 passed, 0 failed.**
* The same test against main's source (the merge base's `api/src`, with the new test kept): the Cognito BR-5 case
  **fails** (decoy keys `challenge,timeout,userVerification,allowCredentials`, timeout 300000), the "after a real start"
  case fails, then `TypeError: bare.decoyOptions is not a function`. So "fails on main, passes after" is proved.
* `check_pf4bp_passkey_port.ts` **51/0**; `check_pf4bp_passkey_manage.ts` **42/0**.
* Not run here: `check_pf24w_environment.ts` (its isolated copies need `ajv` and a database, which this container does not
  have) and `check_pf4bp_passkey_page_browser.ts` (needs a database and a browser). Both are the CI failures from e3fed3dc97
  that this head fixes. At review time CI on fea64d1d8 is queued (`parts (1..24)` queued; `pr-rules`, `Claude Approvals`
  green). I read both fixes by hand:
  - The browser suite's stand-in port gets `decoyOptions` with its own start's keys (`check_pf4bp_passkey_page_browser.ts:200`).
  - The wiring now reads only `platformConfig().addressSuffixGiven` and `.addressSuffix`, both set in the loader
    (`settings.ts:290-291`). No new `process.env.PLATFORM_*` read is added outside the loader.

## What I checked
* **The leak is closed at the root cause, not the symptom.** The decoy's starting shape now comes from the port
  (`passkey-door.ts:137`, `this.shape ?? this.port.decoyOptions()`) and no longer from whatever this server task happens to
  have learned. Cognito's decoy is `{challenge, rpId, timeout: 180000, userVerification: "required", allowCredentials}`
  (`cognito-passkey.ts:160-162`), with the same keys, order and values as the recorded answer
  (`fake-cognito-passkey.ts:112`). A fresh challenge of the same length and sealed attempts of the same length are asserted.
  `decoyOptions()` calls no one (asserted), and the door's MIN_START_MS floor is unchanged.
* **The `rpId` is the pool's real relying party.** Passkeys exist only when `staff && !noDomain` (`deploy/cdk/lib/service.ts:234`).
  There the pool's `passkeyRelyingPartyId` is `domain` (238), and the task gets `PLATFORM_ADDRESS_SUFFIX: domain` (295,
  enforced by `service-checks.ts:395-396`). In the no-domain and edge modes the suffix is an AWS host name (409, 420), but
  those modes have no Passkey client (273), so the port is not ready, the doors answer 503 and no decoy is ever served. If
  the suffix is unset, there is no `rpId`, never the `expatready.com` default (`platform-staff-read.ts:40`; tested at
  `check_qa1060…:78`).
* **The wiring is tested.** The "server wiring" case goes through the exported `passkeysFrom` with real settings.
* **The interface change is complete.** `PasskeyPort.decoyOptions()` is now required. Only `CognitoPasskeys` and
  `LocalPasskeys` implement the port; `refresh.ts:86` only uses it. Both test stand-ins that reach the decoy path were updated
  (page browser :200; :213 and :225 spread that `port`).
* **LocalPasskeys behaviour is unchanged.** On main it already had `rpId` and CEREMONY_MS; `decoyOptions()` gives the same
  object as before.
* **The settings loader:** `addressSuffixGiven` is optional in the type and always set by the loader. A config built by hand
  without it means "not set", which is the safe side (no `rpId`).
* **Judgement rule 12 (every file in the diff belongs to the row):** yes. The row's touch list is the door, the Cognito port's
  config and one test. `passkey.ts` (the port's new method), `platform-staff-read.ts` (where the config is wired),
  `settings.ts` (the one place settings are read, as pf24w requires) and the browser suite's stand-in follow directly from it.
  **Rule 80** (no new account, key or purchase): no new account or key. The 180000 timeout is honestly marked "NOT verified
  against the live pool" (`cognito-passkey.ts:57-60`).

## Findings

**N1. Nit. The local stand-in's answer is written out twice. Bug class: copy that can drift.**
`passkey.ts:128` (`decoyOptions`) repeats the literal from `start` at `passkey.ts:122-125`, held together only by a comment
(:117). If someone later adds a key to `start`, local decoys would differ again, and the QA-1060 LocalPasskeys case would
catch it only on that adapter. Fix (optional): build `start`'s options as
`{ ...this.decoyOptions(), challenge, allowCredentials: mine.map(…) }`, which keeps the key order.

## Questions (left-out work, P-582)
1. Already asked in round 1, still open: the live pool's request options (key set and order, `timeout` 180000) come from
   the recorded fake. The founder's QA-1059 device step should also record whether a live `allowCredentials` entry carries
   `transports` (or a key such as `hints` or `extensions`). The decoy builds entries as `{type, id}` only, on both paths, so
   any extra field would show in the shape before and after a real start. That part is pre-existing design and not this PR's
   doing.
2. The row says "breaker: permissions path". I see no break-pass record for this head; the Lead should confirm whether one
   is still due.

## Journey score (the reviewer's, the one score for this check)
**9 / 10. Pass.** Report: `screens/QA-1060/journey-test-fresh-reviewer-2026-12-10.md`. There is no UI, so the journeys ran
at the door, in process, against the Cognito fake, the local stand-in and the server's wiring.

## What I could not check
* The live Cognito pool (no AWS here).
* A full `tsc` (it runs out of memory here).
* pf24w and the browser suite (see above): their CI parts were still queued at review time. If either goes red, the Approve
  does not stand for this merge.

Reviewer: Approve fea64d1d8cb9a5c0424147b8f6797c05d86a2a80
**Verdict: Approve**

Fresh reviewer: Approve fea64d1d8cb9a5c0424147b8f6797c05d86a2a80
