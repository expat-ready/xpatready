# QA-1060 break report: passkey sign-in decoy shape (R1.5 passkey sign-in, BR-5 "same answer for every email")

Breaker pass on PR #6213, branch `claude/runtime-qa1060-decoy-shape`, head `fea64d1d8cb9a5c0424147b8f6797c05d86a2a80`
(diff `origin/main...fea64d1d8c`). Permissions path. Run in process only, against the recorded Cognito fake
(`tests/fixtures/pf4bp-passkey/fake-cognito-passkey.ts`) and `LocalPasskeys`. No database, no network, no full `tsc`, US$0.
Paths below are under `prototype/studio/`. Scratch probe: `/tmp/claude-0/s/072603676535/scratchpad/probe.mts` (not committed).

## What I ran
* `tests/check_qa1060_passkey_decoy_shape.ts`: 11 passed, 0 failed. `check_pf4bp_passkey_manage.ts`: 42/0. `check_pf4bp_passkey_port.ts`: 51/0.
* The probe opens a fresh door (a new server task) for each case and compares the full options skeleton: every key, the
  key order, nested `allowCredentials` entry keys, the challenge length, the sealed attempt length and the time taken.

## Attempts
| # | What I did | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Fresh task, Cognito: unknown email vs a staff member with a passkey and MFA on | same skeleton | both `{challenge(43), rpId, timeout 180000, userVerification, allowCredentials[{type,id}]}`, attempt 3247 chars, 250 ms. JSON with the challenge and ids removed is identical | Held |
| 2 | Fresh task: known person with no passkey; known person with MFA off; in Cognito but not staff here | decoy, same skeleton | all three are decoys with the real skeleton | Held |
| 3 | Unknown email before a real start vs after one, same task; the same email asked again | no change | the JSON is identical, and the same credential ids come back | Held |
| 4 | Cognito slowed to 400 ms per call: unknown, real, unknown | same time | 402 / 402 / 402 ms (the door asks Cognito for every email, `cognito-passkey.ts` start) | Held |
| 5 | Email case (`A@x` vs `a@x`) | one set of decoy ids | `emailOf` lower-cases before the HMAC (`identity/service.ts:75`) | Held |
| 6 | 429 limit | same for both | counted per address before the lookup (`passkey-door.ts` start), so known and unknown emails use the same budget | Held |
| 7 | Fake errors (Cognito refusal, provider 5xx) | no difference | Cognito is called before the person check. A refusal (`Said`) becomes a decoy, and a 5xx is the same for every email | Held |
| 8 | LocalPasskeys on a fresh task | same skeleton | `rpId localhost`, `timeout 300000` in both; `decoyOptions` matches `start` field for field (`passkey.ts:123,128`) | Held |
| 9 | Config: `PLATFORM_ADDRESS_SUFFIX` unset, `""`, capitals, trailing dot, leading space | no guessed rpId | unset and `""` give `addressSuffixGiven:false`, so no rpId. Capitals and a trailing dot are refused at start. A leading space is trimmed to the right value | Held |
| 10 | Deploy modes (`deploy/cdk/lib/service.ts:234,238,295,409,420`) | rpId = the pool's relying party | Domain stack: suffix = `domain` = `passkeyRelyingPartyId`, both checked against `domain` (`service.test.ts:42,427`). No-domain and edge stacks set the suffix to the load balancer or CloudFront name, but they have no Passkey client, so every email gets 503 `PASSKEYS_NOT_SET_UP` | Held |
| 11 | Other `PasskeyPort` implementations missing `decoyOptions` (a fresh-task 500 only for unknown emails) | none | only `LocalPasskeys` and `CognitoPasskeys` exist; the one test stub was updated | Held |

## Findings in this PR
**m1. Minor. Cognito's timeout and field order come from our fake, not from a real start.** `COGNITO_REQUEST_TIMEOUT_MS = 180_000`
and the order in `decoyOptions` (`cognito-passkey.ts:60,160`) copy `fake-cognito-passkey.ts:112`. If the live pool answers
with a different timeout, a different order or an extra key, an unknown email can still be told apart on a fresh task until
the first real start, which is the QA-1060 class of leak. This is no worse than before, it is stated in the code, and the row's
acceptance is "against the Cognito fake". It belongs on the staging proof list that qa's c3 report already has: one real
start's keys, order and timeout.

**m2. Minor. Cognito running without `PLATFORM_ADDRESS_SUFFIX` still leaks on a fresh task.** The probe's "no RP" case gives a
decoy without `rpId`, while the real start has one. The PR's test treats this as intended (`check_qa1060…:82`). No CDK deploy
reaches it (attempt 10): only a hand-configured Cognito run outside a domain stack. Starting Cognito with a passkey
client and no suffix gives no warning.

**m3. Minor. The rpId is inferred, not read.** `platform-staff-read.ts:40` takes the firm-address suffix as the relying party.
If an operator sets the two to different values by hand, the decoy names a wrong rpId (probe: `expatready.com` against the
pool's `staging.lab.expatready.com`). In CDK they match by construction and both are tested, so a wrong rpId can only come
from a hand-made config.

## Found before this PR (not caused by it)
**p1. Minor. A real person with 4 or more passkeys stands out.** Decoys always list 1 to 3 credentials (`passkey-door.ts:130`).
A real start lists every passkey (probe: 5), so an answer with more than 3 entries shows a real staff member.

**p2. Minor, unverified (possibly Major). Decoy credential entries are always `{type, id}`** (`passkey-door.ts:138`), even after a
real start. The pool stores `AuthenticatorTransports` (`fake-cognito-passkey.ts:133`). If live Cognito puts `transports` (or
other keys) into `allowCredentials` entries, decoys differ on every task. Add this to the same staging check as m1.

**p3. Minor. Decoy id lengths come from a fixed set** (`DECOY_ID_BYTES = [16, 20, 32, 64]`, `passkey-door.ts:98`). A real
authenticator with a length outside that set shows a real staff member. Sample numbers; the code says so.

## What held
The fresh-task leak named in QA-1060 is closed on both adapters (keys, order, rpId and timeout match the real start). Also
unchanged and correct: the same time, the same attempt length and fresh 43-character challenges, stable per-email ids after a
real start, known people with no passkey or MFA off, the 429 budget, provider errors, email case, and suffix validation.
Every deploy mode gives either the right rpId or passkeys switched off (503 for every email).

Breaker: Approve fea64d1d8cb9a5c0424147b8f6797c05d86a2a80
