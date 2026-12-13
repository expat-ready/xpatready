# PL-22a: UI decision ledger (every look decision so far, latest wins)

Read 12 Dec 2026 on branch base `529f51a041` (origin/main). Records only; no app file changed. Paths are relative to `product/` unless they start with `prototype/` (= `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/`). `DEC` = `DECISIONS.md`; `OLD` = `decisions/DECISIONS-P-1-to-P-764.md`; `P48` = `decisions/P-48-P-53-21-oct.md`; `EXP` = `EXPERIENCE.md`; `TP` = `design/TEAM-PATTERNS.md`; `PL21` = `design/production-look-patterns-2026-12.md`; `SHAPE` = `design/shaped-ui-security-2026-12-11.md`; `W1` = `screens/W1-visual-system/concept-draft.md`; `UXS` = `design/ux-2026-11-11/04-ux-standard-skill.md`; `PLAN9` = `design/ux-2026-11-11/03-plan-to-9.md`; `RUB` = `design/ux-2026-11-11/01-rubric.md`; `TOK` = `prototype/studio/web/src/styles/tokens.css`; `IDX` = `…/styles/index.css`; `LVL` = `…/styles/levels.css`.

**Not read:** the team's style guide (`code/ERv2-frontend@*/docs/style-guide/`) is on the Mac only; it is cited here only where the repo quotes it (`TP`:5 "read 21 Oct from `@5ccd9fa-2026-10-20`", and `W1` VS-6/VS-7 "team colour.md", "team typography.md").

**Status words:** *current* = in force today; *proposed* = recommended in a record but not decided; *in flight* = an open PR, not decided; *open* = a question waiting on the founder or the tech lead; *superseded by X*.

## Type

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| T-01 | Proxima Nova for headings, Inter for all other text | P-48 (`P48`:10) "Proxima Nova headings + Inter"; `TP`:11 "Proxima Nova for headings (self-hosted in `public/fonts`), Inter for everything else" | 21 Oct | current (rule) | Dup of T-02, T-03; not applied: see T-04 |
| T-02 | Same, restated in the bar | `EXP`:12 "Inter for UI text, Proxima Nova headings"; `W1`:19 VS-7 "Proxima Nova headings" | 27 Oct | current | Dup of T-01 |
| T-03 | Same, restated as binding for all UI rows | P-994 (`DEC`:236) "Proxima Nova headings, Inter UI text"; `BACKLOG.md`:1944 PL-22 | 10 Dec | current | Dup of T-01 |
| T-04 | Proxima Nova is not in the app; every heading is Inter today. Bring the font files from the Mac or record Inter | `PL21`:86 "Proxima Nova is not in the app: `web/public/fonts` holds only `inter/`"; `PL21`:160 Question 1 | 10 Dec | open (tech lead, PL-21 Q1) | Conflicts with T-01..T-03 |
| T-05 | Inter is self-hosted as one variable font (latin + latin-ext, for fr-CA) | `TOK`:145-148 "Inter self-host … --font-sans: 'Inter Variable'"; `TOK`:186 "fr-CA diacritics need latin-ext" | 20 Oct (team copy) | current | PR #6633 moves the `@font-face` rules to `fonts.css`, unchanged (in flight) |
| T-06 | Type sizes 12 / 14 / 16 / 18 / 20 / 24 px only; never 13, 13.5 or 15 | `TP`:11 "sizes only 12 / 14 / 16 / 18 / 20 / 24 px … no 13 / 13.5 / 15 px"; P-994 (`DEC`:236) "sizes 12/14/16/18/20/24 px only" | 21 Oct; 10 Dec | current (latest decision) | Conflicts with T-07, T-08 (20 px) |
| T-07 | Sizes 14 px UI text with 12/16/18/24 steps (no 20) | `EXP`:12 "14 px UI text, 12/16/18/24 steps"; `W1`:19 VS-7 "Type 24/18/16/14/12 only"; `PLAN9`:42 UX-1 "page title 24, section 18, body 14, small 12" | 27 Oct; 11 Nov | superseded by T-06 (P-994 is newer) unless Q2 rules otherwise | `PL21`:126 K4, :161 Question 2 (open) |
| T-08 | One token file with a type scale of at most 5 sizes; PR #6633 writes 12/14/16/18/24 | `BACKLOG.md`:1238 PL-10 "a type scale of at most 5 sizes"; PR #6633 token file "five sizes (12, 14, 16, 18, 24 px)" | 8 Dec row; 12 Dec PR | in flight (PR #6633 open) | Conflicts with T-06 (P-994 lists 6) |
| T-09 | 14 px is the default body text | `TP`:11 "14 px default UI text"; `IDX`:19 `font-size: 14px`; `PL21`:124 K2 "Ours; 14 also matches D1, D2, D5" | 21 Oct | current | Dup of T-06/T-07 |
| T-10 | At most 3 type sizes per panel, all from the scale; no arbitrary values (`text-[13px]`) | `UXS`:26 rule 2; `EXP`:80 BIC-19 "at most three type sizes per panel, all from the team scale"; `RUB` D1 at 8 "3 type sizes per panel" | 7 Nov; 11 Nov | current | Dup across three files |
| T-11 | Text roles: page title 24/600, section 18/600, panel title 16/600, body 14/400, meta 12/400, stat number 20/600; title weight 600 everywhere (S-A uses 700) | `PL21`:141 Roles row; `PL21`:93 "600 everywhere" | 10 Dec | proposed (PL-22) | Uses 20 px: depends on Q2 |
| T-12 | Remove the off-scale sizes in code: 13 → 14 or 12, 11 → 12, ban `text-[10/11/13px]` and `text-3xl` up by a check | `PL21`:95, :140; `PLAN9`:42 UX-1 "13 px removed"; `SHAPE`:130 PL-22c guard "off-scale size" | 11 Nov; 10 Dec | proposed (PL-22c) | Measured: `text-[13px]` 229, `[11px]` 43 (`PL21`:86) |
| T-13 | Sentence case everywhere; no ALL CAPS headers | `TP`:19 "Sentence case everywhere (no ALL CAPS headers)"; P-48 (`P48`:10) "sentence case" | 21 Oct | current | |
| T-14 | Monospace only for ids/meta (`.mono`, 12 px) and never on the main path | `IDX`:25 `.mono { … font-size: 12px; }`; `PLAN9`:74 UX-23 "0 monospace elements on the main path" | 11 Nov | current | |

