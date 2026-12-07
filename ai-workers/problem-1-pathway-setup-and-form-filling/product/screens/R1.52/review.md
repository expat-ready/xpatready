# R1.52 (connected mailbox) · PF-19ms part 1 (email connection screens): independent review

Branch `claude/screens-pf19ms`, reviewed commit **90b0a7c3f9df93d691cb0116ffc35e9db4ee241c** against origin/main (`git diff origin/main...90b0a7c3f9`).
Reviewer: a fresh context that did not build it, 7 Dec 2026. Read: root REVIEW.md, the 18 judgement rules, the brief
(`design/briefs/PF-19ms.md` on origin/main; it is not on the branch), `concept.md`, `challenge.md`, the PR body. Since then the
builder pushed **227546b34c**. It changes only records: the PF-19mf row moves from BACKLOG.md into the PR body as a Lead question (P-314).
No code changed, so the findings below hold for 227546b too.
Copies used: a test copy on screens port **:4446** (`isolated.sh pf19msrv`, fresh database each run, AI off, local sign-in;
stopped afterwards). The :4471 copy already held 4 mailboxes from another session, so the browser test refuses to run there
("STOP this copy already holds a mailbox"). Nothing was run on :4400.
Journey test: `journey-test-reviewer-2026-12-07.md`, score **9.5/10, pass**.

## Summary
2 Important, 3 Nit, 0 Pre-existing

## Verdict
**Ship after fixes (Changes).** The firm walls, permission keys, masking, local-only doors, landing, paging, keyboard
and words all hold. I tested them in the browser and through the API, and the database matches. Two Important findings
are about proof, not product behaviour. First, the Done-when test is flaky. Second, the lead half of a new permission
rule has no test. This PR touches permissions, so it counts as risky (REVIEW §5), and both must be fixed before Approve.

## Important
1. **The Done-when test is flaky: the "Already linked by a colleague" check fails in about 1 run in 4.** Bug class: race in the test (it does not wait for the list to refresh). Root cause, not the symptom.
   `tests/check_pf19ms_browser.ts:233-236`. On fresh copies the unchanged test went 41/42, then 42/42, then 41/42. A copy of it with extra
   logging passed 5 of 5, so the failure is about 1 in 4 overall.
   Why it fails: the database checks in the same assertion held (U3 LINKED, filed to Client B, no address learned). The
   run took 29 s, so the 20 s wait for the toast did not time out and the toast was showing. That leaves the row count.
   `unmatched-page.tsx:105-111` shows the toast before `invalidateQueries` has refetched the list, so the row is still there
   for a moment. In my own browser probe the row left at about 200 ms, so the product is correct.
   Fix: before asserting, wait for the row to leave (`locator('[data-unmatched-row="${U3}"]').waitFor({ state: "detached" })`)
   and drop `.catch(() => undefined)` on the toast wait. Run the suite 3 times on fresh copies before asking for round 2.
2. **The lead half of `MailMatcher.visible` has no test; only the prospect half is tested.** Bug class: permission rule with no test.
   `api/src/front-office/mail-match/matcher.ts:81` applies FO-2's lead rule: show key, own, all, and Unassigned, where a
   lead whose owner is no longer active counts as Unassigned. The Unmatched suggestions, Link and the lead page's Email
   section (`lead-page.tsx:213`) all rely on it. No suite would fail if that line were removed or the inactive-owner
   case dropped. The contract case only uses the fake. The browser test only checks `fo-prospect`
   (`check_pf19ms_browser.ts:205-212`).
   I checked the behaviour by hand on :4446 with "everyone sees all" off. For a lead owned by an active Case manager,
   both the Owner and the Read-only person got 404 from `GET /platform/emails?kind=fo-lead` and from `GET /front-office/leads/:id`.
   After that owner was set to DEACTIVATED, both got 200 from both routes, and 404 again once the owner was reactivated. The
   rule is right but unproven.
   Fix: add one pass and one fail on `fo-lead` to `check_pf19ms_browser.ts`: someone else's lead gives 404 on the read and on Link;
   the same lead after its owner is deactivated is readable by a person who sees Unassigned.

