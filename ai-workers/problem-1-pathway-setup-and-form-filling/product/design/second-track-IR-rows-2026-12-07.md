# Second track: investor-ready rows IR-1 to IR-10 (Lead 44, 7 Dec 07:0x IST)

Source: `design/investor-ready-audit-2026-12-07.md` §5 "Top 10 fixes", on draft PR https://github.com/expat-ready/xpatready/pull/5503.
Founder's order (desk 2, 06:5x IST): after-110 production-grade look. Shape, build and test it on its own lanes and PRs, in parallel, without slowing the 13.
Lead decision: each of the 10 fixes becomes one row, IR-n (P-582). Duplicate check: the audit found none in open rows. The Lead found no IR- id in BACKLOG or GLOSSARY.

## Lines every IR brief carries (paste under each brief)
- Model Opus 5.5, effort medium.
- One row, one fresh branch from origin/main, one PR.
- **Do not open the PR yourself.** Push the branch with `product/qa/reviews/<branch>.pr-body.md`; the qa PR opener opens it.
- Live AI off, US$0, never press a priced button (P-175).
- Reviewer on Opus (P-303). Breaker only for a new screen or a permission change. Diff-only re-reviews.
- Stage `Reviewer: Approve <exact head sha>` in the PR body file; the Lead checks and posts it. Lanes cannot post gate lines (P-911).
- Questions go to the PR as "Question for the tech lead".
- **SECOND TRACK (Lead 44):**
  - The PR stays unlabelled until its own qa walk passes AND fewer than 3 of the 13 rows' PRs are in the merge queue; the Lead labels it.
  - Touch nothing on the 13's touch lists: `api/src/person-link*.ts`, `api/src/features/case-firm-door.ts`, `prisma/migrations/**`, `prisma/**/*.prisma`, `deploy/**`, `tests/check_pf120_*`, `api/src/platform/identity/**`, billing and Stripe files.
  - No migration in any IR row. If one seems needed, stop and ask.
  - Merge main only on a conflict (P-270).
- Done when names its test and one `Mutation: <rule removed> -> <test> fails` line (LR-138).
- Stop after 3 tries on any failing step; report the exact error on the PR.

## Concepts first (skill screen-concept; records PR; the Lead approves after an independent challenger, P-223 (4))
**IR-6 concept · Case page Overview first** (fix 6; screens 8 and 10).
- Shape: the title in words (family name and program; the case number small), a readiness ring, the next step and deadline first; notes and the long sections behind tabs or a sticky in-page index (Overview · People · Documents · Forms · Review · Submission · Fees · Tasks).
- Best-in-class section (P-352) and a walk by screens.
- Done when: `screens/IR-6/concept.md` plus a challenger's verdict, merged as records. Name the build PR's touch list: case page files only, and check it does not overlap IR-5.

**IR-8 concept · Trust page** (fix 8; audit §3).
- Settings › Security & your data › Trust (every role reads it), plus a public `/trust` linked from Pricing.
- Cards: Walls between firms · Hosted in Canada · Audit chain · Sign-in · (Your data).
- Every claim names its evidence and claims no more than `qa/CAPABILITIES.md` says; items not Works today show "In progress".
- Two read-only endpoints (the wall table count and probe; Verify now).
- Mark all security wording "Unconfirmed: no counsel".
- Done when: as IR-6. Its build waits on the concept, and the walls card waits on R1.3's #5534 merging.

## Builds (start now, each its own lane)
**IR-1 · Demo-recording mode** (runtime; continues the DEMO-MENU lane once its current PR is with the Lead).
- One switch hides "Acting as", Simulated, the Prototype pill, the Demo menu, the "Simulated people…" box, the "Stand-in" chips and the "(as …)" suffixes. The client sees the real link door.
- Off a local copy, the demo chrome is already gone (DEMO-OFF).
- Done when: a browser check walks screens 8, 9 and 10 with the switch on and finds none of these strings; with it off, all are back.

**IR-2 · Realistic Sample demo seed** (runtime; `api/src/demo.ts` and the sample files only).
- Firm name and logo; client and family names; prospect values over four stages; services; a phone; an identity check; most documents received; a fee receipt.
- Values stay Sample: one "Sample data" ribbon per page instead of the suffix on every name.
- Done when: after a reset, a check reads screens 3-10 and finds no "(Sample)" suffix, the pipeline has values in 4 stages, and the identity check is recorded.

**IR-3 · Header shows the firm's name and logo and the person's name** (screens; platform shell).
- Never the firm key or an email prefix; fall back to "Owner".
- Done when: a browser check on a new firm and on sample-firm.

**IR-4 · "Get your firm ready" checklist on a new firm's Home** (screens).
- Items: logo and colour (R1.23) · invite your team (R1.20) · hours (R1.41) · web form (R1.26) · retainer template · billing. Each item ticks itself from real state.
- Small concept section inside the PR (P-352 walk by screens).
- Done when: a new firm sees 0 of N; doing one item ticks it; a non-Owner sees only their own items.

**IR-5 · Person rows under People and filings** (runtime; small).
- Each person shows their own status and number; drop "not built here".
- Done when: a check where one person is submitted and one not started reads each row correctly. It lands before the IR-6 build.

**IR-9 · Plain words pass** (screens; small).
- "CRITICAL:" → "Must fix"; "Expat Ready" → "ExpatReady"; no raw `lastSignInAt`; no case ids in the activity log; the terms version read as "15 Nov 2026".
- Done when: a text scan of those screens finds none of the old strings.

**IR-10 · One status per form, and the 26-item retainer checklist in full** (runtime forms, then screens retainer).
- How each form is filed shows one status per form, with the evidence in a drawer.
- The demo retainer template marks all 26 items (Sample wording), shown as a 26-line checklist; the counsel note moves to Details.
- Done when: a browser check on both screens.

## Held
**IR-7 · Client pages carry the firm's branding**, with an agreement summary before "Send me a code".
- Waits on #5534 and #5518 merging, because the signing door touches the person-link paths R1.3 is changing.
- Then a screens lane; Done when: a browser check that the client door shows the logo, colour and summary.

## Start order (cap: 4 new lanes per 15 min)
1. Concept lanes IR-6 and IR-8.
2. IR-5, IR-2, IR-3.
3. IR-9, IR-4, IR-10.
4. IR-1, in the DEMO-MENU lane, after its current PR.
5. IR-7, after the R1.3 merges.
