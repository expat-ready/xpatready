# PF-115 part 2 review, round 1: our console's Security settings (R1.115, the platform settings registry's screen)

Reviewer: independent, fresh context (did not build or challenge it). Head reviewed: `fc7f67129fa5f77f056b4aba94a13823ecec3518` on `claude/screens-pf115-security` (diff `origin/main...fc7f67129f`). Against: `concept-part2.md` (§8 overrides §2-§7), `challenge.md`, the PF-115 row, root `REVIEW.md`, the screen-review and journey-test skills. Risky PR (REVIEW.md §5): it touches sign-in (the console's step-up in `session.ts`).

**2 Important, 2 Nit, 1 Pre-existing**

## What I ran (my own copy `pf115rv` on :4481, never :4400; stopped after)
* `check_pf115_registry_browser.ts 4481 xr_studio_pf115rv`: **26/26**, the builder's result reproduced.
* My own walk (Playwright, scratch script, not committed): the stale case and saving again; widths 400 / 512 (1024 at 200 %) / 1024; focus after Revert; a double click on Save; a **real** step-up (a token left 5:05 untouched, no stub) on Save, and on Revert with its dialog open. The real step-up works on both: "Confirm it's you" opens, no sign-in card, the kept change saves after "Sign in again" (versions 15 and 16 on my copy). A double click on Save wrote one version and showed no error. No sideways scroll at any width.
* `graph.mjs`: G1 0, G2 0, G4 0, G5 0.

## Findings

**I-1 Important: after "Changed by someone else", one more click on Save silently removes the other Owner's change** (bug class: lost update, the stale-version check bypassed). Root cause: `security-page.tsx:48` sends `expectedVersion: s.version`. After the 409 the page re-reads (`:58`), so `s.version` becomes their new version, but the pending list (`:26`, `:28`) is still built from the old value. The next Save passes the check and writes the old list plus the typed domain. Their new domain has no "Removed" mark: `:76` marks only added domains. The words promise more than the page does (`security-settings-contract.ts:51`, "Their version is shown now"). Proved on my copy: another Owner saved `other.expatready.ca` as version 11. The page showed the stale words. Save again then wrote version 12 = `[expatready.com, umx…, vmx…, stale.expatready.ca]`, and `other.expatready.ca` was gone with no warning. Concept SR-3 (not overridden by §8 m3, which only adds the re-read) asks for "their list beside the one typed, and 'Load their version'". Neither exists: 0 buttons named "their version". The S3 stale check (`check_pf115_registry_browser.ts:146-147`) stops at the error words, so it cannot catch this. Fix: on `STALE_VERSION`, show their list beside the typed one and add "Load their version" (pending = their list plus the typed additions, or just theirs). Until the person picks one, keep sending the version the pending list was built on, so a blind Save is refused again. Add a fail check: stale, then Save again → still 409 or their domain kept.

**I-2 Important: versions show the time in UTC only, without the reader's own time beside it** (bug class: concept rule not met). Concept SR-4 says "when (UTC, your time beside it)", and the challenge's "What is sound" relies on it. `security-versions.tsx:64` uses `momentWords` (`contract.ts:66`), which gives UTC only. On my copy with the browser set to Asia/Kolkata it showed "5 Dec, 02:17 UTC" and no local time. The test runs with `timezoneId: "UTC"` (`check_pf115_registry_browser.ts:71`), so it cannot see the gap. Fix: show the local time beside the UTC time, as PF-114 does or with a small helper in `security-settings-contract.ts`. Add one check in a non-UTC context.

**N-1 Nit: after a revert, focus goes to the status line, not to the new version's heading** (bug class: focus target). SR-5 says "Focus returns to the new version's heading". §8 m5 moved focus to the status line for Save only. My walk found `activeElement` = `[data-done]` after Revert (`security-versions.tsx:72` → `said`, `security-page.tsx:127`). It is announced and usable, so this does not block. Fix: focus `[data-version="<n>"]`'s heading (make it `tabIndex={-1}`) after a revert, or record in the concept that focus goes to the status line for both.

**N-2 Nit: the auto-logout reads "1 h idle · 12 h · Enforced"; the concept's words are "60 min idle · 12 h · Enforced"** (bug class: copy drift). `spanWords` (`security-settings-contract.ts:87-90`) turns 60 into "1 h", and the test asserts "1 h idle" (`check_pf115_registry_browser.ts:192`). Fix: show whole minutes under 120 as minutes, or record the wording change in the concept for PF-116 part 2 to reuse.

**P-1 Pre-existing: `graph.mjs` marks `PUT` and `POST …/platform-settings/:key/revert` as untested and unused by the web** (`qa/graph.json` routes: `testedBy: []`, `webUse: false`), though both this check and part 1's call them. The tool does not read template-string paths (`/platform-settings/${DOMAINS_KEY}`) or the tests' local `api()` helper. This is a tooling gap (one of G3's 351), not this PR's. It is logged for a later row.

## Concept fit (SR-1 to SR-7, §8)
SR-1 met (trims outer spaces only, the server's words, at most 50) · SR-2 met · SR-3 **not met: stale (I-1)**, the rest met (422 mapped to the field, SAME_VALUE, 5xx Retry, 403, step-up keeps the form) · SR-4 **not met: local time (I-2)** · SR-5 met except focus (N-1) · SR-6 met (no disabled controls, no inputs) · SR-7 met, with separate words for the Owner and for read-only staff · §8 M1: the step-up keeps the session, the email is read-only, a different staff id is refused (`session.ts:104-109`). §8 M2: Revert shows only where the value differs, and each refusal has its words. §8 M3: every listed pass and fail exists. Menu, h1 and copy match §5. No scaffolding (P-33): every step runs on the product's own page.

## Code (beyond the findings)
Server authorisation is part 1's and unchanged; Support's direct PUT and revert return 403 (S6). `session.ts:84` keeps the session only on `STEP_UP_REQUIRED`; every other 401 still ends it. `systemStepUp` checks `/system/me` for the same `staffId` before swapping the token, and it seeds `["sys","me",token]` so the frame does not flash. The settings query keeps its earlier data, so the form stays mounted (my real step-up proved it). No per-row requests. Removing the `session.ts` change makes the SU fail check fail (it asserts no sign-in card). The stubbed 401 in SU is acceptable: my real 5:05 walk proves the same path end to end.

## D1-D20 (one line each)
D1 Requirement fit 1/2: SR-3 and SR-4 gaps · D2 Data integrity: **not met** (I-1, lost update) · D3 Reuse: one `Versions` and one step-up hook for PF-116 · D4 Rule integrity: N/A · D5 Stability: the form survives 5xx, step-up and double click; stale does not (I-1) · D6 Governance: who, when (UTC), reason and "Reverted to" on every version · D7 AI trust: N/A, no AI · D8 Orientation: breadcrumb, menu highlight, h1 · D9 Flow: add → reason → Save, one action each · D10 Language: plain, the server's words · D11 Feedback: New, "Not saved yet", "Saved as version N", errors on the field · D12 Visual: team components, one column · D13 Access: axe 0 at 1440 and 1024, keyboard path, no sideways scroll at 400 and 512 · D14 Team look: console frame · D15 Speed: one GET; the page opens in well under 1 s locally · D16 Testability: 26 checks, a pass and a fail for each rule; the stale check is too shallow (I-1) · D17, D20: simulated only · D18 Provenance: each value shows its version, who, when and reason · D19: N/A (a console page).

## BIC-01 to BIC-20 (`EXPERIENCE.md` §6)
N/A: §6 scores case screens, and this is our staff console's settings page. The parts that apply are under D8-D13.

## Journey test (reviewer role; the one journey score for this check)
Journeys: (1) the Owner adds a domain and saves; (2) the Owner reverts to version 1; (3) the auto-logout revert; (4) bad input (upper case, duplicate, no reason); (5) Support read-only and a direct PUT; (6) a 5xx and Retry; (7) a stale tab, then Save again; (8) an old sign-in (real 5:05) on Save and on Revert; (9) a double click; (10) 400 px and 200 % zoom.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1-3, 8 completed |
| Next step obvious | 1 | one Save; Revert only where it changes something |
| Plain words | 1 | §5 copy; refusals in words |
| Feedback and state | 1 | New, Not saved yet, Saved as version N |
| Correct data | ½ | I-1: journey 7 lost another Owner's domain |
| Error recovery | ½ | 5xx, step-up and 422 recover; stale invites an overwrite (I-1) |
| Accessibility and sizes | 1 | axe 0; keyboard; 400 / 512 / 1024 with no sideways scroll |
| Speed | 1 | single GET; saves well under 1 s locally |
| Visual quality | 1 | screenshots at 1440 and 1024 are clean |
| Trust and sources | ½ | who, reason, version shown; times in UTC only (I-2) |
**Score 8.5/10, pass (8 or more, no 0)**, with I-1 open as a data bug. Biggest gain: fix I-1, then I-2.

## Could not check
A real screen reader; an intended user's unaided walk (D17 and D20 stay with the founder); `VERSION_NOT_FOUND` and `VERSION_NOT_VALID` in a browser (the contract maps them; no check makes the server return them); 375 px (I checked 400 px). The skill's separate journey-test report file was not written, because the brief allowed only this file; the score is above.

**Verdict: Block** (REVIEW.md: Changes; open Important on a risky PR). To fix: I-1, I-2.

Reviewer: Changes fc7f67129fa5f77f056b4aba94a13823ecec3518

## Round 2 (fee64aa88)

Head `fee64aa88294f460e1e377be5a0600b910d1fe42`. Diff only (P-277, REVIEW.md §6): `git diff fc7f67129f..fee64aa88`. Nothing outside it is raised. Risky PR (sign-in): each round-1 Important needs a fix and a fail test.

**0 Important, 1 Nit, 0 Pre-existing**

### What I ran (my own copy `pf115rv` on :4481, never :4400; stopped after)
* `check_pf115_security_contract.ts`: **21/21**. `check_pf115_registry_browser.ts 4481 xr_studio_pf115rv`: **32/32**. Both reproduce the builder's results.
* My own walk (scratch Playwright, not committed; browser set to America/Toronto, 1024 px then 400 px). (1) Stale: the panel "Their version 12" lists their domain with "not in your list…". A second Save is refused (no version written, their domain kept). "Load their version" puts focus on the domain field and keeps the reason. Typing my domain again and saving writes version 13 with **both** domains. (2) Add, then remove (so `based` is set while the list equals the current one); another Owner saves; I add a domain and Save: refused, the panel shows, their domain is kept. (3) The local time shows "(your time 4 Dec, 21:36 GMT-5)" beside "5 Dec, 02:36 UTC". (4) A keyboard revert at 400 px leaves focus on "Version 15" (`data-version-heading`), with no sideways scroll. The only console lines are the browser's own "409 (Conflict)" resource logs, no page errors.

### Round-1 Importants
* **I-1 (lost update after a stale save) and the breaker's M1: fixed, root cause.** `security-page.tsx:30-33,53` keeps `based`, the version the pending list was built on, and sends it as `expectedVersion` until a save succeeds (`:54`), "Load their version" runs (`:33`) or a revert runs (`:224`, which calls `loadTheirs`). A blind Save after the 409 is refused again, and so is any save of a list built on an older read (my walk 2). SR-3 is now met: their list sits beside the typed one with what would be removed marked (`:98-103`), plus "Load their version". Fail test: `check_pf115_registry_browser.ts:148-156`. It asserts the second Save shows the stale words, writes no version (`again.version === v0 + 3`) and keeps their domain. With the old `expectedVersion: s.version` the second PUT would succeed and write `v0 + 4` without D4, so the check fails without the fix. I did not run that mutation myself; the builder reports it.
* **I-2 (UTC only): fixed.** `security-settings-contract.ts:99-101` `localWords`, shown at `security-versions.tsx:66`, gives the UTC time with "(your time …)" beside it, and nothing extra for a reader on UTC. Pass and fail tests at `check_pf115_registry_browser.ts:265-270` (Asia/Kolkata, then UTC). These would fail without it.
* Round-1 Nits are also closed: N-1 (focus on the new version's heading, `security-page.tsx:139-146`, check `:185`) and N-2 ("60 min idle", `contract.ts:109`, checks `:204` and contract `:101`). The breaker's m1, m2, m4, m5, n1 (trim only) and n2 are addressed in the diff.

### New in the diff: no new Important
The step-up `returnFocus` (`confirm-its-you.tsx:20,24,41`) only sets focus, and the session handling is unchanged. The `said` polling (5 s, then the status line) cannot loop. Removing by position fixes the duplicate key in the form.

**R2-N1 Nit: the stale panel's words promise an outcome Save no longer allows** (bug class: copy drift). `security-settings-contract.ts:57` says "not in your list: saving yours would remove it", but after the fix Save is refused until "Load their version". The C.stale words ("what you typed is kept") still fit. Fix: "not in your list" alone, or "would be removed by your list". The panel's `<li key={d}>` (`security-page.tsx:100`) can repeat a key for a stored duplicate (the m4 case). It is cosmetic and is noted here, not raised separately.

### Journey test, round 2 (reviewer role)
Journeys 1-10 of round 1 again, with journey 7 extended (stale, Save again, Load their version, redo) and a reader outside UTC. Correct data 1 (journey 7 keeps both domains) · Error recovery 1 (one clear way out of stale) · Trust and sources 1 (UTC plus local time). The other criteria are unchanged at 1. **Score 10/10, pass.** The skill's separate report file was not written: the brief allows only this file.

### Could not check
A real screen reader; an intended user's unaided walk (D17 and D20 stay with the founder); the three mutations (taken from the builder, and confirmed by reading the assertions).

**Verdict: Approve.** No open Important; both round-1 Importants are fixed, each with a fail test (REVIEW.md §5 satisfied).

Reviewer: Approve fee64aa88294f460e1e377be5a0600b910d1fe42
