# FO-6cs: fresh review of the client's signing page /sign/:token (PR #4369)

The reviewer: a fresh context with no earlier round on this PR (REVIEW.md §6, after the two-round limit). It reviewed the whole head **42a8d4ec9e3dcac0fd1d947cf9362e9a6f784d69** (`git diff origin/main...42a8d4ec9`, 13 files). The earlier review.md and break-report.md were read only after this view was formed. This PR is not risky (§5): no money, permissions, schema or CI. `main.ts` changes one response header; `workspace.tsx` changes tab storage. The tech lead allowed both edits.

**0 Important, 3 Nit, 1 Pre-existing**

## Evidence run
* Isolated copy `fresh_fo6cs` on :4575 (`--ttl 60 PLATFORM_IDENTITY=local`): `check_fo6cs_signing_page_browser.ts` gave **86/86**. The copy was stopped afterwards and its database removed.
* `j_61` on the same copy: W1-W3 pass, including W2 (the page) and W3 (code, consent, signing session, signed). W4-W8 fail on the pay rows, which are known and out of scope.
* `j_55`: W1, W2 and W4 pass. **W3 fails** with "no Decline on the door". The inbox listed one "Please sign" email when W3 read it, and two a moment later. So the journey opened the earlier version's link, which had ended. This is the known inbox race (the qa lane owns it), not the page.
* My own walk (Playwright, my own script) on a live link:
  * At 1024 px the first heading appeared in 335 ms. Tab order: Send me a code, then Decline to sign.
  * A reload after "Send me a code" asks again. The door answers ALREADY_SENT, and the code field comes back without a second email.
  * At 512 px with 2x scale (200 % zoom at 1024), there is no sideways scroll and the decline panel reads cleanly.
  * A French and Japanese reason with a dash was kept word for word (`fo_signer.decline_reason`), and the request went to DECLINED.
  * A second tab that was waiting at the code step: after another tab declined, Confirm code showed the door's "This agreement was declined…" sentence with 0 buttons.
  * The browser console showed only handled 4xx messages: the resume check's 401s and the 409, which `acceptance/lib/browser.ts:21` allows.

## Code read (correctness, authorisation, races)
* `contract.ts` reads every answer with zod. The frame URL must start with http(s) (challenge m6). Calls send `credentials: same-origin` and `referrerPolicy: no-referrer`. No token or code is ever written to page storage.
* `sign-page.tsx`:
  * The waiting page draws from `GET state` alone, before the resume check (m3).
  * The resume check maps the door's answers the way challenge m1 asks: 200 opens the frame, CONSENT_NEEDED opens the consent, 401 opens the code step or the consent.
  * Polling runs every 10 s, only while the tab is visible and only at the frame step. It doubles its wait after a 429 or a lost answer and never replaces the page (M3).
  * The frame link is renewed on the server's clock (break M2).
  * A lost answer stays on the field that asked, and what the person typed is kept (round 1 I3).
* Authorisation is the door's. No API changed. Decline needs no code, which is the door's own rule.
* Two clients declining at once: the door locks the row and answers the 409 CHANGED sentence, which shows on the field.
* `main.ts:262` sends `Referrer-Policy: no-referrer` on the HTML of `/sign/…`, in any letter case and percent-encoded. A staff page's HTML is unchanged, and a test proves both.
* `workspace.tsx:51,107,133`: the signing page never takes over the shown tab and is never stored. The I1 test now reads storage while the signing page is still open (`check…:286`). That fixes round 2's R2-I1: the test would fail without line 133.

## Earlier rounds: nothing regressed
* Round 1: I1, I2 and I3 are fixed and Nits 1 and 2 are fixed. Nit 3 is still open; see my Nit 2.
* Round 2: R2-I1 is fixed (above). Nit 1 (a failed renewal sends the client back to the code with words) is fixed and tested. Nit 2 (the Studio tab is kept) is fixed and tested (`check…:288`).
* Breaker: M1 and M2 are fixed, including the clock skew (three clocks tested). The `%73ign` spelling of m2 is fixed and tested. m3-m7 hold.

