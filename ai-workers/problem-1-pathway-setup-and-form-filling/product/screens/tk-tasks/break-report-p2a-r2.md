# Break report, round 2: PR #4421, the diff 66caad832..bdd82c1760b890811d43ce827bdcc434c8faad5e only

Breaker, round 2. Tree: a clean `git archive` of bdd82c1 at
`/tmp/claude-0/-home-user-xpatready/f899cc57-d989-5a75-8645-9adf50fcd166/scratchpad/head2/`. The PR's check passes there, 24/24.
Probes: `/tmp/claude-0/-home-user-xpatready/f899cc57-d989-5a75-8645-9adf50fcd166/scratchpad/brk2/r2.mts` and `r2c.mts`. Run each one from the archived
`studio/` with `node_modules/.bin/tsx --tsconfig api/tsconfig.json <file>`. Each run gets its own scratch database, dropped at the end. I changed no repository file.
Setup is the same as the PR's check: "everyone sees all" is off and CASE_OFFICER has no `agent/case:view.all`.

## Findings (no Blocker, no Major)

**m1 (Minor): a merge chain longer than 4 merges is still Restricted.**
Repro (r2, M2): person X0 has a lead owned by OFF, and OFF adds a task on X0 in that lead's context. Then merge X0→X1→…→Xn.
With n = 4, OFF reads "Chain4x4 Sample · Lead …". With n = 5 or 6, OFF reads `host:"RESTRICTED"`, and a new task on X0 with that lead gives 404.
tasks-host.ts makes at most 5 lookups (`step < 5`), and the first lookup is the task's own person. So it covers 4 merges, not the "up to 5 steps"
the commit message says, and any cap still leaves round 1's M2 in place past it. merge/review.ts:56-58 walks a chain up to 64 steps,
and `merged_into_id` is never re-pointed, so chains grow each time a survivor is merged again. Deep chains are rare, hence Minor.

**m2 (Minor): a new task can be made on a merged-away person, in the context of a lead that was never theirs.**
Repro (r2, M5): merge D into E, where E's own lead LE is owned by OFF2. OFF2 posts `{type:"fo_person", id:D, contextType:"LEAD", contextId:LE}`
and gets 201, labelled "Eve Sample · Lead …". Before this commit that was 404. The cause: `ids` holds the whole chain (tasks-host.ts, the LEAD and PROSPECT
checks), so any ancestor id of the survivor works as a host. Nothing is exposed, because visibility still follows LE's own rule: OFF gets 404.
But a new row's `host_id` names a merged-away person, and the trigger means it can never be corrected. Following the chain is right for tasks that already exist. A new task could be
refused when `id` has `merged_into_id` set.

**m3 (Minor): blank-looking characters are refused when alone, but kept when they pad a category or title.**
Repro (r2c): category `"Call⠀"` gives 201 and is stored as `"Call⠀"`. `"ㅤA"` and `"Aㅤ"` give 201 and are stored as they were sent. So `"Call"` and
`"Call⠀"` become two categories that look identical, which is a duplicate by spacing. `tidy` (service.ts:33) trims only what JS counts as whitespace. The table's
`"category" = btrim("category")` trims spaces only. The new U+115F/1160/3164/FFA0/2800 set is used only for the "is it blank" test, not for the trim.
The same holds for titles.
Also (direct database writes only): the table still accepts categories the service now refuses: `"📞"`, `"—"` and a lone soft hyphen `"­"`
all insert, while the 5 fillers give 23514. So the commit message's "a category needs a letter or digit (service and table)" is true of the service only.

**m4 (Minor, observation): a client task made from one of the client's cases is hidden from people who can't see that case.**
Repro (r2, K2): client c has cases Y (OFF is on its team) and Z (OFF is not). OWNER creates `{type:"case_client", id:c, contextType:"CASE",
contextId:Z}` and gets 201. OFF can see client c and holds `agent/task:view.all`, but `GET` on that task gives 404.
This follows from the new rule (case-tasks-host.ts, `ctxClient` must be in scope), and it avoids exposing Z's id. But the concept's client
Tasks panel (BR-9) will show different tasks to people who can all see the same client. The lead should confirm this is intended.

**Nit:** `nameOf` cuts at 150 code points, which can split an emoji sequence. A name made of 60 "👨‍👩‍👧" families ends in a partial family before
"…". Labels now pass the 200-character limit in every case I tried (L1, L2).

## What held
* Concurrency (round 1's M1, fixed in 2104884): 40 at once for each route on case and client tasks gave 200 every time:
  due edit, assign, Done, reopen, cancel and GET. Lead and prospect tasks: 40 due edits at once gave 200. The rest gave the expected 404/409, because OWNER cannot see OFF's lead
  and versions moved on. 30 creates and then 30 Takes at once on case and client tasks: all 201/200. There was no 500 and nothing took over 650 ms.
* Merge: a simple merge names the survivor for the lead's owner, and a view.own person is still 404 (M1). A prospect's subject merged (M8),
  a survivor with no name ("(no name)", M7), Undo merge (M6) and a survivor whose lead belongs to someone else all work: OFF reads the task as Eve, OFF2 gets 404, and
  OFF (not LE's owner) making a task with LE gets 404. A forced cycle C1↔C2 ends cleanly. A forced cross-firm `merged_into_id` gives 404 from both firms.
* Contexts: a case task with no context, or CASE equal to itself (upper-case too), gives 201. CASE set to another case, LEAD or PROSPECT gives 404.
  A client task with CASE set to one of its cases in scope gives 201. A case out of scope, another client's case, firm B's case, or LEAD gives 404. A file owner who is not on the
  team, using the client's own case, gives 201.
* Labels: person names of 300 Latin, astral or combining characters give 201 and a 165-character label. Client names of 200 astral or Latin characters
  give 201 for both the case and the client (labels of 200 and 191). An astral stage label is cut by characters, with no half character left.
* Categories: the five fillers alone give 422. These are accepted: "Client request", 电话, نامه‌ها (with a joiner), हिंदी, "#1", "VIP", "☎ Call", "A‍B", "é",
  "Ⅻ" and "٣". Emoji-only or symbol-only categories ("📞", "—", "&", "$$", "✓") now give 422, the same rule as titles. That is a product
  choice, and I do not count it as a finding. An existing row with an emoji-only category can still have its title edited (200).

Verdict: Approve bdd82c1760b890811d43ce827bdcc434c8faad5e
