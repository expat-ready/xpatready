# Requirements 2026-12-08 (name-free copy)

Read-only copy of the team's requirement snapshot drive-snapshot-2026-12-08-0719 (captured 8 Dec 2026). Personal names replaced by roles or Client letters (AGENTS rule 5); the original stays on the Mac under sources/. Do not edit: refresh only with tools/sync-requirements.sh.

* Files: 61 (every .md and .json, manifest included; the .pptx is kept as its slide text in `<name>.pptx.md`, the binary is not copied).
* The original snapshot wins over this copy wherever a replacement changed meaning; ask the Lead to check `sources/` on the Mac.

## Name mapping

Team member names → roles: 3958 replacements.
Sample names → Client A–AR: 14436 replacements (same name, same letter, in every file; a full name "first last" becomes the first name's letter; a surname used alone has its own letter).
Personal email addresses → client-<letter>@<same domain>: 170 replacements.
Names inside paths and context-specific lines (folder names, a team member named next to their role): 75 replacements.

| Who | Written as | Replacements |
|---|---|---|
| team member | the Minder developer | 9 |
| team member | the case-core developer | 11 |
| team member | the co-product owner | 102 |
| team member | the founder | 39 |
| team member | the immigration expert | 13 |
| team member | the product owner | 3784 |
| team member | the reviewing developer | 5 |
| sample client, family member or firm staff persona in examples | Client A, Client B, … Client AR | 14436 |
| personal email address in examples | client-a@example.com style (domain kept) | 170 |

Kept as written (not people): sample firm names (Maple, Maple Immigration, Maple Foods, Northern Foods, Northstar, Northwind, Acme), product and vendor names (Google, Microsoft, Stripe, Zoom, Jane, Calendly, Claude and others), law firms in citations (Norton Rose Fulbright, Gowling WLG), Victoria Day, the Mars/Phobos test value.

## Hand fix after the sync (8 Dec, requirements-triage session)

Two spellings the names list missed were replaced by hand in `02-functional-requirements/super-admin/TEMPLATE-MAP-working_2026-10-10.md`: a lower-case first name inside a quote (now "the Minder developer") and a first name inside a folder path (now `AG07-<developer>`). Add both spellings to `tools/requirements-names.txt` on the Mac so the next sync does them itself.
