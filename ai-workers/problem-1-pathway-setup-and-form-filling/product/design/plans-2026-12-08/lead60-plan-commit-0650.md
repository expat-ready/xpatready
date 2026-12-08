# Lead 60: the committed plan for 8 Dec (06:5x IST, answers desk 6's three asks)
Base: desk6-plan-8dec-0640.md + Lead 59's corrections, kept. Changes below are Lead 60's, with the evidence.

## Ask 1: the plan we commit to
Evidence read 06:3x-06:5x: open PRs (GitHub API), waves.py wip (building 4 of cap 14; Built-not-Proven 0 of 12), #5842 events.
- **New fact:** #5842 (R1.5 PR 1) was DEQUEUED at 06:27 IST after batch #5875 failed on the IR-6 date flake (not its own code). It is not in the queue now. It is requeued by the Lead the moment QA-IR6-TZ (session_0193mKouAuZV3dg5DKnZo24s) merges, with a "Batch failures covered:" line (lead-pr.sh requeue). Requeueing before the fix just burns another ~1 h batch until ~10:30 IST.
- **Order of Wave A (committed):** 1) QA-IR6-TZ merges ahead of the queue (P-214); 2) requeue #5842; 3) queue the approved landings (#5852 IR-10, #5856 PL-3, #5631 IR-8, #5775 IR-15, #5865 R1.3, #5845), same-area batches, R1 PRs never batched with PL/IR.
- **Forecast to commit (IST):** R1.3 Works ~14:00 (after #5865 + qa walls re-walk); R1.52 Works ~16:00 (after #5692 + #5716 + qa); R1.1 Works ~13:00 (after #5684, the founder's staging deploy + sign-up ~10:00-11:00, qa); **R1.5 = 110: committed by 09:00 9 Dec, stretch 20:00 today** (PR 2 L-4bp5 not started until #5842 merges, then staging proof). R1 109 by ~16:00 today.
- **IR:** in-flight IR rows merged by ~18:00; IR-12 by ~20:00 (after IR-1). Committed.
- **PL:** PL-1, 2, 3, 5, 15, 16, 18 merged today; PL-4 and PL-8 after R1.1 (today if R1.1 lands by 13:00); **PL-19 is 9 Dec** (its BACKLOG row says 9 Dec; 3 places + next steps across runtime and screens). PL-6, PL-17 started.
- **DD:** DD-3 with R1.1; DD-1, 2, 6 start after L-PIPE9 merges (founder merges); DD-5 on staging tonight only if L-PIPE10 is merged by 20:00, else 9 Dec.
- **"Not today" list: agreed as written** (PL-7, PL-9..PL-14, DD-7), plus PL-19 (above).

## Build lanes: start now (desk 6 starts them in claude.ai; cloud, Opus 5.5 medium, one row each)
Touch-list check (P-526): IR-1 #5863 owns App.tsx's pill/footer, frame.tsx, sign-in.tsx; IR-12 #5855 owns `/`.
1. **Fresh PL-1** (old lane at 84%): start NOW. Brief = the old lane's hand-over + BACKLOG row PL-1 (line 1341) word for word.
2. **PL-16 CLIENT-WORDS**: start NOW (client questionnaire; no overlap with IR-1/IR-12).
3. **PL-19 NUMBERS-AGREE**: start NOW (pathway page; no overlap), target 9 Dec morning.
4. **PL-15 NAME-ONE** and **PL-18 HOME-TODAY**: start when IR-1 #5863 merges (both touch App.tsx / frame / sign-in / home that IR-1 and IR-12 own; starting now means a conflict round each).

Brief for each new build lane (fill ROW, AREA, BACKLOG line):
```
Model: Opus 5.5, effort: medium (P-788). Row: <ROW> (BACKLOG.md "Third track", row text word for word below). /next <AREA> <ROW>
<paste the BACKLOG row>
Rules: dup check + touch list first (P-526); do not touch App.tsx's pill/footer, frame.tsx, sign-in.tsx or `/` (IR-1 #5863, IR-12 #5855 own them) unless the row needs it — then say so as a "Question for the tech lead" PR comment before editing. Opus fresh reviewer last on the exact head (P-303); breaker only for money, schema, permissions or a new screen; diff-only re-review; merge main only on a conflict (P-270); live AI off, US$0. Stage "Reviewer: Approve <full head sha>" in your answer (P-911). Questions as "Question for the tech lead" PR comments.
Done when: the row's acceptance test passes on your isolated copy (exit code quoted), ci green, reviewer Approve on the exact head. Stop after 3 tries on any failing step and report the exact error.
```

## Ask 2: qa lanes on built-but-unproven items
- **R1: none is built-but-unproven now** (waves.py wip, 06:4x: "Built-not-Proven 0 (cap 12)"; R1.1, R1.3, R1.5, R1.52 all still have a PR open). Each gets a qa lane the minute its last PR merges: R1.3 after #5865; R1.52 after #5692 + #5716; R1.1 after the founder's staging deploy + sign-up; R1.5 after L-4bp5 + the staging proof lane.
- **R1.107:** no lane: QA-908 passed 8/8 at 06:09 on the restarted demo; a cloud qa lane cannot reach the Mac :4400 anyway.
- **Start ONE qa lane now: an after-merge round over the 8 app-code merges since 22:53 IST 7 Dec** (#5715 WhatsApp inbound, #5791 FO-11 connect, #5724 IR-6, #5606 + #5721 R1.3 parts, #5767 passkey page, #5690 mailbox, #5638 IR-2d), newest 6958711b92 and on. Brief:
```
Model: Opus 5.5, effort: medium (P-788). /qa after-merge
Scope: origin/main from 434951a0cf..HEAD's app-code merges (#5715, #5791, #5724, #5606, #5721, #5767, #5690, #5638), newest first; on your own isolated copy (never the Mac :4400). Test like a person (skill journey-test) plus the API and data underneath; regressions in R1 rows already Works come first. Log bugs in qa/BUGS.md; mark nothing Works for R1.3/R1.5/R1.52 (their last PRs are still open). Live AI off, US$0.
Done when: the after-merge PR is open with a scored line per merged PR and every bug numbered; stop after 3 tries on any failing step and report the exact error. Questions as "Question for the tech lead" PR comments.
```

## Ask 3: Wave-A lines (posted 06:4x IST by Lead 60, after its own diff read)
- #5864 IR-2b: "Lead read the diff: 6ea0001764…" posted (identity/demo-reset path: firm-scoped, audited rename of seed names only).
- #5873 PL-2: "Lead read the diff: 9e94edbb54…" posted (golden routes: author role, 403 unless local demo copy).
- #5736 IR-7: "Reviewer: Approve 5b2dcde695…" posted (reviewer round 2 approved e2f3fcdfae; tail is records only, checked by git diff --stat) + public-route read.
- **Still owed, need the lanes' staged lines:** IR-1 #5863 (head 9eb5ec261d) and IR-2b #5864 (head 6ea0001764) and PL-2 #5873 (head 9e94edbb54, a merge-main head): desk 6, paste each lane's exact staged "Reviewer: Approve <sha>" line to Lead 60; I post it only if the sha is the PR's head (or the tail after it is merge-only/records-only, which I check).
- Then each draft goes Ready (ready-opener, or the desk in the browser, P-685).

## Records PR (refused)
My own `gh pr create` for lead/2026-12-08 → main (P-950, P-951, current_lead → Lead 60; head pushed) was **denied by this session's permission check**, the same refusal Lead 59 got. Per P-892 it goes to the founder; I am not routing around it. Founder step: open https://github.com/expat-ready/xpatready/compare/main...lead/2026-12-08 and press "Create pull request" (title "records: P-950, P-951, current_lead → Lead 60"), or allow PR creation for the Lead session.
