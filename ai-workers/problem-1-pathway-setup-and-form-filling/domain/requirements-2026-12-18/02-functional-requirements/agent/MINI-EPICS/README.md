# Mini-epics for AG-02 and AG-07

Built from AG-02 **v2.8**, AG-07 **v3.14**, SA-06 **v3.18** and glossary **v1.23** (the build review of 27–28 Oct, BUILD-1 to BUILD-27; the questionnaire review of 7 Nov, QD-1 to QD-21; the AG-03 review and the 10–14 Nov rulings applied 16 Nov; the client screens are in CP-01 v0.14). Regenerated 16 Nov 2026. Each file starts with **Works at the end** (what must work, backend and frontend) and holds the chapter overview and Screens, the cards, the rules, data model and permissions they use, what is built today, and the open questions that touch its cards.

## What a mini-epic is

Each epic is too big for Claude Code to read at once (about 8,000 lines), so it guessed. A **mini-epic** is one working piece of an epic. It is copied word for word from the epic, with the product owner's decisions at the top and a **"Works at the end"** line saying what must work, backend and frontend. One developer builds one mini-epic. **Build from the mini-epic file only. Never open the whole epic.**

## Where things are

```
MINI-EPICS/
├── README.md        this guide
├── INDEX.md         every mini-epic: file, round, version, status (generated, always current)
├── AG-02-prospect-lead-sales-crm/   AG02-ME1_people-leads-by-hand-client-file.md, …
├── AG-07-case-core-and-delivery/    AG07-ME1_clients.md, …
├── _archive/        older versions, per epic, e.g. AG07-ME1_clients_v1.md
├── _skill/          the start-mini-epic skill for your repo
└── _tools/          the product owner's side only
```

- A file name is the mini-epic ID plus a short description. **It never changes**, so links in Jira and chat keep working.
- The **version** and **what changed** are at the top of each file. **INDEX.md** shows the current version of every mini-epic.
- Mini-epics with the **same round** run at the same time, one per developer.

## The mini-epics (round by round)

| Round | AG-02 developer | AG-07 developer |
|---|---|---|
| 1 | AG02-ME1: people, leads by hand, the shared client file | AG07-ME1: clients (add, list, client screen, Unassigned clients) |
| 2 | AG02-ME2: leads from forms, API, Zapier, referrals, bookings and CSV; lead states; owners and Unassigned leads; duplicate chips, Combine leads, Add to prospect | AG07-ME2: open a case, filings, the case team, firm-service cases |
| 3 | AG02-ME3: Engage, the pipelines, company match, Merge | AG07-ME3: stages, the checklist, the case timeline, **and** AG07-ME7: the Questionnaire tab (To review, Confirm & use, Still needed, Review & sign, related contacts and copy on emails) |
| 4 | AG02-ME4: working a prospect, Combine prospects, asked again. **Needs AG-10 for the composer.** | AG07-ME4: government forms (live values, Prepare for filing, Adobe Validate check, answer sheets, the form viewer; BUILD-63). |
| 5 | AG02-ME5: follow-up, Message many, sales numbers. **Needs AG-10 and AG-11.** | AG07-ME5: readiness, review, submission, government steps |
| 6 | AG02-ME6: a prospect becomes a client, and AG02-ME7: leads from messages. **ME7 needs AG-10.** | AG07-ME6: decision, close, reopen, fees, linked cases, import, offices |

Round 1: AG02-ME1 merges the shared client file (`ClientFile`, client number, match rules, `client.created`) to `dev` early, and AG07-ME1 builds on it. Each file's **Notes** say what to do first.

## For developers

1. Copy `_skill/start-mini-epic/` into your repo's `.claude/skills/` (backend and frontend).
2. Run `/start-mini-epic <path to your mini-epic file>`.
3. It plans from the mini-epic, checks the plan against it with `check_plan.py` (nothing missed, nothing invented), then builds.
4. Anything marked **Open**, or not answered by the mini-epic, is never decided by the developer or Claude. Open questions in the file name their owner (often the backend lead); product rules go to the product owner. Never let Claude pick a default.
5. Each file has a **Version** block. A new version lists exactly which cards changed; change only those.

## For QA

Write test scenarios for a mini-epic from the same file while the developer builds. Each card's **11. Tests** and **12. Edge cases** give most of them. Add: the "Works at the end" journey, every role against every action (including refusals), and unusual data. Test against the version the developer built.

## Rules that do not change

- A mini-epic file is never edited by hand. Spec changes go through the product owner and come back as a new version.
- Every card is finished in exactly one mini-epic (checked by `_tools/coverage.py`).
- Old versions are kept in `_archive/<epic folder>/`.

## For the product owner: updating mini-epics

After a spec change or a new decision, ask Claude in this workspace to "update the mini-epics". It runs:

```
python3 -I FINAL-Agent-FR/MINI-EPICS/_tools/make_miniepics.py
```

Only mini-epics whose content changed get a new version, with a "What changed" list. It stops with an error if a card is missing or in two mini-epics, a cited rule is missing, or a file is too big.

- New decision for the build: `_tools/decisions.json`.
- Moving cards between mini-epics, or a new epic version: `_tools/miniepics.json`.
- Another epic (AG-04, AG-05, …): add its mini-epics (with an ID, a short name and the cards) to `_tools/miniepics.json`; its folder is created automatically. The epic must be in the card format (chapters, 14-field cards, Part C); AG-04 and AG-05 are, while AG-01, AG-09, AG-16 and AG-17 are not yet.
