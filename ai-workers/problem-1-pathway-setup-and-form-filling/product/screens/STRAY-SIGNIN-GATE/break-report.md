# Break report: STRAY-SIGNIN-GATE (PR #7491, head be8f115d80)

**Scope:** what the PR claims. Off a local copy, a signed-out visitor at `/cases/*` or a Content address gets the firm sign-in card at the same address. After sign-in that address opens. No simulated person is used or stored (`xr-actor`). A local copy is unchanged.
**Not findings (Not built):** STRAY-PICKER-SESSION (QA-1342, the picker's Case officer has no firm session), IJ-4's web half, and the "My account › Content" place line (review N1, left to the screens lane with QA-1164).

**Copy and setup:**
* Isolated copy `break_gate` on :4593 (`PLATFORM_IDENTITY=local AI_LIVE=off`). It was stopped afterwards, and :4400 was never used.
* Cases loaded with Demo › Load the finished story: four cases in the Sample firm.
* Headless Chromium. "Staging" means the browser routes `GET /api/demo/status` to 404, as the PR's test does.
* Firm sign-in: a stand-in token for the Sample firm's Owner, put in the tab's `xr-staff-session`.
* US$0, no model calls.
* Probe scripts and screenshots are in the session scratchpad (`/tmp/claude-0/s/908279432349/scratchpad/bg/`). They are not durable.

**Verdict:** 2 Major, 3 Minor. The signed-out gate itself holds. Both Majors come from one condition: when a firm session ends, the case area is no longer handled correctly.

## Findings

**M1. Major: off local, Sign out on a case page shows the old simulated demo frame with the whole case, then stores the Case officer.** (QA-1340, "/cases opens as a simulated person", comes back on the sign-out path.)
* Steps:
  1. Staging. Sign in, then open `/cases/<id>` (Tomas Novak, C-2026-00002).
  2. Open the account menu and choose Sign out. The server sign-out was slowed to 4 s to stand for a slow network; at 0 s the same happens, only briefly.
* Expected: the firm's sign-in card at the same address, and nothing stored as `xr-actor`.
* Actual, while the server sign-out is in flight:
  * The page is the old frame: "ExpatReady | Cases", "Content (as Configuration author) →", and "Hand to Client B (simulated)".
  * The toast reads "Now: Case officer (simulated). Opens cases and prepares forms."
  * The case is drawn in full. About 20 `/api/runtime/cases/<id>/*` reads went out with `x-actor: user-O` plus the session that was still valid, and all answered 200.
* Actual, after the server answers:
  * The card shows, but `localStorage["xr-actor"] = "user-O"` stays.
  * Typing `/` now goes to `/cases` (the card) instead of the front door. This is QA-1340's "the visit stores the Case officer" again.
* Evidence: `signout-mid-4000.png` (the full case in the demo frame), `signout-mid-2500.png`, and `signout-then-root.png`. Even with no delay, the probe records "Content (as Configuration author)" on screen and `xr-actor=user-O` stored.
* Why: `frame.tsx:161-163` runs `signOutHere()` first, which calls `onForget` → `useFirmFrame` (`runtime/session-restored.tsx:31,34`), and that turns the firm frame off at once. The token is still there until `signOutStaff` returns, so the gate lets it through: `sign-in-gate.tsx:28`, `if (goal === "Cases" && token) return children;`. Then `RuntimeApp` draws `SimulatedCaseArea`, whose layout effect calls `setActor(CASE_OFFICER)` (`runtime/cases.tsx:98-99,113`). Off local, the gate only checks that a token exists; it never asks whether the area will draw the firm frame.

**M2. Major: off local, a session that ends by itself while a case page is open throws the page away, including what was typed.** (This breaks QA-1302's keepsPage contract: "once such a page has been shown, the frame never swaps it for its sign-in card".)
* Steps:
  1. Staging. Signed in, open `/cases/a76ad843…` (Tomas Novak).
  2. Choose "Add spouse or partner (travelling)" and type a name into the dialog.
  3. Sign the same person in elsewhere (a second `/api/platform/session/local`). The first session is revoked.
  4. Press "Add".
* Expected (as on a local copy, the same steps without the 404 route): the page and dialog stay with the typed text, and the page's own embedded "sign in again" appears. Measured on local: `typedStillThere: true`, `dialog: 1`, and the staff name still shown.
* Actual (staging): `typedStillThere: false`, `dialog: 0`, and the whole case area is gone. What remains is a bare "Sign in to your firm · Sign in to open Cases" card (`typed-staging.png`). The card does not say that the session ended or that it ended elsewhere, and the person was already *in* Cases.
* Second trigger: with the same revocation, an in-app link to `/eligibility` gives a "Signed in elsewhere" page in place of the case, and the page's DOM marker is gone (`elsewhere-staging.png`). On local, the case page and marker stay.
* Every way a session can end by itself does this off local: expiry (TOKEN_EXPIRED), signed in elsewhere, or a refused refresh. The token becomes null, `sign-in-gate.tsx:28` stops passing `children`, and `RuntimeApp`, with its dialogs and drafts in memory, is unmounted.

**m1. Minor: any status other than 404 or 5xx is read as a local copy, including 401, 403, 429, 418, 204, 302, and 200 with an HTML body.**
* Steps: staging, with the status routed to each of those codes, signed out, at `/cases` and `/content`.
* Actual: the picker, "Acting as … Simulated", "demo workspace", and `xr-actor=user-O` stored, for every one of them.
* This rule is deliberate (PR body, G5: a local guard answers 4xx to a stored case officer). Off local, though, a 403 can come from the AWS WAF managed rules in front of production (`deploy/cdk/lib/waf.ts` rules 3-5) whenever it blocks that one request, and a 429 from any rate limiter. Off local the server refuses `x-actor`, so no data was shown in this probe; the risk is the wrong frame.
* It also differs from the app's own rule at `App.tsx:112-115` (`/_throw`: "only a demo status that answers OK is a local copy").
* Where: `lib/api.ts:121`.

**m2. Minor: a session made by the person picker gets past the gate off local and opens the simulated case area with the firm's cases.**
* Steps: staging. In the tab, put the same token in `xr-staff-session` and in `xr-staff-by-picker` (`{token, actorId:"user-O"}`), then open `/cases`.
* Actual: the old frame with "Content (as Configuration author) →" and the four cases (`pickermade.png`).
* Why: the gate checks `token` (`sign-in-gate.tsx:28`), but the area checks `pickerMade` (`session-restored.tsx:34`).
* Not reachable on a real staging or production server today: the stand-in that makes these tokens is refused outside `PLATFORM_ENVIRONMENT=local`. This is defence in depth only.

**m3. Minor: off local, `/sign-in` still offers the simulated people, and picking one stores `xr-actor`.**
* Steps: staging, `/sign-in`, choose Case officer.
* Actual:
  * It stores `xr-actor=user-O` and lands on the `/cases` card.
  * The card carries the toast "Now: Case officer (simulated). Opens cases and prepares forms." (`signin-picker-staging.png`).
  * From then on, `/` goes to `/cases`.
* This conflicts with the PR's claim that no simulated person is used or stored off local. It overlaps STRAY-PICKER-SESSION; if that row owns the picker, this is that row's to settle.

## What held
* **Signed out, staging:** each of `/cases`, `/CASES`, `/CASES/clients`, `/%63ases`, `/c/abc`, `/library`, `/review/x/y`, `/ai/` and `/start/` shows the card at the same address with the right line. There was no picker, no "Acting as", and nothing stored.
* **Malformed addresses:** `//cases`, `/cases%2Fclients`, `/content%2F`, `/Content`, `/CONTENT` and `/Library/fields` give Page not found, which leaks nothing.
* **Stale `xr-actor=user-O` off local:** `/cases`, `/content` and `/clients` show the card. The only API call is the status request, with no case or Content read.
* **Before the status answers** (delayed 4 s): only "Loading the page", and no request other than the status. Nothing leaks.
* **Restore path:** "Checking who is signed in…" shows while the refresh is pending. When the refresh fails with 503, the card shows, never the simulated frame.
* **Signed in, staging:**
  * A reloaded case address opens in the firm frame.
  * `/content` gives "Content is not one of your firm's pages".
  * "Go to your home" leads to `/home`. Back returns to `/content` and then to the case, all in the firm frame.
* **After Sign out:** Back to `/cases` and Forward to the case each show the card, and `/content` shows the card.
* **Signing out in another tab** (stand-in sessions): the case tab shows the card. It stores nothing and shows no demo frame.
* **Sizes and keyboard:** the card at 1024 px, at 720 px with scale 2 (200 % zoom) and at 390 px: no sideways scroll, and Email is the 3rd Tab stop on both `/cases` and `/content`.
* **Local copy (no 404):** unchanged. The keepsPage behaviour (M2) works there.

## What broke (summary, with steps above)
1. **Major M1:** Sign out on a case page off local shows the simulated demo frame with the case, then stores `xr-actor=user-O`. Fix area: `sign-in-gate.tsx:28` with `frame.tsx:161-163` and `session-restored.tsx:31`.
2. **Major M2:** a session that ends by itself off local drops the open case page and its typed dialog, which QA-1302's keepsPage contract forbids. Fix area: `sign-in-gate.tsx:28`.
3. **Minor m1:** a 401, 403, 429 or other non-404, non-5xx status opens the simulated frame off local (`lib/api.ts:121`).
4. **Minor m2:** a picker-made session passes the gate off local (`sign-in-gate.tsx:28` against `session-restored.tsx:34`). Not reachable on a real server today.
5. **Minor m3:** off local, `/sign-in`'s simulated people still store `xr-actor` and toast "(simulated)" on the gate card. This may belong to STRAY-PICKER-SESSION.
