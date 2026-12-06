# Review r2: PR #5446, PF-120 part 3a ("Send me a test" for ExpatReady's own templates)

Head reviewed: b99ac9f5866a06eeeb0e305f3a4c029441a33fbd · round 2, diff only: `git diff 278f4880ce..HEAD` (`test-send.ts`
+20/-3, `tests/check_pf120_templates.ts` +18/-2, round-1 records, PR body). API-only (no screen). 06 Dec 2026, 21:53 IST.
Concept BR-8 (`screens/pf-120-templates/`); Lead 39's ruling: a Content publisher may test an ExpatReady-owned email,
to their own sign-in address only (as built: the address is the staff record's, never the request's).

**0 Important, 2 Nit, 0 Pre-existing**

## Round-1 findings
| Round 1 | Status at b99ac9f | Evidence |
|---|---|---|
| I1 published-version path untested | **Fixed** | T8 (`check_pf120_templates.ts:355-369`) publishes, then tests with no draft: `sent === 1` and subject `[Test] Published Sample lead_first_name`. The `wording()` fallback (`test-send.ts:116-119`) is now reached by a passing case. |
| I2 run-suites and mutation evidence missing | **Resolved** (reason accepted) | The body no longer claims a run-suites result (`pr-body.md:25`: "not finished … no result is claimed"), and the mutation line is in (`:29`). The same selection runs in the required `ci` check before merge, so the Done-when line is proved by the merge gate, not by a claim. The builder must not label before `ci` is green on this head. |
| n1 403 without its REFUSED line | **Fixed** | `check_pf120_templates.ts:345` adds `lines("REFUSED", TS, SUPPORT) === 1`. |
| n2 / breaker M1 French sent where Publish refuses | **Fixed** | `test-send.ts:80` `english = language === "en" \|\| hasEnglish(...)`; `hasEnglish` (`:107-110`) is the same query as `service.ts:66-69` `current(...).version > 0` used by Publish at `service.ts:156` (platform, `firmId: null`, same channel, English). Fail case `frNoEn` → 422 NO_ENGLISH_BODY. Mutation below proves the case. |
| breaker m1 subject cut mid-character | **Fixed** | `test-send.ts:88` cuts by code point; probe: no lone surrogate in any of 14 subject shapes (emoji, ZWJ, CJK, combining, RTL). |
| breaker m2 filled subject over 200 cut silently | **Fixed for ordinary text**; see Nit 1 | `test-send.ts:86` → 422 on `subject` ("With Sample details the subject is N characters; at most 200."); case `long8`. |

