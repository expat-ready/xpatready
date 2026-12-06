Records only: a screen concept, its board and its fresh challenge. No app code, no schema, no shared contract.

## What and why
PF-120 part 3 (R1.120, ExpatReady's own templates): the concept for our console's Templates page and "Send me a test", before any build (screen-concept skill; no board in a cloud lane, so the tech lead approves after an independent challenger, P-223 (4)). Scope as P-916 narrowed R1.120: catalogue, drafts, publish with its refusals in words, versions with Roll back, "Send me a test" to the sender only. The 7-day notice (part 2) is later.

Files (under `ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PF-120/`):
* `concept.md`: job and journey, ten layers, BR-1 to BR-7, layout (list → workspace), copy, contract (the existing #5276 bodies and the new `POST /api/system/templates/:key/test-send`), tests (a pass and a fail per rule), questions, §8 answers to every challenge point, §9 the build PR's Done when.
* `design/board.html`: three frames (list; workspace with a refusal, preview and versions; after publish and a test), all Sample.
* `challenge.md`: fresh Opus challenger, did not draft the concept. Verdict: Build after these changes. No Blocker; M1 to M8 and m1 to m9, each answered in `concept.md` §8 (M1 to M8 accepted; m1 Not built, an accepted loss as on the banner page).

## Plan
1. Concept and board (done, c327475a4d). 2. Fresh challenge (done). 3. Answer every point in the concept (done). 4. The tech lead's go, then `/next screens PF-120 part 3` builds it after #5276 and #5281 merge.

## Done when (this PR); stop after 3 tries on one check
`concept.md` and `challenge.md` are on the branch, every challenge point answered (`concept.md` §8), and the build PR's Done when written (`concept.md` §9). Then the tech lead's go.

## The build PR's Done when (from concept §9)
`tests/check_pf120_templates_browser.ts` passes on a fresh isolated copy, a pass and a fail for each of BR-1 to BR-7; the journey walked keyboard only; axe-core clean at 1024 and 1440; `check_pf120_templates.ts` and `check_console_routes_browser.ts` green; reviewer and breaker approve the head. Live AI off, US$0.

## Checks
`pr-body-check.py`: exit 0 (records only). No suites: there is no app code.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (only #5276, PF-120 part 1, the API this builds on), main's code (no test-send route, no `check_pf120_templates_browser.ts`; `templates-page.tsx` is a placeholder) and qa/BUGS.md; none

Docs read: none (no new library API)

On the demo: nothing changes (records only).
Cost: US$0. Live AI off.

## Questions for the tech lead (recommendation first)
1. WhatsApp "Send me a test": an email to the sender marked "WhatsApp wording" (recommended), or the email channel only.
2. Drop `frame.tsx` from the build's touch list: the menu entry already exists in `placeholders/sections.tsx`, and #5281 does not touch `frame.tsx` (recommended).
3. Demo seed: three Sample catalogue entries and a Sample Content publisher (recommended).
4. A read-only Sample preview under the editor (EXPERIENCE §2.4; recommended), or record the exception.
5. M7 adds an optional `draft` token to part 1's Save draft (inside `platform-templates/`, in the build PR): agree (recommended).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ5qyVQdxGB4pKAJT9
