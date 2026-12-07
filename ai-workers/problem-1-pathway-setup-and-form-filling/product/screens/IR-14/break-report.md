# IR-14 coverage page: break report, round 1

The commit I tested is 88f561f582 (`claude/screens-ir14-coverage`), running on the isolated copy at :4614 (`xr_studio_screens_ir14`, configured sample, live AI off, US$0).
I checked only what the PR body lists: `GET /api/public/coverage` and `/coverage`.
While I worked, the branch moved to 732df88021 and gained uncommitted edits. The browser check in the tree now expects that newer code, so running it against the :4614 copy (still on 88f561f) gives 32/45. That is a version mismatch, not a defect. I did not re-test the newer code.

## Findings

**F1 Major: the client type (Retail / Corporate and employers) is dropped, so two different pathways with the same name merge into one group.**
- Repro: run `select program_node_key,label from program_def where node_kind='PATHWAY'`. Both `retail.temporary_residence` and `corporate.temporary_residence` are labelled "Temporary residence".
- What the code does: it takes the pathway label only (`api/src/coverage.ts:43`), groups the page by that label (`web/src/modules/coverage/coverage-page.tsx:77`), and counts programs by pathway label + program label (`coverage.ts:55`). The snapshot carries `combination.client_type`, but the page never reads it.
- Expected: the product's one rule for a trail a person reads, P-104 (`engine/structure.ts:59-65` `fullTrail`): Pathway type › Pathway › Program › Category › Sub-category. The app's own retire proposal names the same combination "Retail › Temporary residence › Visitors › Visitor visa".
- Actual: when the corporate combination `lm.high_wage` is released, it will sit under the same "Temporary residence" heading as the retail ones, with nothing to tell them apart. A corporate "Work permits" and a retail "Work permits" would also count as one program in the totals line.
- Not visible with the sample today, because the only corporate combination is unreleased. I did not release it, because the browser check's CV2 needs one unpublished combination.

**F2 Major: "Release N" on this page is not the release number the rest of the app uses.**
- Repro: open `/coverage`. Visitor visa shows "Release 2", Study permits "Release 2", Family sponsorship "Release 1".
- Then run `select c.combination_key, r.version, p.version from config_release r join combination c … join pack_version p …`. The pack numbers are 7, 6 and 5.
- The app names a release by its pack number (`api/src/studio.ts:451`, `release: r.packVersion?.version ?? r.version, label: releaseLabel(r)`). The page shows `r.version`, the combination's own count (`coverage.ts:53`, `coverage-page.tsx:46`).
- Effect: firm staff, who are told they read the same page as the public, see "Release 2" for something the Releases screens call Release 7.
- Commit 732df88 says it fixes this ("pack release label (G13)"). Not verified.

**F3 Major: the open, no-sign-in read reads every release's whole snapshot, so its cost grows with the configuration and anyone can trigger it.**
- `coverage.ts:65` selects the full `snapshot` jsonb, but only `combination`, `forms` and `field_maps` are used.
- With the 5 sample releases: 3.1 MB of snapshot text, 40 ms per request. That passes STANDARDS §9 for the sample.
- Scale test: I temporarily inserted 395 RELEASED rows (400 in total, copies of real snapshots) and removed them afterwards.
  - One request took 2.1 s (818 kB of JSON).
  - 10 requests at once took 18 s.
  - `/coverage` showed its rows after 3.2 s (Largest Contentful Paint 280 ms, because the heading and intro paint while the "Loading…" state shows).
- STANDARDS §9 makes scale the team's job. I rate this Major rather than Minor because the address needs no sign-in, so anyone can keep the server busy for seconds per request.

**F4 Minor: long edition names spill into the "Needed" column at 1024 and 1440.**
- With the real sample, "IMM 5257 SCH1 (09-2023)" runs into "Always", and "IMM 0008 DEP (10-2024)" touches it.
- Cause: the Edition column is fixed at `w-44` and its cells are `whitespace-nowrap` (`coverage-page.tsx:52,59`).
- Screenshot: `/tmp/claude-0/s/273594696563/scratchpad/pw/clean-1024.png`.
- 732df88 says it fixes the edition column. Not verified.

