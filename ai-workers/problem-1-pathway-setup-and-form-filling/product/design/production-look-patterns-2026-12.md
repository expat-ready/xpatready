# Production look: navigation and visual-system patterns, cited (PL-21, P-993 (2), 10 Dec 2026)

Evidence lane, read-only on product code, US$0, live AI off. This page feeds PL-22 (the visual system) and refines PL-20 (same-tab links). Scope, word for word from the row: (a) when a link opens a new tab, (b) in-app tab strips vs browser tabs in work tools, (c) header height, type scale, colour and shape tokens from published design systems, (d) a gap table for 5 key screens at 1440 and a recommended token set for PL-22.

**The brand decides first (P-994).** Every recommendation below starts from our own binding sources and uses an outside system only to fill what they leave open. Where an outside source and ours disagree, the conflict is named in §5 and ours wins unless the founder says otherwise. Our sources, read 10 Dec 2026:

| Ref | Our source | What it fixes (short quote) |
|---|---|---|
| B1 | `design/TEAM-PATTERNS.md` | "sizes only 12 / 14 / 16 / 18 / 20 / 24 px; 14 px default UI text" · "Proxima Nova for headings" · "breadcrumb lives in the app header" · "44 px rows" |
| B2 | `prototype/studio/web/src/styles/tokens.css` (the team's tokens, copied unchanged) | "this file is the ONLY colour source" · Blue #0862C5 is `--color-primary` · Electric Blue and Orange "TEXT-BANNED" |
| B3 | `screens/W1-visual-system/concept-draft.md` (VS-1…VS-9) and `web/src/styles/levels.css` | "Type 24/18/16/14/12 only; Proxima Nova headings; 4 px spacing grid" · "Selection stays primary blue (tint + 3 px bar)" |
| B4 | `product/EXPERIENCE.md` §1, §3 | "Team tokens only (colour, type, spacing, radius)" · "One row of tabs at most" · side panel "480–560 px drawer" |
| B5 | `product/STANDARDS.md`, `product/EXPERIENCE.md` line 3 | "axe-core on every screen state" · the bar includes "WCAG 2.2 AA" |
| B6 | `design/ux-2026-11-11/04-ux-standard-skill.md` (P-473) | "At most 3 type sizes" per panel · "brand blue only for the one filled button, links and focus" · "targets ≥ 24 px (client: ≥ 44 px)" |
| B7 | `design/ux-2026-11-11/01-rubric.md` D1, D8, D9 | D1 at 8: "3 type sizes per panel; no one-off values" |
| B8 | `design/ux-2026-11-11/03-plan-to-9.md`, `design/master-plan-2026-11-11/06-ux-framework.md` | "Branding stays (colours, fonts)"; score the journey first |
| B9 | `design/dd-product-experience-audit-2026-12-07.md` | "289 one-off sizes against the rule" · "37 [hex colours] in 16 files" |

The team's style guide (`code/ERv2-frontend@*/docs/style-guide/`) is Mac only and was not read here (P-994 names it; a cloud lane cannot reach it): **Question 1**.

**How sources were read.** Web pages through this session's proxy on 10 Dec 2026 (every quote below was checked word for word against the fetched page text). Four systems publish their token values only in script-rendered pages that this session could not render (Material 3 type and app bar pages, Salesforce Lightning Design System, Salesforce Help) or on a host not allowed here (Carbon's website): their values come from each system's **official npm package**, named with version and file, and the quote is the file's own line. Not readable at all: Salesforce Help's console article (script only, no text), Clio's help centre (redirects to a host not allowed). Those two are marked "not verified" where they matter.

---

## 1. When a link opens a new tab (a)

