# Parallel parts per Partial row (P-900), 4 Dec 09:3x IST, Lead 14

Read from origin/main bfb3fa62ab (08:31 IST), qa/CAPABILITIES.md, BACKLOG.md and 30 days of git log, by a read-only helper; the Lead checks each line before a brief.
INDEPENDENT = needs only a port or route already on main (or its fake). DEPENDENT = needs another part merged first.

| Row | Parts left | Independent now | Dependent | Open PR |
|---|---|---|---|---|
| R1.1 | smoke signed-in step; cloud reads with sha256; production deploy | none | signed-in step on PF-4bs p4 + PF-4br + AWS; cloud reads on founder's AWS session; production on founder's approval | none |
| R1.3 | CS-W2 answers, CS-W2 evidence; CS-W3 p2 fix-ups (cases, forms, review, evidence-links); CS-W3 p3; CS-W4 (FORCE RLS + gate) | CS-W2 answers, CS-W2 evidence, CS-W3 2-cases/2-forms/2-review, CS-W3 p3 | CS-W3 2-evidence-links on CS-W2 evidence; CS-W4 on all CS-W2 and CS-W3 | none |
| R1.5 | PF-4bs p4 (set-password API, first Owner); 3b web half; PF-4br p1 (refresh cookie); PF-4br p2 (web token, CDK); real-pool lines | PF-4bs p4, PF-4br p1 (both edit session/routes.ts: conflict, no wait) | web half on PF-4bs p4; PF-4br p2 on p1; real pool on founder's AWS (QA-643) | #3214 (concept, draft) |
| R1.15 | PF-8s p1 (registry, report); p2 (deploy-side judge); p3 (live check on staging) | p1, p2 | p3 on p1+p2 and founder's AWS | #4858 (p1, draft) |
| R1.34 | front-office.services exporter; client-money exporter; CS-X1; PF-21m; PF-26u; PF-26s | both exporters, CS-X1, PF-21m, PF-26s | PF-26u on PF-21m | none |
| R1.36 | FO-12b; FO-12c; PF-20s; FO-12s; j_36 | FO-12b, FO-12c | PF-20s on an automation route; FO-12s on FO-12b+c; j_36 on screens | none |
| R1.54 | FO-6v (sandbox run); FO-5s (signed-copy button); FO-6ds | none certain (FO-5s has no BACKLOG row) | FO-6v on founder's sandbox key; FO-6ds on FO-5s + concept | #3220 (concept) |
| R1.58 | FO-7s3b p2 (To move, Undo); p3 (other case's money); FO-7m (monthly trust check) | all three | none | #4857 (p2, draft) |
| R1.60 | FO-7s3r p1 (GET list); p2 (table: Send, Edit, Don't send) | p1 | p2 on p1's route and web contract.ts | #4804, #4837 (draft) |
| R1.64 | CS-D1 p3 | p3 | none | #4841 |
| R1.66 | PF-F3 p5 (scanner-down alert); p6 (files/state route); GuardDuty adapter; j_66 | p5, p6, adapter code | j_66 on p6; live adapter proof on AWS | none |
| R1.75 | PF-29f p4; p5 (panels, hand-over, j_75) | p4 | p5 on p4 (p5 branch merges p4) | #4799, #4815 (draft) |
| R1.91 | R1.91-3 (billing emails); keyed j_91 run; card/cancel/invoice proof | R1.91-3 | keyed run on the stripe-test secret (set? unconfirmed) | none (W4 fix due) |
| R1.95 | PF-22s p4 (custom fields); p5 (saved views) | both on code; gated by concept #3862 | none on code | #3862 (concept) |
| R1.98 | CS-98r, a, b, c, d, e, s1, s2; FO-4c | CS-98r, CS-98a | chain b→c→d→e→s1→s2; FO-4c no row (QA-604); LMIA Q1 open; P-607 (5) last | none |
| R1.105 | PF-11 p2; PF-11s; PF-11c p2; AUD-2c | PF-11 p2, PF-11s | PF-11c p2 on PF-11 p2 + a new FirmPurgePort; AUD-2c on AWS | #3686 (p2a) |
| R1.106 | AS-1s; AS-1c; FO-15a; FO-15b; FO-15s; CS-106c | AS-1s, FO-15a | AS-1c on AS-1s + Q3; FO-15b on FO-15a; FO-15s on FO-15b; CS-106c on AS-1s + FO-15b | #4747 (AS-1s) |
| R1.107 | FO-15a; FO-15b; AS-2c; AS-2cs | FO-15a (shared with R1.106) | chain FO-15b → AS-2c → AS-2cs | none |
| R1.113 | PF-113 p2 (screens) | p2 | none | none (lane briefed) |
| R1.115 | PF-115 p2 | none | on PF-116 p2 (security-page.tsx) | none |

Unconfirmed: any CS-W2 cases part after 3b; whether PF-20s brings its own route; whether the stripe-test secret is set; whether #4837 is stacked on #4804.
Rows where 2+ parts can run at once now: 9 (R1.3, R1.5, R1.15, R1.34, R1.36, R1.58, R1.66, R1.105, R1.106); 10 with R1.98; 11 if concept #3862 is approved.