**F5 Minor: a very long single-word name pushes the whole page sideways.**
- Repro: plant a 400-character single word as the combination label in a release snapshot.
- Result: the page scrolls sideways by 2554 px at 375, 1913 px at 1024 and 1681 px at 1440. The `h3` has no `break-words`/`min-w-0` wrap (`coverage-page.tsx:45`).
- At 375, long words in titles ("SUPPLEMENTARY", "Custodianship") and "IMM <b>9999</b> (evil<b>)" overlap the next column (`table-fixed`).
- I did not check whether the Structure screen's label limit allows a name this long.
- Screenshot: `/tmp/claude-0/s/273594696563/scratchpad/pw/hostile-375.png`.

**F6 Minor: duplicate element ids, so a section can point to the wrong heading.**
- Pathway ids keep only ASCII letters and digits, so two non-Latin pathways ("永久居留", "临时居留") both get `pw--`.
- Combination keys "a.b" and "a_b" both become `cov-a-b`.
- Effect: `aria-labelledby` names the wrong heading for a screen reader.
- Code: `coverage-page.tsx:41,93`. Found with planted snapshots.

**F7 Minor: sorting ignores the level separators.**
- `coverage.ts:54` joins the levels with `"\u0000"`, but `localeCompare` (ICU) ignores U+0000, so the separate levels blend into one string.
- Observed: a release with no pathway (shown under "Other") sorted by its program name between the other groups: Temporary residence, Other, 临时居留, 永久居留.
- Related: `coverage.ts:46` removes any category that has the same name as the label. A category and sub-category named alike would lose the category from the path.

**F8 Minor: the page's Sample mark does not follow the same rule as the app's "demo" flag.**
- The page marks Sample with `isDemoSnapshot` alone (`coverage.ts:47`). `/api/releases` uses `isDemoWorkspace() && isDemoSnapshot` (`studio.ts:1257`).
- Outside the demo workspace, the page will say Sample where the app says the release is real. This is the cautious side under P-170, but CV3's "Sample exactly when the API says demo" holds only in the demo workspace.

**F9 Minor (the test itself):**
- CV2 retires by direct SQL (`tests/check_ir14_coverage_browser.ts:106`), not through retire → approve → release. Retiring through the normal steps was not tested end to end (see "Held").
- CV1 derives the "expected" path with the same `indexOf(program)`/label filter as `coverage.ts:45-46` (test line 46). So a mistake in that logic cannot fail the check.

## What held
- **Unreleased rename:** I renamed the program on the Structure screen (PATCH `structure/nodes/visitors` → "Visitors RENAMED", user-A). `/api/public/coverage` still showed "Visitors". `config?mode=published` also kept the frozen path.
- **Retire not yet released:** I proposed a retire of `vv.single` (user-A) and approved it (user-B). It stayed listed, correctly, because a retire takes effect only with a release. I withdrew it, because the pack release would have carried 77 other draft changes.
- **Unpublished combination:** `lm.high_wage` (never released) is absent.
- **Older releases:** superseded releases are never shown, and there is one card per combination.
- **HTML and script in names:** HTML/script in the program, path, form number and kind showed as plain text. No dialog, no page error, no console error.
- **Edge content:**
  - zero forms → "This release lists no forms."
  - no pathway → "Other"
  - French, Chinese and Arabic text displays correctly
  - an empty title → "No title in the release"
  - a form with no edition → "Not in the release"
- **Other methods:** POST, PUT, PATCH, DELETE and OPTIONS answer 404; HEAD answers 200.
- **Who is asking:** no `x-actor`, user-A, user-B, user-C, `nobody` and an SQL-like value all get the identical body (same md5). Query strings (`?status=DRAFT&mode=draft&workspace=x`) are ignored.
- **Link-session token:** a `Bearer` token gets 403. This is by design (C6.16): a link session can only reach `/api/link/*`.
- **No leaks:** no ids, author, approver, sha256, firm, case or person data. Only `key` (for example "vv.single") and the release's quote.
- **Layout with the sample:** no sideways page scroll at 375, 512, 720 (1440 at 200 % zoom), 1024 or 1440. There is no 200 % zoom run at 1024.
- **Keyboard:** Tab reaches each table's scroll area (Chromium makes scroll areas focusable) and then "See plans and pricing".
- **Page basics:** title "Coverage · Expat Ready", one `h1`.

