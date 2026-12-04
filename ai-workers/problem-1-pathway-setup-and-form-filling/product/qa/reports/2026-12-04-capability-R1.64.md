# qa capability R1.64, 4 Dec 2026

Run: `/qa capability R1.64`, cloud qa (new account), Opus 5.5 medium, for the Founder desk / Lead 18. Main **bb33cb192**; CS-D1 part 3 (#4841, c87f579eb) is on main. Fresh isolated copies :4471-:4474 (`PLATFORM_IDENTITY=local`, `AI_LIVE=off`), each stopped in the same command. US$0; :4400 not touched.

## Verdict
**R1.64 Upload that resumes after a dropped connection: all parts merged; every step passes, twice. Partial with no part missing until a walks run of j_64 on main's head on GitHub's runners (P-339).** Its run id could not be read here: reading walks.yml's runs over `gh api` was refused in this session (auto-mode classifier, "Undermining Oversight"); not retried. The Lead (or desk) runs `gh workflow run walks.yml --ref main -f journeys="j_64"`, or names #4841's merge walk run; on green the row moves to Works with that id.
* j_64 **27/27 twice** (was 20/20 on df6bc0902, with W7/W8 by API only): W7 the checklist line at 1440 px and W8 the person's link page on a Pixel 7 now resume **by screens**: offline mid-upload "Upload paused: reconnecting", nothing stored; back online "Resumed, N%", one file with the original's sha256, the line Received.
* #4841's own `tests/check_csd1_part3.ts` **22/22 twice** (the checklist and link-page doors on the rail, DW9 the re-upload ask, a pass and a fail each).
* Code read: `web/src/runtime/checklist.tsx` and `link-page.tsx` use the resumable upload; neither posts multipart any more (why clause 1 was `not`).
* Clause 1 (resumes where it stopped) and clause 2 (stored once) **confirmed**.

## What j_64 walks (all PASS, both runs)
W1 the Documents panel offline then resumed at 1440 · W2 one plat_file row and one version; a repeated finish answers the same file id · W3 another firm 404 on HEAD/PATCH · W4 wrong bytes named .pdf refused in PF-F4's words, said once, nothing stored · W5 Pixel 7 cut and resume, fits the phone, versions folded · W6 1024 px keyboard only, focus returns, axe clean; a Read-only role refused in words · W7 checklist line: another firm 404; focus on the line's sign-in; a 401 mid-file asks to sign in and the same upload resumes (one upload); Received · W8 partner's link: another person's line 404; Pixel 7 cut and resume; Received; no sideways scroll · no page error.

## Bugs
0 Blocker · 0 Critical · 0 Major · 0 Minor new.

## Not tested
Headed walk (no display in the cloud copy); 200% zoom; the read-only walk on :4400; c8 coverage; GitHub's walks run (above).

## Questions for the Lead
1. Run walks.yml j_64 on main's head (or give #4841's merge walk run id): R1.64 moves to Works on its green.

## Evidence
`2026-12-04-capability-R1.64/`: j64-{1,2}.txt, p3-{1,2}.txt.
