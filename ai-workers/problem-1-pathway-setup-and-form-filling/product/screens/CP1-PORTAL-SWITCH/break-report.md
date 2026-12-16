# CP1-PORTAL-SWITCH: break report

Branch `claude/runtime-cp1-portal-switch` at `7ab87d7ec5d229aa4eb3ebdfde005b3453d20b38`. This is a runtime row with no screen, so all
attacks went through the API and the database only. Isolated copy `brk_cp1sw` on :4432 (`AI_LIVE=off PLATFORM_IDENTITY=local`),
stopped afterwards. Data set up the same way as `tests/check_cp1_portal_switch.ts`: firm A (sample-firm) has cases A1, A2 and A3
and Client A; firm B (sample-solo) has case C1 and Client C. Tokens: user-R (Owner), user-T (Case Manager), user-O (Case Officer),
user-S (firm B staff), plus client tokens. No code was edited.
File references are under `prototype/studio/api/src/platform/client-identity/portal-switch.ts` (PS) unless another file is named.

## Findings

| # | What I did | Expected | Actual | Severity | Where |
|---|---|---|---|---|---|
| F1 | Sent 2 `PUT /api/platform/portal/default {on:X}` at the same moment as the Owner. Repeated for X = false, true, false. Also tried 10 at once. | The row says "one audit line per change; no line on a no-change". So one line when X differs from the stored value, and none when it is the same. | Every round of 2 wrote **2** lines: one "changed" and one "Firm sample-firm: setting portal.portal_on_default saved unchanged" (`from:true,to:true`). 10 at once wrote 10 lines, and 9 of them were no-change lines. A double click on a toggle is enough to cause it. The no-change check (`readSetting` at PS:93) reads the value without a lock. Two transactions both see the old value, both call `writeSetting`, and `writeSetting` always records a line (`platform/settings.ts:176`, "saved unchanged"). The case switch locks its row first; the default does not. | Major | PS:90-96; settings.ts:168-185 |
| F2 | Sent 10 `PUT .../cases/A2/portal-switch {on:true}` at the same moment on a case with no visibility row yet. Then 10 alternating true/false calls on A3, also with no row. | The comment says the row is "locked so two requests write one line each, in order". Requests asking for the value that ends up stored should get 200. | 1 call got 200 and 9 got **409** "Already exists… Reload". This happened even when all 10 asked for the same value `on:true`. Data held: 1 row and 1 audit line. `select … for update` locks nothing when the row does not exist yet. Every racer then reaches `create` (PS:75), and the unique key `(firm_id, case_id)` refuses all but one. Once the row exists, 20 alternating calls all got 200, with 10 lines that chain correctly (before→after). So the comment at PS:66 is only true after the first write. | Minor | PS:66-75 |
| F3 | Ran `rollback.sql` with `-1` on the isolated database, then ran `prisma migrate deploy` again. | The rollback undoes this row. | Column dropped, migration stamp removed, and the re-deploy worked (all rows come back null): this part held. But the firm's stored `portal.portal_on_default` value (`platform_firm_setting`) and its definition row stay behind. After a roll-forward again, the firm default comes back while every case's own value is lost. The rollback note says neither. These rows do not break anything (`readSettings` only walks registered keys; `seed-sample-firms.ts:176` only adds). | Minor | rollback.sql:1-5 |

## What held

* **Wrong role.** user-O (Case Officer) got 403 `missing-permission` naming `agent/portal:configure-visibility` on case GET and PUT, and naming `configure-policy` on the default. user-T (Case Manager) got 403 on GET and PUT of the default, and nothing was written. With no token: 401 `NOT_SIGNED_IN`.
- **Client token on staff routes:** 401 `TOKEN_REFUSED` on case GET/PUT and on the default PUT. No portal-side write route exists (`PUT /api/portal/cases/:id/portal-switch` → 404).
- **Cross-firm:** user-S on A1 (GET and PUT) and user-R on C1 (GET and PUT) got the same single 404 "No such case.", with nothing written. Firm B's default is its own: user-S read `{on:false}` while firm A's was on. Client C reading A1 → 404.
- **Ids.** These all got the same single 404: not a uuid, SQL-ish text (`x' or 1=1`), a firm id, a `case_client` id, a leading `%20` and a trailing `%0A`. An uppercase uuid resolves to the same case. A PUT with it updated the one existing row (still 1 row) and the audit line carries the lowercase case id.
- **Bodies.** These got 422 naming the field with nothing saved: `{on:"true"}`, `{on:null}`, `{on:1}`, `{}`, an empty body, arrays, extra fields, `__proto__` and `constructor` (case and default). Bare `true`/`null`, form text and `on=true` got 400 `BODY_NOT_JSON` or 422. A 2 MB body got 413. `text/plain` got 422. Duplicate keys follow ordinary JSON (the last one wins).
- **Concurrent PUTs on an existing row:** no duplicate rows; one line per real change; the chain is intact (no repeated `seq` and no `prev_hash` gaps across firm A's 58 lines after all the races).
- **Cross-firm rows in the database.** Inserting a visibility row for firm B pointing at A2, or for firm A pointing at C1, was refused even for the superuser by `cp91_client_case_ok`. A firm-B row planted with triggers off did not change firm A's read of A2, nor Client A's `portalOn` for A2. Firm B staff still get 404 on A2. The read port filters on firm (`firmScope`), so the planted row has no effect.
- **No-change sequentially:** a PUT of the same value writes no case line. Null to explicit (`null→false` while the default is off) writes one line with `portalOn_before: null`. I count that as a real change: from following the default to set on the case.
- **Read port and client read.** `GET /api/portal/cases/:id` carries `portalOn`, follows the firm default for a case nobody has set, and the case's own value wins over the default. `employer_items_on` was not touched.
- **Migration:** adds one nullable column only; the triggers on the existing row cover it.

## Verdict

F1 breaks the row's own rule ("no line on a no-change") with two ordinary concurrent clicks. The case switch already handles this by locking its row; the default needs the same treatment. F2 and F3 are small. No permission or cross-firm finding.

Breaker: Changes 7ab87d7ec5d229aa4eb3ebdfde005b3453d20b38
