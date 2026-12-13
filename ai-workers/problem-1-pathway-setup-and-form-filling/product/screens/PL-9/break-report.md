# PL-9 part 1 ("?" help on the demo screens, help centre /help) break report — head 56713ea599

Breaker, screens. Branch `claude/youthful-gauss-hts4mq`, exact head 56713ea599 (diff against origin/main). Isolated copy `brk_pl9` on
:4448 (`PLATFORM_IDENTITY=local`, live AI off), started and stopped by the breaker; never :4400. US$0, no model call. Data:
`tests/check_pl9_help.ts` run on the copy (153/153 pass), then a partner and an own link added to its case by API. Browser
checks were Playwright scripts kept in the session scratchpad. Scope: backlog row PL-9 (BACKLOG.md:1237) and the PR body.
There is no `screens/PL-9/concept.md`. Paths are relative to `prototype/studio/web/src/`.

Note: while this break ran, the builder pushed 1b84ef33a9 and 06b0e0bff2 to the same branch. They rebuilt the shared
`web/dist` at 13:14, so the later checks may have run on that bundle. `help-tip.tsx` and `help-page.tsx` are the same in
both heads. The findings below are judged on 56713ea599. Where a later commit already fixes one, it says so.

**Verdict: Changes.** 0 Blocker, 1 Major, 5 Minor.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|---|---|---|---|---|
| M1 | Major | Read the questionnaire at 56713ea, then opened an adult's own link at 390 px (`/link#t=…`, Send me a code, code). That gives the page headed "Your questions". Then "?" and "All cases". | The help on the outside person's own page describes that page, and its link does not lead into the firm's case area | At 56713ea `<HelpTip id="questionnaire" />` is the same in both modes. The person who "answer[s] your own questions" gets "The questionnaire asks each fact once, for everyone travelling on the application" and the description "Cases › a case › Client questionnaire". Its one link is "All cases" → `/cases`. In a fresh browser with no simulated person, `/cases` drew the case list with the simulated-people picker (C-2026-00002 PL9-…, C-2026-00001 Priya Raman). So the help panel sends an outside adult from their private link into the firm's case area. Already fixed in 1b84ef33a9 (`your-questions` entry, link /trust); the check (H3) did not cover link mode at 56713ea. | `runtime/questionnaire.tsx:517` @56713ea; `help-entries.ts` "questionnaire" |
| m1 | Minor | Opened `/help#%E0%A4%A` (a hash that is not valid percent-encoding) | The page opens; an unknown or bad hash is ignored | The page draws, but an uncaught `URIError: URI malformed` is thrown (pageerror) from the requestAnimationFrame callback. `decodeURIComponent` is not guarded. | `modules/platform/help/help-page.tsx:18` |
| m2 | Minor | `/sign-up`, typed the email, password and firm name, pressed "?", then "See the plans", then browser Back | What was typed survives, or the link says it leaves the form | The fields come back empty. The help's own words say the form "keeps what you typed". The same holds on the client's signing page: "All help topics" or "How we protect your data" drops a typed code or ticked box. Same tab is the rule (P-993 (1)), but the help's links lead away from a half-filled form with no warning. | `help-tip.tsx:23-24`; `help-entries.ts` "sign-up" |
| m3 | Minor | Read the "client-sign" entry at 56713ea against the screen (signing link, sent retainer) | Words that match the page | "The link works once; after signing, it shows only what is left to do" contradicts itself: the link keeps working after signing. Already reworded in 1b84ef33a9 ("You sign once; …"). | `help-entries.ts` "client-sign" @56713ea |
| m4 | Minor | Opened "?" on the client's signing page, and at 56713ea on the client's questionnaire | Words written to the person reading them | The panel description (`where`) speaks about the reader in the third person, for example "The client's signing link" (screenshot sign-720-open) and "Cases › a case › Client questionnaire". These are staff-side place names shown to the client. | `help-tip.tsx:19` (`description={e.where}`); `help-entries.ts` |
| m5 | Minor | `/c/<Visitor visa>` as Configuration author, read "release-pin" against the page | "the header says how many there are" points at a count for this combination | The only count is the workspace strip: "Draft · 3 changes across 1 combination · 73 in the shared library". On the same screen this combination says "draft matches the release". The entry says the changes "wait here", but the count is not for this page. | `help-entries.ts` "release-pin" |

Also seen, not counted (judgement): the case overview "?" sits alone at the right, above the Deadline card, with
`-mb-1`. It has no visible heading beside it (the Overview h2 is sr-only), so it reads as the Deadline card's help.
Its accessible name is right (`runtime/case-overview.tsx:104`; screenshot case-1440-ov).

## What held
* Keyboard: on /pricing, Tab reaches the "?". Space and Enter open it. Focus goes into the panel, and Tab cycles X →
  link → All help topics → Close inside it (trapped). Escape closes it and focus returns to the "?". The same return held
  on the case (3 tips), combination, retainer, home, trust and prospect pages.
* Shift+Tab back to the "?" for Prepare application, Submission and Overview, with the page scrolled to the bottom, at
  1440 and at 200 % (720 CSS px): focus is not hidden under the sticky case tabs or header, and the ring is visible.
* 375 px, 200 % zoom and 1024 px: no page scrolls sideways. The panel is full width at 375 and 560 px wide otherwise, with
  every sentence, both links and Close visible. The panel covers the workspace strip and the sticky headers as a modal,
  with nothing cut off.
* Double click on the "?" opens one dialog. A link in the panel closes it. Back returns with the panel closed.
* No `target` on any help link (panel or /help). Every link answers 200. On the public signing page the panel holds only
  /trust and /help#client-sign: no staff-only link and no token in a link. Back from /help returns to the signing page,
  which still works.
* /help: `#unknown`, `#PRICING`, `#pricing%20`, `#retainer-check?x=1` and an encoded `<img onerror>` hash do nothing (no
  focus move, no script). `#trust` and the topic nav, by click or Enter, focus the entry's heading; the next Tab goes to
  that entry's link. Title "Help · ExpatReady".
* Headings keep their text, id and level, and the "?" is outside them (h1 "Plans for immigration firms", "Visitor visa",
  "#fo-check" "Check before sending", "#sign-summary-h"). Existing hooks that read `h1 + *`, `h1 ~ p` and
  `h1 ~ [data-demo-release]` (check_screen01, check_qa184, check_g3) still match, because the combination's h1 was already
  in that row.
* Help text checked against the code: pipeline drag and Move to, the retainer's "blocks Send" and "missing" and "never
  stops a send", the conflict search scope, Needs you "Hide until next reminder", the sign-up email link, Monthly/Yearly
  and no card. These match the screens. No immigration value appears in any entry.
