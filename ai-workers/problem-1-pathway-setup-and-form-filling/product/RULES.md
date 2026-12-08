# Rule register (as of **P-979**, 9 Dec ~05:4x IST; earlier: `history/RULES-2026-12-09-0525-lead79.md`)

One line per rule: `ID | rule | enforced by | as of` (P-611, P-615); what each field and ID form means, word for word: `rules/register-legend.md`.

**Account facts:** `rules/tokens-money-account.md` (Enterprise Cloud; CI machines are not the constraint, A389).

**Retired and moved rows** (B193 part 5; P-312, P-611c, P-641 since): `rules/merged-and-retired-2026-11-16.md`; struck parts of live rows: `rules/struck-2026-11-30.md`. More: `rules/register-legend.md`.

## Goal and order (detail: `rules/goal-and-order.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| IDX-41 | 50 rows moved word for word (D4, 7 Dec: register toward one page; nothing cut, P-188) to `rules/goal-and-order.md` › Register rows moved from RULES.md: (G-847, IDX-32, P-881, P-882, P-883, P-884, P-885, P-886, G-873, IDX-31, IDX-30, G-849, IDX-27, P-728, IDX-18, P-418, P-462, P-468, P-464, P-470, P-473, P-558, P-488, P-500, P-501, P-502, P-503, P-505, P-521, P-530, P-532, P-542, P-551, P-553, P-565, P-576, P-582, P-587, P-593, P-604, P-605, P-606, P-607, P-611b, P-609, P-820, P-821, IDX-28, P-615, P-694). | prose | 7 Dec |
| G-848 | Word for word in `rules/goal-and-order.md` › G-848 line (moved 29 Nov, size wall). | prose (the queue gate went with the custom gate, #4684, 3 Dec; tag history/lab-2026-12) | P-848, 27 Nov; E3 7 Dec |
| IDX-1 | Milestone plans stand as recorded (M3 done 29/29 10 Nov; the Bake; the Chrome extension, 40 sessions); the decision list is word for word in `rules/goal-and-order.md` › Index lists. | prose | 12 Nov |
| IDX-2 | One-time or standing process directions (with P-508, P-512, P-514, P-547, P-566, P-580, P-583, P-589, P-592); the list and rows word for word in `rules/goal-and-order.md` › Index lists. | prose | 16 Nov |
| IDX-5 | Product and Release 1 scope rulings stand as recorded (+P-698, P-700 to P-702, P-704); list in `rules/goal-and-order.md`. | prose | 15 Nov |
| IDX-4 | Product rulings stand in their DECISIONS rows (read one when its capability is touched); the decision list is word for word in `rules/goal-and-order.md` › Index lists. | prose | 14 Nov |
| F-12Nov | Every change is judged on value against cost; no over-engineering; never compromise compliance, money or quality (founder, 12 Nov). | prose | 12 Nov |
| P-504 | The repository is public: no specifics of the team's app in git; a classifier refusal is never routed around. | prose | 12 Nov |
| IDX-13 | (P-595 every R1 row has a Source:; P-596 board numbers carry source, sha, time) stand: word for word in `rules/goal-and-order.md`. | script: cockpit-data.py | 19 Nov |
| IDX-12 | (~~P-597~~ retired 29 Nov by P-788; P-599, P-613, P-614) stand: word for word in `rules/goal-and-order.md`. | prose | 19 Nov |
| P-600 | Schema rows run in parallel, each with its own file and migration folder, additive, a later stamp; the Lead reads the migration before the label (P-601). | prose | 14 Nov |
| P-610 | Word for word in `rules/tech-lead.md` › P-610 line (moved 27 Nov). | prose (the pr-size check went with the custom gate, #4684, 3 Dec: the 800-line limit is not checked now) | 27 Nov; E3 7 Dec |
| P-611a | Each Lead rule has a script, hook or CI enforcer where one can be written; this register names it. | script: check-docs.sh (register field; its test check-rule-register went with the switch, #4684, 3 Dec) | 15 Nov; E3 7 Dec |
| IDX-11 | (P-608: model and effort at every start) stands: word for word in `rules/goal-and-order.md`; P-725 overrides it for the new account's Lead. | hook: lane-preflight.sh | 19 Nov |
| P-557 | Always committed, always resumable: push every step; STATE says what is true, in flight and next (AGENTS rule 10). | prose | 13 Nov |

## When a capability counts as Works (detail: `rules/works.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| IDX-42 | 8 rows moved word for word (D4, 7 Dec: register toward one page; nothing cut, P-188) to `rules/works.md` › Register rows moved from RULES.md: (P-339, P-348c, P-317, P-442, P-305, P-405, P-439, P-312a). | prose | 7 Dec |

## Builders and qa (detail: `rules/builders-and-qa.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| IDX-43 | 12 rows moved word for word (D4, 7 Dec: register toward one page; nothing cut, P-188) to `rules/builders-and-qa.md` › Register rows moved from RULES.md: (P-526, P-526b, P-526c, P-270, P-303, P-277, P-352, P-348d, P-335, P-251, P-293b, P-434b). | prose | 7 Dec |
| P-278 | One row per session and per PR, fresh branch from origin/main, one session per branch (P-436 (2)). | script: lane.sh (part: binding) | P-612 |
| P-337 | A lane ends when its branch is pushed with its PR body and a fresh reviewer's Approve names its head (ready-opener then makes a builder draft ready; until the switch, #4684, 3 Dec: when labelled); a warm lane may take one more row it knows (P-341). | prose | P-612; E3 7 Dec |
| P-438b | One builder at a time on prisma/schema.prisma and api/src/case-prepare.ts; the Lead names the holder in STATE. | prose | P-612 |
| P-385 | A fresh reviewer's `Reviewer: Approve <exact head sha>` (owner, member or collaborator) comes first: ready-opener turns a builder draft ready only on it; then Mergify queues on green `ci`, `pr-rules`, `pr-suites` and `Claude Approvals` (`.mergify.yml`, which checks no Approve: on a records- or qa-only PR, opened ready, the Approve is a lane rule). No label since the switch (#4684, 3 Dec). The label-era row: `rules/builders-and-qa.md`. | script: ready-opener.sh (the Approve, drafts only); CI: .mergify.yml (the four checks; the label guard went with the switch) | P-612; E3 7 Dec |
| LR-138 | An app-code PR names under "Done when" one `Mutation: <rule removed> -> <test> fails … (full: `rules/goal-and-order.md`) | prose (the mutation check went with the custom gate, #4684, 3 Dec) | 29 Nov; E3 7 Dec |
| P-319 | No combination key, form number or program-specific branch in engine code (P-425). | prose (slice guards retired 8 Nov) | P-612 |
| QA-221 | Each form's own official words decide who fills it and what it asks (ruling, 4 Nov). | prose | 4 Nov |
| P-314 | Builders never edit STATE.md, RULES.md, DECISIONS.md, BACKLOG.md; qa alone edits qa/CAPABILITIES.md and qa/BUGS.md. | hook: stop-check.sh (Stop) | P-612 |
| P-175 | Live AI off and US$0 in every lane; never press a priced button. | script: p2/ledger.ts, launcher live off by default (part) | P-612 |

## The tech lead (detail: `rules/tech-lead.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| IDX-44 | 43 rows moved word for word (D4, 7 Dec: register toward one page; nothing cut, P-188) to `rules/tech-lead.md` › Register rows moved from RULES.md: (IDX-37, P-478, P-486, P-486b, P-384, P-402, P-423, P-294, P-390, P-254, P-339b, P-338, P-348e, P-286, P-388, P-363, P-387, P-302, P-336, P-371, P-618, IDX-29, P-622, P-623, P-628, P-632, P-636, P-639, P-644, P-646, P-647, P-663, P-678, P-683, P-691, IDX-9, P-733, IDX-14, IDX-19, IDX-20, IDX-25, IDX-26, P-738). | prose | 7 Dec |
| IDX-46 | 7 Dec rows P-938 (production deploy order back to the founder), P-939 and P-940 (Lead 49/50 rulings: client-branding licence number final, FO-11u concept, STOP no-restart) and P-941 (push guard S3 allows FO-11's two lines, exact literal at exact path) stand as recorded in DECISIONS.md. | script: push-guard.sh S3_MASK (P-941); else prose | 7 Dec |
| IDX-47 | 8 Dec rows P-942 (IR-12 hold lifted by the founder), P-943 (session titles: ▶ CURRENT / ⏸ STANDBY / ✓ ENDED / ▶ FOUNDER CHAT, renamed at every hand-over), P-944 (third track PL-1..PL-14 from the production-look research; Release 1 rows keep first claim on review and qa) and P-945 (round-2 UX audit mapped; PL-15..PL-19) stand as recorded in DECISIONS.md. ENF-943 (title check) is owed in the pipeline lane L-PIPE8 (P6). | prose | 8 Dec |
| IDX-48 | 8 Dec rows P-946 (founder: all four quality gates as L-PIPE8 P7-P10, blocking), P-947 (fourth track DD-1..DD-7, due-diligence rows, standard tools only), P-948 (Lead 57 rulings: a pipeline lane is never bound to a builder area; R1.5 staging proof by a lane with a virtual WebAuthn authenticator; R1.1 gate #5684) and P-949 (#5859 at its Approve: P1/P4 block at once; its BACKLOG row adopted by the Lead; pipeline briefs ask for rows in the PR body) stand as recorded in DECISIONS.md. | prose | 8 Dec |
| IDX-49 | 8 Dec rows P-950 (Lead 58/59 rulings (a)-(g); staging deploys itself on each merge to main, L-PIPE10, the founder merges after the R1.1/R1.5 staging proofs; nightly 7 Dec diagnosis), P-951 (founder "Yes, staging only": staging is his one test/demo place after L-PIPE10; :4400 offline backup; L-PIPE11), P-952 (founder "Same basket": P-814's program level = P-493's Program basket TR/PR/Citizenship; same basket may share a case, others get a linked case; spouse OWP linked RELATED, never blocked; RQ questions 2-7 per the shape note; RQ-02, RQ-04 Ready), P-953 (founder delegated: round-2 UX audit report + score history in as records; FORMS-80 by share of cases, online-only types get the answer sheet) and P-954 (founder: AG-17 employer/LMIA and CP-9 corporate portal in R1 as the charter says; X-20 AG-17 extras and X-13 corporate access unparked; shaped in batches) stand as recorded in DECISIONS.md. | prose | 8 Dec |
| IDX-50 | 8 Dec rows P-955 (founder: AG-7-109 in-browser editing of filled IRCC forms in R1, on the team's XFA engine, spike AG7109-0 first; 28 Feb risk amber), P-956 (founder: RQ-01 several applications per case before launch, same basket per P-952) and P-957 (founder: P-938 production inputs in one sitting from the Lead's checklist; he types every secret himself) and P-958 (founder: 28 Feb 2027 fixed; a forecast slip brings him a cut list at least 3 weeks ahead; nothing cut without his say) stand as recorded in DECISIONS.md. | prose | 8 Dec |
| IDX-51 | 8 Dec rows P-959 (Lead 62 recording founder rulings via desk 7 from lead61-handover.md), P-960 (the 10 requirements-triage conflicts decided on the founder's behalf under P-797), P-961 (founder option A: an added cause for `tools/lead-pr.sh reopen`) and P-962 (founder: the "after-read: money" labels stay; C13 known-red until a separate reader identity, row PIPE-READER-ID) stand as recorded in DECISIONS.md. | prose | 8 Dec |
| IDX-52 | 8 Dec rows P-963 (AG-17/CP-9 rulings taken as recommended: Release 1 employer portal read-only; the quick LMIA check keeps only staff-typed values, cleared after the first pre-fill), P-964 (founder: his "Reviewer: Approve" line no longer needed; the claude[bot] approving review plus a fresh reviewer's staged `Reviewer: Approve <full head sha>` line count; Lead reads, Claude Code Review on risky paths and his merge of pipeline, policy and agent-settings files stay), P-965 (standing approvals: Lead reopens held PRs with `tools/lead-pr.sh reopen`; auto standby Lead; desk fixes stale pre-typed lines; each with a check and a backup, no over-engineering) and P-966 (strategy desk on Opus 5.5 medium like every session, P-930 retired) stand as recorded in DECISIONS.md. | prose | 8 Dec |
| IDX-53 | 9 Dec rows P-967 (founder: Release 1 = everything except the AI-workers layer; R1-RESORT re-sorts the 8 Dec triage and the cut list), P-968 (founder: finish first, no new row starts until R1.1, R1.3, R1.5, R1.52 are Works), P-969 (R1-RESORT adds Kind and AI-overlap columns, no duplicate builds against the AI layer) P-970 (no holiday slowdown: plan at full pace 21 Dec - 1 Jan) and P-971 (requirements are guiding principles, departures carry a reason; build order core-first by golden journey; founder's all approvals for resources, never for refused steps) stand as recorded in DECISIONS.md. | prose | 9 Dec |
| IDX-54 | 9 Dec rows P-972 (founder: R1-RESORT stay-out groups 1-7 out; PDF Studio AG-19 out; §6 build order by phase is the plan of record), P-973 (founder: 24/7 fixes PIPE-247a..e as founder-merged pipeline PRs ahead of the queue) and P-974 (QA-AUTO: test runner with coverage, staging walks, auto qa on trigger merges) stand as recorded in DECISIONS.md. | prose | 9 Dec |
| IDX-55 | 9 Dec rows P-975 (founder: no founder dependencies; refused steps become GitHub mechanics he merges once, P-892 stands until then; no founder paste rules; proposed: pipeline PRs merge on green plus Claude Code Review, he merges only approvals.yml, secrets, branch protection, `.claude/`, `.githooks/`; desk tops up two standby Leads and one standby desk at each typed turn), P-976 (founder view page, row FOUNDER-VIEW), P-977 (staging domain: GoDaddy registrar, Cloudflare DNS; row STAGING-DOMAIN) and P-978 (Lead: the desk runs AWS steps in the founder's console; secrets moved inside AWS, never shown) and P-979 (correction: staging already runs on staging.lab.expatready.com; §6's new-domain path withdrawn; R1.5 c3 at <firm>.staging.lab.expatready.com after cdk diff/deploy with that domain and an image deploy) stand as recorded in DECISIONS.md. | prose | 9 Dec |
| P-591 | One cockpit from script data, refreshed each check; full row `rules/tech-lead.md`. | script: cockpit-data.py (the cockpit-tests workflow went with the switch, #4684, 3 Dec) | 14 Nov; E3 7 Dec |
| P-823 | Money and migration paths (`tools/lead-read-paths.txt`, lines before "# --- read-after public") need "Lead read the diff: <head>" before ready-opener makes the draft ready; public-route PRs are read after. Until the switch (#4684, 3 Dec): additive migration, money, public-route PRs auto-labelled after Approve + green ci; Lead read after. | script: ready-opener.sh, lead-read-paths.txt (the queue gate, owed OS-3, went with the switch) | 25 Nov; E3 7 Dec |
| P-170 | Immigration values only from official sources with page, quote and date (AGENTS rule 4). | prose | P-612 |
| F-6Nov | Checks every 30 min, prompt exactly `run lead-watch; read STATE Start here`. Full row: `rules/tech-lead.md`. | hook: lead-check-guard.sh | 6 Nov |
| F-7Nov | Never run guard or test suites in the main copy: use a scratch clone. | prose | 7 Nov |
| P-440 | This page is refreshed at every hand-over and lags DECISIONS by at most 3 rows. | script: check-docs.sh (RULES LAG; its test check-rules-lag went with the switch, #4684, 3 Dec) | 9 Nov; E3 7 Dec |
| P-637 | No founder click to merge: Mergify merges on green checks (since the switch, #4684, 3 Dec); the label-era row word for word in `rules/tech-lead.md` › P-637 line. | CI: .mergify.yml (the queue gate's label step went with the switch) | 16 Nov; E3 7 Dec |
| SB-1 | Word for word in `rules/tech-lead.md` › SB-1 line (founder order 7 Dec, P-214). | hook: lead-sync-gate.sh | 7 Dec |
| IDX-40 | P-651, IDX-10 (P-539, P-617), IDX-8, P-686, P-699, IDX-21 stand: word for word in `rules/tech-lead.md` › IDX-40. | prose | 5 Dec |
| IDX-7 | Dated rulings (P-616, P-619, P-620, P-621 and the rest) stand as recorded; the list word for word in `rules/goal-and-order.md`. | prose | 15 Nov |
| P-685 | Old drafts with a matching Approve are made ready by the Lead, never the founder (its pr-ready script went with the switch, #4684, 3 Dec). | prose | 17 Nov; E3 7 Dec |
| P-731 | Word for word in `rules/tech-lead.md` › P-731 line (moved 29 Nov, size wall). | prose (the owed label guard went with the labels, #4684, 3 Dec; full row `rules/tech-lead.md` › P-731 line) | 19 Nov; E3 7 Dec |
| P-822 | `pr-suites` green before a merge (a Mergify condition since the switch, #4684, 3 Dec; was: before the label; partly reverses P-651 (2)). | CI: .mergify.yml (check-success = pr-suites; was: queue gate, owed, OS-3) | 25 Nov; E3 7 Dec |
| P-734 | Daily number Proven; focus-list brief guard: `rules/tech-lead.md` › P-734. | hook: lane-preflight.sh (focus-check.py; only its test check-focus-list went with the switch, #4684, 3 Dec) | 19 Nov; E3 7 Dec |
| IDX-17 | Word for word in `rules/tech-lead.md` › IDX-17 (moved 2 Dec, size wall). | script: records-only.sh (the queue gate's FULL_FROM went with the switch, #4684, 3 Dec) | 2 Dec; E3 7 Dec |

## Tokens, money, account (detail: `rules/tokens-money-account.md`)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| IDX-45 | 13 rows moved word for word (D4, 7 Dec: register toward one page; nothing cut, P-188) to `rules/tokens-money-account.md` › Register rows moved from RULES.md: (P-446, P-446f, P-440b, P-440c, P-440d, P-445b, P-175b, P-295, P-295b, P-377, P-461, P-845, P-458). | prose | 7 Dec |

## The compass (P-312)
Word for word in `rules/tech-lead.md` (judged daily from tools, never from prose).

## Prose-only rows: G-4 candidates (P-611)
The list, word for word: `rules/prose-only-g4-candidates.md`. Each prose row's outcome (check, merge, retire) and the check queue by breaks: `design/rule-triage-2026-11-16.md` (16 Nov).