## Nit
1. `sign-page.tsx:51-53`. The resume check sends a door 409 that has no `state` field (`LINK_LOST` "This signing link can no longer be opened. Ask <firm> to send it again.", or `LINK_ENDED`; `door.ts:210-211`) down the same path as "needs the code". The client asks for a code, gets an email and gives consent. Only then does the consent step show the door's sentence. **Bug class:** refusal misrouted. **Fix:** in `resume()`, when the status is 409 and the code is `LINK_LOST` or `LINK_ENDED`, show the door's `detail` (as the `error` view, or on the step) instead of the code step.
2. Round 1 Nit 3 is still open and not repeated here: `sign-page.tsx:132-139` unmounts the current step while Decline is open. A typed code is lost, and the frame reloads on "Keep the agreement".
3. `workspace.tsx:109-112`. When a staff browser tab already holds the most tabs allowed (TAB_CAP) and opens a signing link, `load()` closes one staff tab to make room for a tab that is never stored. That staff tab is gone for good. **Bug class:** state lost. **Fix:** skip the splice when `SIGN_LINK` matches the current address. This is rare: only a staff browser tab opens a client's link.

## Pre-existing
1. Round 1 Pre-existing 1 is still true: `graph.mjs` does not see door routes built by a template string. I did not re-run the graph, because it rewrites `qa/GRAPH.md` and this review writes only this file.

## D1-D20
D1 Met: BR-1 to BR-8 each have a pass and a fail test, and the Done-when lines hold except j_55 W3 (the known race). · D2 Met: a reason in non-English text was kept exactly, and a decline from two tabs gave one decline. · D3, D4, D6, D7 N/A. · D5 Met: a reload resumes (code step, consent or frame), a lost answer keeps the input, and a session that ended says so. · D8 Met: the firm is named in the header and the steps are numbered. · D9 Met: one main button per step, and Decline is visible. · D10 Met: plain words, and the door's own sentences. · D11 Met: the current step is marked `aria-current`, and the page moves to "signed" by polling. · D12 Met: the team's controls and colours (screenshots at 1024 and 200 %). · D13 Met: axe is clean at 375, 1024 and 1440 on every state, with keyboard paths for signing and declining; no real screen reader was used. · D14 Met. · D15 Met: about 300 ms to the first heading. · D16 Met: 86 checks, and each rule's test fails without the rule (I1, I2, I3 and M2 were shown to). · D17 and D20: simulated only. · D18 Met: firm and version are shown; the values are Sample. · D19 Partly: the pay step is FO-6j (not this row).

## Scorecard (BIC-01 to BIC-20)
N/A: this is a public client page, not a case-side screen (EXPERIENCE §6 scope; concept §4c).

## Journey test (reviewer role; the one score for this check)
These journeys cover: the client signs with the code on; the code off; the client declines with a reason, and with none; reload mid-code; reload at the frame; an ended link; a tampered link; a second tab after a decline; a lost connection on Decline; keyboard only; 200 % zoom.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | j_61 W2-W3; the check's BR-4 and BR-5 |
| Next step obvious | 1 | one main button per step; screenshot at 1024 |
| Plain words | 1 | the door's sentences; the page's own words are short |
| Feedback and state | 1 | the numbered steps; it moves to "signed" by polling; "(done)" for screen readers |
| Correct data | 1 | the reason kept word for word; one decline |
| Error recovery | ½ | a lost answer keeps the input. Nit 1: LINK_LOST is routed wrong. Nit 2: Decline unmounts the step |
| Accessibility and screen sizes | 1 | axe clean at 3 widths; keyboard paths; no sideways scroll at 200 % |
| Speed | 1 | about 300 ms to the first heading |
| Visual quality | 1 | screenshots at 1024 and 200 % |
| Trust and sources | 1 | firm and version named; no AI; nothing to press on an ended link |
**9.5 / 10: pass.** Not tested: a real screen reader, and an intended client walking it unaided (D17 and D20 stay with the founder).

## Questions (left-out work, P-582)
* j_55 W3 is a Done-when line and still fails on an isolated copy because of the inbox race. The qa lane fixes the journey (known). Is the row closed with that line waived?
* `noindex` is a meta tag added by script. Crawlers that do not run script never see it; an `X-Robots-Tag` header on `/sign/` would cover them (an X-row if wanted, not this PR).

**Verdict: Approve** (no open Important).

Fresh reviewer: Approve 42a8d4ec9e3dcac0fd1d947cf9362e9a6f784d69
