# qa capability R1.62 — client login portal, 7 Dec 2026 (~04:3x–05:1x IST)

**Run:** `/qa capability R1.62` after #5491 (PF-4ps b3: the client's Home and Case page, and J-62) merged.
* Cloud qa lane, Opus 5.5 (medium requested), for Lead 43. Main's head: **00a09e6994**. Live AI off, US$0.
* The cloud copy was set up with `product/tools/cloud-setup.sh`.
* Earlier round (b3 missing, no verdict): `2026-12-06-capability-R1.62.md`.

## Verdict: Works (was Partial). All four parts merged; both clauses confirmed

| Part | What | Merged |
|---|---|---|
| PF-4ps (c) | Staff Portal access panel; demo inbox link | #5371 |
| PF-4ps (b1) | `GET /api/portal/stream`: own items, "last update" | yes |
| PF-4ps (b2) | Set up, Sign in, Forgot password, frame, session states | #5434 |
| PF-4ps (b3) | Home (own cases, "Updates from <firm>", "Last update") and the Case page; J-62 | #5491 (39e6d05f67) |

**P-339 evidence (Lead 43's ruling, option B):** [walks run 47713646569](https://github.com/expat-ready/xpatready/actions/runs/47713646569), job 146284959602, `walk j_62` **21/21 passed** on main **39e6d05f67** (#5491's merge), on GitHub's runners (`2026-12-07-capability-R1.62/walks-47713646569-j62.txt`).
* Lead 43 accepted it as head-equivalent. The range **39e6d05f67..00a09e6994** adds only #5512 (PF-120 templates): 13 files (`2026-12-07-capability-R1.62/range-39e6d05f67..00a09e6994.txt`).
* **The range touches no portal, client-identity or web-shell file.** Its one shared routing file is `web/src/modules/system/routes.tsx`, which gains a staff route `/system/templates/:key`. This follows the R1.61 precedent.
* No walks workflow was dispatched.

**Independent re-runs on main's head 00a09e6994** (fresh isolated copies, never :4400):

| Check | Run 1 | Run 2 | Log |
|---|---|---|---|
| `tests/journeys/j_62.ts` (W1–W5, DW1, DW2) | 21/21 | 21/21 | `j62-local-runs.txt` |
| `tests/check_pf4ps_portal_home_browser.ts` | 52/52 | 52/52 | `home-check-runs.txt` |
| qa's own walk `tests/qa/qa_r162_walk.cjs`, 400 · 1024 · 1440 px | 39/40 each | 39/40 each | `walk-runs.txt` |

The one failure in each qa walk is QA-904 (open Minor, not a clause).

The other merged parts' suites are green in merge-batch ci 47709684675, which held #5491 and #5512: stream 34/34, browser 54/54, access panel 42/42, home 52/52. They were also green twice locally on 17da947d4a in the earlier round.

**Fresh reader (P-303):** a fresh Opus subagent read the evidence above without qa's conclusion and gave **Works**:
* Both clauses hold.
* The range condition holds; it checked the ancestry and the 13 files itself.
* J-62 alone has gaps: one case per client, a same-firm refusal only, and no check that the stream holds only the client's own updates. The home check closes them on the same head: 12 cases; another firm's id, a random id and "abc" each get the same 404; B's number appears in no answer; each case's updates stay with that case.
* QA-904 does not block.

## Clauses

1. **Confirmed.** "A client signs in and sees only their own cases and the progress stream with 'last update'."
   * The client signs in and Home lists their own case (number, "Stage: not shown yet", Open), and no number of B's.
   * Before any update it shows "No updates from Sample immigration firm yet." and no "Last update".
   * After a staff "Tell the client" (FO-14's API; the staff box is not in this row), Home shows it first, non-English text kept ("Ihr Brief ist angekommen — your letter arrived ✓"), with "Last update: 6 Dec 2026" in the firm's day.
   * A sign-in or a refused update does not move "Last update" (J-62 DW2).
2. **Confirmed.** "Another client's case by URL refused."
   * `/portal/sample-firm/cases/<B's case>` draws "We can't find that case" with a way back to your cases, and nothing of B's (number, name or id). There is no staff shell.
   * The API answers 404, the same as for a random id.

## What was walked (by screens, as a person)

The flow, as the Representative and then Client A:
* **Staff:** Clients → search → the record → Portal access shows "Not invited" → a **double-clicked** Invite sends exactly 1 invitation.
* **Demo inbox:** "Open your link".
* **Set up:** 11 characters shows "Use at least 12 characters." on the field; 12 or more lands on Home (heading "Welcome, …").
* **Back, reload:** Back draws no second form; reload keeps the session.
* **Home → Case page:** clicking the case opens its page.
* **B's case by URL:** refused, as above.
* **QA-903 retest:** an unknown portal path draws the portal frame.
* **Pause:** the client sees "Your access is paused".
* **Restore:** a wrong password is refused and the field cleared; the right one signs in. Keyboard-only sign-out and sign-in work.

axe (WCAG 2.2 A/AA, serious or critical) is clean on the staff record, Set up, Home with an update, and the Case page, with no sideways scroll at 400, 1024 and 1440 px. Set up opens in under 0.3 s; sign-in is under 1 s.

**Next step (gate A):** Home's case card opens the Case page. The concept (§6b) leaves links to other modules' pages (questionnaire, documents, signing, payments) out of this row. The client's next actions still arrive by their per-link emails (C6.16). This is not a failure of R1.62's clauses; it is a suggestion below.

## Bugs

* **QA-903 closed:** b3's `/portal/:firmKey/*` draws the portal's own "We can't find that page". Its step passes 6 of 6. The row moved to `BUGS-CLOSED.md`.
* **QA-904 still open (Minor):** a refused invite's Problem Details `status` is `"ACTIVE"`, not 409. Unchanged on 00a09e6994.
* No new rows.

Totals open from this capability: 0 Blocker · 0 Critical · 0 Major · 1 Minor.

## Journey score (client and staff, the whole row)

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Invite → set up → Home with own case and "Last update" → Case page |
| Next step obvious | ½ | Case card opens the case; links to other modules' pages are out of this row (§6b) |
| Plain words | 1 | Every state and refusal in plain words |
| Feedback and state | 1 | Panel results; "No updates … yet."; Paused; "Please sign in again." |
| Correct data | 1 | One invitation on a double click; ACTIVE; B's case 404 = random; update text kept exactly |
| Error recovery | 1 | Too short, wrong password, paused → Sign out |
| Accessibility and sizes | 1 | axe clean on 4 pages × 3 widths; keyboard sign-in |
| Speed | 1 | Set up ≤ 0.3 s, sign-in < 1 s (STANDARDS §9) |
| Visual quality | 1 | The firm's frame on every portal page (QA-903 fixed) |
| Trust and sources | 1 | The firm's name and contact line; no AI |

**9.5/10: pass.**

## Could not test

* **Headed walk:** no display in the cloud copy; the walk ran headless with screenshots.
* **The shared demo :4400:** not running in this copy.
* **c8 coverage:** not run.
* **200% zoom:** 400 px stands in for it.
* **A screen reader and an intended user's unaided walk:** D17 and D20 stay with the founder.
* **The suite list:** `run-suites.sh` was not run in full. The records PR's ci is the suite evidence.

## Questions for the Lead

1. QA-904 (Minor): which lane should own it? The problem is in `api/src/platform/client-identity/staff/service.ts:277`.

## Suggestions

* **Later · Capability:** links from Home to each module's own page (questionnaire, documents, signing, payments), so a client can act without the email links (concept §6b).
* **Later · Capability:** a per-case "Last update" on the Case page (concept §6b).
