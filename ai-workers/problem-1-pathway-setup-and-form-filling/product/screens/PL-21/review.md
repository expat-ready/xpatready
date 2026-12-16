# PL-21 review, round 1: navigation and visual-system patterns, cited (evidence, records only)

Reviewer: an independent reviewer context that did not build this page. Branch `claude/sleepy-wright-lbvo2x`, head `946c1aac2fdac30c057dd5f69e068296805e44a2` (base main `6076ff2fb`). Diff: 2 files, both records (`product/design/production-look-patterns-2026-12.md`, `product/qa/reviews/claude-sleepy-wright-lbvo2x.pr-body.md`); no app code, schema, CI or money, so this is not a risky PR (REVIEW.md §5).

**Summary: 2 Important, 3 Nit, 0 Pre-existing.**

Journey test: not applicable. No screen was built and no app file changed, so there is nothing to walk. No journey score is given.

## What was checked, and what held

* **Done when, columns.** The gap table (§4) has Screen, Element, Today, Recommended and Source columns. Every N1-N6 rule, gap row and token row has a non-empty Sources cell. Finding 1 lists the rows whose cited source does not give the stated value.
* **Brand quotes B1-B9 (P-994, brand sources are binding).** Every quote was found word for word: TEAM-PATTERNS.md:11-14; tokens.css:34, :62, :77, :23; W1 concept-draft.md:19-20 (VS-6, VS-7) and :15 (VS-2 "violet AI"); EXPERIENCE.md:12, :19, :37, :14; 04-ux-standard-skill.md:26 ("At most **3 type sizes**", with bold in the original), :38; 01-rubric.md:60, :58; 06-ux-framework.md:15 ("Branding stays (colours, fonts)"; it is not in 03-plan-to-9.md, but B8 names both files); dd-audit:57, :54. The one wrong attribution is B5 (Nit 3).
* **P-994, no brand value replaced.** tokens.css stays unchanged. #0862C5, Inter and the 12-24 px sizes are kept. Proxima Nova is recommended and not dropped. 20 px is kept as P-994 lists it. The team's style guide is Mac only and is named as Question 1. Conflicts K1-K7 are named. One conflict with a decision record is not named (finding 2).
* **Facts about our code (on base `6076ff2fb`, the same tree as the head for `web/`).**
  * `frame.tsx:124` has `h-14`.
  * `web/public/fonts` holds only `inter/`.
  * `text-[13px]` 229, `[11px]` 43, `[12px]` 32, `[10px]` 2. All match.
  * `rounded-lg` 333, `-xl` 294, `-md` 82, `-sm` 20 and `-full` 94 all match. Plain `rounded` counts 84 with my pattern against the page's 89; the difference comes from the pattern, so it is not a finding.
  * `--radius: 0.5rem` is at `styles/index.css:7`.
  * `#7c3aed` appears 11 times.
  * There are 24 `target="_blank"`/`window.open(` lines.
  * `workspace.tsx:379` has `nav aria-label="Open items"` with `aria-current`. Lines 1 and 216 cover the PF-31 note of 23 Nov and Ctrl/middle-click opening a background tab.
  * `frame.tsx:60` has `WhereLine`.
  * `#054E9C`, `#D9D9D9` and `#F7F7F7` are in tokens.css.
* **Outside quotes.** I fetched the pages on 10 Dec 2026 and matched each quote against the page text with tags removed. All 22 were FOUND:
  * T1-T10: NN/g, GOV.UK links, H83, G201, USWDS link, MDN noopener.
  * S1 (Atlassian tabs), S3 (Linear), S4 (Notion).
  * D2: Atlassian spacing and "Body M (Default)".
  * D4: GOV.UK type-scale and tag.
  * W: contrast-minimum, target-size-minimum and focus-not-obscured.
  * The Atlassian colour quote, "Must pass 4.5:1".

  Package quotes, checked with grep under the scratchpad `pkgs/`, were all FOUND:
  * `@material/web@2.5.0` `$container-height: 64px;` and `$body-medium-size: 0.875rem;`
  * `@atlaskit/navigation-system@12.2.5` top-nav.js:66 `heightProp : 56`
  * SLDS 2.264.3 `.slds-global-header{… height:3.125rem` and `body{font-size:.8125rem`
  * Carbon `_header.scss:38` `block-size: mini-units(6);` and `_functions.scss:11` `$unit: 0.5rem;`

  m3.material.io (S2, D1 radius, both marked "rendered") is not on this reviewer's host list, so those two were not re-checked. Every quote checked is under 15 words and dated 10 Dec 2026.