## Nit
1. **One permission lookup per row in Unmatched.** Bug class: repeated queries per row (N+1). `sync/unmatched.ts:76-80` calls `match.visible` once per entry. With
   suggestions, each call makes up to 4 queries (setting, leads, prospects, inactive staff), so up to about 200 for a page of 50. It is fast today
   (90-150 ms for 50 rows with 3 suggestions each), but one `visible` call over every suggestion on the page does the same job.
2. **The cursor drops time below a millisecond.** Bug class: precision loss in the cursor. `sync/unmatched.ts:36,73` encodes `createdAt` as an ISO string,
   which keeps milliseconds only, but `created_at` is `TIMESTAMPTZ`, which keeps microseconds. Every row the app writes today comes from Prisma
   and is whole milliseconds, so the walk is safe. A row written with the column's default (raw SQL, an import) is not: 300 rows
   sharing a microsecond timestamp → paging returned **251 of 501**, with no error. Fix: compare on `date_trunc('milliseconds', created_at)` or
   put the id ahead of the time in the order, and test with tied timestamps.
3. **The thread masks any address that contains the mailbox's address.** Bug class: substring match. `threads.ts:61`
   (`a.toLowerCase().includes(own)`) would also mask `xinfo@firm.example`. Compare with `mailAddress(a) === own`.

## Questions (left-out work, REVIEW §1)
* **Lead search in the Link panel.** It searches prospects only (`unmatched-page.tsx:29-34`), so an email from an OPEN lead's
  new address cannot be filed unless that lead is suggested. The challenge's M3 fix named both "the front office's
  existing prospect and lead lists". The PR says lead search "waits on a lead search route", but `GET /front-office/leads`
  exists (`front-office/sales/routes.ts:79`, `@OwnOrAll`). The Lead decides: build it in this PR, or add an X-row.
* The PF-19mf row, now a Lead question in the PR body (227546b): agreed, since P-314 keeps BACKLOG edits with the Lead.
* `graph.mjs --check` lists the four fake-mailbox routes under G3 (no test reaches them). The browser test does reach them,
  through the consent page redirect and its `api()` helper. This is a gap in the graph tool, not in this PR.

## Concept fit (BR = business rule; W = walk step; checks are in `check_pf19ms_browser.ts` unless noted)
BR-1 (one Connect button) met: Connections is hidden without the key and the page shows the API's words; the firm connect answers 403.
BR-2 (provider buttons) met: Gmail only.
BR-3 (masked cards) met: masked, status in words, main marker, last checked; the Failed card says "Disconnect it, then connect it again."
BR-4 (Disconnect) met: the dialog warns about the calendar and the other firm, Cancel has the focus, Escape returns the focus to Disconnect.
BR-5 (landing) met: lands by kind, a missing kind goes to Email, the query is read once, unknown words are never shown.
BR-6 (Unmatched) met: total, pages of 50, "via" masked, other people's personal entries hidden (AG-10-69).
BR-7 (Link) met: resolve key checked on the server, 409 "Already linked by a colleague", the address is learned only when ticked.
BR-8 read met: newest thread first; read key and record rule checked; a record the person may not open is the one 404.
BR-9 (role limits shown) met: Link is greyed with the reason.
W1-W4 walked: Connect, Unmatched, Link and the Email section.
Not built and out of scope here (P-26): Reply (PR 2), Group addresses, change main, Create lead, forward and attachments.

## Code and security (focus areas)
* **Firm walls:** every query runs under `withFirm` and `firmScope`. On :4446 a sample-solo Owner got 404 for firm A's
  record email, firm A's Unmatched link and firm A's mailbox at the deliver door, and their own list was empty.
