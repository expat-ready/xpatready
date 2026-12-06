# PF-26s part 2 review, round 1: "More › Export personal data" on the client record (R1.34, one person's data as an export, logged)

Reviewer: fresh context, did not build. Head `0b101a941d5655ae2cf938c26a6ffaa5d7b86d90` (branch claude/runtime-pf26s2), diff `origin/main...0b101a941d`.
Brief: build only what qa named missing in `qa/reports/2026-12-05-capability-R1.34.md` (the client and past-client record, `/clients/:id`).
Concept: `concept-addendum.md` §5 (the named gap), §2-§4 and §8 for the reused parts. Isolated copy pf26srv on :4571 (live AI off, US$0), stopped after.

**0 Important, 2 Nit, 0 Pre-existing**

## Verdict
**Ship** (Approve). The diff does what the brief asks and nothing more. `clients.tsx:177-186` wraps the client header in
`PersonExportScope` for `fo_person_id`, which `GET /runtime/clients/:id` already returns, with `ExportMoreMenu` in the header row
and `ExportLine` under it. It reuses the #5039 components unchanged; only the comment in `export-menu.tsx` changed. The server's `exports/allowed` still decides
who sees "More". A company client has no `fo_person_id`, so the scope renders its children only (`export-menu.tsx:30`). A past client
is the same row and page (no separate state in `clients.tsx`). The two Done-when checks pass on my copy, and the brief's mutation (menu removed → the T8 and W1 label checks have no
button) is real by reading. Every file in the diff belongs to the row (rule 12).

## Findings

**1. Nit (a test proves less than it claims).** `tests/journeys/j_34.ts:99`: `openClient` falls back to
`p.goto('/clients/<id>')` when the Clients list link is not found. W1 (`:114-115`) checks only the URL and the label, so
it still passes when the list stops linking to the client, yet its label says "opens the client from Clients". The link exists
today (`clients.tsx:147`). Fix: drop the fallback (wait for the link, then click it) or assert `link.count() === 1`.

**2. Nit (a fail path that can pass with nothing on the page).** `j_34.ts:183` passes "or no record at all", and T8's fail
(`check_pf26s_export_browser.ts`, the Case Officer block after `o.p.goto`) waits only for network idle plus 1.5 s, never for
`[data-client-page]`. If the record stopped rendering for those roles, "no More" would still pass. On this head both pages do render
(my screenshot: the Billing person sees the full client record without "More"), so this is about the checks only. Fix: wait for `[data-client-page]` before counting "More".

