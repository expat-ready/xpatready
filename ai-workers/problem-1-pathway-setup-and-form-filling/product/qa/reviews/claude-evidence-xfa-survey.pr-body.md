Title: evidence: XFA-ENGINE-SURVEY — tool survey and build vs buy vs extend for AG-7-109 on all 18 Paper editions

No migration, no schema, no money or permission change, no shared contract file changed. Records and a scratch harness only (no app code).

## Explainer
What changed, in plain words:
1. A new design page, `design/xfa-engine-survey-2026-12-14.md`: every tool we could find that might show and edit IRCC's dynamic XFA forms in our app, scored on six lines (renders and edits in the browser; keeps the form's own Validate and barcode; no Adobe changed-document warning; where it runs and Canada; licence and cost; upkeep and vendor risk), each claim with its official page, quote and date, and each marked tested or untested.
2. A hands-on run of the free tool pdf.js on our forms: it lays out all 18 Paper editions with boxes to type into, and its save of typed values into blank IMM 5257 keeps both IRCC signatures; it does not run the form's scripts (no Validate, no barcode).
3. Build vs buy vs extend, written against lane B170j-0's census (its branch head ab924e69ac): recommendation **extend our engine**, about 44.5 lane-days (39-51, estimated), with a 2-day Foxit trial check only if the founder signs up; 28 Feb 2027 holds for all 18 editions on two or three lanes in parallel from 15 Dec (three recommended), on four conditions; IMM 5257 and IMM 1295 hold either way. No new tool, so no STANDARDS §1 gate entry (a draft entry is kept for Foxit, used only if its trial passes).
4. A harness folder `design/xfa-engine-survey-2026-12-14/` (spike code, not app code) to re-run that: `run.sh`.

Why: the founder's ask of 14 Dec ("extensive tool research … find the best-in-class engine"), brief from Lead 9 via Founder desk 6; scope changed by Lead 9 the same morning: this lane does the survey; the feature census is lane B170j-0; part 3 (build vs buy vs extend) is written here once the census is on its branch.

What could break: nothing in the app; no app file is touched.

## What and why
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for "XFA-ENGINE", "engine survey", "Foxit", "pdf.js XFA", "AEM Forms"; open PRs (none name XFA-ENGINE-SURVEY; B170j-0 is the census lane, a separate file); main's code at 8bb2c752e; qa/BUGS.md. None.

Starts from (reuse rule): `design/ag7109-spike-2026-12-08.md`, `design/xfa-reuse-analysis-2026-11-11.md`, `design/xfa-writer-trial-2026-11-13.md`; reuses `prototype/p1/e5_roundtrip.py` (signature check, data reader) unchanged.

Plan:
1. Part 1, tool survey: commercial (Adobe PDF Services, Embed, AEM Forms; Foxit; Apryse; iText; Aspose; Nutrient; FormVu; Datalogics; others) and open source (pdf.js, PDFium with XFA, others). Done, open-source report in §3.4.
2. Hands-on on blank IMM 5257, free tiers only: pdf.js done (exit 0); Aspose evaluation blocked after 3 tries (its .NET runtime needs OpenSSL 1.1).
3. Part 3 against the census (B170j-0 head ab924e69ac): done; re-checked if the census changes before it merges.

Done when: the doc is merged with the tool survey (every tool row cited), part 3 written against the census with lane-days and a 28 Feb 2027 verdict, and a recommendation (a STANDARDS §1 gate entry if it brings a new tool); a fresh reviewer approves. Test: `bash design/xfa-engine-survey-2026-12-14/run.sh` prints exit 0 on every step. Stop after 3 tries on any failing step and report.

Mutation: n/a, records and a spike harness only; no app test.

## Checks
* `bash design/xfa-engine-survey-2026-12-14/run.sh`: install exit 0, probe exit 0, roundtrip exit 0, savecheck exit 0 (DocMDP verified, UR3 verified, blank bytes kept, template unchanged).

## On the demo
Nothing on :4400: research only.

Cost: US$0 (no account, key or trial). Context share: about 30%.
Docs read: pdfjs-dist@6.5.438 XFA layer and save (the package's own source, `legacy/build/pdf.worker.mjs`)

## Review
Round 1 (fresh reviewer, whole head 18f632f04): Changes, 1 Important (28 Feb lane count and start date inconsistent), 2 Nits (pdf.js flow cell overclaimed; run.sh could install inside a parent project), plus questions (two npm scopes that are handles; plan step 1 out of date). All fixed in 9f3d5306. Round 2 (diff 18f632f0..9f3d5306): Approve 9f3d5306, 1 Nit (run.sh made `out/` before the repository check), fixed in the next commit with the round-2 record; a fresh reviewer then reviews the whole head. Report `qa/reviews/claude-evidence-xfa-survey.review.md`.

## Questions
Question for the tech lead (also as PR comments): (1) Foxit PDF SDK for Web trial needs a sign-up: founder's call; recommendation yes, Sample values only. (2) Vendor pages are refused by this session's network, so vendor quotes are search excerpts of the official pages: allow the named hosts or have the Mac open the decisive ones. (3) The Mac line: Adobe Reader re-opening a browser-saved IMM 5257.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovxQ3eX6bruo9eLKWm
