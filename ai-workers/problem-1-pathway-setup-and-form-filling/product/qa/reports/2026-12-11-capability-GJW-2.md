# qa capability GJW-2 — golden-journey packs GJ15 and GJ11; GJ10–GJ15 in the scorecard (11 Dec 2026)

**Run:** qa lane, cloud, Opus 5.5 medium (P-788), US$0, live AI off, no keys. Branch `claude/exciting-gauss-jkmkb1` from main aaf689bc8 (app code unchanged; only tests and records). PR #6465. Row: BACKLOG GJW-2 (P-1001 (1)); after GJW-1 (#6412).

**Verdict:** GJ15 **pass** (its pack is passing, its walks join the nightly list). GJ11 **not passing on one copy**: every step is green alone, and the failure on one copy is a logged bug (QA-1076, Minor). Stopped on GJ11 after 3 tries, as the row says. Scorecard lists GJ10–GJ15.

## GJ15 Firm data export on exit — pass
`node studio/tests/journeys/golden/run-gj.mjs GJ15` at cf7bbb3e6 (copy gj15 :4915, AI_LIVE=off PLATFORM_IDENTITY=local):
* PASS reset (demo-golden.sh 4915, exit 0)
* PASS 1/2 j_22: 12 PASS 0 FAIL, exit 0, 31 s. Hold banner, read-only 402, the Owner's export by keyboard, **the downloaded zip opened and read** (platform, front-office, client-money and case-side folders; README of what is left out), Admin 403, cancel at period end keeps use, audit lines, ends at Branding.
* PASS 2/2 j_97: 12 PASS 0 FAIL, exit 0, 70 s. Verify now: no break; a changed line and a removed line each found from line 2.
* **Total 2/2 steps, 24 PASS 0 FAIL, exit 0, 365 s.** No video: this cloud image has no Playwright ffmpeg (traces and step screenshots kept, git-ignored, `studio/var/gj/GJ15`).
* Not here: the daily S3 Object Lock export (j_97's NOTE; staging evidence).

## GJ11 A form to an IRCC-ready PDF — fail on one copy (QA-1076)
Pack: five acceptance packs on one copy (gj11 :4911, AI_LIVE=off). The kit had walks and checks only, so GJW-2 adds a **pack** step kind (`acceptance/<id>.test.ts` given the copy's port and database, through `pack-run.ts`). The Adobe Validate step itself is the desk's Mac step with the founder.
* **Try 1** (cf7bbb3e6): C7.1 printed 12 PASS 0 FAIL, then hung. m3's `main()` sets `process.exitCode` and waits for the loop to drain, and under `record.ts` it never drains (the step board's browser). **Kit fault, fixed:** `pack-run.ts` leaves with the pack's code, and the runner now stops its current step on a signal (the run was stopped by hand; its copy and child were stopped).
* **Try 2** (43df43f05; order C7.1, C7.2, C8.3, C7.6, C7.10-screen): PASS reset; C7.1 12/0; C7.2 11/0; C8.3 25/0; **C7.6 exit 1, 25 PASS 2 FAIL** (C7.6-10b, C7.6-18: the client gets 409, not 403); C7.10-screen 8/0. Total 4/5 steps, 81 PASS 2 FAIL, 700 s.
* **Isolation:** C7.6 alone on a fresh checkpoint copy: exit 0, 27/27. C7.6 alone on the golden reset: exit 0, 27/27. C8.3 then C7.6 on the golden reset: C8.3 25/0, C7.6 25 PASS 2 FAIL again. `POST /runtime/filings/:id/ready` as `x-actor: user-P` then answers `409 client-in-two-firms` "This client's cases are in more than one firm…".
* **Try 3** (a04916065; C7.6 before C8.3): PASS reset; C7.1 12/0; C7.2 11/0; **C7.6 27/0**; **C8.3 exit 1, 24 PASS 1 FAIL** (C8.3-14: `clientRead` 409 where 403 is expected); C7.10-screen 8/0. Total 4/5 steps, 82 PASS 1 FAIL, 692 s.
* **Cause (QA-1076, Bug · Minor, runtime):** C7.6 and C8.3 each open a case for the same simulated client, user-P, in a different firm. After the first, the local firm door answers "More than one firm" (409) before the officer-only refusal (403). This is the local `x-actor` path only. GJ11's pack stays `passing: false` until it is fixed. No step of the journey itself failed.

## GJ10, GJ12, GJ13, GJ14 — parts missing (P-606, no verdict)
From main aaf689bc8 and focus-list GJ10-15:
* GJ10 client portal: missing CP1-PORTAL-TODO, CP1-PASSWORD (CP1-UPLOAD-STATE, CP1-STILLNEEDED on main).
* GJ12 document rejected and asked again: missing AG9-REQUEST, AG11-DOCCHASE (AG9-REJECT on main).
* GJ13 staff off-boarding: missing IJ-2, IJ-3, AG11-DEACT, AG1-LEAVER (IJ-1 on main; QA-622 and QA-1075 open).
* GJ14 renewal or extension: missing RQ-03, RQ-07, SA1B-KEYDATES.

## Tooling (fresh Opus reviewer, P-303)
`run-gj.mjs`: a pack kind, `stepCommand()`, `copyDb()`, stricter ids, a path fallback; `pack-run.ts`; `check_gj_packs.ts` **35 PASS 0 FAIL**, including G8b, G20–G23d and G22b–d. The reviewer's mutations: a pack given the walk's arguments, or the base environment, now each fail one test. Round 1 asked for changes (7 findings, all fixed). Rounds 2 and 3 approved, with a Minor folded in. Round 4, diff-only (G23d: `pack-run.ts` leaves with the pack's exit code, and fails without its exit line), **approved head 8692d75f9b**, no findings. `check_gj_packs.ts` 35 PASS 0 FAIL.

## Bugs
0 Blocker · 0 Critical · 0 Major · 1 Minor (new **QA-1076**). Known and unchanged: QA-1074 (j_42's sticky bar, GJ4).

## Not tested
Headed walk (cloud, no display); video (no ffmpeg here); Adobe Validate (Mac, desk); phone width; staging.

## Questions for the Lead
1. QA-1076 holds GJ11's pack. Should it stay Minor (local `x-actor` only), or be Major because it blocks GJ11's recording? *Recommendation:* Minor in the product, plus a small row for the runtime lane: refuse an officer-only route before resolving the client's firm. That turns GJ11 green with no change to the packs.
2. Should GJ11's recording count as "every step green alone" until then? *Recommendation:* no. Record GJ11 only when the one-copy run is green (P-1001's bar).

**The tech lead's answers (Lead 2 on #6465, 11 Dec 19:3x IST):** (1) QA-1076 stays Minor. The Lead adds the runtime row "refuse an officer-only route before resolving the client's firm (403, not 409 client-in-two-firms)", and GJ11 goes green through that fix, with no change to the packs. (2) GJ11 stays `passing: false` until one copy runs it green (P-1001).

## Suggestions
* *Needed for the proof · Scaffolding:* the C8.3 pack could open its case for its own client actor (user-Q), so packs that share a copy never share a client across firms.
* *Later · Scaffolding:* a recording needs Playwright's ffmpeg on cloud images (cloud-setup.sh), so cloud runs record video.
