Title: screens: BASICS-SWEEP-NAV N10 — empty Clients, Prospects and Employers each offer the next step

Item: none (qa basics sweep, lane BASICS-SWEEP-NAV). No migration, no shared contract, no schema, no money or permission change, no new screen.

## What and why
**N10 (Minor).** On a firm's first day three lists are empty, and each says how a record appears but gives no way to go and do it:
* Clients: "No clients yet. A client appears when a prospect is won." Now adds **Open Prospects** (`/front-office/pipeline`).
* Prospects (the pipeline): "No prospects yet. Engage a lead to start one." Now adds **Open Leads** (`/front-office/leads`).
* Employers: "No employers yet. A company becomes an employer here when it is added as a client." Now adds **Open corporate prospects** (`/front-office/pipeline?type=corporate`, the pipeline's Corporate view).

The words are unchanged; each gets one link, in the pattern the app already uses for a notice's way on (`action={<Link className="whitespace-nowrap text-text-link underline" …>}`, as `runtime/clients.tsx`'s own "Back to cases"). A search or filter with no match keeps its own way on (Clear search, Show all clients), never this link. The full sweep list is in `product/qa/basics-sweep/BASICS-SWEEP-NAV.md` (on the lane's first PR, #7589).

**Files.** `runtime/clients.tsx` (the empty notice's link, and since round 1 the search write: see below; #7540 changes lines 180 and later of this file, three unchanged lines away), `modules/front-office/sales/pipeline-page.tsx` (one line), `runtime/employer-page.tsx` (one line), new `tests/check_basics_nav_empty_next_browser.ts`, two row fragments.

Duplicate check: searched the open PRs (REST: titles, bodies, changed files) and `qa/BUGS.md` for these empty-state words and "next step": none. #7007 (wording) and #7525 (Sales frame) do not touch these lines.

**Round 1 (REVIEW-SWEEP-NAV, Changes on b220ce9).** The reviewer's check run crashed 2 of 2: on empty Clients, a click on Open Prospects soon after the list drew was undone 12 ms later. Cause, as the reviewer found: the list's debounced search effect wrote `?q=` with `replace` 300 ms after mount even when nothing was typed; a move is a transition, so the Clients page was still mounted and its write landed the person back on `/clients`. Fix: `runtime/clients.tsx` now writes the search only when it differs from what the address already holds (`if (w === wrote.current) return;`). The check now records a move that never arrives as a FAIL instead of crashing, clicks with no pause, and the nit is taken: the corporate check reads only `[data-pipe="CORPORATE"]` `aria-pressed="true"`, not the address.

## Done when, with evidence
Isolated copies, never :4400, cloud session, 17 Dec. US$0, no model call. Sample firm, empty on a fresh copy.
* `tsx studio/tests/check_basics_nav_empty_next_browser.ts <port> <db>`
  * on main's code (:4477): **6 FAIL**, 2/8 passed: no next-step link on any of the three pages, Owner and Case officer.
  * round 1, the round-1 check on b220ce9's app code (:4478, `xr_studio_basicsempty`): 16/16 once, then **1 FAIL** (15/16): "Open Prospects" ended on `/clients`, the reviewer's race.
  * round 1, on this head (:4478, `xr_studio_basicsempty`, fresh build): **16/16 passed, exit 0, 3 runs of 3**, no pause before any click. `check_csk1s_clients_browser.ts` (Clients' own check, search included) on its own copy (:4479): **33/33, exit 0**.
  * round 0, on b220ce9 (:4478): 16/16 passed, exit 0, twice: each link is there for both roles and lands on its page's heading (Pipeline, Leads, Pipeline on `?type=corporate`); fail guard: a Clients search with no match shows Clear search and no next-step link.
* `tsc -p web` clean; eslint clean on the changed files.

## Screenshots (1440 px, the Owner; before, then after)
Clients:
![clients before](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-empty-next-step/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n10-before-owner-clients%401440.png)
![clients after](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-empty-next-step/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n10-after-owner-clients%401440.png)

Prospects:
![pipeline before](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-empty-next-step/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n10-before-owner-front-office-pipeline%401440.png)
![pipeline after](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-empty-next-step/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n10-after-owner-front-office-pipeline%401440.png)

Employers:
![employers before](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-empty-next-step/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n10-before-owner-corporate-employers%401440.png)
![employers after](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-empty-next-step/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n10-after-owner-corporate-employers%401440.png)

## On the demo
The demo's firm has clients, so these states show on a new firm only: sign up a firm (or use an isolated copy), open Clients, then click Open Prospects.

Cost: US$0. Module cards: row fragments `web/src/runtime/MODULE.rows/BASICS-SWEEP-NAV-N10.md` and `web/src/MODULE.rows/BASICS-SWEEP-NAV-N10.md` name the new check.

## Questions
None. (Recommendation noted in the findings list: Clients' link says "Open Prospects" to match the menu's word, while the page it opens is headed "Pipeline", finding N4.)

Question for the tech lead: fresh reviewer please

Hand-over: state: draft, round 1 fix pushed for REVIEW-SWEEP-NAV's Changes on b220ce9, not re-reviewed; what ran: the check on b220ce9's app code (1 FAIL of 2 runs, the race), on this head 16/16 three runs of three, csk1s 33/33, tsc and eslint clean; next step: a diff-only round 2 verdict on this head, then the ready opener.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs8gceD5d3xY9W4oCs
