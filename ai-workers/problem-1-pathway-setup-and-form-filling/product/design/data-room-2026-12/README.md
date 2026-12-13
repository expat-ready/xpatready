# Readiness and data-room pack, December 2026 (DD-4 DATA-ROOM)

Row DD-4 (fourth track, P-947, 8 Dec): "A readiness and data-room pack … Every legal point marked 'Unconfirmed: no counsel'." Snapshot of `main` 471857333, built 8 Dec 2026 ~04:4x–06:xx IST in a cloud lane (evidence), docs only, live AI off, US$0. Standard formats only (P-502). Repository is public: nothing here describes the partner team's app (P-504); no personal names.

| # | Item (row's words) | File | Format | Source |
|---|---|---|---|---|
| 1 | Production-readiness (PRR) page | `prr.md` | Google SRE book, Appendix E "Launch Coordination Checklist" | qa register, C1–C33, `deploy/` runbooks and CDK |
| 2 | MVP-CHECKLIST §C refreshed | `mvp-checklist-c-refresh.md` | the checklist's own table | `qa/CAPABILITIES.md` on main, `deploy/`, `BACKLOG.md` |
| 3 | PRODUCT §1 refreshed | `product-s1-refresh.md` | the section's own form | `MVP-CHECKLIST.md`, qa register, C4 pages |
| 4 | C4 context diagram | `c4-context.md` | C4 model level 1, Mermaid `C4Context` | `integrations/adapters.ts`, outside adapters |
| 5 | C4 container diagram | `c4-container.md` | C4 model level 2, Mermaid `C4Container` | `prototype/studio/` layout, `Dockerfile`, `deploy/cdk/` |
| 6 | SBOM export (CycloneDX) | `sbom/studio-full-tree.cdx.json` (today's image), `sbom/studio-production.cdx.json`, `sbom/env-node-production.cdx.json`, `sbom/infra-cdk-production.cdx.json` | CycloneDX 1.5 JSON | tool: `npm sbom --sbom-format cyclonedx --omit dev --package-lock-only` (commands in `sbom-and-licence-scan.md`) |
| 7 | Licence scan | `sbom-and-licence-scan.md` | SPDX ids from the SBOM | tool: the SBOM's `licenses` field counted by the named `python3` command; undeclared ones read in their LICENSE files |
| 8 | DORA snapshot through skill cto-review | `dora-snapshot.md` | DORA's five metrics | tool: `python3 tools/measures.py --days 7 --ref origin/main`; baseline `design/dora-baseline-2026-11-28.md` |
| 9 | Data map | `data-map.md` | PIPEDA Schedule 1 inventory; Law 25 s. 17 | C4 pages, `prisma/`, qa register |
| 10 | PIA draft | `pia-draft.md` | OPC PIA steps; PIPEDA's ten principles; Law 25 ss. 3.3, 17 | data map, qa register |
| 11 | Processor-agreement template | `processor-agreement-template.md` | PIPEDA 4.1.3, ss. 10.1–10.3; Law 25 ss. 17, 18.3 | data map, C4 pages |
| 12 | Breach register | `breach-register.md` | PIPEDA s. 10.3, SOR/2018-64 s. 6; Law 25 s. 3.8 | R1.86 (the firms' register) |
| 13 | SOC 2 TSC gap list | `soc2-tsc-gap-list.md` | AICPA 2017 TSC (2022 points of focus): 61 criteria, each met / partly met / gap → row | qa register, rows, this pack |
| 14 | Cost per firm | `cost-per-firm.md` | AWS Well-Architected cost pillar, cost per unit (the firm) | `design/aws-staging-needs-2026-12-03.md` §4 (estimate) |
| 15 | OWASP ZAP baseline scan of staging (SEC-2, DD-1, CR-741; added 12 Dec) | `zap-baseline-2026-12-12.md` | ZAP baseline report (passive), triaged by risk | tool: `.github/workflows/zap-baseline.yml` run 48917211551; full reports are that run's artifact |
| 16 | One-page security and scale brief for an outside reviewer (SEC-5, CR-832; added 13 Dec, skeleton) | `security-and-scale-brief.md` | one page; every line ends with its evidence | this pack, SEC-1..SEC-4 runs, `qa/CAPABILITIES.md` |

**The trust page's SOC 2 readiness line** is PL-5 TRUST-EXTRAS's (BACKLOG, after IR-8): this pack links to it and does not repeat it.

**Legal points:** every one in this folder is *Unconfirmed: no counsel*; statute section numbers are to be confirmed against the official texts by counsel (C23).

**Read this pack as of its date.** Status changes after 8 Dec live in `qa/CAPABILITIES.md` and `MVP-CHECKLIST.md`; re-run the named commands to refresh items 6–8.
