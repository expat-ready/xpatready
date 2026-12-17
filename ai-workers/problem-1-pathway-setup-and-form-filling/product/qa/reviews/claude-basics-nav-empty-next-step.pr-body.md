Title: screens: BASICS-SWEEP-NAV N10 — empty Clients, Prospects and Employers each offer the next step

Item: none (qa basics sweep, lane BASICS-SWEEP-NAV). No migration, no shared contract, no schema, no money or permission change, no new screen.

## What and why
**N10 (Minor).** On a firm's first day three lists are empty, and each says how a record appears but gives no way to go and do it:
* Clients: "No clients yet. A client appears when a prospect is won." Now adds **Open Prospects** (`/front-office/pipeline`).
* Prospects (the pipeline): "No prospects yet. Engage a lead to start one." Now adds **Open Leads** (`/front-office/leads`).
* Employers: "No employers yet. A company becomes an employer here when it is added as a client." Now adds **Open corporate prospects** (`/front-office/pipeline?type=corporate`, the pipeline's Corporate view).

The words are unchanged; each gets one link, in the pattern the app already uses for a notice's way on (`action={<Link className="whitespace-nowrap text-text-link underline" …>}`, as `runtime/clients.tsx`'s own "Back to cases"). A search or filter with no match keeps its own way on (Clear search, Show all clients), never this link. The full sweep list is in `product/qa/basics-sweep/BASICS-SWEEP-NAV.md` (on the lane's first PR, #7589).

**Files.** `runtime/clients.tsx` (one line; #7540 changes lines 180 and later of this file, three unchanged lines away), `modules/front-office/sales/pipeline-page.tsx` (one line), `runtime/employer-page.tsx` (one line), new `tests/check_basics_nav_empty_next_browser.ts`, two row fragments.

Duplicate check: searched the open PRs (REST: titles, bodies, changed files) and `qa/BUGS.md` for these empty-state words and "next step": none. #7007 (wording) and #7525 (Sales frame) do not touch these lines.

## Done when, with evidence
Isolated copies, never :4400, cloud session, 17 Dec. US$0, no model call. Sample firm, empty on a fresh copy.
* `tsx studio/tests/check_basics_nav_empty_next_browser.ts <port> <db>`
  * on main's code (:4477): **6 FAIL**, 2/8 passed: no next-step link on any of the three pages, Owner and Case officer.
  * on this head (:4478, `xr_studio_basicsempty`): **16/16 passed, exit 0**, twice: each link is there for both roles and lands on its page's heading (Pipeline, Leads, Pipeline on `?type=corporate`); fail guard: a Clients search with no match shows Clear search and no next-step link.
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

Hand-over: state: draft, built and checked on isolated copies, not reviewed; what ran: the new check on main's code (6 FAIL) and on this head (16/16, twice); next step: a fresh reviewer's verdict on this head, then the ready opener.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs8gceD5d3xY9W4oCs