## D1-D20 (1-5)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | 5 | §5's gap built: client (and past-client, same page) header carries More; company client none, as §2's prospect with no person |
| D2 Data integrity | 5 | j_34 W4: row keeps the Owner and the Persian Why byte for byte; empty Why stores nothing (W2, T8) |
| D3 Reuse | 5 | #5039's three components unchanged; no new library, API, key or migration |
| D4 Rule integrity | 5 | server decides (Case Officer 403 → no More; Billing 403 on all four routes; second key holder's download 404) |
| D5 Stability, recovery | 5 | back on the record later, the ready line persists (W6) |
| D6 Governance | 5 | requested/ready/downloaded audit lines and the Activity log screen (W4) |
| D7 AI trust | N/A | no AI |
| D8 Orientation | 5 | More's label "More actions: <name>, CL-0000n"; dialog title names the client |
| D9 Flow | 5 | Clients › client › More › Export personal data › Why › Send › Download |
| D10 Language | 4 | reused words; "This is required." alone (BIC-13 Partly, as round 1 of part 1) |
| D11 Feedback | 5 | Preparing → Download (expires …) on the record |
| D12 Visual | 4 | More sits right in the header row; the Download link keeps the link button's left padding (unchanged component) |
| D13 Accessibility | 5 | my probe: Tab reaches More in 8 presses, Enter/arrow/Enter opens the dialog, Esc returns focus to More; axe 0 serious at 400/1024/1440 |
| D14 Team look | 5 | the outline sm button the lead and prospect pages use |
| D15 Speed | 5 | ready within one poll in both runs |
| D16 Testability | 4 | pass and fail for each rule; Nits 1-2 |
| D17 First use | simulated only | founder's walk |
| D18 Provenance | 5 | who and why on the row and the log |
| D19 Closure | 5 | `qa/built/R1.34.md` written; j_34 ends at the next capability's first step |
| D20 Wow | simulated only | founder's walk |

## BIC (EXPERIENCE.md §6)
BIC-04 Met (the Why is refused empty at the field) · BIC-11 Met (one primary per dialog) · BIC-13 Partly ("This is required.", concept §4's
wording) · BIC-14 N/A (no icon-only button added) · BIC-18 Met (no menu flash; the line states are drawn) · BIC-19 Met (screenshots 1440, 1024,
400: one header row, More wraps under the name at 400 with no sideways scroll) · BIC-20 Met (keyboard walk above; 400 px stands in
for 200 % zoom at 1024 and below, 0 sideways) · BIC-01-03, 05-10, 12, 15-17 N/A.

## Runs (my copy :4571, fresh, live AI off)
* `check_pf26s_export_browser.ts 4571 xr_studio_pf26srv`: **66/66, exit 0** (T8: setup, label "More actions: Cleo… Sample, CL-00001", empty Why refused, real download holding the client, Case Officer 403 and no More).
* `journeys/j_34.ts pf26srv 4571`: **19/19, exit 0**.
* Probe (my own Playwright script, kept in the scratch folder): 400/1024/1440 sideways 0, axe 0 serious, keyboard as D13, 0 page errors. `tsc --noEmit` (web) clean.
* `graph.mjs`: G1 0, G2 0, G4 0, G5 0. G3 still lists `GET /front-office/people/:personId/exports/allowed`, `…/:id`, `…/:id/download` as "no page uses it".
  That is the graph tool's reading of `person-export/api.ts`, and it was there before this diff. Tests reach those routes (T8, W5).

## Questions (left-out work, for the Lead's X-row or register)
* qa's `tests/qa/qa_r134_walk.ts:192` does not parse (unescaped quotes, per the PR body). The file belongs to qa, and this PR leaves it alone.
* The 403 detail names the key `agent/data-export:request` (qa's report, "Later"); unchanged here.
* j_34 walks at 1440 px only; qa's walk did 400/1024/1440. My probe covers the client page at the three widths.

## Not checked
A real screen reader; an intended user's unaided walk (D17, D20); a company client in the browser (the Sample seed has none;
the `!personId` path read in `export-menu.tsx:30`); a second run of each check on a second fresh copy (the builder ran each twice).

Journey score (one per check): **9.5/10, pass** (`journey-test-reviewer-2026-12-05-part2.md`).

Reviewer: Approve 0b101a941d5655ae2cf938c26a6ffaa5d7b86d90

## Round 2 (diff only, `git diff 0b101a941d..463892b76d`; head 463892b76ddc0214b77dfbbc211c2870736a9bbd)
**0 Important, 0 Nit, 0 Pre-existing.** The diff changes two tests and some records. No product code changed.
* Nit 1 **fixed (root cause)**. `j_34.ts:93-103`: `openClient` no longer falls back to the address; it clicks the list's own link or
  nothing. W1 (`:115-116`) now also requires `fromList`, so a list that stops linking turns W1 red. When the link is missing, W6's later `openClient` also lands on no record and fails.
* Nit 2 **fixed (root cause)**. `j_34.ts:182` (W5) and `check_pf26s_export_browser.ts:283` (T8, Case Officer) wait for `[data-client-page]`.
  Both assert it is there before they count "More". The labels now say the person "sees the record but no More", which matches my round-1 screenshot.
* Records: the PR body now lists the second runs, the client page's own suite (33/33), the Nit answers and the mutation run, and `pr-comments.md` holds the round-1 line.
  The committed `review-part2.md` and `journey-test-reviewer-2026-12-05-part2.md` match my round-1 files byte for byte.
* Not re-run by me this round. The change is in the tests only and reads correctly. The builder reports 66/66 and 19/19 twice on fresh copies, and that the
  mutation makes both checks exit 1.
* Journey score unchanged at **9.5/10, pass** (the half point is the Download link's padding, in a component this PR leaves unchanged).

Reviewer: Approve 463892b76ddc0214b77dfbbc211c2870736a9bbd