* **Keys:** a Case manager without the manage key gets 404 at the deliver door. No token gives 401. A query or body field
  outside the schema gives a named 422 (PF-28, input checks).
* **Local only:** the controllers are added only when the environment is `local` (`features/platform-mailbox.ts:83`). The start is
  refused anywhere else (`assertFakeMailboxAllowed`, also called in each constructor), and each request checks again. The test runs
  the "production" case. An unset environment is treated as not local.
* **Leaks:** answers carry only the masked mailbox address. The test asserts no file key or token. The api.log on :4446
  showed no address, code or token (route templates only).
* **Concurrency:** link is serialised on the entry's state (409). A sync-queue failure is logged and never undoes the connection.
* **Speed:** pages load in 0.66-0.88 s at 1440, 1024 and 720 px. The 501-row list answers in about 0.1 s.

## D1-D20 (QUALITY.md quality dimensions)
D1 requirement fit 4: BR-1 to BR-9 (read) met; lead search is a gap (Questions) · D2 data integrity 4: one link, 409 on a
second, address learned only when ticked · D3 reuse and normalisation 4: the existing Panel, Dialog, Pill and routes · D4 rule integrity 4: one `visible` for
suggestions, Link and read · D5 stability and recovery 4: reload drops the query, the list refetches, Escape and Cancel are safe · D6 freshness and governance 4: `mail.refiled` audit line
(PF-19mi) · D7 AI trust N/A (AI off) · D8 orientation 4: breadcrumb "My account › …" · D9 flow of information 4: two clicks for the common link · D10 language and guidance 4: plain words,
teaching empty states · D11 feedback and state 4: status line, toasts, "N emails to file" · D12 visual quality 4: team tokens (screenshots
on :4446) · D13 accessibility and responsive 4: axe clean at 1440 and 1024, nothing scrolls sideways at 720 px (200 % zoom), keyboard walk · D14 looks like the team's product: Unverified (no team
capture in the cloud) · D15 speed 4 · D16 testability 2: Important 1 and 2 · D17 first-use intuitiveness: simulated only · D18 information provenance 4: "via ••••@" on each
row · D19 end-to-end capability closure 3: W1-W4; W5 Reply is PR 2 · D20 user pain solved: simulated only.

## BIC scorecard (EXPERIENCE.md §6 best-in-class checks)
BIC-01 to BIC-20: **N/A**. These are platform and front-office screens, and §6 covers case screens only (concept §4c).

## Not checked
A real screen reader. An intended user's unaided walk (D17, D20: the founder's). A real Gmail account. The mutation claim
(changing code is outside my write scope); from reading the test, the BR-7 fail case asserts the exact 403 and would fail without the check.

Reviewer: Changes 90b0a7c3f9df93d691cb0116ffc35e9db4ee241c

## Round 2: diff only, 3932dba57389848e8a708026e336d8cfd0455cf2 (`git diff 90b0a7c3f9..3932dba573`)
Reviewer: the same context as round 1, 7 Dec 2026. Commits read: 227546b34c (records), 7953ad5cf1 (breaker M1 and M2) and 3932dba573 (I1, I2, Nit 3, records).
The PF-28 change (a malformed Unmatched id is 404) and the QA-53 change (reviewed lists) are in 3d26bf9bad. That commit comes before 90b0a7c3f9, so round 1 already covered both, and they are not in this diff.
Copy used: :4446 (`isolated.sh pf19msr2`), a fresh copy for each run, stopped afterwards.
Journey test: `journey-test-reviewer-2026-12-07.md` §Round 2, score **9.5/10, pass**.

### Summary
0 Important, 2 Nit, 0 Pre-existing

### Round-1 findings
* **Important 1 (flaky "Already linked by a colleague" check): fixed at the root cause.**
  * `check_pf19ms_browser.ts:253-255` drops the `.catch` on the toast wait. Before counting, it waits for `[data-unmatched-row=U3]` to be detached.
  * 3 fresh copies on :4446 gave 45/45, 45/45 and 45/45, all exit 0. In round 1 the same step failed about 1 run in 4.
