# qa capability R1.120 — 7 Dec 2026 IST (our global templates, after PF-120 part 3b)

**Run.** Mode `capability R1.120`, asked by Lead 43 after #5512 (PF-120 part 3b: our console's Templates page) merged at 04:31 IST 7 Dec. Cloud qa, Opus 5.5 medium. Live AI off, US$0, demo inbox only. Main tested: **00a09e699** (origin/main's head, #5512's merge). Each walk and suite on its own fresh isolated copy, started and stopped in one command. Never :4400.

**Done when, narrowed by P-916 (5 Dec).** P-916's words: "staff draft and publish a template with refusals and versions, 'Send me a test' to the sender only (clause 2, the 7-day notice, to later)". It is applied to the row's text in `qa/CAPABILITIES.md` this round. Clauses now: (1) our staff draft and publish a template with refusals and versions; (2) a test send reaches the sender only. PF-120 part 2 (the notice) and part 4 (the firm's side) are R1.120-later.

## Verdict
**Not built → Partial. Both clauses are confirmed on screen; Works is held for P-339 only.** Parts 1 (#5276), 3a (#5446) and 3b (#5512) are on main.

**P-339 is not met yet.**
* #5512's body had no `Completes:` line, so item-proof run 47713655684 on 00a09e699 skipped `prove`.
* No `tests/journeys/j_120.ts` existed, so walks run 47713655715 walked nothing.
* This PR adds `j_120` and carries `Completes: R1.120`. When it merges, item-proof walks R1.120 on main on GitHub's runners. qa then reads that verdict and moves the row to Works (the R1.116 route, #5421).

## Clauses
| # | Clause | Status | Evidence (j_120, by screens) |
|---|---|---|---|
| 1 | Our staff draft and publish a template with refusals and versions | **confirmed** | See the walk below. |
| 2 | a test send reaches the sender only | **confirmed** | "Send me a test" names only the signed-in person's address. The test reaches only their demo inbox, "[Test] Booking confirmed for Sample …". The Owner's inbox gets nothing. One ALLOWED audit line. |

The clause 1 walk, step by step:
1. A Content publisher opens Templates from the console menu and opens a template.
2. Save draft keeps a draft and publishes no version.
3. Publish with no change note is refused on its field.
4. A field the template lacks is refused on the body field: "{{ case_ref }} is not a field of this template." (aria-invalid, text kept, nothing published).
5. Fixed and published: version 1, with a French and Japanese note kept exactly.
6. "Save and publish" publishes version 2, and version 1 reads Superseded.
7. Roll back with no reason is refused. With a reason it publishes version 3 (a rollback of 1), and the older versions are listed newest first.
8. Walls:
   * An ExpatReady email is read-only to a Content publisher, and a forced publish is 403 PLATFORM_OWNER_ONLY.
   * Support has no Templates entry and reads the no-key words.
   * The Platform Owner publishes the ExpatReady email at 1024, told "applies to every send at once".

**Next capability's first step (gate A).** A firm's Owner reads the ExpatReady email just published (`/api/platform/global-templates/<key>`): 200, read-only, version 1, the Owner's wording. PASS.

## Evidence (`2026-12-07-capability-R1.120-run/`)
| What | Result |
|---|---|
| `walk.mjs j_120`, walk 1 (headless) | 19/19 (`j120_walk1.txt`) |
| `walk.mjs j_120`, walk 2 (headless) | 19/19 (`j120_walk2.txt`) |
| `HEADED=1 xvfb-run walk.mjs j_120`, walk 3 (headed) | 19/19 (`j120_walk3_headed.txt`) |
| check_pf120_templates (parts 1, 3a: refusals, rollback, test send, walls) | 38/38 twice (`suites_run{1,2}.txt`) |
| check_pf120_templates_browser (part 3b: filters, stale tab, compare and move, keyboard, axe at 1440 and 1024) | 40/40 twice |
| axe-core WCAG 2.2 A/AA in j_120: catalogue, refusal, test dialog (1440), ExpatReady email workspace (1024) | 0 violations each |

**A setup fault, not an app fault.** This container's PostgreSQL had stopped since the last round. I started it with `pg_ctl` on the cluster `cloud-setup.sh` made. No bug row.

## Bugs: 0 new · 0 Blocker · 0 Critical · 0 Major · 0 Minor

## Not tested
* No walk on the shared demo (cloud lane).
* 400 px and 200 % zoom were not walked; the page is our staff console, and only 1440 and 1024 are in the suites and j_120.
* No c8, graph or full suites (capability mode).
* The 7-day notice and the firm's side are R1.120-later (P-916).

## Questions for the tech lead
1. #5512's body did not carry `Completes: R1.120` (its question 1 asked you to add it). This PR carries it instead, with the new `j_120`. Is that the route you want? The alternative is a by-hand item-proof run on #5512 once this PR's `j_120` is on main.

## Suggestions
* A builder PR that finishes a row should carry its `Completes:` line and its `j_<n>` journey, so the merge proves itself. *Needed for the proof* · *Scaffolding*.
