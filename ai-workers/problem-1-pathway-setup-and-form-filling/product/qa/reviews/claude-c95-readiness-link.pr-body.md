Title: screens: c95 nightly red — axe judged the overview link where it sat half under the sticky section index; scan from the top, as UI-1b and BK-3 do

No migration; no shared contract changed; no app code changed (one check file).

## What and why
Lead 21, 06:03 IST 19 Dec: tonight's nightly (run 50412764114, job 155543165568, "suites (2)") went red on one line of `check_c95_release_update_browser.ts`: `FAIL  axe: notice: no WCAG 2.2 A/AA violation — ["target-size (1): a[href$=\"#readiness-h\"]"]` (log line 3176). The nightly has no retry. The log printed only the target, no size, so the cause was measured on a local copy.

## The cause, measured (1024 × 768, the "notice" state)
* After the ⓘ is focused at 1440 and the window is resized to 1024 × 768, the page sits at **scrollY 378**. Sampled every 50 ms for 1.2 s after the resize, in two runs: scrollY, the link's box and the page height are **steady from 50 ms on**. So this is **not a moment while the page settles**; no wait would change it.
* The sticky section index (`nav.sticky.top-14`, Overview / People / Documents …) covers **y 56–101**. The overview's "How this is worked out" link (24 px tall, `min-h-6`) sat at **y 78–102**: all but its last strip under the bar. axe, word for word: "Target has insufficient size because it is partially obscured (smallest space is 150.6px by 7.7px, should be at least 24px by 24px)".
* Stepping the same page by a few pixels: the link fails only while it **straddles the bar's bottom edge** (top at y 82 to 100 here: 11.7 px, 15.7 px visible). Fully under the bar or fully below it, it passes. The link's own box is 151 × 24 px every time.
* Why only sometimes: the link's top was **y 94 in one run and y 78 in the next** at the same scrollY. The height of the content above it differs by run (the Sample release and the case's data), so which control straddles the edge is chance. It surfaced after #7787 (R1.82), which removed the ring and made the readiness card shorter.
* Picture: `product/screens/C95-READINESS-LINK/design/built/cause-1024-link-under-section-index.png`. The red outline is the link; the blue line is the bar's bottom edge. axe measured 150.6 × 11.7 px at that position.

## The fix
* `tests/check_c95_release_update_browser.ts`, `state()`: axe now judges the page **from its top**, where nothing sits under either bar. This is the rule two checks already follow for the same failure: UI-1b (`check_c44_question_types_browser.cjs`: "axe judges the page from its top. Left where the steps scrolled it, a control under the case page's sticky section index counts as obscured") and BK-3 (`check_forms_s4_library_browser.cjs`). The axe rule stays on, with no retry and no longer wait. The tooltip that is open in this state is portalled outside `<main>`, so this scan never covered it.
* New size guard (Lead: "any same-style link next to it meets the same size"): at 1440 and 1024 px, "How this is worked out" and the same-style links beside it, **named, not counted**: the case header's Details fold-out (both must be present), and, when the case shows them, the Deadline card's Government steps / Stages link and the notes link. Each must be **at least 24 × 24 px by its own box**. They already were (`min-h-6`), so no app change was needed. (The family case has no due date, so the Deadline link is absent there; the notes link is inside Details, closed.)
* A failed axe line now prints axe's `failureSummary`, the measured data (size or offset) and the target's box with what sits on its corners. A nightly log will carry the size the next time.

## Done when
* The cause is shown: the measured boxes and the picture above.
* `check_c95_release_update_browser.ts` passes 10 times out of 10 on fresh isolated copies (results below).
* The links next to it meet the same size: the new guard, at 1440 and 1024 px.
* A fresh reviewer's verdict on the full head.
* Stop after 3 tries on any step.

## Checks (this cloud copy, 19 Dec; each on a fresh isolated copy, never :4400; live AI off)
* 10 runs: see the comment that follows the first push (in progress at the time of the push).

## Review round 1 (Changes on 14e3060635), each finding answered
* **I1, the guard matched one link and failed every run** (selector inside the overview only; Details and notes are in the case header; the Deadline link only shows with a due date): fixed. The links are named, "How this is worked out" and Details must both be present, the count is gone, and invisible ones (width 0) are left out. My first 10-run batch was stopped at 3 runs (3/3 red on exactly this line, the axe line green each time) and restarted on the fix.
* **Nit, a shadow-root target would crash the detail code**: each probe now has `.catch(() => null)`.
* The reviewer's open question (is the focused ⓘ out of view at scrollY 378?): measured before the review. At 1024 × 768 the focused ⓘ's top is at y 387 to 394, inside the window and below both bars, so focus is not obscured.

## Mutation
The probe placed the same page at the straddling position (scrollY 390, link y 82–106) and ran axe: target-size fails, "150.6px by 11.7px". At scrollY 0, on the same page, the same scan passes. With `min-h-6` taken off "How this is worked out" (the app file restored afterwards), the run exits 1, 65/67. Both guard lines fail: `{"t":"How this is worked out","w":151,"h":20}` at 1440 and at 1024. axe's target-size passed that link at 20 px, because its spacing is enough, so the guard catches what axe does not.

## Explainer
A nightly check measured a link while the page happened to be scrolled so that the link sat half under the case page's sticky tab row. The page had finished moving, and the link is the right size. The check now looks at the page from the top, as two other checks already do for the same reason, and separately confirms that each link is at least 24 px.

Duplicate check: branches `*c95*` (`claude/lead-o2-c95-margin`, `claude/lead-o2-c95-proof`: 24 Nov, a C9.5 move-lock race, not this); open PRs (c95, readiness-h, target-size): only #7849, qa-after-merge, which runs c95 five times on main for the count. Nothing overlaps.

Docs read: none (no new library API; axe's own failure text is quoted above).

On the demo: nothing changes on screen.

Cost: US$0; live AI off.

Questions for the tech lead: 1. A fix in the page itself, so that no control can straddle the sticky bar, would mean changing the sticky section index (for example, not sticky at 1024 × 768). That is a design change for a moment the check created, and any control at that edge would do the same. **Recommendation: keep the page; scan from the top (this PR).** I have taken this recommendation because it can be undone; say if you want the design route instead.
