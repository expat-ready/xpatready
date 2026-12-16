# CP1-PORTAL-TODO (R1.62, client portal to-dos): break report

Breaker run, 13 Dec 2026, against commit `c706e10f4e` (branch `claude/runtime-cp1-portal-todo`). Isolated copy `cp1tdx`
on :4437 (never :4400), `AI_LIVE=off PLATFORM_IDENTITY=local`, US$0. Fixture: `tests/runtime/cp1-family.ts` (Sample
family, Client A and Client B portal accounts), plus extra Sample cases moved to Client A's front-office person by SQL.
Temporary scripts were deleted after the run; the copy is stopped and its database dropped.
No concept.md exists for this row, so the scope is the backlog row plus the brief: `GET /api/portal/todos`, `GET /api/portal/todos/:id`,
and Home's "To do" section.

Note: while this run was finishing, uncommitted edits landed in the shared working tree (at 00:23 UTC: `portal-todos.ts`,
`home-page.tsx`, the two checks; fold 10 -> 5, the link name now includes the person, the switch is read once per case).
Every result below comes from the c706e10f4e code, which the copy loaded at start (the browser run saw 10 shown before "Show all").

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|-----------|----------|--------|-------|
| F1 | Minor | Set the case's combination label to a 131-character word with no spaces ("Visitorvisa" + 120 X). Opened Home at 375, 640 (about 200 % of 1280) and 1024 px | The to-do card wraps (the title and reason already use `overflow-wrap:anywhere`) | The page scrolls sideways: `scrollWidth` 1248 at 375 px, 1440 at 1024 px. The case title `<span dir="auto">{t.caseTitle}</span>` and the person `<span>` have no wrap rule. A 300-character unbroken reason **did** wrap | `web/src/modules/portal/home-page.tsx:149` (TodoRow meta line); screenshot taken at 375 px (scratchpad, not committed) |
| F2 | Minor | Gave Client A 42 open cases with the portal on (1,300 to-dos). Timed `GET /api/portal/todos` | Home's first read stays well under STANDARDS §9's 1 s "first view" | 3.1 s / 2.1 s / 1.9 s for three reads in a row; 5 reads in parallel took 9.8 s in total. Each case gets a full `reachByLink` + `forReader` + a second `peopleLines` (`forReader` already calls `peopleLines` inside, `still-needed.ts:42`), all cases at once with `Promise.all` and no limit. The whole list goes to the browser although Home shows only 10. With 1 to 3 cases (the Sample data) it is fine: `/todos/:id` took 199 ms | `api/src/portal-todos.ts:31-32, 50` |
| F3 | Minor | Read the link names in the expanded list (91 to-dos, one case) | Each link has its own accessible name | 45 of the 91 names repeat: "Open Passport information page copy" appears once for each person. `aria-label` replaces the link text, so the person shown next to it is not read. This passes WCAG 2.4.4 (link purpose in context) but a screen reader's links list cannot tell them apart. *The uncommitted edit adds the person to the name, which would fix it.* | `home-page.tsx:147` (`HOME.openTodo(t.title)`) |
| F4 | Nit | Marked the spouse private (`PUT …/people/:S/private`), then read `/portal/todos` | Never any of the private adult's items (that held). The family's count ("Sample Spouse CP1: 31 still needed") at least where the family list appears | No item leaks. But `private_counts` is dropped completely, so when the only open items belong to a private adult, Home says "Nothing to do right now." while the case page says "…: 31 still needed". This may be on purpose (it is not the client's own to-do), but the code does not say so | `portal-todos.ts:51-58` (reads only `needed.items`) |
| F5 | Nit | Expanded "Show all", opened the 16th to-do, then pressed Back | Back returns to where I was in the list | The list is folded again (10 shown), so the client has to expand it and find their place a second time | `home-page.tsx:163` (`useState(false)`) |
| F6 | Nit | `/todos/:id` with an upper-case case uuid, and with an upper-case item part | Both treated the same way | An upper-case case part returns 200 (it is lower-cased first). An upper-case item part returns 404. Nothing leaks either way; it is only inconsistent | `portal-todos.ts:41-43` |
| F7 | Nit | Ties on the same due date are ordered by `caseNumber` as text | Ordered by case number | Text order breaks after case 99,999 in a year ("C-2026-100000" sorts before "C-2026-99999"). Today's numbers are 5 digits, so this is theoretical | `contracts/portal-todos.ts:17` |

## Attacks that held (expected = actual)

- **Another client's to-do:** Client B's full id, and the same id with an upper-case uuid → 404.
- **Mixed ids:** Client A's own case id + Client B's item, and B's case id + A's item → 404. The check tests the whole id against that case's own list.
- **Other id tricks, all 404:** a double-encoded separator (`%257E`), a doubled `~~`, a trailing `~`, a leading `~`, path traversal (`<case>~../../<caseB>~x`, `..%2F..%2Fportal%2Fcases`), a leading space, a NUL byte, an item that does not exist, `not-a-case~x`.
- **Encoding variants of a real id:** `%3A` for `:`, and an answer id with `|` and spaces sent unencoded → 200, the client's own item. This is correct.
- **A 20,000-character id:** 431 from the HTTP layer. No crash.
- **Wrong sign-ins:** a staff bearer token on both routes → 401. An `x-actor: user-P` header alone → 401. A garbage token → 401. A tampered signature → 401. No session → 401. Signed out (`/portal/session/end`) and reloaded → back to the sign-in page.
- **Portal switched off:** the case's to-dos leave the list, and its id → 404. The firm default (off) shows no to-dos.
- **Closed case:** status CLOSED (set by SQL) → its to-dos leave the list, and its id → 404. The other case's to-dos stay.
- **Private adult:** no item of theirs in the list, and their line by id → 404.
- **Merged person (PF-4pw):** with the account's person merged away, both routes → 401 "Account moved" (`CLIENT_MERGED`).
- **Due order:** due order across two cases on the same day, ties broken by case number. All dated to-dos come before every undated one. Answers carry no date.
- **Ids:** no duplicate ids in the list.
- **Client with no cases:** code read: `ownCases` returns `[]`, so the list is `[]` and Home shows "Nothing to do right now."
- **Keyboard:** Enter opens and closes "Show all n". Focus stays on the button, and `aria-expanded` and `aria-controls` are set.
- **Long text:** a 300-character unbroken firm reason wraps at 375 px. Titles wrap.

## Not attacked

- An access token that expires on its own (TTL). Signing out and tampering cover the same 401 path.
- More than one firm. Every case lives in `sample-firm`. The firm check sits in `ClientIdentity.ownCases` (`firmId` on both queries) and was read, not run.