## Colour

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| C-01 | Use the team's brand kit and tokens; the team's `tokens.css` is copied unchanged and is the only colour source | P-48 (`P48`:10); `TOK`:1 "Copied unchanged from ERv2-frontend@5ccd9fa-2026-10-20"; `TOK`:34 "this file is the ONLY colour source" | 21 Oct | current | PR #6633 makes `tokens.css` generated from a JSON file, values unchanged (in flight) |
| C-02 | Team tokens only (colour, type, spacing, radius); no one-off values | `EXP`:12 "Team tokens only … no one-off values"; P-994 (`DEC`:236) "team tokens only" | 27 Oct; 10 Dec | current | Dup |
| C-03 | Brand decides first: an outside design system only fills gaps and never replaces a brand colour, font or size; a look PR shows its check against the sources | P-994 (`DEC`:236) "never replace a brand colour, font or size" | 10 Dec | current | `PL21`:5 applies it |
| C-04 | Primary (filled button) is BrandLogo Blue #0862C5; hover goes darker (#054E9C), never lighter | `TP`:10 "Blue #0862C5"; `TOK`:113-115 "Hover goes darker, never lighter" | 20-21 Oct | current | `PL21`:102 "keep" |
| C-05 | Electric Blue (#0694FF) and Orange (#FF8500) are never text colours (fill only) | `TOK`:22 "NEVER assigned to a text token"; `TOK`:26 "fill/badge/CTA-background ONLY"; `TP`:10 "never Electric Blue or Orange as text" | 20 Oct | current | Dup |
| C-06 | Link text colour is primary-700 #054E9C (clears the worst-case surface) | `TOK`:23-25, :124 `--color-text-link: var(--erv2-primary-700)` | 20 Oct | current | |
| C-07 | Quiet surfaces: white panels on light grey, near-black text; brand blue only for the one filled button, links and focus; orange only for "needs you"; red only for errors | P-473 (4) (`OLD`:298) "brand blue for the one filled button, links and focus; orange only for \"needs you\""; `UXS`:26; `PLAN9`:18 | 11 Nov | current | Dup of C-08; tension with C-09 |
| C-08 | White tables on light grey; red only for errors (per panel) | `EXP`:13 "white tables on light grey"; `EXP`:80 BIC-19 "red only for errors" | Oct-Nov | current | Dup of C-07 |
| C-09 | Freshness overdue shown in orange | `EXP`:28 §2.11 "overdue in orange" | before 11 Nov | current (unreconciled) | Conflicts with C-07 "orange only for needs you" |
| C-10 | Status by shape and text, never colour alone | `EXP`:14; `EXP`:103 UXL-14 "Colour is never the only signal"; `TP`:16 "never colour alone" | Oct-Nov | current | Dup (also A-07) |
| C-11 | Level colours: one calm colour per level (Pathway slate, Program teal, Category navy bold, Sub-category navy), never a status colour; in the Tree the level colour marks only the dot and number | `EXP`:11 (R-125, P-128); `W1`:14-15 VS-1, VS-2; `LVL`:35-49 `--lv0…--lv3` | 27-28 Oct | current | Built in `levels.css` |
| C-12 | Pathway accent: a 4 px stripe per Pathway from the team palette, Sample until the founder names them; never text | `LVL`:41-42 "Sample until the founder names them"; `W1`:21 VS-9 | 27 Oct | current (values Sample) | `W1` marks VS-9 [CONFLICT] VS-1 |
| C-13 | Status colours reserved: green Live, red Not ready, orange need you, violet AI, blue links and selection | `LVL`:36-37; `W1`:15 VS-2 | 27 Oct | current | |
| C-14 | AI violet becomes a token role (`--color-ai`, text, tint) replacing 11 raw hex | `PL21`:103, :151 | 10 Dec | proposed (PL-22) | Raw hex today: 40 in 18 `.tsx` (`PL21`:86) |
| C-15 | Selection stays primary blue: a tint plus a 3 px bar; name it `--color-selected` | `W1`:18 VS-6 "Selection stays primary blue (tint + 3 px bar)"; `PL21`:152 | 27 Oct; 10 Dec | current (rule); token name proposed | `PL21`:130 K7 |
| C-16 | Muted text uses neutral-700 in the light sheet (the team's neutral-600 fails 4.5:1); ask the team to fix their token | `IDX`:10-14 "4.42:1 … uses the next step of the team's own ramp (neutral-700)"; `PL21`:153 | 21 Oct | current (local override) | Deviates from C-01/C-02 "team tokens only", with a reason |
| C-17 | Dark sheet kept working; no dark-mode design work | `TOK`:156 dark sheet; `RUB`:33 "No dark mode or theming work … We keep it working" | 11 Nov | current | |
| C-18 | Raw hex in `web/src` is counted and may only go down; a guard fails on raw hex outside the token files | `BACKLOG.md`:1238 PL-10 Done when; `SHAPE`:130 PL-22c guard; PR #6633 "`count-hex.mjs` exit 0 at 76" | 8-12 Dec | in flight (PL-10) / proposed (PL-22c) | |
| C-19 | No new colours (the brand decides) | `UXS`:77 "Left out on purpose: new colours (the brand decides …)"; `PLAN9` via `PL21`:16 B8 "Branding stays (colours, fonts)" | 11 Nov | current | Dup of C-03 |

## Spacing and width

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| S-01 | 4 px spacing grid | `W1`:19 VS-7 "4 px spacing grid"; `RUB` D1 measure "alignment faults on a 4/8 px grid" | 27 Oct | current | |
| S-02 | Spacing steps named `--space-1…8` = 4, 8, 12, 16, 24, 32, 48, 64 | `PL21`:144 | 10 Dec | proposed (PL-22) | Conflicts with S-03 (in flight) |
| S-03 | PR #6633 token file spacing 4, 8, 16, 24, 32 (named `--er-*`) | PR #6633 token file `space` "a 4 px grid", xs 4 … xl 32 | 12 Dec | in flight | Fewer steps than S-02 |
| S-04 | Page gutter 24, section gap 24, card padding 16 at 1440 ("our choice on the 4 px grid") | `PL21`:145 | 10 Dec | proposed | No source states these values (`screens/PL-21/review.md`:46-49 fixed by labelling) |
| S-05 | Two page widths: work pages fill the column with 24 px gutters; reading (client) pages one column, 640 px max | `PL21`:94, :146-147 "640 px … our choice on the 4 px grid" | 10 Dec | proposed | Today 576 / 1024 / 1280 columns differ by screen (`PL21`:94) |
| S-06 | Side panel 480–560 px drawer, sections not tabs | `EXP`:37 Side panel row | Oct | current | Toasts move beside it (`IDX`:26-29) |
| S-07 | Dense but readable: rows 36–44 px; long text one line with full text on hover | `EXP`:14 | Oct | current | Conflicts with S-08 (44); `W1` VS-3 lets trails wrap (`EXP`:11) |
| S-08 | List rows 44 px (team); tree rows 40 px | `TP`:13 "44 px rows"; `W1`:19 VS-7 "tree rows 40 px, list rows 44 px" | 21-27 Oct | current | Inside S-07's range; no clash in practice |
| S-09 | First view at 1440: ≤ 120 words on a staff page, ≤ 60 on a client page; client pages ≤ 5 answer boxes | `UXS`:31, :34; `EXP`:80 BIC-19 "client pages hold at most five inputs per page" | 7-11 Nov | current | Dup (BIC-19, UXS rule 8) |
| S-10 | Content starts ≤ 220 px from the top (page header row UX-2) | `PLAN9`:43 UX-2 Done when | 11 Nov | superseded by N-10 (PL-21 proposes ≤ 136) when PL-22 lands | |
| S-11 | Staff tables become stacked rows under 640 px | `PLAN9`:50 UX-9 "stacked rows under 640 px"; `UXS`:38 "tables stack" | 11 Nov | current | |

## Radius

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| R-01 | Base radius 8 px (`--radius: 0.5rem`) for buttons and cards | `IDX`:7 `--radius: 0.5rem`; `PL21`:125 K3 "Ours (8 for all)" | 20 Oct | current | Code uses 4/6/8/12/full (`PL21`:86, :101) |
| R-02 | Three steps only: 4 (chips, badges, checkboxes), 8 (buttons, inputs, cards, panels, dialogs), full (pills, avatars); drop 6 and 12 | `PL21`:101, :148 | 10 Dec | proposed (PL-22) | Conflicts with R-03 |
| R-03 | PR #6633 token file radius 4 / 8 / 12 | PR #6633 token file `radius` sm 4, md 8, lg 12 | 12 Dec | in flight | Keeps 12 that R-02 drops |
| R-04 | A guard fails on an off-scale radius outside the token files | `SHAPE`:130 PL-22c; `PL21`:156 | 10-11 Dec | proposed (PL-22c) | |

## Controls and component patterns

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| K-01 | One primary (filled) action per area/panel, named for what it does, never "Next"/"Submit" alone | `EXP`:14; `EXP`:72 BIC-11; `EXP`:90 UXL-01; `UXS`:25 rule 1 | Oct-Nov | current | Dup in four places |
| K-02 | Control heights: 36 default, 32 compact, 44 on client pages; nothing under 24 | `PL21`:100, :149 "36 / 32 / 44 px; no target under 24" | 10 Dec | proposed | 36 "our choice"; 32 from Carbon (`PL21`:100) |
| K-03 | Primary buttons ≥ 44 px tall at 375 px; other targets ≥ 24 px | P-795 (`DEC`:204) "primary buttons at least 44 px tall at 375 px"; `EXP`:98 UXL-09 | 22 Nov | current | P-794 (4) had left it open (40 vs 44): settled by P-795 |
| K-04 | Anything that collects a value opens in a right panel, never a centred modal; centred modal only for yes/no confirm; no stacked overlays | P-48 (`P48`:10) "right panel (never a centred modal for anything with a field)"; `TP`:15 | 21 Oct | current | `EXP`:25 §2.3 "Edit in a drawer or dialog" is looser |
| K-05 | Panel: pinned header (title + status), scrolling body, pinned footer, Cancel left, primary right; dialog primary right-most | `TP`:14; `EXP`:94 UXL-05 "primary action right-most in a dialog footer" | 21 Oct; 22 Nov | current | Dup |
| K-06 | Page actions on the right, primary last | `TP`:12 "actions on the right with the primary last" | 21 Oct | current | |
| K-07 | Toasts: success/error/alert/info, 5 s, one per action; ours adds Undo on reversible actions; toasts never cover an open side panel | `TP`:17, :26; `IDX`:26-29 "toasts never cover an open side panel" | 21 Oct | current | |
| K-08 | Reuse shared pieces, never rebuild: PageHeader, NextStep, ErrorSummary, Hint/Why we ask, Tooltip, FoldOut, Table, Sample marks; team component first | `UXS`:22; `TP`:7 "never re-create one that exists" | 21 Oct; 11 Nov | current | |
| K-09 | Shared level components: Trail, LevelMark, StatusChip, SetupBar, NextStep, Pathway band | `EXP`:11; `W1`:30 point 5 | 27 Oct | current | |
| K-10 | Screen patterns: choose one of Catalogue, Workspace, Library list, Side panel, Dialog/wizard, Source + proposals, Change set; do not invent | `EXP`:31-40 | Oct | current | |
| K-11 | Programs: a row opens the combination page (no pop-up); its header shows the full path, each level clickable; Back keeps filters | P-50 (`P48`:9) | 21 Oct | current | Conflicts with `EXP`:34 Catalogue "side panel on select" |
| K-12 | Errors on the field plus a summary at the top ("There is a problem"); every error at once; input kept | `TP`:16; `EXP`:74 BIC-13; `PLAN9`:45 UX-4 | 21 Oct-11 Nov | current | Dup |
| K-13 | Tooltips on every status chip, icon-only button and context number; never hold what is needed to act | `EXP`:29 §2.10; `EXP`:75 BIC-14; `UXS`:36 | Oct-Nov | current | Dup |
| K-14 | Calm motion: only drawers, fold-outs and toasts move, 150–200 ms, CSS only, off under reduced motion; no motion library | P-473 (3) (`OLD`:298); `UXS`:40; `PLAN9`:75 UX-24 | 11 Nov | current | |
| K-15 | Modern by default (cards, inline status, side panels, clear empty states) but information first; no Apple showpieces (translucency, parallax, hero type) | `EXP`:7 (founder, 27 Oct); `RUB`:32 | 27 Oct; 11 Nov | current | |
| K-16 | Calm work app: record home (summary, status, one next step), at most one row of sub-pages or tabs; details in drawers | P-473 (1) (`OLD`:298); `EXP`:19 §2.2; `UXS`:33 | 11 Nov | current | Dup |
| K-17 | Tabbed detail: tabs in the route, first tab Overview, one or two words per tab | P-48 (`P48`:10) "tabbed detail with tabs in the route"; `TP`:14 | 21 Oct | current | |

## Chrome and navigation

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| N-01 | App name "ExpatReady" with the area beside it (ExpatReady · Content / Cases / Console) in header and tab title; "Product Studio" and "Pathway Configurator" never on screen; no "Release 1 screens" box | P-926 (`DEC`:73); `EXP`:13 | 5 Dec | current | Dup |
| N-02 | Logo: BrandLogo, Blue on light, white on dark, symbol under 140 px | `TP`:10 | 21 Oct | current | |
| N-03 | Header 56 px, white (surface-raised), 1 px rule; keep 56 | `IDX`:16 "sticky 56 px top bar"; `prototype/studio/web/src/components/frame.tsx`:124 `h-14`; `PL21`:90, :142 "56 px, keep"; logo 24 px tall, area name 14/600 | 10 Dec | current (built); logo/area sizes proposed | PL-22a touches the header (`SHAPE`:127) |
| N-04 | Breadcrumb lives in the app header, not in the page body | `TP`:12 "breadcrumb lives in the app header (`crumbs`)"; `TP`:31 checklist | 21 Oct | current (rule), not built | Conflicts with N-05; `PL21`:127 K5 |
| N-05 | The app draws a separate "where am I" line under the header (`WhereLine`) | `prototype/studio/web/src/components/frame.tsx`:60, :140; `PL21`:91 "where am I line 45" | built | current (built) | Q3: move crumbs into the header (open) |
| N-06 | Path on every page below the catalogue; ours keeps a flat breadcrumb list | `EXP`:18 §2.1 "path on every page"; P-48 (`P48`:10) "Kept ours … flat breadcrumb list" | 21 Oct | current | |
| N-07 | Nav shell: one nav config, grouped sidebar, breadcrumbs, page scaffold (ADOPT-05), concept under P-223 | P-997 (`DEC`:239) "the nav shell and breadcrumbs"; `SHAPE`:149-151 | 11 Dec | current (scope); built by ADOPT-05 | PL-22a waits on it (`night/briefs/2026-12-13-8.md`:2) |
| N-08 | Page: PageScaffold, one page card, title + one muted subtitle (≤ 20 words "what this is"), inline stats; then scoped left menu | `TP`:12; `EXP`:13; `UXS`:31 rule 5 | 21 Oct | current | |
| N-09 | Demo chrome visually separate and not for porting; take it out of what a viewer sees | `EXP`:15; round-2 fix 1 (`design/ux-2026-11-11/round-2-2026-12-05.md`:33) | Oct; 5 Dec | current | |
| N-10 | Chrome budget: header plus at most one 40 px context row; page title at y ≤ 136 (today 146-181) | `PL21`:91, :143 | 10 Dec | proposed | Depends on N-04 vs N-05 and SM-04 |
| N-11 | One row of tabs at most; staff workspace strip of open items (PF-31) is navigation, staff areas only, never on client pages | `EXP`:19 §2.2; `PL21`:65, :128 K6 | 23 Nov (PF-31); 10 Dec | current (strip built); "staff only" proposed | |

## Sample marking

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| SM-01 | Sample content is always visibly marked; marks are never removed | P-240 (`OLD`:531) "a visible mark"; AGENTS.md rule 4; round 2 (`…/round-2-2026-12-05.md`:129) "It is not to delete the marks" | 2 Nov | current | |
| SM-02 | Sample and demo marks in one quiet style, once per section | P-473 (4) (`OLD`:298); `UXS`:39 rule 13; `PLAN9`:48 UX-7 | 11 Nov | superseded in part by SM-03 for values on screens | |
| SM-03 | One "Sample data" ribbon per page (24 px band above the header), replacing per-value "(Sample)" suffixes | `prototype/studio/web/src/components/sample-ribbon.tsx`:1-3 (IR-2a); `BACKLOG.md`:1477; `PL21`:86 "a 24 px \"Sample data\" band" | ~8 Dec | current (built) | |
| SM-04 | Move the Sample note into a header badge (no separate band) | `PL21`:91, :143 "Sample note inside the header" | 10 Dec | proposed (PL-22) | Would replace SM-03's band; focus not hidden under the ribbon is checked by PL-11 (`BACKLOG.md`:1239) |

## Links

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| L-01 | In-app links open in the same tab; a new tab only where industry practice puts one (outside sites, file downloads or previews asked for in a new tab) | P-993 (1) (`DEC`:235) | 10 Dec | current | Built by PL-20 (merged) |
| L-02 | A kept new tab uses one component: `rel="noopener noreferrer"`, visible 14 px outside-link icon in the link colour, screen-reader words "(opens in a new tab)"; each caller names its reason | `prototype/studio/web/src/components/new-tab-link.tsx`:1-6, :27; `BACKLOG.md`:1942 PL-20 | 10-11 Dec | current (built) | GOV.UK asks for visible words (`PL21`:33 T6); the built hint is an icon plus hidden words |
| L-03 | Guard: `target="_blank"` / `window.open(` fail without a `// new-tab: <reason>` comment | `BACKLOG.md`:1942; `new-tab-link.tsx`:6-7 | 10 Dec | current (built) | |
| L-04 | Third kept reason: an in-app page read beside an unfinished task a same-tab move would lose | `new-tab-link.tsx`:2-3 "(PL-20 review I1, a question for the tech lead)" | 11 Dec | open (tech lead) | Not in P-993 (1)'s list |
| L-05 | Outside sites: sources say same tab unless typed input would be lost; P-993 (1) keeps them in a new tab | `PL21`:46 N3, :129 K8, :164 Question 4 | 10 Dec | open (tech lead, Q4); P-993 (1) stands | Conflicts with L-01 |
| L-06 | A look-up during a task (help, policy, source, where used) opens an in-app right panel, not a tab | `PL21`:45 N2 | 10 Dec | proposed | |
| L-07 | The person's own Ctrl/Cmd/middle-click is left to the browser | `PL21`:49 N6 | 10 Dec | current (built in `workspace.tsx`) | |
| L-08 | One link style, one danger style | `EXP`:93 UXL-04 | 22 Nov | current | |

## Accessibility and widths

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| A-01 | WCAG 2.2 AA is the floor; axe on every screen state | `EXP`:3 "WCAG 2.2 AA"; `STANDARDS.md`:48 "axe-core on every screen state"; `RUB`:28 "WCAG 2.2 AA the floor" | Oct-Nov | current | |
| A-02 | Contrast ≥ 4.5:1 for every text/surface pair, light and dark; new tokens join the contrast test | `TOK`:19-21; `EXP`:29 §2.12; `W1`:22 VS-8 | 20-27 Oct | current | |
| A-03 | Visible focus: a 2 px ring in the brand colour, offset 2 px | `IDX`:20-24 "a 2 px ring in the brand colour" | built | current | Conflicts with `W1`:18 VS-6 "focus ring 3 px"; and the components draw a 3 px ring too (`prototype/studio/web/src/components/ui/controls.tsx`:14 `focus-visible:ring-[3px]`), so two widths are built |
| A-04 | A focused element is never hidden under the sticky header | `IDX`:16-18 (WCAG 2.4.11, `scroll-padding-top`) | built | current | |
| A-05 | Targets ≥ 24 px; client targets ≥ 44 px | `EXP`:98 UXL-09 (WCAG 2.5.8); `UXS`:38 rule 12 "client: ≥ 44 px" | 11-22 Nov | current | See K-03 |
| A-06 | Keyboard path for every task; 1024 px and 200 % zoom work without sideways scroll | `EXP`:29 §2.12; `EXP`:81 BIC-20 | Oct-Nov | current | Dup |
| A-07 | No sideways page scroll at 375 px; multi-pane pages collapse to one pane | `EXP`:99-100 UXL-10, UXL-11; P-794 (`DEC`:205) | 22 Nov | current | |
| A-08 | Widths checked: BIC review at 1440 and 1024 | `EXP`:54 | 7 Nov | current | See Conflicts: widths |
| A-09 | Widths checked: screen laws at 1280 and 375 | `EXP`:86; P-794 (1) (`DEC`:205) "screenshots at 1280 and 375 px" | 22 Nov | current | |
| A-10 | Journey-test widths 375, 1024, 1440 | P-794 (2) (`DEC`:205) "journey-test widths 375, 1024, 1440" | 22 Nov | current (decision) | Skill says 400 (A-11) |
| A-11 | Journey-test script widths 400, 1024, 1440 | `.claude/skills/journey-test/SKILL.md`:17 "widths 400, 1024, 1440 px" | — | conflicts with A-10 | Skill not updated to P-794 |
| A-12 | UX standard and audit at 1440 and 375 (client pages count 375 double) | `UXS`:24, :42; `RUB`:41 | 11 Nov | current | |
| A-13 | Wave 1 at desktop 1440/1024; phone 390 later | P-101 amended 28 Oct (`OLD`:665) | 28 Oct | superseded by A-07/A-09 (375 checked on every screen, P-794) | |
| A-14 | Look rows (PL-20, PL-22) prove at 375 / 1024 / 1440 | `BACKLOG.md`:1942, :1944; `SHAPE`:131 | 10-11 Dec | current | |
| A-15 | Builders walk a person's journey at 1440 px before review | P-352 (`OLD`:419) | 5 Nov | current | |

## Process (concept, early look, review)

| ID | Decision (plain words) | Source (short quote) | Date | Status | Notes |
|---|---|---|---|---|---|
| PC-01 | A screen part with no agreed board may be approved by the tech lead after an independent challenger; the founder reviews it next morning | P-223 (4) (`OLD`:548) | 1 Nov | current | |
| PC-02 | PL-22 visual system needs the founder's look before it lands | P-993 (3) (`DEC`:235) "with the founder's look before it lands (P-223)"; `BACKLOG.md`:1944 "the founder's early look recorded"; `SHAPE`:127 | 10-11 Dec | superseded in part by PC-03 for approval | |
| PC-03 | The tech lead approves PL-22 after an independent challenger (P-223 (4)) | P-1002 (4) (`DEC`:244) | 11 Dec | current | Founder's look stays non-blocking (P-223 (4)) |
| PC-04 | Board first; layout on the team's brand; concept then fresh challenge, then early look | `.claude/skills/screen-concept/SKILL.md`:3, :12, :39 | — | current | |
| PC-05 | Review checks team look, keyboard-only, 1024 px and 200 % zoom | `.claude/skills/screen-review/SKILL.md`:10 | — | current | |
| PC-06 | Look rows are judged by P-993 and P-994; all UI rows in Release 1; merged by Thu 17 Dec | P-997 (`DEC`:239); P-999 (1) (`DEC`:241) | 11 Dec | current | |
| PC-07 | PL-22 split: 22a token values + header height and type (founder look); 22b shared components; 22c page sweep + guard; PL-11b after 22c | `SHAPE`:127-130, :84 | 11 Dec | proposed (shaping) | |
| PC-08 | PL-10 (one DTCG token file for web/email/PDF) comes first, no visual change; PL-22 then sets values | `SHAPE`:76; P-944 (`DEC`:61) "PL-10 tokens waits until the IR screen rows land" | 8-11 Dec | in flight (PR #6633) | |
| PC-09 | New tokens go in a studio sheet after the team's unchanged `tokens.css` | `LVL`/`IDX`:35-36 "a studio sheet loaded after the team's tokens.css, which stays unchanged"; `PL21`:134 | 27 Oct; 10 Dec | current | PR #6633 generates `tokens.css` (values unchanged): see Conflicts |
| PC-10 | No new technology for looks (motion library, icon swap, component framework) without the gate | `RUB`:35; `STANDARDS.md`:7 | 11 Nov | current | |
| PC-11 | PL-22 proof: before/after shots of the 5 PL-21 screens at 375/1024/1440, guard with mutation line, axe contrast, golden journeys | `BACKLOG.md`:1944; `SHAPE`:131 | 10-11 Dec | current | |
| PC-12 | Look stop line: D1 polish 8 per journey screen | `RUB` §4 (:174-178); `PL21`:117 | 11 Nov | current | |
| PC-13 | The UX bar is EXPERIENCE.md's [M]/[S] lines and its 20 best-in-class (BIC) checks; a repeatable UX check scores screens against them | P-407 (`decisions/DECISIONS-P-1-to-P-764.md`:364) "Best-in-class study and a repeatable UX check"; `RUB`:7 "`EXPERIENCE.md` stays the bar ([M]/[S] lines and the 20 BIC checks, P-407)" | 7 Nov | current | The rubric (PC-12) scores the same ground; a failed BIC check caps its dimension at 6 (`RUB` §5). Added after review I7 on #6647 |
| PC-14 | A change of person counts against navigation only when it goes through neither a hand-off button nor the frame's one role picker ("Acting as") | P-456 (3) (`decisions/DECISIONS-P-1-to-P-764.md`:315) "a change of person after the first that does not go through a hand-off button or the frame's one role picker"; `RUB` D9 measure "(P-456 (3), pass 0)" | 11 Nov | current | So the header's "Acting as" picker is allowed (audit D9). Added after review I7 on #6647 |

## Duplicates (same decision in several places)

* Fonts (T-01/T-02/T-03): P-48, `TP`:11, `EXP`:12, `W1` VS-7, P-994.
* Type sizes: `TP`:11 and P-994 (with 20); `EXP`:12, `W1` VS-7, UX-1 (without 20).
* ≤ 3 sizes per panel (T-10): `UXS` rule 2, BIC-19, rubric D1.
* One primary action (K-01): `EXP`:14, BIC-11, UXL-01, `UXS` rule 1.
* Quiet surfaces / brand blue use (C-07, C-08): P-473 (4), `UXS`, `PLAN9` §4, `EXP`:13, BIC-19.
* Colour never alone (C-10/A-07): `EXP`:14, UXL-14, `TP`:16, GOV.UK quote in `PL21`.
* Text-banned Electric Blue/Orange (C-05): `TOK` and `TP`.
* Errors, tooltips, one row of tabs (K-12, K-13, K-16): `TP`, `EXP` §2, BIC, `UXS`, `PLAN9`.
* App name (N-01): P-926 and `EXP`:13.
* Primary-right dialog footer (K-05): `TP`:14, UXL-05.

## Conflicts (which wins today, and who decides)

1. **Proxima Nova vs the app** (T-01..T-04): every rule says Proxima Nova headings; the app has only Inter. Rule wins on paper; the app shows Inter. **Open: tech lead (PL-21 Q1)**. The font files are on the Mac only.
2. **Size 20 px** (T-06 vs T-07 vs T-08): P-994 (10 Dec, newest decision) lists 20; EXPERIENCE §1, W1 VS-7 and UX-1 leave it out; PL-10 says at most 5 sizes and PR #6633 writes 5 without 20. P-994 wins as the newest founder decision. **Open: tech lead (PL-21 Q2)**. PR #6633 should note it.
3. **Crumbs** (N-04 vs N-05): TEAM-PATTERNS puts the breadcrumb in the header; the app draws a separate where-line. The built where-line is what users see. **Open: tech lead (PL-21 Q3)**; ADOPT-05 (nav shell, breadcrumbs) lands first.
4. **Outside-site links** (L-01 vs L-05): P-993 (1) keeps outside sites in a new tab; GOV.UK/NN/g say same tab. P-993 (1) wins. **Open: tech lead (PL-21 Q4)**. The third reason (L-04) is also an open question from the PL-20 review.
5. **Radius** (R-02 vs R-03): PL-21 drops 12; PR #6633 keeps 12 (as `--er-*`, no utility changes). Nothing decided: both are proposals. **Open: tech lead at PL-22a**.
6. **Spacing steps** (S-02 vs S-03): PL-21 has 8 steps; PR #6633 has 5. Proposal vs in-flight. **Open: tech lead at PL-22a**.
7. **Rows** (S-07 vs S-08): EXPERIENCE says 36–44 px; the team says 44 px list rows. They overlap, so no clash in practice. Not open.
8. **Focus ring** (A-03 vs `W1` VS-6): `index.css` builds 2 px, while the W1 concept and the components (`controls.tsx`:14, `ring-[3px]`) use 3 px: two widths are built today. Open for PL-22a (one ring width); small, the tech lead decides.
9. **Orange** (C-09 vs C-07): "overdue in orange" (EXPERIENCE §2.11) vs "orange only for needs you" (P-473 (4), 11 Nov). P-473 is the newer founder decision; EXPERIENCE was not updated. **Open: tech lead** (a records fix).
10. **Muted text token** (C-16 vs C-01/C-02): the local neutral-700 override breaks "team tokens only" for a contrast reason. The override wins, with its reason (`IDX`:10-14). Ask the team (PL-21 §6).
11. **Widths** (A-08..A-14): 1440/1024 (BIC), 1280/375 (screen laws), 375/1024/1440 (P-794, PL rows), 400/1024/1440 (journey-test skill), 1440/375 (UX standard). P-794 is the decision for journey tests, so the skill's 400 is out of date. **Open: tech lead** (a skill fix); PL-22 uses 375/1024/1440.
12. **Founder's look on PL-22** (PC-02 vs PC-03): P-993 (3) and the PL-22 row ask for the founder's look; P-1002 (4), the newest, lets the tech lead approve after a challenger. P-1002 wins; the founder's look stays non-blocking under P-223 (4). Not open.
13. **Catalogue side panel vs P-50** (K-11): EXPERIENCE §3 says "side panel on select"; P-50 says a Programs row opens the combination page. P-50 wins for Programs (a founder decision). Not open.
14. **`tokens.css` "copied unchanged"** (PC-09 vs PC-08): PR #6633 makes it a generated file. The values stay the same, but the file no longer matches the team's file byte for byte. **In flight: tech lead at PR #6633's review**.
15. **Sample marking** (SM-02 vs SM-03 vs SM-04): once per section (P-473), then one ribbon per page (IR-2a, built), then PL-21 proposes a header badge. The built ribbon is what runs today. **Open: tech lead at PL-22a**.
16. **Source mismatch inside `tokens.css`**: the header comment says `--color-text-warn` comes from orange-800 (`TOK`:27, :81), but the token reads orange-900 (`TOK`:129). This is a fact for the tech lead, not a decision.

**Not sourced in the repo:** the early look for PL-22a with an injected stylesheet. It is in the brief only; no file on origin/main describes it.
