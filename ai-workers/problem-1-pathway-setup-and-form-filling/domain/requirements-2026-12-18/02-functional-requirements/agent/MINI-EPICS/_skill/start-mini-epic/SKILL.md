---
name: start-mini-epic
description: Build one AG mini-epic (backend and frontend) from its file in MINI-EPICS/<epic>/<ID>_<name>.md (for example AG07-ME2_open-a-case-team.md). Use when the developer types /start-mini-epic, says "start mini-epic AG07-ME2", or hands over a mini-epic file. Plans from the packet only, never from the whole epic, checks the plan against the packet, then builds.
argument-hint: "<path to MINI-EPICS/<epic>/<ID>_<name>.md>"
disable-model-invocation: true
---

# Build a mini-epic from its packet

Argument: $ARGUMENTS

A mini-epic is one working piece of an epic: what its "Works at the end" says must work, backend and frontend. Its file is the only build source. Files live in `MINI-EPICS/<epic folder>/`, named `<ID>_<short name>.md`; `MINI-EPICS/INDEX.md` lists them all with their version and status. The product owner's side cuts packets word for word from the epics; you never cut or open the epics yourself.

## Step 0 — Get the packet. Do not guess it.

- If no packet path was given, ask for it and wait. Do not search for it.
- Read the packet's **Version** block. Tell the developer in three lines: the mini-epic, its version, and "Works at the end".
- If the Version block lists changes and work on this mini-epic already exists, rebuild only what the listed cards changed.

## Step 1 — Read the whole packet

It is sized to fit (at most about 105k tokens). Read all of it. Note:
- **Cards in this packet**: these are the requirements.
- **Referenced but NOT in this packet**: out of scope. Use what exists, or a port or placeholder. Never build or invent them.
- **Cards finished in earlier mini-epics**: they exist in code. Extend them; never rebuild them.
- **Notes for this mini-epic**, **Decisions for the build** and each card's **Packet note**: binding.

## Step 2 — Branch

From a clean, up-to-date `dev`, one branch per mini-epic with its id in the name (for example `feat/AG07-ME2-open-a-case`), named as the repo's rules say. If the tree is not clean, say so and stop.

## Step 3 — Plan with the existing planner

Backend: `/akplans` with the packet as the spec. Frontend: `/build-from-spec` with the packet path as the spec path (read "§10-style permissions" as the packet's C4 rows, and "§13-style open questions" as the cards' **Open** markers).

These rules win over the planner's defaults:
1. **One requirement per card rule.** Keep the planner's ids (`R1`, `R2`, …). Set each requirement's `source` to the card rule id, for example `AG-7-73.r4` (card AG-7-73, rule 4), and quote the rule as its text. A card with no numbered rules uses the card id as its `source`.
2. **Open, or not answered by the packet → ask its owner.** The packet's open questions name an owner ("Owner: backend lead" → the backend lead); a product rule, or no owner named → the product owner. Mark that requirement `deferred` with `unblock: "<owner> answers <question>"`. Never pick a default.
3. **Decision ids** in card headers are provenance. Do not look them up; the card text is the decided rule.
4. **Names are exact**: fields, keys, events, values and number formats as written in the packet.
5. **PLAN.md records** the packet file name and its Version line.

## Step 4 — Check the plan against the packet (no human review)

Run, from this skill's folder:

```
python3 -I check_plan.py <path to the mini-epic file> <plans/<feature>/tasks.json>
```

- **MISSING** rules: add a requirement for each, or mark it `deferred` / `non_goal` with the reason.
- **NOT IN THE MINI-EPIC**: remove it. If it seems truly needed, ask the product owner.
- Steps of an acceptance story (C7) whose cards are built in a later mini-epic are listed as waiting for that mini-epic, not built here.
- Repeat until it prints `PLAN MATCHES THE MINI-EPIC`. Only then write code.

## Step 5 — Build, gate, hand to QA

Build with the planner's execute loop, close with `/wave-gate`, and merge to `dev`. Then confirm "Works at the end" works in the app, backend and frontend together, and tell QA the mini-epic and version that are ready.

## When a new version of the packet arrives mid-build

Stop at a clean point, read its Version block, re-run Step 4 on the new packet, and change only what the listed cards changed.
