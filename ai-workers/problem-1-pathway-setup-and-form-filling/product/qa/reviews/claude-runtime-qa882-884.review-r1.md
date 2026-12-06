# Review r1: claude/runtime-qa882-884 (QA-882, QA-883, QA-884)

Reviewer: screen-reviewer (independent; did not write the change). Round 1, full review of
`6e418ddc0ff22a21cd724df89a26899abc076ca7` against `origin/main`. Rule: PF-28 (R1.10, the one input rule): one 422 names
every field in plain words; a bad path key is the one not-found (404) before any field error.

Journey score: not applicable. This is an API input-validation fix with no screen, so no journey-test score is given.

## Summary

1 Important, 1 Nit, 4 Pre-existing

The switch, platform-setting, maintenance and template parts fix the root cause and hold up under probing. The bulk-tasks
pre-check (QA-883 (b)) fixes the symptom it was written for, but it breaks a case that works on main: with a valid action, a
bad `ids` now hides the action's own missing field, so one 422 no longer names every field. No 500 found.

## Evidence

* `check_qa882_884_fields.ts` on my own isolated copy (qa882r, :4483, live AI off, local identities): **18/18 passed**.
  I stopped the copy afterwards ("stopped qa882r (database and files removed)").
* I also ran my own probe script against the same copy (script and outputs quoted below). For the bulk regression I parsed
  the bodies with main's schema shape (`BulkBody` alone, which is what main ends up applying, because main's `BulkKeys` is
  `z.unknown()` throughout).
* For each fault line I read what main answers and checked that the test's `names()` / `plain()` would refuse it: the switch
  guard with no schema names only `reason`; settings never reach `value` while `expectedVersion` fails; `{ messageEn: LONG }`
  goes through no length check when `on` is missing; the union's "Invalid input"; "Invalid discriminator value"; the `<area>`
  in the old metric words (refused by `[^{}<>]`); the body 422 for templates. So every fault line would fail if the fix were
  reverted. I did not re-run the test on main myself.

## Findings

### 1. Important: bulk pre-check hides the action's own fields (regression; symptom-only fix)
`studio/api/src/platform/tasks/bulk.ts:26` (BulkKeys) and `:52-53` (`parse(BulkKeys)` then `parse(BulkBody)`).
Bug class: **partial validation short-circuit** (a two-step 422).
`BulkKeys` now checks `ids`, `priority`, `due` and `assigneeStaffId` by type, but leaves them all optional. When it fails,
`parse` throws before `BulkBody` runs, so a field that only the chosen action requires is not named:

| Body | main (BulkBody does all the checking) | this PR |
|---|---|---|
| `{action:"reprioritise", ids:["x"]}` | `ids.0`, `priority` | `ids.0` only |
| `{action:"reassign", ids:[]}` | `ids`, `assigneeStaffId` | `ids` only |
| `{action:"bogus"}` | `action` only | `action` only; `ids`, which every action needs, is still not named |

