screens: R1.62 — PF-4ps concept and challenge: the client portal shell and the staff Portal access panel (for the tech lead's go, P-223 (4))

**PF-4ps (BACKLOG row), screens lane, concept stage only.** Records only: `screens/R1.62/concept.md` and `screens/R1.62/challenge.md`. No app code, no schema, no migration, no shared contract changed. Live AI off, US$0, no priced button. Replaces draft #3771's concept (25 Nov), which was written before the portal API existed.

## Explainer
What changed: the design for the client portal (R1.62, "a client signs in and sees only their own cases and the progress stream with 'last update'") is redone against the code now on main: the client's sign-in, activation with a password, and the staff's invite, resend, suspend, restore, revoke, end-sessions and access-state routes (PF-4p, PF-4pw, PF-4pa) and FO-14's progress stream. It covers (b) the client shell: an invited client opens the email link, sets a password and lands on Home with the firm's logo and "Last update: <date>", at 375, 1024 and 1440 px; a paused client sees "Your access is paused"; a staff session never opens the portal and the reverse; and (c) the staff Portal access panel on the client record. It names the J-62 journey's steps (W1-W5, DW1, DW2) and splits the build into four PRs: (c) the staff panel and demo-inbox fix, and the client shell in three parts (b1) stream read, (b2) sign-in shell, (b3) Home, Case and J-62; (c) shares no file with any (b) part.
Why: the tech lead asked for the concept refresh and an independent challenge before any portal screen is built (no board: P-223 (4)).
What could break: nothing runs differently; Markdown only. The first concept draft merged by itself in #5327 (the records queue took it before the challenge was in); this PR adds `challenge.md` and the concept's answers to it.

## Plan
1. Duplicate check (below). 2. Read the merged API and the client record screen; write `concept.md` (done). 3. A fresh Opus challenger writes `challenge.md` (done: Build after these changes; B1, M1, M2, m1-m6). 4. Answer every challenge point in the concept and in challenge.md's Lead response (done: all nine taken). 5. Ask the tech lead for the go.

## Done when; stop after 3 tries on any step
* `screens/R1.62/concept.md` and `screens/R1.62/challenge.md` on the branch; checked by reading the files on the PR.
* Every challenge objection answered (fixed in the concept, or a reason) in challenge.md's "Lead response (builder's answers, for the tech lead to accept)".
* The build split into disjoint PRs, (c) the staff panel and (b) the client shell (split further into b1, b2, b3 on the challenger's size objection), each with its touch list (concept §8); checked by the touch lists: (c) shares no path with any (b) part.
* "Question for the tech lead" comments posted, then the go asked.

Mutation: none (records only; no code or test changed)

## Checks and results
* Change route: docs (records only). `pr-body-check.py` exit 0 before push.
* No suite selected (Markdown only).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-4ps, "Portal access", client-access), the open PRs (records PRs too: only #3771, the draft this replaces), main's code (`web/src/modules/portal`, `client-access`: none) and qa/BUGS.md; found #3771 (same row, older concept; Question 4 asks to close it).
Docs read: none (no new library API)
Card unchanged: no module card touched (records only).

On the demo: nothing changes on :4400.
Cost: US$0. Context share: about 30%.

## Questions (also as 'Question for the tech lead' PR comments)
1. Token storage (CP-1-91): concept §7 Q1.
2. "Last update" per person or per case: concept §7 Q2.
3. Where the panel embeds (the client record is CS-K1s's `/clients/:id`): concept §7 Q3.
4. Close draft #3771 as replaced by this PR? Recommend yes.
5. The challenger's B1 (the demo inbox cannot show the portal invitation): fixed in (c), not a Works-equivalent journey. Accept? Recommend yes.
6. BACKLOG PF-4ps "size: 2 PRs" becomes 4 (c, b1, b2, b3): your edit. Recommend yes.
