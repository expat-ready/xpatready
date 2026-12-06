# qa capability R1.62 — client login portal, 6 Dec 2026 (~22:5x–00:xx IST)

**Run:** `/qa capability R1.62` for Lead 41 · cloud qa lane, Opus 5.5 (medium requested, P-930) · main **17da947d4a** (walks); main moved to **02534afd6d** during the round. Neither the portal nor the client-identity code changed in between (`git diff --stat 17da947d4a 02534afd6d`: AS-2cs share files and a qa check only) · live AI off, US$0 · the cloud copy was set up with `product/tools/cloud-setup.sh` (PostgreSQL 18.3 came from the npm fallback, because apt.postgresql.org is blocked).

## Verdict: parts missing: PF-4ps (b3). No Works verdict (P-606)

R1.62 Done when: "A client signs in and sees only their own cases and the progress stream with 'last update'; another client's case by URL refused".

| Part | What | State on main |
|---|---|---|
| PF-4ps (b1) | `GET /api/portal/stream`: own items, "last update" | merged |
| PF-4ps (b2) | Set up, Sign in, Forgot password, the frame, session states (#5434) | merged |
| PF-4ps (c) | Staff **Portal access** panel on the client record, demo inbox link (#5371) | merged |
| **PF-4ps (b3)** | **Home (own cases, progress stream, "Last update") and the Case page `cases/:id`** | **not built** |

Both clauses stay **not**:
* Clause 1: after sign-in the client lands on "Welcome, <name> · You're signed in to your client portal." It shows no case, no stream and no "Last update", and it has 0 links to go further. The data is served underneath: `/api/portal/stream` answers 200 with `lastUpdate`.
* Clause 2: refused **underneath only**. With Client A's token, `GET /api/portal/cases/<B's case>` gives the same 404 as a random id and names nothing of B's. There is no Case page to refuse it on a screen. In the browser, `/portal/sample-firm/cases/<B's case>` shows nothing of B, but it draws the staff shell (QA-903).

Row status: Partial, 0 of 2 clauses. Not a verdict on the capability: it means some parts are merged and walked.

## What was walked (by screens, then replayed)

Journey (`studio/tests/qa/qa_r162_walk.cjs`, the persona's steps only, data checked underneath):
1. **Staff (Representative)** signs in with the local stand-in → Clients → searches "Clïent Ä …" → opens the record → **Portal access** says "Not invited" → **double-clicks Invite**. Result: "Invitation sent. It works once, for 7 days.", "Invited, waiting for the client", and exactly **1** invitation row in the database.
2. **Demo inbox** for the client's address → "Open your link" → `/portal/sample-firm/activate/…`.
3. **Client A**: Set up page (≤ 297 ms). 11 characters gives "Use at least 12 characters." on the field. 12+ characters lands on "Welcome, Clïent Ä …" (non-English letters kept), with no token left in the address. **Back** draws no second form. **Reload** keeps the session. The account is `ACTIVE` in the database.
4. **Wrong plane and wrong client by URL:** the client on `/clients` sees the staff sign-in and no client list. B's case through the API gives 404 (as a random id). B's case in the browser: no B data, but the staff shell (QA-903).
5. **Staff Suspend** with a reason: "Access paused. The client's sessions have ended." On the client's next page: "Your access is paused · Your access to the portal is paused. Contact your firm. · Sign out". Sign out, then signing in while paused shows the paused words.
6. **Restore** → the client signs in again: a wrong password is refused and cleared; the right one lands in ≤ 831 ms. **Keyboard only:** Sign out, then Email, Tab, password, Enter signs in.
7. axe-core (WCAG 2.2 A/AA, serious or critical) is clean on the staff record with the panel, on Set up and on the signed-in landing, with no sideways scroll at 400, 1024 and 1440 px.

**Runs on fresh Sample clients each time:** 400, 1024 and 1440 px, twice each. All six gave **30 passed, 1 failed**; the one fail is the clause-1 step, which is b3 by design. With the QA-903 and QA-904 steps added: 1440 ×2 gave **30 passed, 3 failed** (clause 1, QA-903, QA-904), the same both times. Logs: `2026-12-06-capability-R1.62/walk-runs.txt`. Screenshots are local only (git-ignored), named in the bug rows.

**Next capability's first step (gate A rule):** none is reachable from the landing. The questionnaire, documents, signing and payments links belong to b3's Home (P-584 (4)). This is the same gap as clause 1, not a new row.

## Underneath

| Suite (the builders' own, rerun here) | Run 1 | Run 2 |
|---|---|---|
| `check_pf4ps_portal_stream.ts` (b1, API, scratch database) | 34/34 | 34/34 |
| `check_pf4ps_portal_browser.ts` (b2, isolated copy 4471/4472) | 54/54 | 54/54 |
| `check_pf4ps_access_panel_browser.ts` (c, isolated copy 4473/4474) | 42/42 | 42/42 |

API probes (fresh copy, 4475):
* Two Invites sent at once: 200 and 409, and 1 live invitation in the database.
* An unknown body field: 422 "evil: This field is not allowed here. Nothing was saved."
* No token: 401. A random client id: 404.
* `/portal/stream` with no token, and with a staff token: 401.
* QA-904: the 409's Problem Details `status` is `"ACTIVE"` / `"PENDING_ACTIVATION"`, not 409.

The full suites were not rerun here (`run-suites.sh`): the records PR's own `ci` run is the suite evidence (P-85). It is named in the hand-over comment.

## Bugs (new)

* **QA-903** Bug · Minor (screens, PF-4ps b3): an unknown `/portal/<firm>/…` path draws the staff configuration shell (Acting as, simulated people, Review and release) instead of a portal not-found. Shot: `1440-client-unknown-portal-path`, `1440-client-other-case-by-url`.
* **QA-904** Bug · Minor (PF-4pw's owner): a refused portal action's Problem Details `status` member carries the account state, not 409 (`staff/service.ts:277`).

Totals: 0 Blocker · 0 Critical · 0 Major · 2 Minor.

## Journey score (the merged parts only; not a capability verdict)

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Invite → set up → sign in completes; seeing own cases and "Last update" does not (b3) |
| Next step obvious | **0** | The landing has 0 links: the client cannot go anywhere (b3) |
| Plain words | 1 | Every state in plain words (Invited, Paused, Restore, too short, wrong password) |
| Feedback and state | 1 | Panel result lines; Paused page; "Please sign in again." |
| Correct data | 1 | 1 invitation on a double click; ACTIVE; 404 parity for B's case |
| Error recovery | 1 | Too-short password kept on the field; wrong password cleared and the email kept; paused → Sign out |
| Accessibility and sizes | 1 | axe clean on 3 pages × 3 widths; keyboard sign-in; no sideways scroll |
| Speed | 1 | Set up ≤ 297 ms; sign-in ≤ 831 ms (STANDARDS §9) |
| Visual quality | ½ | QA-903 draws the staff shell under a portal address |
| Trust and sources | 1 | The firm's name and "Questions? Contact Sample immigration firm." on every page; no AI |

**8/10 with one 0: not a pass, and expected while b3 is missing.** The fix that raises it is b3's Home with links to the pages other modules own.

## Could not test

* **Headed walk:** the cloud copy has no display. The person walk ran headless with screenshots, using only what a person sees (roles, labels, text).
* **The shared demo (:4400):** it is not running in this cloud copy, so the read-only check (QA-13) was not done.
* **c8 coverage:** not run this round (medium effort, records-only scope). No floor change is claimed.
* **200% zoom:** not set separately; 400 px stands in for it.
* **A real screen reader and an intended user's unaided walk:** D17 and D20 stay with the founder.
* **Graph:** `graph.mjs --write` ran (G1 0 · G2 0 · G3 398 · G4 0 · G5 0 · G6 22), but GRAPH.md is not committed: the brief limits this PR to the R1.62 row, clauses, bug rows and the report.

## Questions for the Lead

1. A second local stand-in sign-in by the same staff member (user-R) ended that person's open browser session: the walk's panel stopped loading. Is one session per staff member intended (PF-4 / PF-4bs)? It is not an R1.62 finding, so there is no row.
2. QA-903: should (b3) take a `/portal/:firmKey/*` not-found inside the portal frame (my suggestion), or should PF-1's catch-all exclude `/portal`?

## Suggestions

* b3's Home: "Last update: <date>" and the case list are the first thing on the page, with each module's page as a link. *Needed for the proof* · *Capability*.
* A portal not-found page that keeps the firm's brand and offers "Back to your portal". *Needed for the proof* · *Capability* (QA-903).
