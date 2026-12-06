# FO-6ds addendum r154 part 1 review: Sign for the firm, Signed copy and Evidence, "Sent" words (R1.54 e-signature with evidence)

Reviewer: screen-review agent in a fresh context (did not build it), 6 Dec 2026, **round 1**, branch `claude/peaceful-heisenberg-qhkpqk` at **0d4a9b1fbaacc22e734bec6aab28a19cb287fdf7** against origin/main 02534afd6d. The earlier FO-6ds review (#3367, 24 Nov) is in git history. Read: root `REVIEW.md`, `rules/review-judgement-rules.md`, brief `design/briefs/FO-6ds-r154.md` (part 1), `concept-addendum-r154-draft.md` r2 (§3-§6), `challenge-addendum-r154.md` (M1, M2), the PR body, `git diff origin/main...HEAD`, and the API routes it calls (`signing/firm-link.ts`, `signing/routes.ts`, `signing/service.ts`). Ran on the builder's isolated copy :4441 (`xr_studio_screens_r154`, stand-in rail), never :4400.

**Summary: 2 Important, 3 Nit, 1 Pre-existing.** The design is right and most of it works: A-1, A-2, A-3, B-1/B-2, C-1 and D-0 behave as the concept says, and the polling and renew code meets A-3/A-4. Two problems block Approve. First, one refusal still shows the API's "Send it again", which the concept forbids, and the button stays live after that refusal. Second, no test catches the loss of the M1 rule that closes the frame once the firm has signed. Verdict: **Ship after fixes** (Changes).

## Runs
* `tsx tests/check_fo6ds_r154_browser.ts 4441 xr_studio_screens_r154`. Run 1 stopped at line 236 (firm B's "Retainer not found" timed out). Run 2 passed **37/37, exit 0**. Cause of run 1: the copy is shared. A later probe got 401 "You signed in on another device" for the same Sample user, and when I signed in as firm B by hand the page showed "Retainer not found". So this was the environment, not a test fault.
* My own browser walk (Playwright, chrome channel; scripts in the session scratchpad). The API answers were forced where the stand-in cannot produce them, as the builder's check does:
  * LINK_LOST: the words and the buttons.
  * The frame closing on the firm's `signedAt`.
  * The renew timer: a 32 s link on a frame that never loads.
  * The polling interval.
  * 512 CSS px (1024 px at 200 % zoom).

## Judged as asked
* **Polling (A-4 and M1): met.**
  * `firm-sign.tsx:28-37,55`: react-query 5.101's `refetchInterval` function runs again after every fetch. The failure count (`fails`) doubles the wait, up to 60 s.
  * The default `refetchIntervalInBackground: false` pauses polling in a hidden tab.
  * The page polls while the frame is open, and in the gap between the firm's signature and Signed for every viewer.
  * Walk: reads came at 0, 11 and 21 s. Once the forced `signedAt` was set, the frame closed within 5 s and read "You signed. Filing the signed copy…".
* **Renew (A-3): met.**
  * `firm-sign.tsx:80-86`: a new link is fetched 30 s before `expiresAt` (at least 1 s ahead), only while the frame has not loaded. The timer counts from the absolute expiry time, so re-runs do not move it.
  * Walk: a 32 s link was renewed about every 2 s while the frame never loaded.
  * If a renewal fails, the frame closes and the refusal shows in words.
* **Refusal words (A-5): partly met.** Important 1 below.
* **EXPERIENCE.md and STANDARDS.md:** see the [M] lines below. The only gaps are in testing (Important 2) and the copied consent words (Nit 1).
* **Forced reads:** both are acceptable.
  * CLIENTS_FIRST: the screen cannot reach it without a stale page, and the API still answers for real.
  * M1 gap: the stand-in sends "signed" and "completed" together (`signing/port.ts:196`), so the gap only exists if the test forces it.
  * But M1 needs a forced read on the frame path too, not only after a reload (Important 2).

## Findings
1. **Important: A-5 broken; wrong refusal words and a dead button (bug class: refusal not worded, dead button).** `retainers/firm-sign.tsx:73-74`. Concept A-5 and challenge m2 say LINK_LOST on Client signed must not offer "Send it again" and must point to Withdraw or Signed offline. The page shows the API's detail, "The signing provider no longer knows this agreement. Send it again." (walk, forced 409 LINK_LOST), while the page's only actions are Withdraw and Signed offline. LINK_ENDED and LINK_LOST are also missing from the reload list at line 74, and the box stays ticked, so "Sign for the firm" stays enabled and every click gets the same refusal. A-5 says "never a dead button". Concept §6's row "the frame link ended → LINK_ENDED words, no frame" has no test either.
   * Fix: give LINK_LOST its own words, pointing to Withdraw or Signed offline, per concept §3 A-5.
   * Fix: on LINK_ENDED and LINK_LOST, read the retainer and the signing state again, and untick the box.
   * Fix: add a fail line to `check_fo6ds_r154_browser.ts` that forces a 409 for each code. It checks the words, that "Send it again" is absent, and that there is no frame.
2. **Important: M1's frame-close rule is unproven (bug class: test proves nothing).** The rule is `firm-sign.tsx:59`: the frame closes when `!firmSigned`. Lines 204-207 of `tests/check_fo6ds_r154_browser.ts` still pass with that condition removed. On the stand-in the frame goes only because the retainer turns Signed and the card becomes the success notice (line 89). The M1 line (270-273) covers only a reload with the frame shut. Concept §6 A-3/A-4 asks to see "You signed. Filing…" after signing in the frame. The code does this: the walk saw the frame close within 5 s of the forced `signedAt`. No test fails if it stops. The builder's two mutations do not touch it (STANDARDS §7 "a rule's test fails when the rule is removed").
   * Fix: while the frame is open, route the `/signing` read to report the FIRM `signedAt` with status Client signed.
   * Fix: assert the iframe goes and "You signed. Filing the signed copy…" shows within about 12 s, then unroute and assert Signed.
   * Fix: run the mutation (drop `!firmSigned`) and add it to the PR body.
3. **Nit: the copied consent words are not pinned (copy can drift).** `retainers/contract.ts:78` copies `door.ts` `CONSENT_TEXT`, and the check hard-codes the same string again (`check_fo6ds_r154_browser.ts:40`). A change to the wording that keeps its version passes silently (challenge m1 asked for a pin). Fix: in the check, import `CONSENT_TEXT` and `CONSENT_TEXT_VERSION` from `api/src/front-office/signing/door.ts` and compare them with the web's constants.
4. **Nit: the callback changes on every render (unstable callback).** `retainer-page.tsx:155` passes `onChanged={() => one.refetch()}`, a new function on each render. That re-creates `open` and re-runs the renew effect and the SIGNED effect (`firm-sign.tsx:76,78,86`) on every poll. It is harmless today, because the retainer and the request turn Signed in one transaction (`signing/service.ts`, "completed"). Fix: wrap it in `React.useCallback`.
5. **Nit: no error state for the signing read (UXL-12).** `firm-sign.tsx:135`: when `SignedFiles`' read fails, it shows nothing, so a Signed card has no buttons and no "Could not load" line. FirmSignCard has one (line 96). Fix: show the same "Try again" line.
6. **Pre-existing: the graph misses template paths (tool gap).** `product/tools/graph.mjs` marks `POST retainers/:id/firm-signing-link` and `…/download-link` as `testedBy: []`, `webUse: false` (`qa/graph.json`). The cause is that it does not match `${…}` paths, even though `check_fo6ds_r154_browser.ts:162,235,244` and `firm-sign.tsx:66,140` call them. This is for a later lab row.

## D1-D20 (0-2)
D1 requirement fit 2: S1-S3 and D-0 are as the brief says, apart from #1 · D2 data integrity 2: consent recorded once with one audit line; hashes equal the evidence · D3 reuse 1: consent words copied (#3) · D4 rule integrity 1: #1 · D5 stability and recovery 1: reload gap is right; LINK_* dead button (#1) · D6 governance 2: the API audits · D7 AI N/A · D8 orientation 2 · D9 flow 2: one filled button in Client signed · D10 language 1: "Send it again" (#1) · D11 feedback 2: loading, filing and polling states · D12 visual 2 · D13 accessibility 2: axe clean at 375/1024/1440, keyboard path, 44 px at 375, 512 px with no sideways scroll · D14 team look 2 · D15 speed 2: no per-row requests; polling capped · D16 testability 1: #2, LINK_* untested · D17 simulated only · D18 provenance 2: Evidence named, with a tooltip · D19 closure 2: J-54 W3 and W6 by screens · D20 simulated only.

## [M] lines (EXPERIENCE.md, STANDARDS.md): met except as named
Met: path on page; one primary per area; status as text and pill; tooltips on Evidence and the pills; no hashes or ids on screen; keyboard path; 1024 px and 200 % zoom; axe on each state; zod at the edge; Problem Details shown; server authorisation (403/404 checked by API in the check); no per-row requests; comments say why; module card row file. Not met: "a rule's test fails when the rule is removed" (#2). "No duplicated logic between web and API" is an accepted exception (no staff route returns the words, m1) but is not pinned (#3).

## BIC-01..BIC-20
N/A: the skill scores them for case-side screens (§6 scope), and this is a front-office screen. Concept §4c lists the front-office laws instead. UXL-01 met (one filled button). UXL-09 met (Sign for the firm and Signed copy 44 px at 375). UXL-10 met. UXL-12 partly (#5). UXL-14 met.

## Graph and capability
Every element serves S1, S2 or S3. The stand-in page is scaffolding standing for BoldSign, as on main (§6b); no demo step depends on a loader or a script. Route test gaps in the graph come from the tool (#6).

## Questions (left-out work, P-582)
* `tests/journeys/j_54.ts` W3 still signs for the firm by API (PR body): qa needs a row to switch it to the screen.
* The A-4 back-off (doubling to 60 s) has no test; a forced 5xx on `/signing` with the gap counted would prove it.
* Part 2 (D-1, S4) is still to come. Until then, requests made before D-0 with a firm signer still read "Client signed" for ever (G4).

## What I could not check
A real screen reader; BoldSign's frame (load time, a swap mid-signing: Unverified, Mac walk); an intended user's unaided walk (D17, D20 stay with the founder); a case manager role in the browser (Owners only; the permission key is checked by code and the API).

Journey score (reviewer role): **8.5 / 10**, pass (`journey-test-reviewer-2026-12-06.md`).

Reviewer: Changes 0d4a9b1fbaacc22e734bec6aab28a19cb287fdf7
