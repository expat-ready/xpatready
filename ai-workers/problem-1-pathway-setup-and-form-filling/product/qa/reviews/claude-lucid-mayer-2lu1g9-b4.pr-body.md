Title: records: shape S4 batch 4

**Records only (BACKLOG.md and this body).** Shaping session S4 of the compressed plan v2 (P-991, P-992, #6238): Should · Additional requirements, second 40 in `moscow.csv` order. Batch 4 of 5: CR-628 to CR-651. Branch from origin/main 3ae6c16b (batch 1 merged as #6267; batches 2 and 3 on `claude/lucid-mayer-2lu1g9-b2` and `-b3`; each batch's section sits at its own place, no shared lines).

**Rows made Ready** (new section "S4 shaping, batch 4", above "R1 re-sort by the founder's rule"):

| Row | CR | Area | Size | Sits under (focus) | Waits on |
|---|---|---|---|---|---|
| SA7-AUTH staff second factor, recovery codes, leaked list, forgot password | CR-628 | runtime + screens (migration) | M | R1.93 ✓ | — |
| SA7-GO-LIVE one-time go-live invites the first two Owners | CR-629 | runtime (tool) | S | R1.93 ✓ | — |
| SA8-MAIL-PROD no log-only email in production; links redacted after send | CR-633 | runtime + deploy | M | R1.1 ✓ | — |
| SA8-STRIPE-LIVE key mode must match the intended mode; change announced | CR-638 | runtime | S | R1.15 ✓ | — |
| CP1-ACTIVITY every client act leaves an event and an audit line | CR-647 | runtime | S | R1.62 ✓ | — |
| CP1-REMIND reminders list only what is missing; none to Not started | CR-648 | runtime | S | R1.36 ✓ | AG18-QUIET, CP1-STILLNEEDED |
| CP1-CASEVIEW-SAFE server-side proof of what a client reads | CR-649 | runtime (proof) | S | R1.62 ✓ | — |
| CP1-STILLNEEDED one Still needed list on link and portal | CR-651 | runtime + screens | M | R1.101 (not listed) | — (baton with ADOPT-10, same file) |

Each row has a duplicate check (P-526), touch list, R1 item, size, testable Done when ending "stop after 3 tries" (LR-121), area, quoted decisions and a `Source:` (hashed for SA ids; CP-1 ids by file and line, see question 1).

**Founder steps in this batch (outside halves, not shaped; the code halves are shaped and run on fakes):**
* Ask AWS for SES production access in the account's region (SA8-MAIL-PROD; SA-8-45).
* The Platform Owner's written confirmation and the live Stripe key before production moves to live (SA8-STRIPE-LIVE; SA-8-13).
* Run `tools/platform-go-live.ts` once in production with our first two Owners' emails (SA7-GO-LIVE; SA-7-39).

**Proposed focus line for the Lead** (P-991, no force-fit): `| R1.101 | CP1-STILLNEEDED | <Lead> | one Still needed list on the family link and portal (S4 b4) |`.

**Questions for the tech lead** (with my recommendation; everything else is shaped):
1. **CP-1 ids cannot be cited with a hash.** `tools/trace-requirements.py --cite CP-1-89` answers "not defined in requirements-2026-12-08": the CP-01 file's bullets (`- **CP-1-89** *(NEW · R1 …)*`) are not read by the loader. **Recommendation:** a small tool row (pipeline lane) teaches the loader that bullet form; until then CP-1 rows cite file and line, as here.
2. **S5's ADOPT-02C / ADOPT-02 / ADOPT-10 and these CP1 rows.** ADOPT-02C named CP1-ACTIVITY, CP1-CASEVIEW-SAFE and CP1-STILLNEEDED as overlaps. **Recommendation:** ADOPT-02 is the tabbed shell; CP1 rows supply the reads and proofs it shows (no code overlap); CP1-STILLNEEDED and ADOPT-10 both touch `link-page.tsx`, so they run one after the other (STILLNEEDED first, since ADOPT-10's meter can reuse its open-items read).
3. **SA7-AUTH builds on the local stand-in first.** Cognito's half (WebAuthn and TOTP in our pool, R1.5's admin calls) is not in this row. **Recommendation:** keep it so; a split row follows when R1.5's admin calls land.

**Duplicate check:** BACKLOG.md and its done history (PF-4s, PF-17, PF-116, PF-117, PF-119, PF-8s, PL-4 named per row), `qa/BUGS.md`, open PRs ("records: shape": other shapers' batches and my batches 2-3), main's code (per row).

**Checks:** `bash product/tools/check-docs.sh` exits 0 ("docs OK"). No gate file, app code, RULES.md or DECISIONS.md touched. US$0.

**Not labelled:** the current Lead labels it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqG3pisqBAmSy8aFr9
