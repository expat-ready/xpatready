# qa capability R1.43 — 7 Dec 2026 IST (Google calendar sync, after FO-3s6)

**Run.** Mode `capability R1.43`, asked by Lead 43 after #5490 (FO-3s6: the Google calendar bound off local) merged at 01:16 IST 7 Dec. Started by Founder desk 2. Cloud qa, Opus 5.5 medium. Live AI off, US$0, no Google call. Main tested: **4542b80ca1** (origin/main's head, #5490's merge). Two fresh isolated copies, each started and stopped in one command (qa43_1 :4477, qa43_2 :4478, `PLATFORM_IDENTITY=local`). Never :4400.

**Done when (narrowed by P-916, 5 Dec: "R1.43 Google only (Outlook to later; no clause dropped)").** A busy event in the connected Google calendar blocks the slot within minutes; a booking appears there; disconnecting stops both. Outlook (FO-3s3) is R1.43-later.

## Verdict
**Not built → Works.** All parts on main: FO-3s1 (tables and port), FO-3s2 (Google adapter), FO-3s4 and FO-3s5 (#5322: busy blocks, bookings written, My account › Calendar), FO-3s6 (#5490: Google bound off local, a partial grant named). FO-3s3 (Microsoft) is out of Release 1 by P-916. All 3 clauses confirmed.

**P-339 holds.** Walks run [47693542319](https://github.com/expat-ready/xpatready/actions/runs/47693542319) on main 4542b80ca1 (GitHub's runners): job `walk j_43` **16 PASS, 0 FAIL** (read from the job log; the artifact's blob host is refused by this container's proxy). The item-proof run on the same sha (47693542322) skipped `prove`, so the walks run is the evidence.

## Clauses
| # | Clause | Status | Evidence |
|---|---|---|---|
| 1 | A busy event in the connected calendar blocks the slot within minutes | **confirmed** | j_43 C1: the host connects through the stand-in sign-in page on screen; a busy time on an unticked calendar does not block; once ticked, exactly that public slot goes; booking it on the public door is refused (409 "That time is not available") and nothing is saved. "Within minutes": check_fo3s4 (1) keeps busy blocks 60 s, and a booking re-reads busy fresh and is refused (409 SLOT_TAKEN). |
| 2 | a booking appears there | **confirmed** | j_43 C2: a public booking is written to the host's booking calendar as "Free consultation (Sample) — <booker>", with no email or phone; its event row is WRITTEN. |
| 3 | disconnecting stops both | **confirmed** | j_43 C3: Disconnect asks first in the concept's words; the page then says Not connected and the tokens are deleted; the slot is back on the public page; a booking made after it is not written. |
| walls | (not a clause) | pass | The Owner sees and disconnects only their own; a path naming the host is a not-found; an abandoned sign-in stores nothing. |

## Evidence (`2026-12-07-capability-R1.43-run/`)
| What | Run 1 | Run 2 |
|---|---|---|
| j_43 (fresh isolated copy each) | 16/16 (qa43_1 :4477) | 16/16 (qa43_2 :4478) |
| check_fo3s1_calendar_schema | 57/57 | 57/57 |
| check_fo3s2_google_adapter (recorded Google replies) | 83/83 | 83/83 |
| check_fo3s4_calendar_sync | 70/70 | 70/70 |
| check_fo3s5_calendar_browser (axe, keyboard) | 24/24 | 24/24 |
| check_fo3s6_google_binding | 27/27 | 27/27 |
| check_fo3sr_routes | 29/29 | 29/29 |
| walks 47693542319 on main (GitHub) | j_43 16/16 | — |

`run-suites.sh --only` exit 0 both times. The `qa/built/` notes FO-3s4, FO-3s5 and FO-3s6 are removed (re-scored here).

**A setup fault, not an app fault.** The first two walk attempts stopped at "start the demo database first": this container's PostgreSQL cluster had stopped after the previous round. Started it with `pg_ctl` on the cluster `cloud-setup.sh` made, re-applied migrations, then both walks ran. No bug row.

## What Works rests on (read before relying on it)
* The walks use **CalendarPort's fake** through the copy's stand-in provider pages (local only). The real Google adapter is proven by recorded Google replies (check_fo3s2, check_fo3s6), not by a live Google account. This is the same standard as the other outside-service rows scored Works (R1.48 sending, R1.61 payment on the fake rail).
* **No person can connect a real Google calendar anywhere yet.** Staging stays NOT_BOUND until the founder sets `STUDIO_PUBLIC_URL` on staging's task and registers its redirect address on staging's Google client (FO-3s6 Done when 7, manual, not a merge blocker). Production waits on PF-19gg and Google's own review. That staging walk with the Google test user is the remaining proof for launch day.

## Bugs: 0 new · 0 Blocker · 0 Critical · 0 Major · 0 Minor

## Not tested
No headed walk and no shared-demo walk (cloud lane, no display). No c8, graph or full suites (capability mode). No live Google call (US$0; staging not bound). 400/1024/1440 px and 200% zoom only as far as check_fo3s5's own steps cover them.

## Questions for the tech lead
1. Works here is on the fake and recorded Google replies, as for R1.48 and R1.61. Should R1.43 also carry a launch-day hold until the staging walk with the Google test user (FO-3s6 Done when 7) passes? Recommendation: keep Works and track the staging walk as the founder's two steps plus one qa walk.

## Suggestions
* Once staging has `STUDIO_PUBLIC_URL` and the redirect registered, a qa walk of J-43 C1-C3 on staging with the Google test user. *Needed for the proof* · *Capability*.
