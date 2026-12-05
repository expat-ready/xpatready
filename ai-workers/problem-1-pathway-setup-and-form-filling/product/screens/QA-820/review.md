# QA-820 review: round 1 (claude/runtime-j6home, head e6d7582ba11ce78820edf81498ca6ac625a4942d)

**0 Important, 1 Nit, 0 Pre-existing**

Reviewer context: a fresh one; I did not build this. Diff read: `git diff df6bc0902..e6d7582ba` (j_6.ts +4/-2, `screens/QA-820/pr-body.md`).
Rules read: root `REVIEW.md`, `rules/review-judgement-rules.md`, the screen-review and journey-test skills. Not a risky PR (test file only; REVIEW.md §5).

## Verdict
Ship. This fixes the root cause. The fault was in the test: it waited for My account, but the app correctly lands on Home after an
accepted invitation (PF-18h "sign-in lands on Home"; the tech lead's Lead 7 ruling). It is not hiding an app defect.

## Done-when lines
| Line | Proven? | Evidence |
|---|---|---|
| j_6 passes on GitHub on this PR | Locally yes; GitHub still to come | My own rerun: fresh isolated copy `rv820` :4483, `PLATFORM_IDENTITY=local`, live AI off, US$0, **63/63 passed, exit 0**. W1 step 3 PASS with URL `/home`; steps 4 to 6 PASS. The copy was stopped afterwards. The walks/pr-suites run on the PR must still be green before merge (the builder's body says "pending"). |
| Mutation: revert the Home expectation, then j_6 fails | Yes (the builder's run plus my reading) | Old line 238 waits for `[data-account]`, which never renders on `/home`. `waitFor` throws after 30 s, so the walk stops with exit 1, the same stop as main's run 47074353282. I did not rerun it, because this review may edit only this file. |

## The points I was asked to check
1. **Does step 3 prove the right person was signed in, and not a stale session?** No stale session is possible here, and the overall walk proves who it is.
   * `pageAs(null)` (j_6.ts:84-88) opens a **new browser context** with empty sessionStorage. The only token that tab can hold comes from the accept.
   * The server ties the hand-off to the invitation's email: `handOff(inv.firm_key, inv.email)` (api/src/platform/identity/session/service.ts:155).
   * Identity is proven later in the same tab. Step 4 uses this tab's token and gets a 403 on `/platform/staff` (the Owner would get a 200). Step 6 waits for `[data-account]` that contains BF's email.
   * Step 3 itself only counts `[data-staff-name]` and does not compare its text. See N1.
2. **Does the wait fail loudly?** Yes. If the page is not Home, `locator("[data-home]").waitFor({ timeout: 30_000 })` throws. The `finally` block still cleans up (j_6.ts:296-301), then the error ends the run with a non-zero exit, as the mutation shows.
   * `[data-home]`, the header name and Sign out all render in the same pass, once `who` has loaded (web/src/modules/platform/frame.tsx:111 and :119-121). So the `count()` calls straight after the wait cannot race.
   * A terms-pending person would leave `[data-home]` inside a `hidden` div, so the wait fails loudly. That is correct.
3. **Does the rest of j_6 still hold?**
   * Step 4 reads `xr-staff-session` from sessionStorage on `/home`. The callback stores the token there before it redirects (callback-page.tsx:47). It passed: 403 and the refusal wording matched.
   * Step 6 clicks the side menu `nav[aria-label="My account"] [data-account-section="/account"]`. By then the tab is on `/platform/team`, the same as before this change, so the start page does not affect it. It passed.
   * The audit check (DW1) reads `BFs.id` from the database, so the start page does not matter. It passed.
4. **Is the step text honest?** "lands on Home" and "Sign out shown" are both checked. "the header names them" is only partly checked (N1).

## Findings
**N1 (Nit; bug class: test claims more than it checks).** j_6.ts:243 and :244. The step text says "the header names them", but the check
only counts one `[data-staff-name]`, so any signed-in name would pass. The invitee's display name is the local part of the email
(read on my copy: `j6-billing-mx7q5o1q`). Fix: compare the text, for example
`(await bfPage.locator("[data-staff-name]").innerText()) === sql(\`select display_name from platform_staff where id = '${BFs.id}'\`)`,
or reword the step to "the header shows a name". Why this is a Nit and not Important: step 4 (403) and step 6 (My account
showing BF's email) in the same tab, plus the fresh context, already prove the right person. No Done-when line depends on it.

## Screen-review scorecard
D1-D20 and BIC-01-BIC-20 are **N/A**, because no screen changed. The diff is a journey test and a PR body, and nothing a person sees changes.
* **House rules:** every file in the diff belongs to the row (rule 12). No app code changed, as the row requires. No personal names. No source values.
* **Graph (P-86):** not run. `graph.mjs` rewrites `qa/GRAPH.md`, and this review may write only this file. No capability, page or route changed.

## Journey test (reviewer role, 3 Dec 2026)
* **Journey:** the invited Billing and finance person (persona) accepts the invitation from its link. They expect to be signed in and to land on their firm's Home, with their name and Sign out in the header. Next, they open Team and are refused (they have the wrong role), and they reach My account through the menu (the next screen).
* **Run:** the scripted replay (j_6, 1440 px, axe on My account) on an isolated copy, run once. Not done: a visible-browser walk, the 400 and 1024 px widths, a keyboard-only pass, `JOURNEY_STRICT=1` and a second run for flakiness. These are out of proportion for a one-line test fix; the GitHub run is the second run.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Accept, then Home, then refused on Team, then My account: all PASS |
| Next step obvious | 1 | Home shows the menu; step 6 reaches My account through it |
| Plain words | 1 | Team refusal wording equals the server's detail (step 4) |
| Feedback and state | 1 | Signed-in header (name and Sign out) on arrival |
| Correct data | 1 | One invitation; one money-keys audit line by the Owner with 12 keys; leavers deactivated |
| Error recovery | ½ | Wrong role refused (403); reload and double click not exercised here |
| Accessibility and screen sizes | ½ | axe on My account only; only 1440 px |
| Speed | ½ | No timing budgets measured in this run |
| Visual quality | ½ | Screenshots taken by the script; not inspected by eye |
| Trust and sources | 1 | Sample data only; no AI on this path |
| **Total** | **8 / 10** | Pass (8 or more, no 0). To raise it, most valuable first: run with `JOURNEY_STRICT=1`; check the Home arrival at 1024 px |

## What I could not check
* The GitHub walks/pr-suites result on the PR (still pending).
* My own mutation run.
* A real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).

## Questions (P-582: work this PR leaves out)
None. R1.6 counts as Works again only after qa re-walks j_6 on main (the PR body says so; no `Completes:` line).

**Verdict: Approve** (no open Important). If the builder takes N1, that is a diff-only round 2.

Reviewer: Approve e6d7582ba11ce78820edf81498ca6ac625a4942d
