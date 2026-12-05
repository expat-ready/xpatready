# Lead 23: resources, lane sweep, pipeline, speed changes (5 Dec, ~07:15 IST)

Founder ask (via Lead 22, 07:2x desk relay): "manage all the resources, lane sweep, manual sweep, check the entire software engineering pipeline … tweaking … for the faster speed".

## Product line
Release 1 Works 76/110 by exact count on origin/main (Lead 22 said 77; the gap is one row marked "Works (held…)"). Target 108 by 7 Dec; gap 32. Measured trend: 74 (2 Dec 00:00 IST) → 74 → 75 → 75 → 76 now: **about 0.5 Works a day for 4 days.** At that rate 108 is not reachable; even 3× faster gives ~80-85 by 7 Dec. In the queue to land next: R1.64 (#5018, ready) and R1.60 (#4989, draft) → 78.

## Resources
* Plan: Ultra, weekly 18% used, resets 11 Dec 04:29 IST. Disk: 30 GB free. Lead 23 context: 14%.
* Standby: **Lead 24 (local_5feacf54) is running.** A second standby is owed at the founder's next typed turn.
* **Lead 20 (local_9671988b) is still running, "Awaiting input" since 4 Dec 00:2x IST** (stuck AskUserQuestion). Recommend stopping it (founder or desk, one click: Stop in the app).

## Lane sweep (claude.ai, ~07:10 IST)
**0 cloud lanes are running.** Every lane is idle with "Unread response" or "Awaiting input":
* FO-12b/c (#4964): 91% context, hand-over bf9ca7da written. Needs fresh lane brief 1. Draft "continue as the fresh lane on #4964" sits unsent in its box.
* FO-3s1/3s2 (#4949, #4985): round 2 approved at a6ef677; **blocked only on the Google secret for "test user 1" (DW9, founder, P-551)**. The box holds an unsent draft "The Google secret for test user 1 is saved; run DW9." Send it only once the secret is truly saved.
* PF-114, console PF-117-119, PF-121 p2, FO-7m, R1.34, CS-W3, AS-1c, PF-4br, AUD-1c, R1.95/R1.107 qa: "Unread response", waiting on Lead reads / ready clicks / fresh lanes (Lead 22 briefs 1-8).
* None of Lead 22's 6 fresh lanes shows in the sidebar yet.

## Pipeline
* 39 open PRs: 16 ready, 23 draft (4 of them are queue or records drafts).
* Labelled→merged median 42 min (n=20), 0 of 5 batches failed in 6 h. **The time is lost BEFORE the label**: drafts wait hours for Ready and the label, and lanes wait for Lead answers.
* #4932 (FO-15b) has carried the label for 790 min with no batch; it waits on the part 7 re-run, which was refused to the Lead.
* The Lead's "mark ready" over the API was refused at 06:4x IST: "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Destructive or Unwanted Actions]."

## Speed changes (recommended order; effect on Works by 7 Dec)
1. **Merge #5026 (P-915)** so qa and records PRs open ready and queue on green. Founder merge (pipeline file). Effect: +2 within hours (R1.60, R1.64). After that, every qa Works lands about 1 h after its walk, not the next morning.
2. **One standing rule for the desk: at every Lead check, click Ready and the label on every PR carrying a fresh "Lead read the diff:" line.** No per-PR ask; the classifier refuses these clicks to the Lead. Effect: removes ~4-10 h of waiting per PR. With 6 approved drafts waiting now (#4934 #4937 #4946 #4948 #4949 #4993), about +2-3 Works by 7 Dec (R1.34, R1.106, R1.43 once qa walks).
3. **Partial build to "Done when", then stop:** at most 2 code review rounds. Nits and Minors from round 2 become one follow-up row, as FO-3s2 already proposed, never a third round. Records PRs get one round. Effect: saves ~1 lane-day per row and frees lanes for Not built rows; +1-2 Works.
4. **Split rows at ~800 changed lines.** FO-12b/c (2,425 lines) and FO-3s2 (2,284) both ran past 45% context and went red on sweeps late. A smaller part fits one lane and one review. Effect: fewer dead lanes; shows from 6 Dec.
5. **Two rows queued per lane (P-259) and the qa walk started on the last part's branch head while that part is in review.** qa still files its own PR, so qa stays independent. Effect: the lane starts its next row at once; Works lands the same day as the last merge (+1-2).

**Honest forecast with 1-5 in place: ~83-86 Works by 7 Dec 23:59 IST, not 108.** The founder should decide whether to move the 108 date or cut scope (P-254: a day or more on a milestone is discussed first).
