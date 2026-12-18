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
| QA-1129 | open: a phone as one block "4165550100" on the case page | (in progress) |
| QA-1310 | Home caption fixed by #7449; six date shapes remain | Part: every "Times in …" caption through one `zoneWords` (Tasks' "UTC" vs "Etc/UTC" now one); the case page's shapes are in `runtime/cases.tsx` (serial chain, out of bounds): follow-up line below |
| QA-922 | fixed on main by #7449 (awaits qa retest) | routed through `format.ts` (same words) |
| QA-1365 | fixed on main by #7449 (awaits qa retest) | routed through `format.ts` (same words) |
| QA-311 | fixed on main by #7449 (awaits qa retest) | nothing more |
| QA-407 | fixed on main by #7693 (BB-A, awaits qa retest) | dropped, per the brief |

## Done when; stop after 3 tries
(filled as the steps land)

Mutation: (filled at the end)

Docs read: none (no new library API; `Intl.DateTimeFormat` `formatToParts` with `timeZone`, already used in this app)

## Explainer
What changed: (filled at the end)

Duplicate check: searched open PRs (46: bodies and changed files, REST), every origin branch name, `BACKLOG*.md` and `qa/BUGS.md` for each row id and file. Found: closed #7005 / branch `claude/runtime-one-formatter` (same root cause; carried forward here), open #7484 names QA-1129 only as left to that branch (a Question for the tech lead on this PR), BACKLOG row FIRM-ZONE (QA-613; its waits #6796 and #6879 are closed). No open PR touches any file here.

## Questions
(posted as PR comments)
