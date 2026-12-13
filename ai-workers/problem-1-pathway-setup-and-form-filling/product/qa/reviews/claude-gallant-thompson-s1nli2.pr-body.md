Title: screens: ADOPT-13 (R1.92) concept: settings hub at /platform/settings; Q1-Q4 for the tech lead (records only)

Records only: the ADOPT-13 concept (`product/screens/adopt-13-settings-hub/concept.md`), its fresh challenge (`challenge.md`) and this body. No app code, no tools, no migration. US$0, live AI off.

## What
ADOPT-13 (CR-878, R1.92 firm profile and settings, PF-5s S5) adds a new screen part, so P-223 (4) applies: concept, independent challenger, then the tech lead's approval before any build. This PR records the first two steps.
* **Concept:** one Settings page at `/platform/settings` with a side menu in the row's six groups (Firm, People, Messages, Data, Billing, Help; 18 sections). Every section keeps its own address. The 16 firm-settings entries leave the left menu for one "Settings" entry. Key rules stay `visibleSections`. No API, no schema.
* **Challenge:** Build after these changes. No blockers, 5 Major, 6 Minor. All are accepted in concept §8: about 27 existing checks need re-pointing (size M, not S), the menu column only from 1280 px, one name ("Settings"), correct `aria-current`, pure functions for the Node check.

## Question for the tech lead
Approve the concept with §8, and answer:
1. **Q1 (blocks the build):** re-point about 27 existing checks and journeys in the same PR (recommended), or open a selector-only PR first?
2. **Q2:** `frame.tsx` draws the hub menu on hub addresses, so the 18 pages stay untouched. This adds `frame.tsx` to the touch list.
3. **Q3 (changed after the challenge):** the side group is renamed "Settings", and Web form stays in it. Should ADOPT-05's label table change to match?
4. **Q4:** Notifications and Help & support show both in the hub and under My account.

## Done when
* The row's Done when, word for word, is for the build PR that follows approval: "a browser check (new, `tests/check_adopt13_settings_hub_browser.ts`): the Owner sees every group; a Case officer sees only the sections their keys allow (same set as `visibleSections` today); each section's old address opens that section with the hub's menu and its item marked current; the browser Back button returns to the previous section; plus the common ADOPT conditions; stop after 3 tries". This records PR proves 0 of those 4 lines: PASS 0, FAIL 0, not run (concept stage).
* For this PR: `tools/check-docs.sh` and the names check pass. Stop after 3 tries.

Duplicate check: searched BACKLOG.md, `history/BACKLOG-done-*.md`, `qa/BUGS.md`, open PRs (GitHub search "ADOPT-13", "settings hub": none open), branches (none naming adopt-13), main's code at c3c1ea62 (no `/platform/settings` route); none.
Docs read: none (no new library API).

## Hand-over
In flight: this branch (`claude/gallant-thompson-s1nli2`), screens lane. Next step: the tech lead's answers, then the build on this row.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox24La8gLR5T5WkozE
