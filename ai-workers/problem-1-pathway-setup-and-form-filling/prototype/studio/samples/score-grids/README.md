# Score grid files (AS-1g, R1.106)

A score grid (Express Entry's FSW selection factors, CRS, a provincial stream) enters the library as **one JSON file**,
imported through the configurator's guarded change: the author proposes it, a second person approves it on To review,
and each combination it names carries it in its next release (`snapshot.score_grids`). There is no authoring screen
(AG-03: pack authoring UI is Phase 2). Values for experts to set come from official pages only (AGENTS rule 4): each row
carries its `source_ref`, or the label `"Sample"`. A file whose rows are neither is refused whole; nothing is written.

```
POST /api/library/score-grids   { "grid": <the file>, "reason": "why, 3 to 300 characters" }   (author duty)
POST /api/library/changes/<id>/approve                                                        (a second person)
GET  /api/library/score-grids                                                                 (the grids now in the library)
```

## The file

| Field | Meaning |
|---|---|
| `key` | the grid's key, lower case with dots (`express_entry.crs`); a new file with the same key replaces the grid at approval |
| `label` | its name in words |
| `selection_model` | `FIXED_PASS_MARK` (a pass mark; FSW) or `DRAW_RANKING` (a ranking total only, no band; CRS, P-236) |
| `pass_mark` | a whole number for `FIXED_PASS_MARK`, `null` for `DRAW_RANKING`; never above `maximum` |
| `maximum` | the grid's highest total |
| `combinations` | the combination keys whose release carries the grid |
| `source_ref` | `{ "url", "section", "quote", "date": "YYYY-MM-DD" }`, or `"Sample"` |
| `factors[]` | `{ key, role: PRINCIPAL or SPOUSE, facts: [fact keys read], maximum, source_ref, bands[] }` |
| `factors[].bands[]` | `{ when: <condition>, points, source_ref }`; `points` never above the factor's `maximum` |
| `factors[].combine` | AS-1x, optional: `ONE_OF` (the default, left out) gives the one band the facts match; `SUM` adds every band met (each an item), capped at the factor's `maximum` |
| `factors[].cap_group` | AS-1x, optional: the key of a cap group in `cap_groups` the factor shares |
| `cap_groups[]` | AS-1x, optional: `{ key, maximum, with_spouse_maximum?, source_ref }`: the group's lines (principal's and spouse's) together give at most `maximum`, or `with_spouse_maximum` when "with spouse" is true; the excess comes off the group's last lines |
| `factors[].label` | R1.106 QA-899, optional: the factor's name in words, shown on its score line (1-200 characters). A label, not an immigration value: Sample wording ends "(Sample wording)" (Lead 43's ruling on #5479) |
| `fact_words` | R1.106 QA-901, optional: `{ "<fact key>": "what the fact asks for, in words" }` for facts the grid reads (a `grid.lowest_clb.<prefix>` input's four abilities, `grid.with_spouse`'s three facts); a missing answer is named by them when the release's library field gives no meaning. Sample wording ends "(Sample wording)" |
| `fact_types` | QA-906, optional: `{ "<fact key>": { "value_type": "number" \| "yes_no" \| "single_choice", "whole"?: true, "min"?, "max"?, "allowed_values"?: ["<code>", …], "source_ref" } }` for facts the grid reads: the kind of answer each takes. The Assess sheet asks in that form (a whole number in range, Yes/No, a list), the server refuses any other answer before it is stored, and the scoring reads an answer of another kind as missing, never as an earned 0. The import refuses a type that would refuse a value the grid's bands or "with spouse" read. AS-1c's ranges and lists are Sample (sanity limits and the grid's own codes); the language abilities have none (a CLB level or a raw test result) |
| `language_conversion[]` | `{ test (e.g. IELTS_GENERAL), skill: READING, WRITING, LISTENING or SPEAKING, score_min, score_max, clb (1-12), source_ref }` (AG-3-18) |

**A band's condition** uses the configurator's condition language (`contracts/rules.ts`) on the factor's own facts:
`{ "op": "eq", "field", "value" }`, `{ "op": "in", "field", "value": [...] }`, a comparison (`gt`, `gte`, `lt`, `lte`)
with a number, or `{ "op": "and", "args": [...] }` of those (a range: `gte` 18 and `lt` 36). Two bands of one factor that
one answer could both match are refused (one answer, two point values), and so are two language rows of one test and
skill whose score ranges meet.

**Grid inputs (AS-1x).** A factor may list, and its bands read, two facts the engine works out (never asked):
`grid.with_spouse` (yes or no, from the principal's marital status and the spouse's accompanying and status, AG-3-4) and
`grid.lowest_clb.<prefix>` (the lowest CLB of `<prefix>.reading`, `.writing`, `.listening` and `.speaking`, each a raw
result converted through `language_conversion` or a CLB number: "CLB 9 or more on all four abilities" is `gte 9`). While
one cannot be worked out, the line waits for the facts it needs. Any other `grid.` key is refused. A `SUM` factor's items
may overlap (one answer can meet two items); a `ONE_OF` factor's bands never.

## Example

`tests/check_as1g_score_grids.ts` (`grid()`) holds a whole file with Sample values, not IRCC's: two factors (one cited
with a test source), touching age ranges, a CLB list and two language rows.
