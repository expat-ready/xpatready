# Founder desk 6: whole-day plan for 8 Dec (drafted 06:40 IST), for Lead 59 to commit
The founder asked for everything to be completed today, with batching, sequencing, parallel versus serial work and resources worked out. Sources: open PRs (06:30), the app view (06:08), Lead 57's end-to-end table, BACKLOG IR/PL/DD rows, and origin/main.

## Where it stands (06:30 IST)
- R1: 106/110. Left: R1.1, R1.3, R1.5, R1.52.
- IR (investor-ready): on main: 2a, 2c, 2d, 4, 6, 9, 11, 13. In flight: IR-3 #5772 (queue batch), IR-8 #5631, IR-10 #5852, IR-15 #5775, IR-1 #5863 (draft, Approve staged), IR-2b #5864 (draft, approved 6ea0001), IR-12 #5855 (draft, waits on IR-1), IR-7 #5736 (records draft), IR-14 #5635 (idle draft). IR-5: check.
- PL (production look): PL-3 #5856 (queue), PL-1 building (lane at 84% context), PL-2 approved (lane idle 46 min). PL-4..PL-19 not started.
- DD: DD-4 merged. DD-1/2/3/5/6/7 not started.
- Pipeline: L-PIPE9 (P7-P10) PR body #5888; L-PIPE10 #5889 (founder merges after the proofs).
- Merge queue batch now: #5842 + #5692 + #5684 + #5772 (stacked trials #5878/#5879/#5882/#5887).

## The constraint (the theory of constraints view)
Not lanes and not CI machines. It is the **landing step**: approved work waits on Lead posts (Approve/Lead-read lines, Ready) and on the merge queue's batches. Each failed batch costs ~1 h. Second constraint: qa proof after the merge (one qa lane per row).
So: (1) land what is built before starting new builds; (2) keep batches small and same-area; (3) start a qa lane the minute a row's build merges.

## Waves (parallel inside a wave; waves overlap)
**Wave A: land what's built (06:30-10:00)**
- Queue batch: #5842, #5692, #5684, #5772 → on merge: desk starts L-4bp5 (R1.5 PR 2) and runs R1.1 deploy → founder sitting.
- Lead posts staged lines: IR-1 #5863, IR-2b #5864, PL-2 (golden demo), IR-7 #5736; queues #5852 IR-10, #5856 PL-3, #5631 IR-8, #5775 IR-15, #5716, #5865, #5845.
- Close or finish idle drafts: IR-14 #5635, #5481, #5568, #5694, #5685, #5873, #5576 (Lead decides each).
- Fresh lanes replace >80% context ones before new work: PL-1 (84%), R1.3 (87%, after #5865).
**Wave B: prove and start what's shaped (10:00-15:00)**
- R1.1 founder sitting → qa R1.1 → Works 107.
- qa lanes the minute builds merge: R1.3 walls, R1.52 email filing → 108, 109.
- New build lanes (shaped, no blockers): PL-15 one name, PL-18 Home today, PL-16 client words, PL-19 numbers agree, IR-12 after IR-1.
- After R1.1: PL-4 mail auth, PL-8 status page, DD-3 production image. After IR-8: PL-5 trust extras.
- Pipeline: L-PIPE9 lands (founder merges); then DD-1, DD-2, DD-6 lanes.
**Wave C: the long poles (15:00-23:00)**
- R1.5 PR 2 merge → staging proof (virtual authenticator) → 110.
- PL-6 demo video (after IR-1 + PL-2: product step, founder records?), PL-17 short family questions, DD-5 load + restore on staging.
- L-PIPE10 founder merge after R1.1 + R1.5 proofs → staging auto-deploys.

## Honest: what does not fit today (moves to 9-10 Dec)
PL-7 French client pages, PL-9 help, PL-10 design tokens, PL-11 WCAG 2.2 audit, PL-12 CSV import, PL-13 mobile pay/sign walk, PL-14 numbers strip, DD-7 after-R1 gaps. These are larger builds, or depend on screens settling first (PL-10, PL-11 after the IR screens). Starting them today would add merge-queue load on the day R1 must close.

## Resources
- Building lanes: about 8-10 at once (the P-745 WIP cap is 8/12). Each builder is Opus 5.5 medium, in the cloud, started by the desk in claude.ai.
- qa: 1 lane per row the moment its build merges.
- Lead 59: the landing step. Desk 6: lane starts, browser steps, relays. Desk 5: checks.
- Founder: R1.1 sitting (after #5684 merges, ~07:30-10:00), merges of the person-merge PRs (L-PIPE9, L-PIPE10), PL-6 recording if he wants.
- Weekly plan 50% (resets Thu 10 Dec 14:29 IST): room for ~10 parallel lanes today.

## Forecast to commit (Lead 59 to confirm)
- R1: 107 by ~11:00, 109 by ~16:00, 110 by ~20:00 (R1.5 is the risk; if it slips, 09:00 9 Dec).
- IR: all in-flight IR rows merged by ~18:00; IR-12 by ~20:00.
- PL: PL-1, 2, 3, 4, 5, 8, 15, 16, 18, 19 merged by end of day; PL-6, PL-17 started.
- DD: DD-3 with R1.1; DD-1, 2, 6 started after L-PIPE9; DD-5 on staging tonight.

## Lead 59 corrections (06:5x)
- The IR-6 date fix (QA-IR6-TZ) lands FIRST in Wave A; until it does, batches fail until ~10:30 IST.
- R1 110: commit by 09:00 9 Dec; stretch 20:00 today.
- New PL lanes are fine within the WIP cap but stay out of R1 batches.
- The staged lines (IR-1, IR-2b, PL-2, IR-7) wait on Lead 60's own diff read.