* **Important 2 (lead half of `MailMatcher.visible` untested): fixed in substance. The one sub-case left is resolved (REVIEW §5).**
  * `check_pf19ms_browser.ts:231-242` (asserts at 238 and 242) runs with "everyone sees all" off. The Case manager gets 404 on both the email read and the lead page for the Owner's lead. They get 200 on both for their own lead.
  * An unassigned lead gives 200/200 for the Case manager. That run shows the Case manager does see Unassigned, so this check tells a working rule from a broken one.
  * The builder's mutation (the lead rule removed, 44/45) is plausible from reading the test.
  * Still untested: the deactivated-owner mapping (`matcher.ts:82`, `!inactive.includes(...)`) and Link to a lead. I accept leaving them: if that mapping were removed, a lead with an inactive owner would be hidden, never shown. The failure stays closed, and round 1 confirmed the behaviour by hand. Logged as Nit 1.
* **Nit 3 (substring masking): fixed.** `threads.ts:63` now compares the bare address. That address is the text inside `<…>` when there is one, otherwise the whole string, trimmed and lower-cased. It introduces Nit 2 below.
* **Nits 1-2 (one lookup per row; cursor precision):** left as Nits. Nothing more is needed.

### Breaker's Majors (in the diff)
* **M1 (Escape or Close from the Link panel sent the focus to the heading): fixed.**
  * `unmatched-page.tsx:101,136,145`: the `opener` ref is set on Link, cleared on success (`:111`, where `left` takes over) and read by `returnTo`.
  * New check at `check_pf19ms_browser.ts:182-184` (assert at 183).
  * By hand at 1440 and 400 px: the footer Close, the header X and Escape each return the focus to the row's Link, also after opening the panel a second time.
* **M2 (focus lost to `<body>` after Disconnect): fixed at the root cause.**
  * `mailboxes-page.tsx:102`: the ref callback now removes a detached button from the map. `asked` is cleared only inside a disconnect that succeeded (`:93`), and the dialog closes only after `run` returns true. A failed disconnect keeps the dialog and the return target as before.
  * New check at `check_pf19ms_browser.ts:313-315` (assert at 314).
  * By hand at 1024 px: Cancel has the focus, Cancel returns the focus to Disconnect, and after a confirmed Disconnect the focus is on "Connect your email". No console error.

### Records in the diff
* PF-19mf moved from BACKLOG.md into the PR body as Question 3 (stop check P-314). Agreed.
* Lead search is Question 4, for the Lead, with a recommendation. My round-1 Question is answered.
* The PR body's counts (45/45, 3 fresh runs) match my runs.

### Nit (round 2)
1. **The deactivated-owner branch of the lead rule has no test.** Bug class: permission rule with no test (part of round-1 Important 2, resolved above). `matcher.ts:82`.
   Fix: in the leads block of `check_pf19ms_browser.ts`, set LO's owner to a DEACTIVATED staff row and assert that email equals page (200 for the Case manager).
2. **A display name that spells the mailbox address is now shown in full.** Bug class: masking by parsed part only. `threads.ts:63`.
   `"info@firm.example" <someone@else.example>` used to be masked by the substring test and is now shown as is. Only a sender who forged that display name can cause it, and the real mailbox address stays masked.
   Fix: mask the own address wherever it appears in the string (`a.replace(new RegExp(escape(own), "ig"), maskMailbox(...))`), so the exact-match rule stays exact.

### Verdict
The two round-1 Importants are fixed, and so are the breaker's two Majors. Each is proven by a check, and I confirmed each by hand. The diff adds no Important. This is a risky PR (permissions). I2's last sub-case is resolved by the reason above.

Reviewer: Approve 3932dba57389848e8a708026e336d8cfd0455cf2