* **Honesty of labels.** Salesforce console (S6) and Clio (S7) are marked "not verified", and nothing is taken from Clio. S6 is used only through the founder's PF-31 choice, which is recorded in code. That is acceptable.
* **No personal names.** None found; Client A and the founder are used as roles. No immigration values appear, so rule 4 does not apply.
* **Judgement rules (REVIEW.md §9).** Rule 12: every file in the diff belongs to the row. Rule 103: claims about the team's design were checked against sources, and the one miss is Nit 3.

## Findings

1. **Important.** Bug class: the cited source does not give the value. Three recommended values cite sources that do not state them, so the row's Done when ("every recommendation tied to at least one cited source") is not met for them:
   * `production-look-patterns-2026-12.md:145` (`--page-read-max` 640 px) and the gap row at :94 cite "B6 rule 8". Rule 8 (`04-ux-standard-skill.md:34`) is about 5 answer boxes and plain words. It says nothing about width. "S-E measured" (576 px) is today's value, not a source.
   * `:148` (`--control-h` 36 / `--control-h-compact` 32) and the gap row at :100 cite W 2.5.8, B6 rule 12 and B1 44 px rows. These only give the 24 px floor and the 44 px touch size. D2 and D5 have no quoted control height on the page. 36 and 32 have no source.
   * `:144` (page gutter / section gap / card padding 24 / 24 / 16 px) cites D2 and D5. The only quoted lines are "base unit of 8 pixels" and `$unit: 0.5rem`, which fit the grid but do not give these values.

   **Fix:** for each value, quote a line that states it, or label it "our choice on the 4 px grid; no outside source". Possible quotes:
   * 32: `@carbon/layout@11.64.0` `scss/generated/_size.scss:13` `$size-sm: 2rem;`, with `$size-md: 2.5rem;` beside it.
   * 36: EXPERIENCE.md:14 "dense-but-readable (36–44 px rows …)".
   * 640: a quoted reading-width line from a public system, or the label.