## Nit (new code only)
1. **`test-send.ts:86,88`: counts code points where the real send counts UTF-16 units** (bug class: test differs from
   the real path, m2's class surviving for astral characters). `messages.ts:126` refuses `words.subject.length > 200`
   (units) and the mail port says `max(200)` (`ports/mail.ts:27`, a `.length` limit). The test counts `[...filled].length`.
   So a subject of 90 emoji plus `{{lead_first_name}}` (199 units, saved and published) fills to 202 units / 112 code
   points: the test sends it, the real send refuses it. The sent test subject can also exceed 200 units: probe
   `emoji100` → 200 OK, subject 207 units / 107 code points; `emoji97` → 201 units. Fix: compare `filled.length` (units)
   with 200, as `messages.ts:126` does; then cut `[TEST_MARK…]` by code points while the joined `.length` stays ≤ 200.
   Narrow input (emoji-heavy subjects only), hence Nit.
2. **`check_pf120_templates.ts:356-368`: only one published version exists**, so an `orderBy: "asc"` slip at
   `test-send.ts:117` still passes (`sent === 1` either way). Fix: publish a second version and assert `sent === 2` and
   its subject (round 1 called this optional; test gap only).

## Whole-PR glance (`origin/main...HEAD`)
Nothing round 1 missed is made worse by the new code. The added `hasEnglish` read runs inside the same transaction and
bypass use (`TEMPLATE_TEST_USE`), filters `firmId: null` and `owner: "PLATFORM"`, and adds no audit line; the new 422
goes through `fieldsProblem` and so writes exactly one REFUSED line (probe totals: REFUSED codes INVALID / NO_ENGLISH_BODY
/ NOT_FOUND / NOTHING_TO_SEND / MISSING_PERMISSION / UNKNOWN_FIELD only; no 500; audit targets with an address or the
wording: 0; firm outbox rows +0; every row PLATFORM_ACCOUNT, no firm, TRANSACTIONAL).

## What I ran (Postgres 127.0.0.1, each run its own database `xr_studio_pf120_<pid>`)
* `node --import tsx studio/tests/check_pf120_templates.ts` on clean b99ac9f: **37 passed, 0 failed**.
* Mutation by hand: `test-send.ts:80` → `const english = true;` → the T8 "pass/fail: with no draft … French with no
  published English is refused 422 NO_ENGLISH_BODY …" case **FAILs**; restored with `git checkout -- test-send.ts`,
  `git diff -- studio/api` empty.
* Subject probe: during my runs another process (the round-2 breaker, by its `BREAK R2 (temporary)` block) had an
  uncommitted 92-line probe in `tests/check_pf120_templates.ts` in this same checkout. I did not edit or restore that
  file (not mine); I read its `BRK subj` lines for Nit 1. With that probe present the "who may (keys)" case fails
  (state the probe leaves behind; it passes on the clean head above). `git status` at hand-over: only that file, theirs.
* Not run: `run-suites.sh --changed` (resolved under I2), `check_pf19r_every_sender` and `check_bypass_uses` (the diff
  adds no sender and no bypass use; builder 23/0 and 52/0, round 1 52/0).

## Journey test (reviewer role, API-only, adapted; one score for this check)
Journeys (Content publisher unless named): (1) save draft → test → own inbox, `[Test]`, Sample values; (2) publish →
test with no draft → published version; (3) French before English → refused as Publish; (4) unknown field → 422 in
Publish's words; (5) nothing saved → 409; (6) typed address → 422, nothing sent; (7) Support → 403 + one REFUSED;
(8) unknown key → 404 before the body; (9) WhatsApp → labelled email. Data checked underneath in each (outbox, audit).
No browser walk: there is no screen (3b builds it).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 2, 9 pass (T8) |
| Next step obvious | 1 | 409 "Save a draft first"; NO_ENGLISH_BODY "publish the English version first" |
| Plain words | 1 | every refusal ends "Nothing was sent." |
| Feedback and state | 1 | answer gives `sentTo`, `sent` (draft or version), `subject`, `QUEUED` |
| Correct data | ½ | right row, layout, audit; Nit 1 (astral subjects judged differently from the real send) |
| Error recovery | 1 | each refusal one REFUSED line, rollback on a throw (round 1), no 500 in probes |
| Accessibility and sizes | N/A | no screen |
| Speed | 1 | single transaction, no per-row requests |
| Visual quality | N/A | no screen |
| Trust and sources | 1 | Sample values labelled; "[Test]" mark; own address only |

**Journey score: 7.5 of 8 applicable (scaled 9.4/10), no 0: pass.** Not tested: the 3b screen, a real mail adapter.

Reviewer: Approve b99ac9f5866a06eeeb0e305f3a4c029441a33fbd

## Round 3 (delta): b99ac9f..3633d971aa8c1fa30c93182b6c6e3d3c52d42e80, `*.ts` only
A push after Approve: diff-only review of that push (P-293), nothing outside it raised.
**0 Important, 0 Nit, 0 Pre-existing.**
* Nit 1 fixed: `test-send.ts:88` compares `filled.length` (UTF-16 units) with 200, as `messages.ts:126` and
  `ports/mail.ts:27` count; `:91-92` builds the subject grapheme by grapheme (`Intl.Segmenter`) and stops before 200
  units, so no half character, no split accent or ZWJ family, never over 200. Checked by hand: 89 emoji + " " +
  "Sample lead_first_name" = 178+1+22 = 201 → 422; "[Test] " (7) + a×192 = 199, the next grapheme "e"+U+0301 is 2
  units → cut there, `[Test] a×192` as the case asserts.
* Nit 2 fixed: T8 publishes version 2 (`expectedVersion: 1`) and asserts `sent === 2` and its subject.
* Test-only `Body` type gains `sentTo`/`sent`/`subject`: no runtime effect.
* Ran: `check_pf120_templates` on 3633d97: **38 passed, 0 failed**. Mutation: `filled.length` → `[...filled].length` at
  `test-send.ts:88` → the new T8 case FAILs (37 passed, 1 failed); restored with `git checkout --`, `git status` clean.
  Not run by me: `typecheck.mjs`, `check_pf19r_every_sender` (builder: no new type errors, 23/0).
* I2 condition stands: label only when `ci` is green on this head.

Reviewer: Approve 3633d971aa8c1fa30c93182b6c6e3d3c52d42e80
