# CORP-NAV (R1.80, P-1040) break report

Breaker, 16 Dec. Commit `5ef35cdfc7db25dfa7c0239e629b91d1a39abe35` on `claude/screens-corp-nav`. Isolated copy `corpnavbrk` on :4444 (`AI_LIVE=off PLATFORM_IDENTITY=local`), stopped and dropped at the end. Sample firms only, US$0.
Seed (SQL, as the row's own test does): Sample firm on a corporate-10 plan and a corporate-0 plan in turn; five worker cases opened through the app (W1 by a CASE_LINKED position, W2 and a closed W3 by WORKER_PERMIT links, W4, OTHER); employer E1 (file F1), E2 (a second file that also names W1), E3 (a 200-character name with an HTML tag, Arabic text and no spaces), a Company with no job, a Person client with a job file, sample-solo's own employer, plus rows that cross firms (written with constraints off). Then 205 more Company clients.
Screenshots (git-ignored): `product/screens/CORP-NAV/screenshots/brk-*.png`.

## Findings

### Minor 1: a long employer name pushes the employer page sideways at every width
- Steps: open `/corporate/employers/<E3>` as the Owner at 1440, 1024 and 375 px. E3's name is 200 characters, and its longest word has no spaces. The database check `case_client_display_name_check` allows this name.
- Actual: `document.documentElement.scrollWidth` is 2301 at 1440, 2285 at 1024 and 2069 at 375, so the page scrolls sideways. The h1 runs past the page edge. The crumb trail wraps correctly. The list, the case line ("Employer: …") and `/clients/<E3>` stay inside the page (no sideways scroll).
- Expected: the heading wraps (`[overflow-wrap:anywhere]`), as the list link and the case line already do. EXPERIENCE: no sideways scroll at 375 px.
- Where: `web/src/runtime/employer-page.tsx:91` (`<PageScaffold title={v.employer.name}`; the heading has no wrap rule). Evidence: `brk-hostile-employer-1024.png`, `brk-hostile-employer-375.png`.

### Minor 2: a firm without the module briefly sees "Corporate › Employers" before Page not found
- Steps: put the firm on the corporate-0 plan and delay the read by 2.5 s. Then go straight to `/corporate/employers/<E1>`.
- Actual: until the 404 arrives, the frame shows "Back · Corporate › Employers › Employer" (`brk-off-before-404.png`). After that it shows the Page not found body. `/corporate/employers` shows the "Employers" crumb and heading the same way while its read is loading.
- Expected: no Corporate wording on a firm without the module. Hold the crumbs and heading until the read answers (the menu already does this: it stays false while asking).
- Where: `employer-page.tsx:62` and `:88`. The crumbs are drawn before `q.data` or `q.error` exists. `groupOf` also puts "Corporate" first because `nav-config.ts` defaults `work` to `[...WORK_MENU, ...CORPORATE_MENU]`.

### Minor 3: staff without agent/case:show get an Employers page, not Page not found, on a firm without the module
- Steps: remove `agent/case:show` from CASE_OFFICER and put the firm on corporate 0. Sign in as user-O and open `/corporate/employers` and `/corporate/employers/<E1>`.
- Actual: all four reads answer 403 MISSING_PERMISSION before the module check runs. The page shows the h1 "Employers" (or "Employer"), the crumb "Corporate › Employers" and the notice "You do not have access to cases". Page not found never appears (`brk-noshow-off.png`). The menu correctly has no Corporate section.
- Expected (row: "its address shows the not-found body" on a corporate-0 plan): Page not found, whatever the person's keys. No seeded role lacks case:show, so this needs a custom role to happen.
- Where: the guard order. `@PermissionKeys("agent/case:show")` at `api/src/case-delivery/corporate/employers.ts:134/137` runs before `on()`. The 403 branch is in `employer-page.tsx:42-45`.

### Minor 4: a tab left open keeps the Corporate menu entry after the plan drops the module
- Steps: open Employers with the module on, switch the firm to corporate 0, then go back and forward in the same tab.
- Actual: the pages now show Page not found, so no employer data is shown. The Corporate › Employers menu entry stays until the 60 s cache runs out or the page reloads (`brk-stale-off.png`). One more case: if you go back within the app-wide 2 s `staleTime` of the list's last read, the cached list (names and counts) is drawn again with no new read.
- Expected: the menu entry goes when the page learns the module is off (for example, mark the module query stale on any corporate 404).
- Where: `web/src/modules/platform/frame.tsx:86` (`staleTime: 60_000`).

### Minor 5: if the menu's module read fails once, the Corporate section is gone with no retry
- Steps: with the module on, make GET `/api/runtime/corporate` answer 500.
- Actual: the menu has no Corporate group, but the pages work (16 rows). `retry: false`, and the section does not come back until the page is remounted or reloaded.
- Expected: one retry, as the app-wide default does (`retry: 1`), so a passing error does not hide a paid module. The documented choice is "false when it cannot be read", so I rank this Minor.
- Where: `frame.tsx:86`.

### Minor 6: a worker case named by two employers' files shows only one employer
- Steps: W1 is named by F1 (E1, by position) and by F2 (E2, by link). Read `/runtime/cases/<W1>/corporate-employer`.
- Actual: the case gives only E1 (the oldest file, `employers.ts:117` `findFirst`), yet E2's page lists W1. Its "Employer filing" column shows F2. Going from E2 to W1 and back with the case's link lands on E1.
- Expected: the case names every employer whose file names it, or says there are more. The row says "each worker's case shows its employer". The data model allows more than one.

No Blocker or Major found.

## What held
- Module off: GET `/runtime/corporate` gives `{on:false}`. The list and the one-employer read give 404 NOT_FOUND, with no name and no id (also for a malformed id). The menu never had the section at any point during load (a MutationObserver saw no `[data-nav-group="corporate"]`). `/corporate/employers`, `/corporate/employers/<id>`, the trailing slash, `/corporate` and `/corporate/employers/zzz` all show Page not found with the staff frame and the title "Page not found · ExpatReady". The case read gives `{employer:null}` (200, as the row's test sets; it reveals nothing) and the case page has no line.
- Module on: the menu shows Corporate › Employers after Clients and cases (it pops in once the read answers, with no flash on firms without it). The list counts files and worker cases, and a case named by both a position and a link is counted once. The closed W3 is listed as "Closed".
- Cross-firm: Firm A's Owner gets 404 for the sample-solo employer and its case. sample-solo gets 404 for Firm A's case. Firm A's worker case linked from sample-solo's file (a row written with constraints off) is not shown to Firm A, and the employer page drops a sample-solo case linked from Firm A's file. The database refuses such rows anyway: composite (id, firm_id) foreign keys on `corp_position` and `corp_case_link`, a `from_case` that must be a `corp_job`, and `corp_position_permit_case`, which refuses a position that links to its own file.
- A Person client's id at the employer read gives 404 even when it has a job file. A Company with no filings shows empty states.
- Visibility: a Case officer without `view.all` sees their own case in full. Cases that are not theirs (and the file) appear by number only, with `id:null`, `worker:null` and "not shared with you". The case read for a case they cannot open gives 404.
- Auth: no token, `x-actor` only (client persona, user-P) or a forged token gives 401 on all four reads. A bearer token plus another firm's `x-actor` still answers for the token's firm. The client persona's case page has no employer line. POST gives 404.
- Ids: upper-case uuids work. SQL-like input and the nil uuid give 404. A 20,000-character id gives 431 from the server, before the app.
- Read-only: row counts and the insert/update/delete counters on `corp_case_link`, `corp_position`, `corp_job`, `runtime_case` and `case_client` were the same before and after every probe run.
- Cap: with 221 Company clients the list has 200 rows, `more:true` and "Showing the newest 200 employers. Find an older one in Clients." The API answers in about 20 ms (24 KB) and the page renders in about 1 s.
- Hostile name: no script ran (no dialog, no `<img>` in main), and the Arabic text renders in order. The list, the crumb trail and the case line wrap without sideways scroll at 1440, 1024 and 375 px. At 720 px (200 % zoom of 1440), E1 has no sideways scroll.
- Errors: when the network drops, the list and employer pages show "This page could not be read" with Try again, and Try again restores them. A malformed 200 body shows the same notice. If the case-line read fails, the line is simply left out and the Overview stays intact.
- Keyboard: Tab reaches Employers in the menu, Back, the crumb, Open the client record and each case and filing link, with a visible 2 px focus ring. Enter on the case's employer link opens the employer page.
- Recording mode (`?recording=on`): no Demo group and no Sample banner on Employers, the employer page or the case page (`brk-rec-employers.png`).

Verdict: no Blocker, no Major; 6 Minor. CORP-NAV holds its contract at commit 5ef35cdfc7db25dfa7c0239e629b91d1a39abe35.
