Title: evidence: SAMPLE-ESTATE — a production-like Sample estate for the demo copy and staging, analysis and build rows (R1.80)

**SAMPLE-ESTATE (founder A629, 12 Dec 17:5x IST; Lead 12's brief): the "proper analysis" before the build.** No migration, no shared contract. Docs only: this PR adds `product/design/sample-estate-2026-12.md` and this body. No product code. Live AI off, US$0.

## What and why
The founder wants the demo copy and staging to feel like a real product: "one form, four cases, three, four users with different of admin, super admin". The page has five parts:
1. **Inventory** of what seeds data today: 33 lines, each citing a file:line on origin/main `529f51a041`. Mac demo: 2 cases on IMM 5257 (one new, one submitted with a fee receipt), 3 firm staff who can sign in, our Platform Owner, a filled front office. **Received documents are blank PDF pages** (`finished-story.ts:95-104`). **Staging has almost none of this:** the start-up seed is refused on AWS (`service-checks.ts:75`), demo routes are off, and seeded staff have no sign-in.
2. **Target estate:** `sample-firm`, IMM 5257 Visitor visa, 4 cases in 4 stages (2 exist, 2 new), 5 people who sign in: Platform Owner, Owner/representative, Case Officer, second representative, and one new front-office-and-billing person. Plus clients.
3. **Sample documents:** visible, watermarked specimens with no new library. The document set follows IRCC's IMM 5484 checklist (quoted from the committed copy). IELTS and the police certificate are not on it, so they are not shown on this program.
4. **Build rows SE-1 to SE-5.** Each has a duplicate check, a touch list, a test that proves it with a stop rule, a size and a carrier to staging. SE-5 extends L-PIPE11 and is not a second reset path. SE-2 overlaps FD-2's `firms.json` part, and the page names that overlap.
5. **Production look beyond data:** links to PL-22, STAGING-DOMAIN, SE-4.

Three founder questions, each with a recommendation: keep IMM 5257; one person holding both front office and billing (the Team plan has 5 seats); the estate lives on `sample-firm` on staging.

Item: R1.80

Duplicate check: searched open PRs and remote branches for SAMPLE-ESTATE and sample-estate; none. Read the BACKLOG rows PL-2, L-PIPE11, IR-2, IR-2c, IR-2d, FD-2, PL-21, PL-22, plus STAGING-DEMO-FIRM and SAMPLE-ESTATE on lead/2026-12-12 (#6628). Read STAGING-SEED parts 1, 2 and 2b (#6516, #6561, #6612, #6625 open). Found FD-2's overlap with SE-2, named in the page.

## Done when
Done when: the SAMPLE-ESTATE row's acceptance holds. Check: `f=product/design/sample-estate-2026-12.md; grep -c '^## [1-5]\.' $f` prints 5 (five parts), `grep -c '^\*\*SE-' $f` prints 5 and `grep -c 'Stop after 3 tries' $f` prints 5 (each row has its stop rule), and `grep -c '^[0-9]\. \*\*' $f` prints 3 (three founder questions); exit 0 each. Read by a person: all five parts are there; every inventory line cites a file:line on origin/main (spot-checked with `sed -n`/`grep -n` on 529f51a041); each build row carries a Duplicate check, a touch list, a Done when naming its test with "Stop after 3 tries", and a size; at most 3 founder questions, each with a recommendation. Stop after 3 tries, then "Question for the tech lead".

Mutation: not applicable (a design page; no code or test changes).

Explainer: not applicable (no screen change).

## Checks
* `python3 -I product/tools/pr-body-check.py --body <this file> --title "<title>"`: exit code in the comment below
* No suites: no code changed (`run-suites.sh --changed` selects none).

On the demo: nothing changes (no product code; the 13 Dec demo copy is untouched).

Docs read: none (no new library API)

## Review round 1 (at f9ee766021f41552c5ed57a5da538f29ad45402c; verdict Changes)
* I1 two wrong citations: line 27 now cites `demo-off.ts:20` and `main.ts:247`; line 29 cites RUNBOOK `:44` and `:50`. Fixed in 25e546da9d.
* I2 line 28 read a conditional sentence in #6625 as fact: now cites dry run 48969884616 and #6625's table, and says how the firms reached staging is not known. SE-2's carrier is now STAGING-DEMO-FIRM's staging-only seed route, waiting on #6625. Question 2 cites the table. Fixed in 25e546da9d.
* I3 SE-1's residue check would refuse the Sample watermark: it now checks the person-name fields only. Fixed in 25e546da9d.
* Nits: `specimen()` wording; the IMM 5484 page-number note; `fee-table.json:27-57`; line 32 quotes #6625; the Super Visa employer-letter point. All done in 25e546da9d.

## Questions
For the founder, through the tech lead: the three questions at the end of the page, each with a recommendation.

Context share: about 45%. Cost: US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTJM8XmKnCDMjD6ot2
