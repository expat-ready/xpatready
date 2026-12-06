# FO-4c, the Corporate sales screens: review round 1

Reviewer agent, 6 Dec 2026. Branch `claude/eloquent-franklin-g6tosb`, head `8fb1a69c9cc759a16c4c7ad1d9347d684cbd01fe`, diff `origin/main...8fb1a69c9`. I did not build this screen. I followed root `REVIEW.md` and the `screen-review` and `journey-test` skills. I ran everything on my own isolated copy, `rev_fo4c` on :4546 (`PLATFORM_IDENTITY=local`), never :4400 or :4543, and stopped it afterwards. Live AI was off and the cost was US$0. The bar: the concept addendum `addendum-fo-4c.md` (S1 to S3) and the PR's "Done when" lines.

**Summary: 1 Important, 2 Nit, 1 Pre-existing.**
**Verdict: Changes** (on the screen skill's scale: Ship after fixes). There is one open Important finding, and its fix is clear.

## Done when: re-run on this head
| Check | Result |
|---|---|
| `tests/journeys/j_98.ts rev_fo4c 4546` (pass) | **9/9**. W1 to W3 are on screen and W4 and W5 follow (Convert, then FO-8 COMPANY client) |
| `tests/check_fo4c_corporate_browser.ts 4546 xr_studio_rev_fo4c`, including **C3 fail** (an Individual prospect has no contacts panel) | **16/16** |
| Breaker report on this head ("Done when" line 3) | Not on the branch yet (see Questions) |

C3 asks for `[data-company-contacts]` count 0 and no "Add contact" button on an Individual prospect created through the real Engage route. The mount guard is `p.type === "CORPORATE" && p.company` (`prospect-page.tsx:158`). Removing that guard would make C3 fail, so the test proves the rule. The j_98 locator change (`/^Company/i`) is sound: the shell's search label also contains "company". No step or assertion changed.

## Concept fit (S1 to S3), from my own walk at 1440, 1024 and 1024 at 200 % (512 CSS px)
* **S1 Engage as.** The radios, both one-line descriptions, Company name (max 200), the hint, "Enter the company's name." with nothing sent, and the button word that follows the choice are all present. On a 409 COMPANY_MATCH, the box shows its words, "Same name · open: P-…", **Use this company**, the nameless line plus "Ask a manager.", and **New company**. The filled button is off with a tooltip. Editing the name or switching to Individual clears the box. Focus lands on the box and Tab reaches Use this company. After Use this company, the database has one company of that name and the enquirer added as Other.
* **S2 Company and contacts.** The section appears only on Corporate prospects, and roles show as pills in plain words. Add contact is a right panel. Primary is off while the company has a primary contact, with the hint. The field refusals appear, and focus moves to the first invalid field. On KNOWN_PERSON the panel shows **Use this person** and **Add as new**. The toast and the list update. "Move to…" offers the Corporate stages, and the server checks `p.type` (`prospects.ts:295`).
* **S3 Pipeline switch.** The "Pipeline" group sits next to Board/List, and `?type=CORPORATE` survives a reload. The subtitle and the Corporate cards show the company name. Board/List and the sources are kept and the stage is dropped. **Saved views do not belong to the chosen pipeline: see finding 1.**
* **Widths and keyboard.** There is no sideways scroll on the Engage panel, the prospect page or the Corporate pipeline at 1024 or at 512 CSS px. The whole Corporate path works by keyboard (Engage, then the radio, then Enter, then the match box, then Use this company, then Add contact). The C6 axe scan is clean on both panels.
* **Code.** No server, schema or migration change, so this PR is not risky (§5). Double sends are blocked by `lock.take()` on Engage and the `sending` ref on Add contact. Query keys carry the pipeline type and the `["fo","prospects"]` invalidation still reaches both. There are no per-row requests.

## Findings
1. **Important: a saved view on the Corporate Board throws the person back to the Individual pipeline.** Bug class: lost URL state. On the Board, `ViewsMenu` gets no `base` (`pipeline-page.tsx:65`). It builds the address afresh with `addressOf(..., base)` (`views-menu.tsx:82` apply, `:84` clear, `:191` save, where the board is always given `{}`). So `type=CORPORATE` is dropped.
   * Seen on :4546: on `?type=CORPORATE&source=Phone+call`, "Save current filters as a view…" ended at `/front-office/pipeline?source=Phone+call&saved=<id>`. Applying that view from the Corporate board did the same. The page then showed the **Individual** board with "That saved view is not available".
   * This breaks S3's "saved views (`fo.pipeline.corporate`) belong to the chosen pipeline", and the PR body claims it. C5 never saves or applies a view, so no test proves the claim.
   * Fix: keep the pipeline key on the Board as well. Pass `base={type === "CORPORATE" ? { type } : {}}` at `:65`, and stop `views-menu.tsx:191` replacing it with `{}` on a board (for example, keep the base keys other than `view`). Add a pass and a fail to C5: save and apply a view on the Corporate board, and the address keeps `type=CORPORATE`.
2. **Nit: focus never reaches the Company name field after "Enter the company's name."** Bug class: dead focus code. `Field` replaces the child's `id` with its own `useId()` (`controls.tsx:60`). So `getElementById("fo-engage-company")` (`lead-page.tsx:135`) finds nothing: the rendered id was `_r_j_`, and focus stayed on the footer button. The error is still announced (`role="alert"`). Fix: focus `[data-engage-…] [aria-invalid=true]`, as `company-contacts.tsx:53` does.
3. **Nit: from a Corporate prospect, Back and the "Pipeline" crumb open the Individual board.** Bug class: lost context. `prospect-page.tsx:210` always links to `/front-office/pipeline`, and its new comment says the opposite. Fix: link to `?type=CORPORATE` when `p.type` is Corporate, or correct the comment.
4. **Pre-existing: a Corporate prospect page uses person words.** "Notes are for your team. <company> never sees them." (`prospect-activity.tsx`) and "for this person to sign" (signature requests). This PR did not cause it. Log it for a later row.

## Scorecards
* **D1 to D20:** concept fit met except S3 saved views (finding 1). Words follow `PRODUCT.md` §3 and §4 and are calm and plain. The team look is reused (Panel, Field, Pill, chips). A11y: axe clean and the keyboard path works (focus nit 2). Widths: met. Data: met (read in the database). D17 and D20 are **simulated only**: no intended user walked it.
* **BIC-01 to BIC-20 (EXPERIENCE §6):** N/A. §6 scores case-side screens, and these are front-office sales screens.
* **Journey score (my one score for this check): 9/10, pass.** The report is `journey-test-reviewer-2026-12-06-fo4c.md`.

## Could not check
* A real screen reader.
* An intended user's unaided walk.
* LCP and CLS under `JOURNEY_STRICT=1`: I did not measure them. No wait over 1 s was seen.
* `graph.mjs` (P-86, the screen graph): I did not run it, because it rewrites `qa/GRAPH.md` and I may write only this review.

## Questions (left-out work, REVIEW §1, P-582)
* Breaker report: "Done when" line 3 needs a screen-breaker report under `screens/fo-4-sales/` on the final head. The PR body still holds the placeholders CHECKS, REVIEW, QUESTIONS and HEAD_SHA.
* Left out and named by the addendum: Change role, End a contact, Change type, and Make primary (AG-2-77 rule 6). FO-4c has no BACKLOG row of its own: the tech lead should add one (or the X-row for these).

Reviewer: Changes 8fb1a69c9cc759a16c4c7ad1d9347d684cbd01fe