2. **Important.** Bug class: a conflict with a decision is not named. `production-look-patterns-2026-12.md:46` (N3) sets "An outside site: same tab by default". That reverses the recorded decision P-993 (1) (`DECISIONS.md:235`), "a new tab only where industry practice puts one (outside sites, file downloads or previews …)", and the PL-20 Done when (`BACKLOG.md:1928`), which keeps outside-site links in a new tab with a hint. The page says it "refines PL-20; nothing here changes PL-20's touch list" (:40), but §5 (K1-K7, :121-129) and the Questions (:157-161) do not name this change. AGENTS.md rule 2 and CLAUDE.md say a disagreement with a decision is never settled silently. PL-20 (#6354) is open and sorting links now.

   **Fix:** add a K8 row to §5 ("P-993 (1) / PL-20: outside site in a new tab with a hint" against "T1, T4: same tab; a new tab only to protect typed input"). Add a Question 4 for the tech lead with the recommendation first, so PL-20's kept list follows the outcome.

3. **Nit.** Bug class: wrong file cited. `:13` B5 attributes "WCAG 2.2 AA is the floor" to `product/STANDARDS.md`, but STANDARDS.md never mentions WCAG; it names only axe-core, at :6 and :48. The WCAG 2.2 AA reference is in `EXPERIENCE.md:3`. **Fix:** point B5 at EXPERIENCE.md:3 and quote it, or quote STANDARDS.md:48 "axe-core on every screen state".

4. **Nit.** Bug class: an old count given as today's. `:86` "raw hex in screens 37" sits in a sentence headed "Code-wide (main, `web/src/**/*.tsx`)". The 37 is the 7 Dec audit figure (B9, dd-audit:54). On main `6076ff2fb`, `grep -rioE '#[0-9a-f]{6}\b' web/src --include='*.tsx'` gives 40 in 18 files. Some of these are the firm-branding preview, where a hex colour is legitimate. **Fix:** give today's count with its command, or label 37 as "B9, 7 Dec".

5. **Nit.** Bug class: the PR body claims more than it checked. PR body :21 says "every outside quote was matched verbatim", while :26 says "15 quotes". The page carries about 24 web quotes plus 7 package lines. I checked 22 web quotes and all 7 package lines, and all were found, so the content is sound. **Fix:** give the real number, or say which quotes the script covered.

## Questions (left out, for the Lead, P-582)

* The row asks for screenshots of 5 screens at 1440. They stay git-ignored on the isolated copy, so no one else can see them. Should PL-22's "before" screenshots be the record of them?
* The rubric (B7) is scored on D1, D8 and D9 only, with a stated reason. The row says "scores each screen on 01-rubric.md". Is the look-only scoring enough for PL-21, or should the other 11 dimensions get an X-row?
* The PR body (:30) says a personal cloud environment with 13 hosts "was created and approved for this lane". It adds no account, key or plan to the diff, so rule 80 (no new account, key or purchase) is not broken. Should it be recorded where environments are listed?

Verdict: Changes

Reviewer: Changes 946c1aac2fdac30c057dd5f69e068296805e44a2

---

# Round 2: diff only (REVIEW.md §6), `946c1aac2fdac30c057dd5f69e068296805e44a2..f289ac7cb00dcc976d65ca25f63d5a4f2c9c6462`

Branch `claude/evidence-pl21-fixes-17969174326852`. #6360 merged at the round 1 head before its verdict, so these fixes arrive as a follow-up records PR. Read in this round:
* the page diff (`production-look-patterns-2026-12.md`, +11/-11)
* #6360's body diff
* the new body `claude-evidence-pl21-fixes-17969174326852.pr-body.md`

`review.md` in the diff is this reviewer's round 1 record, unchanged. Nothing outside the diff was raised.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

| Round 1 finding | Status | Where in the diff |
|---|---|---|
| 1 Important: values with no source that states them | **Fixed** | Gap row :94 is now "640 max (our choice on the 4 px grid, near today's 576)", with B6 rule 8 removed from its sources. The button-height row :100 cites `@carbon/layout@11.64.0` `_size.scss` "$size-sm: 2rem;" for 32 (checked in round 1: `_size.scss:13`) and labels 36 as our choice, inside B4's "36–44 px rows" (EXPERIENCE.md:14). Token rows :145-146 and :149 are labelled "our choice … (no source states …)". |
| 2 Important: N3 against P-993 (1) / PL-20 not named | **Fixed** | :40 no longer says "nothing here changes PL-20". N3 (:46) separates what the sources say from P-993 (1) and points to K8. The new K8 row in §5 quotes T4 (already verified) and leaves P-993 (1) in force: "Not overridden". Question 4 states both options with the recommendation first. Both body files repeat it. |
| 3 Nit: B5 wrong file | **Fixed** | :13 now quotes STANDARDS "axe-core on every screen state" (STANDARDS.md:48) and EXPERIENCE line 3 "WCAG 2.2 AA". I checked both strings. |
| 4 Nit: old hex count | **Fixed** | :86 gives 40 in 18 `.tsx` files with the command and keeps "the 7 Dec audit counted 37 in 16". This matches my round 1 count. |
| 5 Nit: quote-count claim | **Fixed** | #6360's body, in Checks, now separates the builder's 15 script checks from the reviewer's 22 web quotes and 7 package lines. It says the two m3.material.io quotes rest on the builder's rendered fetch only. |

**New in the diff, checked:**
* Question 5 (rubric scope D1, D8 and D9 only, the full round in the next UX audit) and #6360-body Question 6 (screenshots stay git-ignored; the environment line is the Lead's call) answer my round 1 Questions. They are now named for the Lead (P-582).
* "36 … today's filled button height on S-C" is a measurement from the builder's isolated copy. It is used as context, not as a source, so it is acceptable.
* No new outside quote, personal name or invented value was added, and no brand colour, font or size is replaced (P-994).

Verdict: Approve

Reviewer: Approve f289ac7cb00dcc976d65ca25f63d5a4f2c9c6462
