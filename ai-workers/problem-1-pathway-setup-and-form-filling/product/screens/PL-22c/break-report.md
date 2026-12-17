# PL-22c part 3: break report, round 1

Branch `claude/screens-pl22c3`. The brief named head 193eb3761f (base main beb6ba6537). While I worked, the branch moved to **458c5e44a8**, a reviewer-round commit. That commit changes the embed's LEFT comment and drops the sales source filter's `currentColor` accent fallback (source-filter.tsx:60). I re-ran the guard on 458c5e44a8. The served bundle has no `0b5fa5` and no `--color-primary,currentColor`.
Scope: the brief and BACKLOG row PL-22c (part 3 of 4). In front-office/ (17 files) and front-door/coverage-page.tsx, `rounded-md` becomes `rounded-lg`, including `file:rounded-md`. The signing checkboxes drop the `#0b5fa5` fallback. The guard swaps the two area lines for one file line for `embed/form-embed.js` (14 hex, 4 radii). hex-baseline goes from 46 to 44.
How I tested:
- An isolated copy `brk22c3` on :4479 (`isolated.sh … start --ttl 40 AI_LIVE=off`, then `demo-golden.sh 4479` PASS). I restarted it with `PLATFORM_IDENTITY=local` for staff sign-in, and stopped it at the end. US$0.
- Guard attacks: a scratch script that runs the guard's own `judge` on the real file list plus planted files. Nothing was planted in the repo.
- To reach the public signing page's consent step, I rewrote one signer's link hash and code hash, in the isolated database only.
- Browser: Playwright with axe (wcag2a/aa/21aa/22aa). I also stepped through by keyboard.

## Verdict: **Approve**

I found no Blocker and no Major, and two Minors:
- One is a guard blind spot that needs a deliberate even trade to use.
- One is a dark-theme checkbox look that came before this part. This part only touched the line.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|------------|----------|--------|-------|
| m1 | Minor | Took one hex out of `form-embed.js` (`#1c2430`→`currentColor`) and planted `text-[#123456]` in a new **`embed/form-embed.jsx`** (an app file Vite would bundle). | A file next to the embed counts as swept, so the plant fails. | `judge` → `swept: [], rose: [], fell: []`: the guard **passes**. `areaOf` is `f.startsWith(a)`, so the file key also takes in `form-embed.jsx`, `form-embed.js.ts`, `form-embed.js.css` and `form-embed.jsx.tsx`. Their findings are charged to the embed's 14/4 ceiling. `count-hex` sees the same total (44), so it passes too. A plant that is *added*, not traded, still fails (`rose … hex 15/14, radius 5/4`). | check_pl22_tokens_guard.ts:33 (`areaOf`), :31 (the key). Possible fix: match a key that does not end in `/` exactly (`f === a`). |
| m2 | Minor | Checked the in-app firm signing checkbox (`firm-sign.tsx:128`, same class) in dark. | The tick box stands out as the primary. | The dark `--color-primary` is the 22 % tint `#0694ff38` (tokens.css:175), so `accent-color` = `rgba(6,148,255,0.22)`. The checked box draws (15,47,70), 1.11:1 against the raised card. The white tick is 13.9:1, so the state can still be seen. This came before this part: the dropped `#0b5fa5` never drew, because the variable is always set. index.css:23 already says that in dark the primary "is only a tint" and points controls to `--color-ring`. | firm-sign.tsx:128, sign-page.tsx:249, tokens.css:175. Screenshot: scratch `k-firmcb-dark-1440.png` |

Noted, not findings, because this part changed nothing there except the radius class:
- Opening "Move to…" on a prospect gives axe `aria-hidden-focus` ×5 (serious) at every width and theme. "More" is clean.
- Dropdown items show keyboard focus only as a 5 % tint (`data-[highlighted]:bg-text/5`).
- The client signing page wraps "CAD 2,300.0 / 0" at 375 px.

## What held

| Attack | Result |
|---|---|
| `form-embed.js.bak`, `form-embed.json` | Not read, by the file filter (they are not code). No hiding place. |
| A plant in `embed/form-embed.js/x.tsx`, or one added (not traded) next to it | Rose above the ceiling → fails. |
| `Form-Embed.js` (other case), `embed/zz-planted.js` | Swept → fails. The builder's own case for the second also passes. |
| Embed moved to `embed/form-embed-v2.js` | 18 swept findings + `fell` → fails. |
| Embed moved into `platform/` or `styles/` | Those areas rise (23/9, 35/21) + `fell` → fails. |
| Embed file deleted | Fails twice: `fell` (says "lower LEFT to {0,0}") and the stale check ("delete the line"). The two messages disagree. If someone follows `fell` and writes `{0,0}`, the guard passes and a dead zero line stays; as a zero ceiling it does no harm. |
| Guard on 458c5e44a8 | 20/20 PASS. `count-hex` 44 ≤ 44. No `0b5fa5` anywhere in web/src. No `rounded-md`, `rounded-sm` or `rounded-[…]` left in front-office/ or front-door/ outside the embed (`rounded-xl` = 12 px is on the scale). |
| New comment on the embed's corners and variables | True: the embed's radii are 12/8/8/8 px. `var(--expatready-accent,#1d4ed8)` and `var(--expatready-focus,#1d4ed8)` each appear once. |
| axe (serious, critical, contrast) on pipeline, leads, bookings calendar, booking types, people to merge, conflict confirm, both retainers, prospect, public signing page (consent step) and coverage, at 375/1024/1440 × light/dark (66 page states) | All clean. No sideways scroll anywhere. |
| Corners | Every visible `.rounded-lg` on those pages computes to 8 px = `--er-radius-md`. |
| Focus by Tab only | The coverage forms region gets a 3 px ring/50 at 8 px. The bookings host `<select>` gets a 2 px primary outline (light `#0862c5`, dark `#2aa1ff`). The Source filter options and the Move to/More menu items are reached and open by keyboard and close with Esc; the menu items are 8 px. |
| Public signing checkbox | Takes the firm's brand primary (`brand.tsx:56` sets `--color-primary`). `accent-color` is `rgb(31,78,121)` in **both** themes. Tick and ring are visible at 375/1024/1440 (scratch `signcb-full-*.png`). |
| Firm checkbox, light theme | `rgb(8,98,197)` = `--color-primary`. |

Not reached: the "Signed offline" file input (I did not drive the panel open, so its 8 px `file:` corner was not seen), the share dialog, and the duplicate-hint and conflict pills with live matches (the golden story has none). The guard counts all of them as swept.
