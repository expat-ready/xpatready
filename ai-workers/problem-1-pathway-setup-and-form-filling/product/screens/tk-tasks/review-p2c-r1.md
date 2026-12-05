# Review: R1.75 part 2c (PF-29c "My Tasks, Unassigned and bulk", remaining p2 items), round 1

Head reviewed: `4c7b9b29e06f7d3203e6f65b25f556260907eff8` (branch `claude/tender-cray-4kfmy8`, no PR number yet; scope from `pr-p2c-body.md`).
Risky under REVIEW.md §5 (schema and migration, a shared port, who sees what): Approve only once every Important is fixed or resolved.

**2 Important, 3 Nit, 0 Pre-existing**

## Checks run (this container, PostgreSQL 18 on 127.0.0.1:54329)
* `tests/check_tk3c_task_part2c.ts`: 22 passed, 0 failed. `tests/check_tk1_tasks.ts`: 42/0. `tests/check_tk3_task_queues.ts`: 32/0.
* Probe of the migration's word check against the service's rule (psql `regexp_replace` with the migration's exact class vs Node `/[\p{L}\p{N}]/u`), see I1.
* `pg_timezone_names` has no two names that differ only in letter case, so the lower-case map in `zoneNames()` loses nothing.
* `xr_studio_demo` here has 0 `plat_task` rows (so I2 could not be shown on real data here; the Mac's copies are unknown).
* Journey score: **not scored**. API only, no screen until p4, so there is nothing to walk in a browser (journey-test is for screens). The API paths are covered by the suite above.

## Important

**I1. The table's word check refuses titles the service accepts, which gives a 500 on create or edit and stops the migration on any such existing row.** Bug class: database rule and service rule disagree.
`prisma/migrations/20261201114500_platform-tasks__pf29c2_request_key_rules/migration.sql:26-28` strips whole blocks that contain `\p{L}`/`\p{N}` characters: `　-〿` (々 U+3005 Lm, 〇 U+3007 Nl, 〡-〩 Hangzhou numerals, 〱-〵, 〸-〻), `←-⯿` (①-⑳ and the enclosed numbers U+2460-24FF, ❶-➓ U+2776-2793, all No) and `\U0001F000-\U0001FAFF` (🄀-🄌 U+1F100-1F10C, No). The service's `HAS_WORD` (`api/src/platform/tasks/service.ts:33`) accepts all of these. Probe: `①`, `❶`, `〇〇`, `々`, `🄁` → service true, table false. Cyrillic, Devanagari, Arabic-Indic, CJK, Ⅻ, ℕ and 𝐀 pass both.
Result: a title or category made only of such characters (for example `①`, or `〇〇`, the Japanese placeholder) passes zod, then the INSERT or UPDATE fails with 23514. `ProblemErrors` (`api/src/main.ts:228-232`) maps only P2002, P2025, the stage triggers and `combination_level` to plain answers, so this is a **500**. That is the "never a 500 from the table's check" rule this PR applies to zones (N2). The same rows already accepted on main would also make `ADD CONSTRAINT` fail on deploy. C2's "keeps Cyrillic, Devanagari, Arabic-Indic and CJK" does not test any No/Nl/Lm character in those blocks, so the claim is not proved.
Fix, either way: (a) narrow the class to non-letter, non-digit code points only: `　-〄〈-〠〰〼-〿` instead of `　-〿`, cut `①-⓿` and `❶-➓` out of `←-⯿`, and start the SMP range after `\U0001F10C`; or (b) have `HAS_WORD` strip the same class as the table, so the mismatch becomes a 422 with words. Add a C2 row with `①` (and `〇`) that shows the chosen behaviour: 201 everywhere, or 422 everywhere, never 500.

**I2. The migration's padding checks assume no existing row has the padding, but main's service stored it.** Bug class: unsafe migration, existing data.
`migration.sql:24-25` adds `title = btrim(title, … \115F\1160\3164\FFA0\2800 …)` (and the same on category) as a validated CHECK. The PR body says "the service has refused those since part 1, so none should exist". That is not so: main's `tidy` is `s.normalize("NFC").trim()` (origin/main `service.ts:33`). JS `trim()` does not remove U+115F, U+1160, U+3164, U+FFA0 or U+2800. Main's `HIDDEN` does not list them either, and `HAS_WORD` only ignores them. So a title such as `"Call clientㅤ"` or `"Call⠀"` was accepted and stored as is. One such row anywhere (the Mac's demo, a lane's copy) makes `prisma migrate deploy` fail at this migration, and every later migration waits behind it. Fix: before the `ADD CONSTRAINT`, trim the same characters from existing rows' title and category (`UPDATE plat_task SET title = btrim(title, U&'…') WHERE title <> btrim(title, U&'…')`, the same for category; that is what a save through the new `tidy` would store). Name it in the header as the one data change and correct the "Additive"/"none should exist" wording. Or give a one-line reason why no such row can exist.

## Nit (at most 3)

1. `api/src/platform/tasks/notice-labels.ts:26`: `cutText(r.title, 200)` cuts to 200 **code points**, but `NotificationLabels.of` keeps a label only when `l.label.length <= 200` **UTF-16 units** (`api/src/platform/notifications/labels.ts:39`). A readable task whose title has astral characters (emoji, CJK Ext-B) and over 200 UTF-16 units shows no title in the notice. Bug class: code points vs UTF-16 length. Fix: cut by graphemes until `.length` is at most 200 (or cut to 100 code points for the label).
2. `api/src/platform/tasks/routes.ts:31`: an empty `Idempotency-Key:` header reaches `readIdempotencyKey(k, "")` and gets a 400 IDEMPOTENCY_KEY_MISSING with an empty `detail`, so `ProblemErrors` falls back to a generic message. Bug class: empty error text. Fix: pass a sentence, for example "Send an Idempotency-Key of 1 to 255 visible characters, or leave the header out."
3. `api/src/platform/tasks/hosts.ts:90`: the comment says a transaction client "does carry $transaction". Prisma's interactive-transaction client leaves out `$transaction` as well as `$connect`. The check (`$connect`) is right; only the comment is wrong. Also, `views()` (`service.ts:143`) runs `hostsOf` and `people` in `Promise.all` on the same transaction (bulk.ts:81). The single connection's queue makes it safe today, but one line saying that savepoints assume one `see()` at a time per transaction would help the next change.

## What held (looked at hardest)
* **Savepoints in `TaskHosts.see`:** sequential inside a transaction, parallel outside; release on success, rollback-to on failure. C2's mutation catches the missing savepoint. A failing rollback (a dead connection) still throws, which is right.
* **Idempotency:** `lockRequestKey` is taken inside the transaction before the lookup. The hash is canonical JSON (key order does not matter). The maker is checked, so a different person gets 422. The table shape (`^[!-~]{1,255}$`, 64 hex) matches `readIdempotencyKey`. The partial unique index is per firm, with P2002 → 409 as a backstop. The trigger keeps the key and hash unchanged, in the definer pattern of the earlier migrations. The key is optional, as the judgement call explains (accepted; p4 should always send one). `REPEATED` is a symbol, so it never reaches the JSON.
* **After-filing items:** `agent/case:show` plus `caseScopeWhere` plus a current OFFICER team row matched by the reader's own staff or actor id. The Owner as representative, another officer and another case see nothing. They are listed only on the last page and only when no filter excludes them. `complete` answers 409 only when no task has that id and the reader owns the item; anyone else gets 404, so the 409 does not reveal that an item exists.
* **Notice:** `told()` runs inside the change's transaction on create, single change and bulk. It skips no assignee, self-assign and Take it. The labeller uses `Tasks.canRead` and leaves archived tasks out. The link is the record page or `/tasks`, and both pass `PAGE`.
* **Zones:** the `pg_timezone_names` list is filtered through `TIME_ZONE.schema` and the shape regex, cached per process. A failed read clears the cache and throws, so it is never taken as "unknown". The office and firm fallback goes through the list (C1 mutation). Bulk reschedule uses a row's or record's zone only when it is listed. `readerZone` still falls back to UTC for readers. Callers that relied on a zone only Node knew now get a 422, which the PR body names.
* **Merge chain:** one recursive query, scoped to the firm in the recursive step and in the final select, at most 64 steps. `union` and the depth limit bound any cycle.

## Questions (left out, for the Lead)
* The two Important items are the only blockers. Requiring `Idempotency-Key` on task create (STANDARDS §4) is left to a later row, as the body says: the Lead should add that row.

Reviewer: Changes 4c7b9b29e06f7d3203e6f65b25f556260907eff8
Verdict: Block (fix before Approve: I1 the word check's character ranges, or the service rule, so they agree, with a test row; I2 trim existing padded rows in the migration before the checks, or give a one-line reason none can exist)