## What I changed on :4614 and restored
- **Program name:** the "Visitors" program was renamed and renamed back. Same label, but `program_def.version` is now 3 instead of 1, and the audit log has two rename rows.
- **Retire change:** library change `530a1d24…` (RETIRE `vv.single`) was proposed, approved, then withdrawn. Its status is now WITHDRAWN, and audit rows remain.
- **Test releases:** I inserted 395 load-test `config_release` rows (`author_id='ir14-break'`) and deleted them.
- **Planted values:** I edited four released snapshots in the database to plant hostile values, then restored them from a backup. The `/api/public/coverage` md5 is identical to before (`1c3295f1…`).
- **Final state:** no combination is retired.

## Round 2 (head cd5c696caf, `git diff 88f561f582..cd5c696caf` only; :4614 on this head)
**Verdict: no Blocker, no Major. F1, F2 and F4–F7 are fixed. F3 is partly fixed and drops to Minor. Two Minor findings below. F8 and F9 are kept, and the reasons given are acceptable.** The in-tree check gives 53/53 on :4614, and the coverage answer is unchanged after it ran.
- **F3, now Minor.** The response is small now: 7.5 kB with the sample, 602 kB with 400 releases (it was 818 kB). 10 requests at once now take 6.1 s instead of 18 s. But one request with 400 releases (395 added for the test, then removed) still takes **2.2 s**, and the page shows its rows after 3.4 s. Running the read from `coverage.ts` alone in psql also takes 2.2 s; without the `field_maps` part it takes 1.7 s. The time goes on Postgres decompressing every ~640 kB snapshot (255 MB of text for 400) before `jsonb_build_object` can pick out the parts; returning less data does not avoid that. The "~50 ms" in the PR body is for the 5 sample releases. STANDARDS §9 makes scale the team's job, but the address still needs no sign-in.
- **R2-1 Minor.** The Form column is still `whitespace-nowrap` in a fixed `w-36` column (`coverage-page.tsx:57`). A long number plus its kind word runs over the Title column. Repro: plant the form number "IMM <b>9999</b>" with kind "evil<b>" at 1024. A real document or checklist line such as "IMM 0008 DEP (Document)" would hit the same limit.
- **R2-2 Minor.** A release whose snapshot has no `client_type` is grouped under the bare pathway ("临时居留", with no Retail/Corporate prefix) and sorts before every typed group (`coverage-rows.ts:35,54`). No release in the sample lacks it (all have INDIVIDUAL), so this is latent.
- **Held:**
  - **Client type:** a release planted with CORPORATE gets its own group, "Corporate and employers › Temporary residence", apart from "Retail › Temporary residence", and the programs count keys on type + pathway + program.
  - **Release label:** the label is the pack's: Release 7, 6, 5, 4 and 3, matching `releaseLabel`.
  - **Category equal to sub-category:** it stays ("Study permits › Outside Canada › Outside Canada").
  - **Wrapping:** a 400-character word in the label, the path and a form title wraps, with no sideways page scroll at 375, 512, 720, 1024 or 1440. Edition no longer runs into Needed at 1024 (`/tmp/claude-0/s/273594696563/scratchpad/pw/r2-1024-top.png`).
  - **Element ids:** no duplicate ids with two non-Latin pathway names, or with the keys `a.b` and `a_b`.
  - **Keyboard:** each form table is a named, focusable region in the Tab order.
  - **HTML and script in names:** shown as text, with no page or console error.
  - **Other methods:** POST, PUT, PATCH, DELETE and OPTIONS answer 404.
  - **Who is asking:** the body is identical with any `x-actor` or none.
  - **No leaks:** no id, author, sha256, firm, case, workspace or quote field.
- **Changed on :4614 and restored:**
  - 395 load-test releases inserted, then deleted.
  - Five released snapshots edited, then restored from the backup. The coverage md5 is the same as before, `95f28f86…`.
  - No combination is retired.
