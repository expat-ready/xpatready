Title: screens: bug cluster G — one formatter for dates, times and phones in the firm's zone (QA-613, QA-330, QA-1129; QA-1310 part)

No migration. No shared contract in `contracts/` changed. New staff route `GET /api/platform/clock` (the firm's zone, any signed-in staff). US$0; live AI off.

Brief CL-G (Lead 19, 18 Dec), founder decisions P-1111 (standard time 6 h), P-1113, P-1114 (one cluster = one PR; rows labelled, never deleted). Source: `reports/2026-12-18-bug-clusters.md` cluster G (in the private records; not readable from this cloud lane) and each row in `qa/BUGS.md`.

## Root cause
No single formatter in the firm's time zone: `toLocaleString()` and per-page helpers each format their own way, mostly in the browser's zone.

## Plan (on origin/main 7a08605c)
1. `web/src/lib/format.ts`: `dateWords`, `dateTimeWords` ("2 Dec 2026, 06:46", always a named zone), `zoneWords` ("Toronto time"), `ymdIn` (the firm's day), `phoneWords` ("416 555 0100"). `web/src/lib/firm-zone.ts` `useFirmZone()` reads `GET /api/platform/clock` once per session. Carried forward from closed #7005 (ONE-FORMATTER, reviewed to Approve on 38683b56af, closed unmerged 17 Dec), its money pages (QA-813) left out: not in this cluster.
2. Each row through it (table below).
3. `tests/check_cluster_g_one_formatter.ts`: browser, 1440 and 390, one line per row, in a browser zone that differs from the firm's.

| Row | State on main 7a08605c | This PR |
|---|---|---|
| QA-613 | open: `sales/time.ts` and the retainer pages format in the browser's zone | Fixes: every `arrivedLabel` caller (10 pages, Leads included) and the retainer pages through `dateTimeWords(iso, firmZone)` |
| QA-330 | open: Ready to file "Make a new copy" vs Prepare's "Generate a new copy" (the date part was fixed by #7449) | Fixes: the fallback line reads "Generate a new copy under Prepare application." |
| QA-1129 | open: a phone as one block "4165550100" on the case page | Fixes: the case page's answers (`runtime/questionnaire.tsx` `shown()`) write a phone, and a phone or fax asked as text, through `phoneWords`: "416 555 0100", "+1 416 555 0100". Display only: the stored and sent value is unchanged |
| QA-1310 | Home caption fixed by #7449; six date shapes remain | Part: every "Times in …" caption through one `zoneWords` (Tasks' "UTC" vs "Etc/UTC" now one); the case page's shapes are in `runtime/cases.tsx` (serial chain, out of bounds): follow-up line below |
| QA-922 | fixed on main by #7449 (awaits qa retest) | routed through `format.ts` (same words) |
| QA-1365 | fixed on main by #7449 (awaits qa retest) | routed through `format.ts` (same words) |
| QA-311 | fixed on main by #7449 (awaits qa retest) | nothing more |
| QA-407 | fixed on main by #7693 (BB-A, awaits qa retest) | dropped, per the brief |

## Done when; stop after 3 tries
* `tests/check_cluster_g_one_formatter.ts` (browser at 1440 and 390 px, browser zone Asia/Tokyo, firm America/Toronto; one line per row): 26/26, exit 0, three runs on the isolated copy `clg` :4481 (head 95da89bb6a).
  * QA-613: the lead page's Arrived reads "1 Dec 2026, 22:30" (the firm's day), never "Dec 2, 2026, 12:30 p.m." (the browser's), at both widths.
  * QA-1129: the case page's Agent view (The representative) reads "Area code and telephone number 416 555 0100", never "4165550100", at both widths.
  * QA-1310: Home, Tasks, Team and Terms name a zone one way ("Toronto time"; "UTC" for Etc/UTC); Team's caption at both widths.
  * QA-330: Ready to file's out-of-date line says "Generate a new copy under Prepare application.", never "Make a new copy".
  * QA-922, QA-1365, QA-311 (fixed by #7449): the same words, now through the formatter.
  * axe-core (WCAG 2.2 AA) 0 serious or critical and no sideways scroll on the lead page, the Team page and the case page, at 1440 and 390 px.
* `tests/check_one_formatter.ts` (pure, carried from #7005 without its money lines): 14/14, exit 0.

Mutation: main 7a08605c's 22 changed source files put back (only the new `lib/format.ts` kept, so the check loads), web rebuilt, copy restarted -> `tests/check_cluster_g_one_formatter.ts` 15/26, exit 1; the 11 failing lines are QA-330 (2), QA-1310 Etc/UTC (1), QA-613 (4, both widths), QA-1129 (4, both widths). Restored: 26/26, exit 0.

Docs read: none (no new library API; `Intl.DateTimeFormat` `formatToParts` with `timeZone`, already used in this app)

## Explainer
What changed: there is now one formatter, `web/src/lib/format.ts`. A date with a time reads "1 Dec 2026, 22:30" in the **firm's** zone (read once per session from the new `GET /api/platform/clock`, `useFirmZone()`), never the browser's; a zone caption reads "Toronto time" everywhere; a North American phone reads "416 555 0100". The front-office pages (Leads, a lead, Pipeline, a prospect, identity and conflict checks, export, retainers) and the case page's answers use it; the Team, Terms, Home and Tasks helpers that #7449 wrote per page now call it, with the same words.
Why: STANDARDS (times in the firm's zone, one date format) and UXL-07 (long numbers chunked); the server's rules already act on the firm's day.
What could break: (1) a front-office time read in a browser outside the firm's zone now shows the firm's time (in Toronto nothing changes); while the zone loads (one request per session) the label reads "…". (2) the retainer pages' dates change shape from "Dec 2, 2026, 6:46 a.m." to "2 Dec 2026, 06:46". (3) Tasks names Etc/UTC "UTC" (was "UTC time"). (4) a phone on the case page gains spaces; what is stored and what is written on the forms is unchanged.

On the demo: http://localhost:4400 — Front office › Leads › any lead: Arrived reads the firm's time; Cases › a Visitor visa family case › Agent view › The representative: "Area code and telephone number 416 555 0100".

Card unchanged: web-shell (`web/src/MODULE.md`): `lib/format.ts` and `lib/firm-zone.ts` are shared words under its `lib/*`; the route's line is `api/src/platform/MODULE.rows/CL-G.md`.

Not fixed here (follow-up lines for the tech lead):
* QA-1310's remaining date shapes ("Dec 15, 2026" on Cases, "2026-12-15", "15 Dec, 10:14" and "Dec 15, 2026, 10:14 a.m." on the case, "today at 10:13 a.m." in Configurator, the demo inbox, the console) are in `runtime/cases.tsx` (serial chain: stay out, per the brief; also held by open #7679, #7634, #7627, #7484) and four other areas: one follow-up row per area through `lib/format.ts`. So this PR does not say Fixes QA-1310.
* QA-407: fixed on main by #7693 (`runtime/bug-batch-a.ts` `torontoWhen`, Toronto fixed, not the firm's setting); left to the qa retest, per the brief.
* QA-813 (money days): #7005 had it; not in cluster G.

Duplicate check: searched open PRs (46: bodies and changed files, REST), every origin branch name, `BACKLOG*.md` and `qa/BUGS.md` for each row id and file. Found: closed #7005 / branch `claude/runtime-one-formatter` (same root cause; carried forward here), open #7484 names QA-1129 only as left to that branch (a Question for the tech lead on this PR), BACKLOG row FIRM-ZONE (QA-613; its waits #6796 and #6879 are closed). No open PR touches any file here.

Fixes QA-613
Fixes QA-330
Fixes QA-1129

Checks run here: `run-suites.sh --changed origin/main..HEAD` (see below), `graph.mjs --check` exit 0, `count-any.mjs` 413 = base 413.

## Questions
(posted as PR comments: the closed #7005 carried forward; #7484 names QA-1129 as left to #7005's branch)