| # | Source (read 10 Dec 2026) | Quote (verbatim) | What it says |
|---|---|---|---|
| T1 | NN/g, https://www.nngroup.com/articles/new-browser-windows-and-tabs/ | "always open links in the same browser tab or window" | Same tab is the default. |
| T2 | same | "Open links to PDF documents in new tabs on desktop." | Exception: documents people read beside the app (desktop only; same tab on phones). |
| T3 | same | "users did NOT appreciate being sent to a new browser tab or window" | Said of a quick look-up in the middle of a task (their expense-policy example: Back no longer worked) and of multistep flows split across tabs. |
| T4 | GOV.UK Design System, Links, https://design-system.service.gov.uk/styles/links/ | "Avoid opening links in a new tab or window." | Default same tab. |
| T5 | same | "stop the user losing information they’ve entered into a form" | The one case it allows a new tab. |
| T6 | same | "include the words ‘opens in new tab’ as part of the link" | If a new tab is used, the link text says so, and `rel="noreferrer noopener"`. |
| T7 | W3C WCAG 2.2 technique H83, https://www.w3.org/WAI/WCAG22/Techniques/html/H83 | "Suddenly opening new windows can disorient users or be missed completely by some." | A `target` link says so in its text. |
| T8 | W3C WCAG 2.2 technique G201, https://www.w3.org/WAI/WCAG22/Techniques/general/G201 | "The technique does not apply to situations where the user explicitly chooses" | Warn before opening a new window; a user's own Ctrl/Cmd-click needs no warning. |
| T9 | USWDS Link, https://designsystem.digital.gov/components/link/ | "Screen reader label for external links that open in new tabs." | External links carry an icon and a screen-reader label; it gives no rule on when. |
| T10 | MDN, https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/noopener | "the same rel behavior as setting rel=\"noopener\"" | Modern browsers already apply `noopener` to `target="_blank"`; we still write it (T6). |

**Rules for us (refines PL-20; N3 differs from P-993 (1) on outside sites: conflict K8, Question 4):**

