# FO-6cs: review round 1 (the client's signing page /sign/:token)

Reviewer: a fresh context that did not build the screen. Commit **24484aa60dfb1bee96b4a96b0080c3db54d4da31** (PR #4369), full review (REVIEW.md §6 round 1).
Read: `task-spec.py FO-6cs`, `concept.md`, `challenge.md`, `git diff origin/main...24484aa60`, the door (`door.controller.ts`, `door.ts`, `fake-page.ts`), `components/workspace.tsx`.
Ran my own copy `rev_fo6cs` on :4571 (local identity, stopped afterwards): the builder's check **71/71 twice** (no flaky result), j_61 (W2-W3 pass), j_55 (W3 fails: the known inbox race, out of scope), and my own Playwright walk (scratchpad).
Journey score (reviewer role): **8.5/10, pass**, in `journey-test-reviewer-2026-11-30.md`. Risky PR (§5)? No: no money, schema, migration or CI change. It is a public token page, so the findings below are security-relevant.

## Summary
**3 Important, 3 Nit, 1 Pre-existing**

### Important
1. **The token is still stored in the workspace's sessionStorage (challenge M2 claimed fixed, but it is not, and no test covers it).** Bug class: *secret in storage / test proves nothing*. `web/src/components/workspace.tsx:50` only adds `sign` to `PUBLIC`, and `PUBLIC` is read only for in-app links (`:210`). On a page load, `load()` (`:104`) moves the kept active tab to the current address. The storage effect (`:130`) then filters out staff paths only. Walk: open Studio `/`, then `/sign/<token>` in the same tab. `xr.workspace.v1:local` then holds `{"path":"/sign/<firm>.<43-char token>","title":"<the token>"}`. The breaker found the same (break-report m1). **Fix:** in `:130`, drop `PUBLIC` paths from `kept` (or never move a tab to a `PUBLIC` address in `load()`). Add the test the challenge named: a context with a Studio tab opens the link, so there is no tab strip and no `/sign/` in any `xr.workspace.v1:*` value. This is a root-cause fix. It also covers `/link#<token>` (pre-existing: `here()` keeps the hash).
2. **The polling limit (challenge M3) has no test.** Bug class: *untested rule*. `public-sign/sign-page.tsx:221-239` polls every 10 s, only while visible and only at the frame step, and backs off on 429. I read the code as correct, and a second tab learned of a decline in 7.8 s. But nothing in `tests/check_fo6cs_signing_page_browser.ts` counts door calls. A return to 5 s, or polling while hidden, would pass every check and could lock the client out of Decline (30 calls per minute per link and address, `door.controller.ts:18`). **Fix:** count `GET /api/public/sign/<t>` over about 25 s at the frame step while visible (at most 3), then again with `visibilityState` forced to `hidden` by an init script (0).
3. **A lost connection on Code, Consent or Decline replaces the whole page and throws away what the client typed.** Bug class: *lost input on error*. `sign-page.tsx:29` maps `status 0` to the page-level error. `fail()` (`:105`) then swaps the view, and the field branches skip status 0 on purpose (`:152, :160, :203, :267`, `p.status && …`). Walk: with the decline route aborted, Decline agreement shows "This page could not be loaded. Please try again.", with 0 controls. The reason is gone, and the link is still live. The breaker found the same (break-report M1). This breaks EXPERIENCE item 10 [M] "errors … on the field" and D5. **Fix:** keep the page-level error for the first load only (`resolve`, `resume`). In the steps and the decline panel, show `NO_ANSWER` on the field and keep the input, with a test (route abort, then the reason is still in the textarea and the sentence is on the field).

### Nit
1. `sign-page.tsx:128/197`: the frame's 10-minute fake link is never renewed. `Session.expiresAt` is parsed and never used (challenge m2), so after 10 minutes Sign inside the frame shows "This link does not work.". **Fix:** fetch `/session` again when `expiresAt` passes, or when the frame is shown again after that time. Class: *expiry not handled*.
2. `sign-page.tsx:279`: the counter is `aria-live="polite"`, so a screen reader reads it on every keystroke (challenge m4: announce it only when it passes the limit). **Fix:** move the live region to the over-limit message. Class: *noisy live region*.
3. `sign-page.tsx:123`: opening Decline unmounts the current step. A typed code is lost and the frame reloads on Keep. The concept §4 puts the panel *below* the steps. **Fix:** keep the step mounted (hide it, or leave it in place). Class: *state lost on toggle*.

### Pre-existing
1. `product/tools/graph.mjs` (G3) lists the six door routes as "no test reaches, no page uses it". It does not see URLs built by `contract.ts:41`'s template, and `check_fo6_door.ts` and this check do reach them. Class: *tool false negative*. Log it for the tool's row.

## D1-D20 (one line each)
D1 Requirement fit: Met. BR-1 to BR-8 each have a pass and a fail; Done-when lines met except j_55 W3 (known race). · D2 Data integrity: Met. A double-clicked Decline made one decline; an Arabic, Japanese and emoji reason was kept word for word. · D3, D4, D6, D7: N/A (no forms, rules, content or AI). · D5 Stability and recovery: Partly. Reload resumes at the frame, but a network loss drops input (Important 3). · D8 Orientation: Met. The firm is in the header, plus the steps list with `aria-current`. · D9 Flow: Met. One action per step; Decline is visible. · D10 Language: Met. The door's own sentences; page words as in concept §5. · D11 Feedback and state: Partly. Busy buttons, role=status, focus moves to each step heading; the network case fails (Important 3). · D12 Visual quality: Met (team controls and tokens; the `accent-[var(--color-primary…)]` pattern is used in 16 other places). · D13 Accessibility and responsive: Met. axe clean at 375/400/1024/1440 and at 200 % zoom (720 and 512 css px), no sideways scroll, keyboard path for code, consent, frame and decline (Nit 2). · D14 Team look: Met (own small frame, as concept §4). · D15 Speed: not timed against §9 budgets (the check records no LCP or CLS); walks felt instant. · D16 Testability: Partly (Important 1 and 2). · D17, D20: simulated only. · D18 Provenance: Met (firm and version from the door; no AI). · D19 Capability closure: Met. j_61 W2-W3 pass on my copy; Decline makes the retainer Declined.

## Scorecard (BIC-01 to BIC-20)
N/A: a public client page, not a case-side screen (EXPERIENCE §6 scope; concept §4c).

## Concept and scope
Every concept §3 rule and §4 state is present. "Not built" items are not raised. P-33 (capability or scaffolding): the frame's content is the fake's stand-in, which the concept declares, and Sign and Decline go through the product's own page.

## Questions (left out, P-582)
* j_55 W3's inbox race and W4 acting on the retainer W3 declined: known, raised to the tech lead on the PR (not re-reported).
* `/Sign/<token>` in another case matches the route but not `main.ts:262`'s `startsWith("/sign/")`, so it gets no header (break-report m2). The emailed links are lower case: the tech lead's call whether that needs a row.

## Could not check
A real screen reader; an intended client's unaided walk (D17, D20 stay with the founder); the vendor frame (FO-6v held); a page at an origin other than `STUDIO_PUBLIC_URL` (challenge m2, stated in the check's header).

