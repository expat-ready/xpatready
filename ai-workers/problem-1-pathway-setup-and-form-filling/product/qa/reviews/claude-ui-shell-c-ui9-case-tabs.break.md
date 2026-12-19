# UI-9 case tabs — break pass (PR #7732, head a5f0156ce)

Isolated copy `brk_ui9` on :4481 (AI_LIVE=off, PLATFORM_IDENTITY=local, US$0), configured checkpoint, case SAMPLE-VV-FAMILY-1,
case officer unless stated. Builder's own check `check_ui9_case_tabs_browser.ts` re-run there first: 60 passed, 0 failed.
Scratch scripts: `/tmp/claude-0/s/155759722891/scratchpad/brkscripts/b1.cjs` … `b6.cjs`.

## Findings

**M1 (Must) — links to an answer line ("#a-…") no longer reach it.**
Did: on the Documents tab, the Eligibility card's fact links (`/cases/:id#a-<subject>-<fact>`, eligibility.tsx:251, :277)
and the addresses `/cases/:id#a-representative-representative-licensing_body` and `/cases/:id/documents#a-…` for a line
that exists on People's Agent view.
Expected: like IR-6's other in-page addresses (#agent-view, #s-…, #tab-…), land on People at that line.
Actual: stays on Overview / Documents; the line is not on the page (`getElementById` null). The same hash on
`/cases/:id/people#a-…` shows the line (top 128 px), so only the tab mapping is missing: `ANCHOR_PREFIXES` has `tab-`, `s-`,
`none-apply-` but not `a-` (case-tabs-rules.ts:71). Before UI-9 all panels were on one page, so the jump could land.
(One of the card's lines, `…-person-custody`, is not drawn on People either: that part predates UI-9.)

**M2 (Must) — the Documents badge disagrees with the Documents tab.**
Did: opened the case, waited for the badge read, opened Documents.
Expected (§11.3: "a count badge says what needs you (Documents 3 missing …)"): a badge matching what is missing.
Actual: no badge at all, while the Documents tab says "Request all missing for everyone (13)" and "0 of 3 received" per
person. The badge counts `kind === "document"` items of `/still-needed` (case-tabs.tsx:197-202), which is what the client
still owes (contracts/still-needed.ts:1-3); here it returns 73 answer items and 0 document items. Documents never
requested, the officer's own job, never show. The badge is never seen on the seeded case.

**m1 (Minor) — "Go to Forms" by keyboard drops focus to the page body.**
Did: Tab to "Go to Forms" at the end of Documents, Enter.
Expected: focus lands somewhere on the Forms tab (its heading or the tab), as a tab-row click keeps it on the tab link.
Actual: address and tab change correctly, `document.activeElement` is BODY (the focused button sits in the panel now
`hidden`: case-tabs.tsx:190, case-tab-sections.tsx:87). A screen reader hears nothing; the next Tab happens to reach
"Prepare application". Same for every Next: <tab> button.

**m2 (Minor) — every tab has the same page title.**
Did: read `document.title` on /, /documents, /forms, /notes.
Expected: each tab is its own address (§11.3), so the title names the tab (WCAG 2.4.2; the Back menu and history list).
Actual: all "C-2026-00001 · ExpatReady · Cases" (cases.tsx:536 names the case only).

**m3 (Minor) — `#findings` is half handled.**
Did: `/cases/:id#findings` (the Review tab's own slug as a hash).
Actual: stays on Overview with the hash; `#review` moves to /findings. case-tabs-rules.ts:90 tests `id === "findings"`, but
`findings` is not in `ANCHORS` (:61-69), so that branch never runs. No old link uses #findings today; dead code or a gap.

**m4 (Minor) — tab slugs are case-sensitive.**
`/cases/:id/Documents`, `/DOCUMENTS` show Page not found (cases.tsx:551), while `%64ocuments` and `/documents/` open
Documents. Consistent with "unknown tab → not found"; noted only because a hand-typed or mail-mangled link fails.

## What held
* Odd slugs: `/documents/`, `/overview/`, `/findings/`, `%64ocuments` open the right tab; `/steps`, `/documents%20`,
  `/documents/extra`, `/bogus` show Page not found; `/review`, `/review/`, `/questionnaire`, `/eligibility` keep their own
  pages (no tab row); `?tab=forms` ignored (Overview).
* Old anchors: `#documents`, `#notes`, `#review` → their tab without hash; `#forms-h`, `#agent-view` → tab with hash;
  `/documents#forms` → /forms, `/forms#documents` → /documents, `/notes#overview` → the case; `#nosuch`, `#steps`,
  `#Documents`, `#%E0%A4%A`, `/documents#` stay put, no error; Back never bounces to the old address.
* Case not found (`/cases/<zero uuid>/documents`, `/cases/zzz/bogus`): the not-found page, no tab row.
* Back/forward: Overview → People → Documents → Forms, 4× Back returns to the case list; reload on a tab keeps the tab.
* Scroll memory: Documents at 1500 px → Forms tab (opens at the row, 179) → Back → Documents at 1500 exactly;
  `#eligibility` via the On-this-tab list → Notes → Back: 3551 → 3571 (within the jump offset). Fold-out kept (builder's check).
* On this tab: list links move focus to the section heading and keep the address on the tab; scroll-spy marks follow,
  the tab row's current tab never changes on scroll.
* Keyboard: tab row in order Overview … Notes, then the list; Enter on a tab keeps focus on it; aria-current="page" only on
  the current tab; nav landmark "Case"; names are the plain labels (badge, when present, adds ", N documents missing").
* Widths: 320, 375, 390, 1024 px and 512 px (1024 at 200 % zoom), all 7 tabs: scrollWidth = clientWidth (no sideways page
  scroll); list hidden below 1024; fades and "more" per the builder's check.
* Roles: client (Client A) on /documents, /findings: "This page is for the case officer" with a link to their
  questionnaire; front office: "This case could not be opened"; other firm's solo representative: Page not found; content
  author: "Cases are worked by the firm"; second representative: the tabs. No role saw a tab row it should not.
* Release update: from Overview, Enter on "Move this case to Release 7" → /cases/:id/forms, Forms current, focus on
  "Moved to Release 7 on 18 Dec" (in view, 258 px); Back returns to Overview.
* Console: no page errors on any walk; one 403 on `/api/demo/status` per load (not UI-9's code).

Not tried: a case with little data (only the seeded case existed; creating one was outside the time box), switching
between two different cases in the same page.

## Builder's answer (on the next head)
- **M1 fixed:** `#a-…` (an answer line) now maps to People (`case-tabs-rules.ts` ANCHOR_PREFIXES). The Agent view then shows the line, focuses it and clears the used address (C6.4 (a), break m5). Tests: unit "breaker M1"; browser "every Eligibility link to an answer line opens the People tab" and "a line People draws is reached: in view and focused".
- **M2 fixed:** the Documents badge now uses the Documents tab's own checklist read (same query key, one request) and the rule "Request all missing" uses. Browser: "the Documents badge counts the documents the tab says are missing" (badge = the tab's number).
- **m1 fixed:** "Go to <tab>" moves focus to the new tab in the row. Browser check by keyboard.
- **m3 fixed:** `#findings` opens the Review tab at its top (unit).
- **m4 fixed:** tab names work in any letter case (unit).
- **m2 open (Minor):** each tab keeps the case's page title. The title is built from the frame's crumbs (`components/frame.tsx`, not this lane's: UI-10). Listed in the PR's Known gaps.