| Rule | Link kind | Behaviour | Sources |
|---|---|---|---|
| N1 | Any in-app page or record | Same tab (React Router). In a staff work area the record may open in the workspace strip (§2), never a browser tab. | T1, T4, T7; B4 |
| N2 | A look-up during a task (help, policy, a source's quote, "where used") | An in-app right panel, not a new tab: the page keeps its scroll and typed input. | T3; B1 "Read-and-act = right-anchored panel"; Notion S5 below |
| N3 | An outside site | What the sources say: same tab by default; a new tab only where leaving would lose typed input (a form in progress), then "(opens in new tab)" in the visible link text and `rel="noopener noreferrer"`. P-993 (1) and PL-20 list every outside site as a new-tab case: K8. | T4, T5, T6, T8 |
| N4 | A file the person asked to see (generated PDF, an official form, a source document) on desktop | New tab allowed, with "(opens in new tab)" or the same words as an icon's accessible name; on a phone, same tab or download. | T2, T6, T9 |
| N5 | A button that opens a tab (`window.open`) | Only for N3 or N4, and its label says so. | T7, T8 |
| N6 | The person's own Ctrl/Cmd-click or middle-click | Always left to the browser (our workspace strip already turns it into a background tab, `components/workspace.tsx`). | T8 |

Measured today (main `6076ff2fb`, 10 Dec): 24 `target="_blank"` or `window.open(` lines in `web/src` (PL-20's count was 16 uses in 12 files on 10 Dec morning; the difference is lines vs uses); the family case page alone renders 3 new-tab links at 1440. PL-20 (#6354, open) sorts them by N1-N6.

## 2. In-app tab strips vs browser tabs in work tools (b)

| # | Product (read 10 Dec 2026) | Quote (verbatim) | Pattern |
|---|---|---|---|
| S1 | Atlassian Design System, Tabs, https://atlassian.design/components/tabs/usage | "Don’t use tabs to navigate to different pages, or states." | Tabs switch views of one record, not pages. |
| S2 | Material 3, Tabs, https://m3.material.io/components/tabs/guidelines (rendered in a browser) | "Tabs organize groups of related content that are at the same level of hierarchy." | Same: tabs live inside one screen, "under app bars". |
| S3 | Linear, https://linear.app/docs/get-the-app | "Tab support within the app." | A work tool draws its own tabs (desktop app), not browser tabs. |
| S4 | Notion, https://www.notion.com/help/views-filters-and-sorts | "The rest of the database view continues to be interactive on the left." | Side peek: a record opens in a right panel beside its list. |
| S5 | Notion, https://www.notion.com/help/intro-to-databases | "Pages will always open in a peek preview." | Peek first, full page on request. |
| S6 | Salesforce Lightning console (workspace tabs and subtabs), https://help.salesforce.com/s/articleView?id=sf.console_lex_intro.htm | not verified: the page is script-only and returned no text here | Our PF-31 strip already follows it by the founder's choice of 23 Nov (code comment, `components/workspace.tsx`). |
| S7 | Clio (legal case management), help centre | not verified: support.clio.com redirects to a host not allowed here | none taken from it. |

**Reading for us.** Two patterns, both already ours: (1) **one row of record tabs** inside a page (B4 "One row of tabs at most", S1, S2), and (2) **an app-drawn strip of open items** for staff who juggle records (S3; S6 by the founder's PF-31 choice), built as navigation, not ARIA tabs, so S1's warning does not bite (the code says so: `nav "Open items"` with `aria-current`). Recommendations: keep both; the strip only in staff work areas (Cases, Console), never on client pages; a look-up opens a right panel (S4, S5; B1) rather than a strip tab; never a browser tab for an in-app record (N1).

## 3. Header, type, spacing, shape and colour in published systems (c)

| System | Header / top bar | Body text | Type steps (px) | Spacing | Corner radius | Source and quote (read 10 Dec 2026) |
|---|---|---|---|---|---|---|
| D1 Material 3 | 64 (small top app bar) | 14 (body-medium); 16 body-large | 57/45/36 · 32/28/24 · 22/16/14 · 16/14/12 · 14/12/11 | not in the package | 0 · 4 · 8 · 12 · 16 · 20 · 28 · 32 · 48 · full | `@material/web@2.5.0` `tokens/versions/latest/sass/_md-comp-top-app-bar-small.scss`: "$container-height: 64px;"; `_md-sys-typescale.scss`: "$body-medium-size: 0.875rem;"; https://m3.material.io/styles/shape/corner-radius-scale (rendered): "None - 0dp Extra small - 4dp Small - 8dp Medium - 12dp" |
| D2 Atlassian | 56 (navigation-system top nav default) | 14 ("Body M (Default)") | headings 32/28/24/20/16/14/12; body 16/14/12 | 8 px base: 0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80 | 2 · 4 · 6 (buttons, inputs) · 8 (cards) · 12 (modals) · 16 · full | `@atlaskit/navigation-system@12.2.5` `dist/es2019/ui/page-layout/top-nav/top-nav.js` line 66: "heightProp : 56"; https://atlassian.design/foundations/typography: "Body M"; https://atlassian.design/foundations/spacing: "Our spacing system is built around a base unit of 8 pixels."; /foundations/radius |
| D3 Salesforce Lightning (SLDS) | 50 (global header, desktop) | 13 | 10 · 12 · 13 · 14 · 16 · 18 · 20 · 24 · 28 · 32 · 42 | 4, 8, 12, 16, 24, 32, 40, 48 … 80 | 2 · 4 · 8 · 16 · pill | `@salesforce-ux/design-system@2.264.3` `assets/styles/salesforce-lightning-design-system.min.css`: "height:3.125rem" (.slds-global-header) and "body{font-size:.8125rem" |
| D4 GOV.UK | not published | 19 (16 on small screens) | 48 · 36 · 24 · 19 · 16 (desktop) | 5 px steps: 5, 10, 15, 20, 25, 30, 40, 50, 60 | not published | https://design-system.service.gov.uk/styles/type-scale/: "every point on the type scale uses a line height in a multiple of 5px"; /components/tag/: "Do not use colour alone to convey information, because it’s not accessible." |
| D5 IBM Carbon | 48 (UI shell header, 6 × 8 px) | 14 (body-01); 16 body-02 | 12 · 14 · 16 · 20 · 28 · 32 · 42 · 54 | 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80 | tokens 0 · 2 · 4 · 8 · 16 · 24 · full | `@carbon/styles@1.121.0` `scss/components/ui-shell/header/_header.scss` line 38: "block-size: mini-units(6);" with `ui-shell/_functions.scss`: "$unit: 0.5rem;"; `@carbon/type@11.72.0`, `@carbon/layout@11.64.0` |
| W WCAG 2.2 | — | — | — | — | — | https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html: "has a contrast ratio of at least 4.5:1"; …/target-size-minimum.html: "The size of the target for pointer inputs is at least 24 by 24 CSS pixels"; …/focus-not-obscured-minimum.html: "the component is not entirely hidden due to author-created content" |

**Colour roles (names only, for structure):** M3 primary / on-primary / surface / surface-container / on-surface / outline / error; Atlassian `color.{background,text,border,icon}.{role}` with roles neutral, brand, information, success, warning, danger, discovery; SLDS surface, surface-container, on-surface, accent, border, error, success, warning, info; Carbon background, layer-01, text-primary, text-secondary, interactive, focus, border-subtle, support-error / -success. Atlassian, https://atlassian.design/foundations/color: "Must pass 4.5:1" for text under 24 px.

**What the five agree on:** a 48-64 px top bar (Atlassian's 56 in the middle); 14 px work-app body text (M3, Atlassian, Carbon; SLDS 13, GOV.UK 19 for a public service); a 4/8 px spacing grid; a small radius scale; colour named by role, never by hue, with a separate focus role.

## 4. Gap table: 5 key screens at 1440 (d)

Measured on an isolated copy of main `6076ff2fb` (`isolated.sh pl21 4465`, the finished story loaded), Chromium at 1440 × 900, computed styles read in the page; screenshots stay on this copy (git-ignored, as the rule says). Screens: **S-A** Immigration programs (`/`), **S-B** Program structure (`/structure`), **S-C** Cases list (`/cases`), **S-D** the family case page (`/cases/:id`), **S-E** Client questionnaire as Client A (`/cases/:id/questionnaire` after "Hand to Client A").

**App-wide facts (all five screens):** header 56 px, white (`surface-raised`), 1 px `#D9D9D9` rule; above it a 24 px "Sample data" band; body 14 px Inter on `#F7F7F7`; every heading in **Inter** (Proxima Nova is not in the app: `web/public/fonts` holds only `inter/`); page title 24 px. Code-wide (main, `web/src/**/*.tsx`): `text-[13px]` 229, `text-[11px]` 43, `text-[12px]` 32, `text-[10px]` 2; radius classes `rounded-lg` (8) 333, `rounded-xl` (12) 294, `rounded` (4) 89, `rounded-md` (6) 82, `rounded-sm` 20, `rounded-full` 94; raw six-digit hex in `.tsx` files 40 in 18 files (`grep -rhoE "#[0-9a-fA-F]{6}\b" --include=*.tsx`; the 7 Dec audit counted 37 in 16), violet `#7c3aed` 11 of them.

| Screen | Element | Today | Recommended | Source |
|---|---|---|---|---|
| all | Header height | 56 px | **56 px, keep** | B3 (built), D2 56; inside D5 48 … D1 64 |
| all | Chrome above the page title | Sample band 24 + header 56 + release band 33 (Content) + "where am I" line 45: page title at y = 181 (S-A, S-B), 146 (S-C, S-D) | Title at y ≤ 136: crumbs move into the header (B1 "breadcrumb lives in the app header"), the Sample note into the header badge | B1; W focus-not-obscured (sticky chrome); B7 D1 "visual weight of chrome vs content" |
| all | Heading font | Inter | **Proxima Nova** for page and section headings (needs the font files: Question 1) | B1, B3, P-994 |
| S-A, S-B, S-D | Page title weight | 700 on S-A, 600 elsewhere | 600 everywhere | B7 D8 (same thing looks the same) |
| all | Page left edge at 1440 | 248 (S-A, S-B: menu), 208 (S-C: 1024 column), 80 (S-D: 1280 column), 432 (S-E: 576 column) | Two widths only: work pages fill the column with 24 px gutters; reading pages (client) one column, 640 max (our choice on the 4 px grid, near today's 576) | B7 D8 ("same thing looks the same"); B3 4 px grid |
| S-D | Type sizes in use | 13 px on 634 text elements, 11 px on 170, 12 px 336, 14 px 199, 16, 18, 24: **7 sizes** | 12 / 14 / 16 / 18 / 20 / 24 only; ≤ 3 per panel; 13 → 14 (body) or 12 (meta); 11 → 12 | B1, B6 rule 2, B9 |
| S-E | Type sizes in use | 11 px on 89 elements (the "Done" chips and part counts), 14, 16, 24 | 11 → 12 | B1; D2 12 smallest body |
| S-A | Type sizes | 12, 13, 14, 16, 24, 11 | drop 13 and 11 | B1 |
| S-B | Type sizes | 12 px on 144 elements (the "Can't retire yet" lines), 14, 16, 24, 11, 13 | 12 for meta is on scale; drop 11 and 13 | B1 |
| S-C | Type sizes | 11, 12, 13, 14, 24 | drop 11 and 13 | B1 |
| S-A…S-D | Button heights (in `main`) | 16, 20, 22, 24, 28, 30, 32, 36, 44 px (S-D: 126 at 32, 14 at 28, 12 at 24) | Two control heights: 36 default, 32 compact (tables, toolbars); client pages 44; nothing under 24 | W 2.5.8 (24 floor); B6 rule 12 (44 client); D5 `@carbon/layout@11.64.0` `scss/generated/_size.scss`: "$size-sm: 2rem;" (32); 36 is our choice on the 4 px grid (B3), today's filled button height on S-C, within B4's "36–44 px rows" |
| all | Corner radius | 4, 6, 8, 12 and full on one screen (S-D: 6 px ×151, 8 px ×203, 12 px ×20) | Three steps: 4 (chips, badges, checkboxes), 8 (`--radius`: buttons, inputs, cards, panels, dialogs), full (pills, avatars) | B2 `--radius: 0.5rem`; D1 small 8, D2, D5 |
| all | Primary colour | `#0862C5` on filled buttons; links `#054E9C`; focus ring blue | keep | B2, B6 |
| S-B, S-D | AI violet | raw `#7c3aed` / `#6d28d9` / `#c4b5fd` in components | a `--color-ai` role (and text / tint pair) in the token file | B2 "ONLY colour source"; B3 VS-2 "violet AI" |
| S-D | New-tab links | 3 on the page | by N1-N6 (PL-20) | §1 |
| S-B | Pathway band and levels | level tokens `--lv0…3`, 4 px accent stripe | keep (W1, decided) | B3 |

**Rubric (B7), look-related dimensions only, scored this round from the evidence above before reading earlier rounds (D1 polish, D8 consistency, D9 navigation; the other 11 are not touched by PL-22 and are not re-scored here):**

| Screen | D1 | D8 | D9 | Why, in one line |
|---|---|---|---|---|
| S-A Immigration programs | 7 | 6 | 7 | Calm cards and filter bar; 6 sizes incl. 13/11; title 700 where others are 600. |
| S-B Program structure | 6 | 6 | 7 | Clear levels and numbering; the repeated 12 px "Can't retire yet" line on every row is visual noise; 6 sizes. |
| S-C Cases list | 6 | 5 | 7 | A 1024 px column under a full-width header leaves the right third empty; left edge differs from every other screen. |
| S-D Case page | 5 | 5 | 6 | 7 type sizes, 9 button heights, 3 radii; Back + crumbs + where-line + record tabs compete above the fold. |
| S-E Client questionnaire | 7 | 6 | 7 | Calm single column and clear progress; 11 px chips. |

Gap to the stop line (D1 8 per rubric §3): every screen needs the type, radius and chrome rows above; none needs a new layout.

## 5. Conflicts named, not overridden (P-994)

| # | Ours | Outside | Ruling here |
|---|---|---|---|
| K1 | Proxima Nova headings (B1, B3) | — (none needed) | Ours, but the app does not load it: headings are Inter today. Question 1. |
| K2 | Body 14 px (B1, B4) | GOV.UK 19 px (D4), SLDS 13 px (D3) | Ours; 14 also matches D1, D2, D5. |
| K3 | `--radius` 8 px for buttons and cards (B2) | Atlassian 6 for buttons, 12 for modals (D2) | Ours (8 for all). |
| K4 | Sizes "12 / 14 / 16 / 18 / 20 / 24" (B1, P-994) | EXPERIENCE §1 "14 px UI text, 12/16/18/24 steps" and W1 VS-7 "24/18/16/14/12 only" leave out 20 | Not a brand-vs-outside conflict but ours vs ours: P-994 names 20; I use 20 only for stat numbers. Question 2. |
| K5 | B1 "breadcrumb lives in the app header (`crumbs`)" | — | Ours vs the app: the app draws a separate "where am I" line under the header (`components/frame.tsx` `WhereLine`). PL-22 should follow B1; Question 3. |
| K6 | PF-31 workspace strip (founder, 23 Nov) | Atlassian "Don’t use tabs to navigate to different pages" (S1) | No conflict in effect: the strip is navigation (`nav`, `aria-current`), not ARIA tabs. Keep. |
| K8 | P-993 (1) as recorded: a new tab where industry practice puts one, "outside sites, file downloads or previews"; PL-20's Done when keeps outside sites in a new tab with a hint | GOV.UK "Avoid opening links in a new tab or window." (T4), NN/g (T1): same tab, outside sites included; new tab only to keep typed input (T5) | Not overridden: PL-20 follows P-993 (1) as written unless the Lead rules otherwise. Question 4. |
| K7 | B6 "brand blue only for the one filled button, links and focus" | M3 / SLDS tinted selection | Ours plus B3 VS-6 (selection stays primary blue as a tint and 3 px bar). |

## 6. Recommended token set for PL-22

Everything here is either already a team token (kept) or a new token filling a gap; no brand colour, font or size is replaced. Home: the team's `tokens.css` stays unchanged (B3 Lead decision); new tokens go in a studio sheet loaded after it, as `levels.css` does.

| Group | Token | Value | Status | Sources |
|---|---|---|---|---|
| Type family | `--font-heading` | 'Proxima Nova', then Inter | new (needs files, Q1) | B1, B3 |
| | `--font-sans` | Inter Variable | kept | B1, B2 |
| Type scale | `--text-xs` / `sm` / `base` / `lg` / `xl` / `2xl` | 12 / 14 / 16 / 18 / 20 / 24 px | Tailwind's own steps already are these values; ban `text-[13px]`, `text-[11px]`, `text-[10px]`, and `text-3xl` and up, by a check | B1; D2, D5 (14 body) |
| Roles | page title · section heading · panel title · body · meta | 24/600 heading font · 18/600 heading font · 16/600 Inter · 14/400 Inter · 12/400 Inter; stat number 20/600 | new names for existing sizes | B1, B6 rule 2, D2 headings |
| Header | `--header-h` | 56 px; logo 24 px tall; area name 14/600 | kept (from `h-14`) | B3, D2 |
| | chrome budget | header + one 40 px context row (crumbs, release state) at most; Sample note inside the header | new | B1, W 2.4.11 |
| Spacing | `--space-1…8` | 4, 8, 12, 16, 24, 32, 48, 64 | new names on the 4 px grid | B3 VS-7; D2, D3, D5 |
| | page gutter / section gap / card padding | 24 / 24 / 16 px at 1440 | new; our choice on the 4 px grid (no source states these three values) | B3 VS-7; steps exist in D2 and D5 scales |
| Width | `--page-read-max` | 640 px (client pages, forms read top to bottom; today 576) | new; our choice on the 4 px grid (no source states it) | S-E measured; B7 D8 |
| | work pages | the full column, 24 px gutters | new | B4 "dense-but-readable" |
| Radius | `--radius-sm` / `--radius` / `--radius-full` | 4 / 8 / 9999 px | `--radius` kept; others new; drop 6 and 12 | B2; D1, D2, D5 |
| Controls | `--control-h` / `--control-h-compact` / `--control-h-touch` | 36 / 32 / 44 px; no target under 24 | new (36 our choice, see the gap row) | W 2.5.8; B6 rule 12; B4 "36–44 px rows"; D5 "$size-sm: 2rem;" |
| Colour | primary, primary-hover, surface, surface-raised, text, text-muted, text-link, border, border-strong, ring, danger, warn, ok (+ text-*) | as `tokens.css` today | kept | B2 |
| | `--color-ai`, `--color-ai-text`, `--color-ai-tint` | violet, values to be checked ≥ 4.5:1 by the token-contrast test | new (replaces 11 raw hex) | B2, B3 VS-2, W 1.4.3 |
| | `--color-selected` (tint) | the primary tint plus a 3 px primary bar, as W1 draws it | new name for W1's rule | B3 VS-6 |
| | `--color-text-muted` | neutral-700 in the light sheet | today an override in `index.css`; ask the team to correct their token (B2 comment) | B2, W 1.4.3 |
| Links | new-tab rules N1-N6 | §1 | new | §1 |

**What PL-22 proves with it** (its own row): a check failing on an off-scale size, raw hex or off-scale radius outside the token files; header and chrome heights measured on the five screens above at 375 / 1024 / 1440; axe contrast.

## Questions for the tech lead (recommendation first)

1. **Proxima Nova:** bring the team's self-hosted Proxima Nova files (`code/ERv2-frontend@*/public/fonts`, licensed to the team) into `web/public/fonts` on the Mac, and read the style guide's typography page there **(Recommended: the brand says Proxima Nova and the app has never shown it; a cloud lane cannot copy it)**, or keep Inter for headings and record that.
2. **Size 20:** amend EXPERIENCE §1 to the P-994 list (12/14/16/18/20/24) **(Recommended: one list in every document)**, or drop 20 from PL-22.
3. **Crumbs in the header:** PL-22 moves the "where am I" crumbs into the header per TEAM-PATTERNS **(Recommended: about 45 px back above the fold on every page)**, or keep the separate line and amend TEAM-PATTERNS.

4. **Outside sites (K8):** keep P-993 (1) (outside sites open in a new tab, labelled, as PL-20 does now) **(Recommended for now: PL-20 is in flight and the founder's words were about in-app links; every outside new tab gets the "(opens in new tab)" words and `noopener`, which is what G201, H83 and GOV.UK ask when a new tab is used)**, or move outside sites to the same tab per GOV.UK and NN/g in a later row.
5. **Rubric scope:** this page scores only D1, D8 and D9, the dimensions PL-22 changes; a full 14-dimension round belongs to the next UX audit round (`ux-audit` draft) **(Recommended)**, or PL-21 adds it.

Not done here: Salesforce Help and Clio could not be read (S6, S7); the team's style guide is Mac only. Earlier, broader research (trust, help, sales signals) is in `design/production-look-research-2026-12-08.md`; this page does not repeat it.
