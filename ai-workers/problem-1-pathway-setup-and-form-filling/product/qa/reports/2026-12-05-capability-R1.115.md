# qa capability R1.115 — 5 Dec 2026 (platform settings registry, security settings)

**Update 08:1x UTC: Works.** The `walks` run [47496651308](https://github.com/expat-ready/xpatready/actions/runs/47496651308) (job 145603109772) walked j_115 25/25 on GitHub's runners on 7f7be69b0, the head of #5135, whose app tree is main 1921de594's. qa moved R1.115 to Works (P-339), as Lead 26 agreed on the question below.

**Run.** Cloud qa, Opus 5.5 medium (P-788), started by the desk for Lead 26. Main **1921de594** (#5031 PF-115 part 2 merged 05:50Z as 8d88953a6; #4744 part 1 merged 3 Dec). Live AI off, no priced button clicked, US$0 (P-175). Each run used its own fresh isolated copy (`isolated.sh`, never :4400), started and stopped in the same command. Per-run lines: `2026-12-05-capability-R1.115/`.

**Verdict: every clause is met on main 1921de594, so R1.115 is ready for Works. The row stays Partial (it was Partial, with a part missing) until the GitHub run that the P-339 rule asks for is green.** Both parts have merged, so the row can be scored now (P-606). All three clauses are `confirmed`. The P-339 run is the `walks` j_115 run on this records PR: its app tree is main's, and only `tests/journeys/j_115.ts` and records are added. Once that run is green, the Lead's comment (staged in `qa/reviews/claude-charming-turing-7d6w51.pr-comments.md`) moves the row to Works with the run id, or qa does it in a follow-up. **No bugs found. 0 Blocker · 0 Critical · 0 Major · 0 Minor.**

## Parts and sources
* Part 1 #4744 (registry, zod schema checked on write, versions, step-up, Owner-only, audited) and part 2 #5031 (`/system/security`: approved domains add/remove/save, versions newest first, Revert to this version, read-only for every other staff role). Both are merged.
* Sources: SA-12-17 (registry: typed, versioned, global only, a fixed form), SA-12-19 (read through `PlatformSettingService.get`), SA-12-27 (only the Platform Owner changes a setting, others at most view, refusals audited), SA-12-28 (the company's own domains; go-live 60/720 ENFORCED), SA-7-10 (step-up within 5 minutes). Decision P-842 puts R1.115 in Release 1. Our decision and the requirement do not differ on any point tested.

## What was run
| Pack | Where | Result |
|---|---|---|
| `check_pf115_registry.ts` (part 1, API + database) | local, main 1921de594 | 26/26 |
| `check_pf115_registry_browser.ts` (part 2, builder's browser check) | local, main 1921de594, twice | 32/32, 32/32 |
| same | GitHub pr-suites [47472001253](https://github.com/expat-ready/xpatready/actions/runs/47472001253) on #5031's head 9523418e1 | 32/32 (not main's head) |
| **`tests/journeys/j_115.ts`** (new, qa's gate A walk by screens) | local through `walk.mjs` (as `walks.yml` runs it), main 1921de594, twice | **25/25, 25/25** |

## What works (j_115, as a person)
* **W1 (clause 1):** the Owner signs in on the console's own sign-in card and finds Security settings in the menu (no typed URL). Both sections show: Approved email domains and Auto-logout.
* **W2 (clause 2):** a change saved with a reason becomes version 2. Underneath, version 2 holds exactly the list on screen, and there is exactly one ALLOWED line in `plat_system_audit` with `before`, `after` and the reason typed.
* **W3, wrong input, each refused under the field in words, nothing added:** `ExpatReady.CA`, `münchen.de`, `expat ready.ca` and a 254-character name all get "Each domain is a lower-case domain name, such as expatready.com." A 253-character name (the limit) is accepted, and so is the punycode `xn--mnchen-3ya.de`. A 2,000-character reason gets "At most 500 characters." and no version is written.
* **W4:** a double click on Save writes one version only.
* **W5 (clauses 1, 2):** Revert to version 1 from the screen writes version 3 with version 1's value, shown as "Reverted to version 1". Versions 1 and 2 are unchanged underneath. The database itself refuses an UPDATE of a version (`plat_setting_version_kept` trigger).
* **W6 (clause 3):** Admin, Auditor, Billing ops, Content publisher and Support each see Security settings in the menu, read-only, with no form and no Revert. Their direct PUT and revert are refused 403: "Your roles do not include the permission this needs (system/platform-config:manage)." All 10 refusals are audited as REFUSED.
* **W7 (clause 3):** a firm Owner's token gets 403 on read and on change: "A firm's staff session cannot be used here: this is for ExpatReady's own staff only." No version is written. A person with no console session who opens `/system/security` gets the console's sign-in card. A firm email is refused there: "No ExpatReady staff member signs in with that work email."
* **W8:** a reload mid-edit drops the unsaved domain and writes nothing. Keyboard only (type, Enter adds, Tab to the reason, Enter saves) works. At 400, 640 (200 % zoom of 1280) and 1024 px there is no sideways scroll, Save and every Revert are reachable, and axe-core finds no violations. No page errors.
* **W9 (next capability's first step):** after the change, the Owner opens Staff (R1.117) from the menu and it loads.
* The builder's browser check also covers: the step-up ("Confirm it's you", with the typed domain kept), a stale version (someone else saved, with "Load their version"), a 5xx with Retry, SAME_VALUE ("Nothing changed"), a stored value that fails its rules (flagged), and reverting the auto-logout key.

## What I could not test
* **Headed walk:** the cloud copy has no display. The walk ran headless at 400, 640, 1024 and 1440 px (screenshots kept local, not committed).
* **Shared demo :4400 read-only (QA-13):** the demo cannot be reached from a cloud copy.
* **Downstream use of the values:** nothing on main reads `staff.approved_email_domains` or `staff.auto_logout` yet. The invite and sign-in domain check is PF-117 (PR open, `claude/screens-pf117-invites`), and auto-logout enforcement is PF-116 part 1 (PR open, `claude/runtime-pf116-timeout`). W9 therefore checks only that the next screen loads. Each of those rows walks the stored value when it merges.
* **Auto-logout form:** the Auto-logout section shows the policy, its versions and Revert, but has no edit form yet (PF-116 part 2, as the page's comment says). R1.115's clause 1 ("change a security setting") is met through the domains.
* **Underneath, not rerun this round:** c8 coverage, `graph.mjs` and a full `run-suites.sh` (capability mode, one row).

## Questions for the Lead
1. **P-339 run id:** this PR's `walks` run walks j_115 (its file is new). When it is green, will you move R1.115 to Works with that run id (staged in the pr-comments file)? Or should I do it in a follow-up records PR?

## Suggestions
* *Later · Capability:* under "Add a domain", a hint for non-English domains ("use the xn-- form") would help: `münchen.de` gets only the generic lower-case words. Every company domain today is ASCII.
* *Needed for the proof · Capability:* PF-116 part 2 and PF-117 part 2 should each extend `j_115` (or their own journeys) to walk a saved registry value taking effect: a removed domain refused at invite or sign-in, and a changed idle time signing staff out.