**Verdict: Block.** It does not ship until the 3 Important findings are fixed. In REVIEW.md §4 terms this is Changes: the approach is sound and each fix is clear. Fix list: Important 1 (workspace storage and its test), Important 2 (polling count test), Important 3 (network error on the field, input kept).

Reviewer: Changes 24484aa60dfb1bee96b4a96b0080c3db54d4da31

---

# Round 2 (diff only, P-277: `git diff 24484aa60..34ea8eeab`)

Commit **34ea8eeab774718a20fd5d02590e6db8451fa82b** (c49701c33 review fixes, 34ea8eeab breaker fixes). Read: only that diff, the builder's answers (PR comment 7268555677), break-report.md.
Ran my own copy `rev2_fo6cs` on :4573 (local identity, stopped afterwards): the builder's check **81/81**. I also ran a Playwright probe of my own (scratchpad, not committed) for I1.
Journey score: **8.5/10, pass** (round 1, `journey-test-reviewer-2026-11-30.md`). It is unchanged, and the diff does not touch the walked path in a way that needs a re-walk.

## Summary
**1 Important, 2 Nit, 0 Pre-existing**

## Round 1 findings
* **I1 (storage): the fix is right, but its test proves nothing. Still open: see R2-I1.** `workspace.tsx:131` now drops `/sign` paths from the kept list. My probe, on `/sign/<token>` after `/`: `xr.workspace.v1:local = {"tabs":[],…}`, so no token is stored.
* **I2 (polling): fixed.** `check_fo6cs…:291-303` counts the door calls: 2 in 25 s while visible, 0 while hidden. A 5 s interval would make 5 calls, and a hidden-tab poll would make more than 0, so both checks fail on the old bug.
* **I3 (lost answer): fixed (root cause).** `endedBy` no longer turns status 0 into the page-wide error. The first load (`resolve`) still shows it. The steps and the Decline panel now show `LOST` on the field. The test (`:306-317`) aborts the decline route, checks that the panel, the reason and the sentence stay, then shows that a retry declines with the reason kept. Without the fix the panel would disappear and the test would fail.
* **Breaker M1:** same as I3, fixed.
* **Breaker M2 (frame link renewal): fixed.** `sign-page.tsx:229-237` asks for a new `/session` 30 s before `expiresAt`. The clock test (`:320-335`) shows the same src at 5 minutes, then a 200 and a new src at 9:40. Without renewal the src would not change, so the test fails on the old bug.
* Breaker m2 (Referrer-Policy in any letter case), m3 (the reason the session ended), m4 (`<bdi>`), m5 (`overflow-wrap`), m6 (the door's 422 decides) and m7 (no live counter): each is fixed and has a check (m4 and m5 by code reading). Round 1 Nit 1 and Nit 2 are fixed. Nit 3 is not addressed and stays a Nit.

## Important
**R2-I1. The I1 test reads the storage only after leaving the signing page, so it passes without the fix.** Bug class: *test proves nothing* (REVIEW.md §2: a claim the tests do not prove). `tests/check_fo6cs_signing_page_browser.ts:285-286` goes `/` → `/sign/<token>` → `/` and reads sessionStorage after the second `/`. On that last load, `load()` (`workspace.tsx:106`) moves the kept active tab to the current address and renames it (`act.path = cur; act.title = guess(cur)`). That overwrites the `/sign/<token>` entry the old code wrote. Probe: I put the old build's value `{"tabs":[{"id":"a1","path":"/sign/<t>","title":"<t>"}],"active":"a1"}` in storage and loaded `/`. The result was `{"tabs":[{"id":"a1","path":"/","title":"Immigration programs"}]}`, with no token. So the check is green with or without line 131. **Fix:** read sessionStorage while still on `/sign/<token>`, after the page has drawn, and assert that no value contains the token or its secret part. Keep the final `/` read for the "Studio list still kept" check. One line moves, and the fix itself stays as it is. This is a symptom-level fix to the test, not to the product.

## Nit
1. `sign-page.tsx:235`: a failed renewal is dropped (`() => undefined`). After the 30-minute signing session (code on), `/session` answers SESSION_NEEDED. The frame then shows the stand-in's "link does not work" and the page says nothing. **Fix:** send the rejection through `fail()`. On SESSION_NEEDED, take the client to the code with `why`, the same path as m3. Class: *error swallowed*.
2. `workspace.tsx:106` + `:131`: the Studio tab that was active is moved to `/sign/…` and then filtered out, so it is lost. When the person comes back to Studio, that tab is gone (probe: `"tabs":[]`). **Fix:** in `load()`, do not move a kept tab to a `SIGN_LINK` address; give the signing page its own tab, which is never kept. Class: *state lost*.

## Verdict
**Verdict: Block.** This is round 2 (REVIEW.md §3: an Important still open after round 2 is a Block, and the tech lead decides). It is not a risky PR. Fix list: R2-I1 only (move the storage read in the I1 test onto the signing page). The product fix it guards is correct.

Reviewer: Block 34ea8eeab774718a20fd5d02590e6db8451fa82b
