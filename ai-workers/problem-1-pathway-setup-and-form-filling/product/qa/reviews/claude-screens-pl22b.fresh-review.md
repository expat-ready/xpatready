# PR #7184 (PL-22b): fresh reviewer, whole head (REVIEW.md §6 rule 3)

Head reviewed: da191e5561b32b8b9dd24a501d304c0c2ff05565 (`claude/screens-pl22b`), whole diff `077245005..da191e5561`.
I formed this view before reading `screens/PL-22b/review.md` and `break-report.md`. I read them afterwards only so that I do not repeat a settled finding.

**0 Important, 1 Nit, 0 Pre-existing.** Not risky (REVIEW §5): no money, permissions, schema, migration, CI or merge rule. `tools/hex-baseline.json` is only lowered, which makes the guard stricter.

## What I checked (evidence)
* **Row and Done when** (BACKLOG `| PL-22b |`, under "PL-22b, PL-22c and PL-11b …"): all 4 raw hex values in `components/ui` are gone, and the Pill's and Notice's `ai` tone now use the `--color-ai` and `--color-text-ai` roles. Every `rounded-md` in `ui/` (badge, controls ×3, skeleton, tooltip) is now `rounded-lg`, the 8 px token. That follows Lead 7's ruling written in the row: `rounded-md` is not redefined. The diff touches nothing outside the row's touch list, apart from the review records and the AUD-4s selector (judgement rule 12: every file in the diff belongs to the row).
* **Checks, run on this head with no server:** `check_pl22b_components.ts` 20 passed, 0 failed. `check_pl10_tokens.ts` 76/0 (includes text-ai contrast in light and dark). `check_w1_level_tokens.ts` 31/0. `count-hex.mjs` PASS, 72 of at most 72. `type-scale.mjs` PASS. `tokens.mjs --check` PASS (tokens.css matches the JSON byte for byte).
* **The check fails without the change:** I ran it on a scratch copy with `web/src/components/ui` taken from base 077245005 (`git archive`). Result: 17 passed, 3 failed. It found controls.tsx with 4 hex, 6× `rounded-md`, and the ai tone not on the role. The mutation lines (planted `#123456` and `rounded-md`) are in the check and pass.
* **Browser, own isolated copy** (`isolated.sh fresh_pl22b 4466`, live AI off, stopped after the run; web bundle rebuilt for this head). On a `bg-surface-raised` host I compared probe elements with the old classes and the new ones:
  * Light: `text-text-ai` = rgb(109,40,217) = #6d28d9.
  * Dark (`[data-theme=dark]`): `text-text-ai` = rgb(196,181,253) = #c4b5fd. Both match the old `text-[#6d28d9] dark:text-[#c4b5fd]` exactly.
  * `bg-ai/12` gives the same oklab colour as the old `bg-[#7c3aed]/12`, to 4 decimal places, in both themes.
  * `border-l-ai` = #7c3aed, and `rounded-lg` = 8 px.
  * The dark sheet and the `dark:` variant use the same attribute (`index.css:8`, `tokens.css` dark sheet).
* **AUD-4s selector** (`check_aud4s_activity_log_browser.ts:392`): the old `.rounded-md` selector would have counted 0 after this change, so that line would have proved nothing. The new `[data-audit-who]` + `hasText: "Support session"` matches the Pill's words (`activity-log-page.tsx:272`). No other test or acceptance script selects on `rounded-md`/`rounded-lg` or the violet hex (grep).
* **Tailwind facts used by the check:** the built CSS has `.rounded{border-radius:.25rem}` and `.rounded-lg{border-radius:var(--radius-lg)}`, with `--radius-lg:.5rem`. So the check's map (bare/sm 4, lg 8, xl 12, md 6 off) is right for 4.3.1.

## Findings
1. **Nit** · `prototype/studio/tests/check_pl22b_components.ts:40-41` and the PR body's Explainer ("so a token change reaches every screen at once") · bug class: inconsistent rule / overclaim.
   * The check accepts `rounded-lg` because Tailwind's value (8 px) equals a token value. It refuses `rounded-[8px]` "because it would not follow a token change". But `rounded-lg` does not follow a token change either: it reads Tailwind's `--radius-lg`, not `--er-radius-md`, so editing `--er-radius-md` moves no shared component.
   * This is within the row and Lead 7's ruling ("moves to the 8 px token"), so it does not block.
   * Fix: say in the check's comment that "on the tokens" means "equal in value today". In PL-22c, link Tailwind's `--radius-sm/lg/xl` to `var(--er-radius-sm/md/lg)` in `@theme`. The check can then require the link, so one token change reaches every screen. Not raised in rounds 1–2 (the round 1 review only confirmed the value map).

## Questions (left-out work, P-582)
* For the tech lead, for PL-22c: should Tailwind's `--radius-sm/lg/xl` be defined from the `--er-radius-*` tokens (Nit 1)? Today the components match the tokens in value only.
* The PR body already names the rest, and I agree with each: GJ15 `J-22 W6` also fails on base (pre-existing), QA-1111 button sizes, non-hex colours for PL-22c, the demo menu at 375, and recording `--color-ai` in the decision ledger.

## Journey
I did not run a full journey-test walk: the caller limited this review to one notes file, and round 1's reviewer journey (9.5/10) stands. My browser probe above found no visual change to the AI pill or the bar in either theme. The only visible change is the 2 px rounder corner the PR describes.

Fresh reviewer: Approve da191e5561b32b8b9dd24a501d304c0c2ff05565