After the caller fixes `ids`, a second 422 names `priority` (probe: `{action:"reprioritise", ids:[<uuid>]}` gives 422
`priority`). That is the exact PF-28 breach QA-883 (b) is about, now on a body main got right. The test only covers `{}` and
`{ids:{…}}` with no action, so it cannot see this.
**Fix:** parse both and merge before refusing: `const k = BulkKeys.safeParse(body), b = BulkBody.safeParse(body ?? {});`
if either fails, refuse once with `{ ...fieldsOf(b.error) , ...fieldsOf(k.error) }` (keep BulkKeys' `action` words). Make
`ids` required in `BulkKeys` (`ids: IDS`), because every action needs it. Add fail lines for
`{action:"reprioritise", ids:["x"]}` (names `ids.0` and `priority`) and `{action:"bogus"}` (names `action` and `ids`).

### 2. Nit: the new `IDS` is used once, and the six action schemas still repeat it
`studio/api/src/platform/tasks/bulk.ts:22`. Bug class: **duplicated rule**. `BulkBody`'s six options each still say
`z.array(z.string().regex(UUID, "A task id")).min(1)`. Fix: use `IDS` there too, so the pre-check and the action schemas
cannot drift apart.

### 3. Pre-existing: a wrong-type field stops the "turning on needs both messages" check
`studio/api/src/platform/maintenance/state.ts:144` (superRefine). Bug class: **refinement skipped on abort**. Zod skips an
object's `superRefine` after an aborting issue (invalid_type). So `{on:true, messageFr:"Bonjour", estimatedEnd:5, reason}`
answers 422 naming `estimatedEnd` only, and the missing `messageEn` comes in a second answer. Main does the same (its union's
`invalid_union` aborts too), so the diff did not cause it. It is the same PF-28 class, though. Fix (later row): move the
"turning on needs both messages" check out of the refinement, into the service's `fields` merge at `set()`, which already adds
the end's own checks there.

### 4. Pre-existing: an unknown, well-formed switch key answers 422 before 404
`studio/api/src/platform/system-identity/guard.ts:127` (`badId` checks the key's format only). Bug class: **404 after field
error** (the QA-884 class). Probe: `POST /api/system/switches/platform.nope {on:true}` gives 422 REASON_REQUIRED. Main does
the same. Fix (later row): the guard, or the switch service before the reason, looks up the key (`plat_switch_list`).

### 5. Pre-existing: on templates, the owner-only 403 comes after the body's 422
`studio/api/src/platform/messages/platform-templates/service.ts:150` and `:178`. Bug class: **status order**. A non-owner who
sends a bad body for an EXPATREADY_EMAIL template gets a 422 first, fixes it, then gets 403 PLATFORM_OWNER_ONLY. Main has the
same order. Now that `catalogued()` returns the kind before the body is parsed, the fix is one line: call
`if (known.kind === "EXPATREADY_EMAIL") ownerOnly(...)` before `parse(...)`. (Later row; not asked for here.)

### 6. Pre-existing: "This must be a object."
`studio/api/src/platform/http/input.ts:40`. Bug class: **wording (article)**. Probe: a settings body `[1]` answers
`body: "This must be a object."`. Fix: `an` before a vowel.

## Checked and fine (no finding)

* **Switch guard (QA-882 (a)).** The guard parses the schema only when the reason is missing or too long. So a good reason
  still gets the service's own 422 (`SWITCH_FIELDS`). The audit codes are unchanged: REASON_REQUIRED, or REASON_TOO_LONG with
  `on` now named too (probe). The guard's own reason words override the schema's `reason` words.
* **Settings (QA-882 (b)).** `value` is read with the other fields. `{value:null}`, no value, an unknown key (404
  SETTING_NOT_FOUND before the body) and the rule words (`At least 5 minutes`) all behave. `ruleOf` is a pure check, so running
  it while other fields fail is harmless. The code moves from REASON_REQUIRED to INVALID when `value` is wrong as well; that is
  intended.
* **Maintenance (QA-882 (c), QA-883 (a)).** A long or odd message is now refused while turning off (422, where main ignored
  it). The console never sends messages when turning off (`maintenance-page.tsx:73`), and a stored message already passed the
  same check, so no valid caller is affected. `nullable()` still accepts `null`. Turning on with no messages still names both.
* **Templates (QA-884).** The order is 401/403 from `change()`, then 404, then 422. Probed: a caller with no permission and an
  unknown key gets 403. A NUL, a bidi mark, 121 characters and a 120-character unknown key all get 404. A non-object body on an
  unknown key gets 404. A lone surrogate gets Express's 400 before the route. No 500. The longest catalogue key on a fresh copy
  is 21 characters, and `EntryBody` caps keys at 120.
* **Words.** The new words ("Choose what to do: …", "Choose one of the report's metrics.", "At most 500 characters.") pass
  j_10's `plainWords`. Nothing else in the repository matched the old metric words.
* **Valid bulk bodies** (an upper-case assignee uuid, `due:null`) still reach the tasks (404 for an unknown task). `BulkKeys`
  is a superset of every action schema.

## Questions (left-out work, for the Lead's register)

* Findings 3 to 5 are the same PF-28 classes, on routes this PR touched but did not fix. Each needs a row.

Verdict: Changes
Reviewer: Changes 6e418ddc0ff22a21cd724df89a26899abc076ca7
