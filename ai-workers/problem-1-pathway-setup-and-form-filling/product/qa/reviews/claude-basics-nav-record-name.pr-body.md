Title: screens: BASICS-SWEEP-NAV N9 — a lead's and a prospect's trail and tab carry the person's name, not "Lead"

Item: none (qa basics sweep, lane BASICS-SWEEP-NAV). No migration, no shared contract, no schema, no money or permission change, no new screen.

## What and why
**N9 (Minor).** A lead's place line read "Sales › Leads › Lead" and a prospect's "Sales › Pipeline › Prospect", whoever it was. The workspace tab takes its label from the last crumb, so every lead's tab read "Lead" and every prospect's "Prospect": the tab never matched the page's heading (the person's name), and leads opened one after another could not be told apart in the tab row.

Now `LeadPage` and `ProspectPage` read the record their body already fetched (same query key, `enabled: false`, so no second request) and end the trail with the same name the heading shows: the lead's given and family names; the prospect's company name, else the person's name. While the record loads, or when it does not exist, the crumb stays "Lead"/"Prospect" (the not-found page keeps "Sales › Leads › Lead").

**Files.** `modules/front-office/sales/lead-page.tsx` (3 lines), `modules/front-office/sales/prospect-page.tsx` (4 lines), new `tests/check_basics_nav_record_name_browser.ts`, a row fragment. The full sweep list is in `product/qa/basics-sweep/BASICS-SWEEP-NAV.md` (on the lane's first PR, #7589).

Duplicate check: no open PR changes `lead-page.tsx` or `prospect-page.tsx` (REST, changed files of the open PRs); #7525 changes the Sales frame itself, not these crumbs.

## Done when, with evidence
Isolated copies, never :4400, cloud session, 17 Dec. US$0, no model call. Leads are added through the product's own Add a lead panel, one is engaged through Engage.
* `tsx studio/tests/check_basics_nav_record_name_browser.ts <port> <db>`
  * before (:4470, main's code plus #7589's one Place change, which does not reach the Sales frame): **4 FAIL**, 3/7 passed (a second run on the same copy: 2/7): trail ends "Lead"/"Prospect", the tab reads "Lead".
  * on this head (:4479, `xr_studio_basicsname`): **7/7 passed, exit 0**, three runs: both leads' trails end with their names, the shown lead's tab reads its name and no tab reads "Lead", Engage lands on the prospect whose trail ends with its heading; fail guard: a lead address that does not exist keeps "Lead".
* `tsc -p web` clean; eslint clean on the changed files.

## Screenshots (1440 px, the Owner; before, then after)
Lead:
![lead before](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-record-name/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n9-before-lead%401440.png)
![lead after](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-record-name/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n9-after-lead%401440.png)

Prospect (after Engage):
![prospect before](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-record-name/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n9-before-prospect%401440.png)
![prospect after](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-nav-record-name/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-NAV/design/n9-after-prospect%401440.png)

## On the demo
Open Leads, open any lead: the tab and the trail read the lead's name; Engage it: the prospect's tab and trail read the same name.

Cost: US$0. Module cards: row fragment `web/src/MODULE.rows/BASICS-SWEEP-NAV-N9.md` names the entry points and the new check. (`api/src/MODULE.cases.md` is 41 lines on main; not this PR's.)

## Questions
None.

Question for the tech lead: fresh reviewer please

Hand-over: state: draft, built and checked on isolated copies, not reviewed; what ran: the new check before the fix (4 FAIL) and on this head (7/7, three runs), tsc and eslint; next step: a fresh reviewer's verdict on this head, then the ready opener.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs8gceD5d3xY9W4oCs
