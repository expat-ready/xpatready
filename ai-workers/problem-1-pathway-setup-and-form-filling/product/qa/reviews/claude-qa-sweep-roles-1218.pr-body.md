Title: qa: explore roles on the filmed screens (QA-SWEEP-ROLES, R1.80) — 0 Blocker, 0 Major new; QA-1340 seen in 5 sign-in states; 1 Minor

**Brief:** `night/briefs/2026-12-18-6.md` (Lead 21), row QA-SWEEP-ROLES, item R1.80. US$0: live AI off.

**Run:** main `05a5c7bc13ea34c554395139410cc1d8c83840b5`, own isolated golden copy `qa_roles` on :4474 (`demo-golden.sh` PASS), never :4400. Main moved to `62d5e9288f` during the run (#7715 staging seed firms, #7679 Open a case panel). Neither touches sign-in, sign-out or the case side's person, so the findings stand. Not re-walked.

**Coverage:** 13 sign-in states × 20 filmed addresses = **260 of 280 visits**. The states are the Owner, Case manager, Case officer, Admin + Billing, another firm's Owner, picker people (Configuration author, Client A, Case officer), signed out, after Sign out, expired by the browser clock, ended on the server, and a client on their own link. Sales / Intake was not walked: the seed has no such person. 0 page errors, 0 answers in 5xx.

**Verdict: no new Blocker or Major.** Each firm role is offered only what its keys allow, and another firm gets "not found" (404) on this firm's prospect, lead, retainer and case.
* **Already open, named, not logged again:** **QA-1340** (Major) shows in five states. Signed out, after an explicit Sign out, after expiry, after a server-ended session, and in a client's browser, `/cases/<family>` opens the whole case. After Sign out or expiry, `/` opens the firm's Cases list, because Sign out leaves `xr-actor` stored. **QA-1330** (CL-A tonight): on this main, the case page after Sign out shows the whole case, not the red card the row describes (Question 1). **QA-1351** (CL-A tonight): the 403 on `/api/demo/status` also shows on Home, Calendar, Connections and My Trust for every firm role. **QA-1345**: not on a filmed screen.
* **New Minor, report only (m1):** an ended or expired session shows the plain "Sign in to your firm" card, with no word that the session ended.

**Rows:** no new `qa/BUGS.md` row, so no number block was used. One line was added to `qa/discovery-rounds.tsv`.

**Files:** `qa/reports/2026-12-18-qa-sweep-roles-1218.md` (the report: what each state sees, does and is refused, commands and exit codes). `qa/reports/2026-12-18-qa-sweep-roles-1218/` holds the raw rows and notes; its shots are git-ignored. `qa/discovery-rounds.tsv` gets one line. `prototype/studio/tests/qa/qa-sweep-roles-1218.ts` is the replayable walk.

**Question for the tech lead (recommendation taken, it can be undone):** should the CL-A lane's QA-1330 fix clear the stored case person (`xr-actor`) at Sign out and on an ended session? That would close the after-sign-out and expired variants of QA-1340 together. Recommendation: yes.

Records only; no app code changed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTSKs7NasmhdHrnN9L
