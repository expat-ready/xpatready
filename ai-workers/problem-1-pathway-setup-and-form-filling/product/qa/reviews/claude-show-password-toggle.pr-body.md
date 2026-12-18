Title: screens: SHOW-PASSWORD — a "Show password" button on the sign-up, sign-in and set-password screens (one shared field)

Changed shared piece: `web/src/components/ui/password-input.tsx` (new `PasswordInput`, used by four platform screens). No contract, schema, API or migration change.

## Explainer
What changed: every password field on the staff **sign-up** (`/sign-up`, and the private-link sign-up `/sign-up/invited`), **sign-in** (the firm's sign-in card) and **set-password** (`/sign-in/callback`) screens now has a **Show** button beside it. Pressing it shows what was typed and the button reads **Hide**; pressing again hides it.
Why: the founder (18 Dec, relayed by Desk 5): the sign-up form's Password field had no "Show password" button. Sign-up is filmed (FILM-1-READY lines 15 and 27).
What could break: walks that fill the field by its label. They don't: the button is named by its own words (no `aria-label`), so `getByLabel("Password")` still finds the field alone (proved in the new check; see "One finding on the way"). Keyboard walks that count Tabs after the password now pass one more stop (the button): two sign-up walks were updated for it.

## What and why
Brief: Lead 13, SHOW-PASSWORD (BACKLOG; on lead/2026-12-17 until the next records PR). Done when: the three screens show the toggle, the check passes, the Film 1 walk passes.
Duplicate check: searched BACKLOG.md, qa/BUGS.md, open PRs (REST list: #7638 STAGING-NO-PICKER, #7591/#7588/#7585 SOCIAL-SIGN-IN and #7665 touch sign-in but none of these files) and main's code for "show password" / toggle: found the client portal's own `PasswordField` (portal/frame.tsx, the same GOV.UK pattern) and set-password's "Show password" checkbox; no staff-side toggle. The new field follows the portal's pattern; the checkbox is replaced.

## Plan (as built)
1. `PasswordInput` (components/ui/password-input.tsx): a drop-in for `<Input type="password">` inside `<Field>` (Field's id, aria-invalid, aria-describedby and the ref reach the input).
   * The button: `type="button"`, accessible name **"Show password" / "Hide password"** (visible "Show"/"Hide" + screen-reader-only " password", WCAG 2.5.3), `aria-pressed`, `aria-controls` the input; a native button, so Tab, Enter and Space work.
   * Only `type` changes: autocomplete, name and value stay as the screen gave them (password managers keep working).
   * The field goes back to hidden when its form is submitted (as GOV.UK's does).
   * The value is never read, logged or stored by the component.
2. Used on: `signup/signup-page.tsx`, `signup/invited-page.tsx` (the same sign-up form, by private link), `password-sign-in.tsx` (the firm's sign-in card, also used by step-up and the console), `callback-page.tsx` (set-password: each of its two fields gets its own button; the old single checkbox is removed).
3. Tests updated: `check_pf4bs3b_set_password_page.ts` (two buttons in place of the checkbox), `check_pf5s1_signup_browser.ts` and `check_pf5s_invited_browser.ts` (one more Tab past the button).
4. Module card row: `components/MODULE.rows/SHOW-PASSWORD.md` (Card unchanged otherwise).

## Checks and results
* **New:** `tests/check_show_password_browser.ts` (no server: built web/dist, the few API answers given in the browser; US$0). Per screen and field, pass and fail lines: the button's name, `aria-pressed`, `type`, `aria-controls`; the label still finds the field alone; Tab reaches it, Enter shows, Space hides, click works; autocomplete/name/value unchanged; the typed value in no console line or request; sending the form hides it again (sign-in); axe (WCAG 2.0/2.1/2.2 A+AA, as check_pl11_a11y.ts) 0 serious/critical at **1440 and 390 px**, shown and hidden; at 390 the button sits inside the screen on the field's line, ≥24 px.
  * Branch head: **52/52 passed**, exit 0 (run twice).
  * **Fails on main** (origin/main 5aea3d87, built in a separate worktree, same check): **19/26 passed, exit 1**: "(1) pass sign-up / sign-in / set-password field 1 and 2: … — null" (no button) and the three 390 px button lines.
* `tests/check_pf4bs3b_set_password_page.ts` (set-password, updated: two buttons in place of the checkbox): **26 passed, 0 failed**.
* **Film 1 walk** (`capture-demo.ts showpw 4446`, isolated copy after demo-golden.sh): **scenes 1-12 PASS** (scene 2 is sign-up). The run then ended exit 1 only at `video.saveAs` (ENOENT on the .webm): this cloud image ships Playwright's ffmpeg-1011, the project's Playwright wants 1013, and the stand-in I linked did not write the video. Not a scene failure; the video step wants a machine with the matching ffmpeg (CI or the Mac).
* `run-suites.sh --changed origin/main..HEAD --direct` (46 suites, commit 34a414e1): **42 PASS, 4 FAIL**, then:
  * `check_pf5s1_signup_browser.ts` and `check_pf5s_invited_browser.ts` (**caused by this change, fixed**): their keyboard walks typed the password and pressed Tab once to reach Firm name; Tab now reaches the Show button first (a tab stop on purpose: the brief asks for keyboard use). Both walks now press Tab twice, with a comment. Re-run: **54/54** and **40/40**.
  * `check_film_staging_signin.ts` (**this image, not this change**): F1, F2, F13 fail only on "the video was not saved" (the ffmpeg gap above). The same 3 lines fail on main 5aea3d87 in this session.
  * `check_pf5t_terms_browser.ts` (**already failing on main here**): line 208 (DW9: after Sign out on the terms page, the heading "Sign in to your firm" never shows, 15 s timeout). Same timeout, same line, on main 5aea3d87 on its own isolated copy in this session. Not the PF5T-TERMS-RACE row (that one is line 167). Not touched here; see Questions.
* Walks that fill the sign-up password by its label, not in the direct pick: `check_signup_soon.ts` **17/17**, `check_ir3_header_browser.ts` **19/19**.
* The full `--changed` pick is 416 suites (a shared components/ui file); left to the PR's own check.

Screenshots (design/, tracked): `product/screens/SHOW-PASSWORD/design/` — `before-<screen>-<1440|390>.png` (main), `after-<screen>-<1440|390>.png` (hidden) and `after-<screen>-shown-<1440|390>.png` (shown), for sign-up, sign-in and set-password.

## One finding on the way
The first build named the button with `aria-label="Show password"` (as the portal does). Playwright's `getByLabel("Password")` (not exact) also matches an aria-label, so it found two elements and six walks would have failed in strict mode: j_19, j_90, j_100, check_signup_soon, check_ir3_header_browser, check_pf5s_invited_browser (proved on a test page: 2 matches, then 1 with the name from the button's own words). Fixed in the component, not in the walks; the new check guards it. The portal's PasswordField keeps its aria-label (its walks use `[data-password-field]`); not touched here.

On the demo: http://localhost:4400/sign-up — type a password, press **Show** (or Tab to it and press Enter): the password shows and the button says **Hide**. Same on the firm's sign-in card (/home signed out) and on a set-password link.
Cost: US$0 (no model call, live AI off, no AWS, no staging, no mail; made-up values only; the typed value is never printed).
Context share: about 35%.
Docs read: none (Playwright's getByLabel/aria-label behaviour checked by a local test page, above).

## Questions (recommendation first)
1. The system console's accept-invite page (`modules/system/accept-invite-page.tsx`, two password fields) is not in the brief's three screens. Recommend: a small follow-up row to use `PasswordInput` there too. Left unchanged here.
2. `check_pf5t_terms_browser.ts` line 208 (DW9) fails on main in a cloud copy (above). Recommend: a test-flakes row next to PF5T-TERMS-RACE; I did not chase it (out of this row).
3. The portal's own `PasswordField` uses `aria-label`; recommend leaving it (its walks are safe) unless the tech lead wants one component everywhere.
