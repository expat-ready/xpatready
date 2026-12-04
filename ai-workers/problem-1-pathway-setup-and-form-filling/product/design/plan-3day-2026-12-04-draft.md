# Release 1 in 3 days: plan to 7 Dec 2026 (draft for the tech lead)

From origin/main CAPABILITIES (34 rows: 20 Partial, 14 Not built), the parallel-parts file, the desk's tables and research, founder-unblocks, outside-dependencies, BACKLOG, DECISIONS, and the Lead's P-907 (not yet in DECISIONS.md: unconfirmed). Times IST. Works = walks.yml on main after the last merge, qa verdict without re-walk (P-907 (3)).

Chains: contract first, next part stacked with `Depends-On: #A`, labelled early, merges serial (P-905, P-907 (2)); "Contract checked" before the bottom's review (P-906); qa pre-walks the stack top.

**Founder's guess corrected:** Google verification blocks nothing (P-907 (1); "No verification in Testing", desk research); LMIA Question 1 is answered (P-876, P-896); AWS approvals were given 30 Nov (P-875).

## 1. The 34 rows

| Row and name | Parts left · merge day | Works | Outside grant |
|---|---|---|---|
| R1.64 Upload that resumes | CS-D1 p3 (#4841) 5 | 5 | none |
| R1.113 Maintenance mode | PF-113 p2 screens (#4873) 5 | 5 | none |
| R1.121 Firm capability switches | PF-121 p2 screens 5 | 5 | none |
| R1.91 Plans and billing | W4 fix (#4875) 5; billing emails 5; keyed j_91 run 5 | 5 | Stripe test key (repo secret set 25 Nov) |
| R1.58 Trust or operating ledger | FO-7s3b p2 "To move" (#4857), p3 other case's money, FO-7m monthly trust check, all 5 | 5 | none |
| R1.60 Deposit request | FO-7s3r p1 route (#4804) 5; p2 table (#4837) 5 | 5 | none |
| R1.75 Tasks and handover | PF-29f p4 (#4799) 5; p5 panels (#4815) 6 | 6 | none |
| R1.95 Custom fields, saved views | PF-22s p4 5; p5 6 | 6 | none |
| R1.34 One person's data export | exporters, CS-X1, PF-21m 5; PF-26s, PF-26u 6 | 6 | none |
| R1.114 Platform banner | p1 5; p2 screen 6 | 6 | none |
| R1.116 Staff auto sign-out | p1 5; p2 6 | 6 | none |
| R1.57 Card payment | FO-7c p2 API (#3808) 5; FO-7s2 screens (#3692) 6 | 6 | Stripe sign-in, key on the Mac |
| R1.66 Virus scan | PF-F3 p5, p6, GuardDuty adapter 5; live scan 6 | 6 | AWS window 6 Dec |
| R1.106 Express Entry scores | AS-1s, FO-15a 5; AS-1c, FO-15b 6; FO-15s, CS-106c 7 | 7 | none |
| R1.107 Provincial streams | FO-15a 5; FO-15b, AS-2c 6; AS-2cs 7 | 7 | none |
| R1.36 Automation, message many | FO-12b, FO-12c 5; PF-20s, FO-12s screens 6; j_36 7 | 7 | none |
| R1.3 Walls between firms | CS-W2 5; CS-W3 p2, p3 6; CS-W4 7 | 7 | none |
| R1.115 Settings registry | PF-115 p2 7 (after R1.116 p2) | 7 | none |
| R1.117 Staff administration | three parts 5, 6, 7 | 7 | none |
| R1.118 Platform analytics | three parts 5, 6, 7 (chain 4+) | 7, at risk | none |
| R1.119 Integrations status | two parts 6, 7 | 7 | none |
| R1.62 Client portal | PF-4pa p2, PF-4pw 5; PF-4pm, FO-14 6; PF-4ps 7 | 7 | none (cloud pool: unconfirmed) |
| R1.54 E-signature | FO-6v sandbox run 5; FO-5s signed-copy button 6 (row unwritten); FO-6ds screens 7 | 7 | BoldSign sign-in, key on the Mac |
| R1.15 Secrets store | PF-8s p1 (#4858), p2 5; p3 live check 6 | 7 | AWS window |
| R1.97 Tamper-evident audit | #4768, AUD-2c locked bucket 5; proof 6 | 7 | AWS window |
| R1.105 Keep periods, closure | PF-11 p2 (#3686) 5; PF-11s, PF-11c p2 with a purge port 6; AUD-2c proof 6 | 7 | AWS window |
| R1.22 Suspend, cancel, exit | PF-11 5-6; hold, cancel 6; download after close 7 | 7, at risk | Stripe, AWS |
| R1.5 Staff sign-in | PF-4bs p4, PF-4br p1 5; web half, PF-4br p2 6; real-pool proof 7 | 7 | AWS 7 Dec, his phone and passkey |
| R1.1 Hosting in Canada | PF-8e cloud reads **4 Dec**; signed-in smoke, production deploy 7 | 7 late, at risk | AWS; production approval |
| R1.43 Calendar sync | FO-3s1 5; FO-3s2, FO-3s4 6; FO-3s5 7 | 7, at risk | Google client, test users, Allow at proof |
| R1.112 Video meeting links | FO-3v Meet part 7, after FO-3s2 (unshaped) | 7, at risk | via R1.43 |
| R1.52 Mailbox, WhatsApp | PF-19mc 5; PF-19mi, FO-11 (with gate entry) 6; PF-19mx, PF-19ms screens 7 | 7, at risk | Google test users; Meta app and test number; question 9 |
| R1.98 Corporate clients, LMIA | about 13 parts | after 7 Dec | R1.98f yes/no |
| R1.120 Global templates | four parts, chain 5+ | 8 Dec likely | none |

"Console routes pre-register" must merge 5 Dec, or R1.113-R1.120 queue on two shared files.

## 2. Rows that cannot be Works by 7 Dec, whatever is granted

* **R1.98 Corporate, LMIA.** P-876: Works "only when all six and its front-office clause are Works"; about 13 parts, "only records merged" (CAPABILITIES); at least 7 serial merges; FO-4c "still has no row (QA-604)".
* **R1.120 Global templates.** Chain 5+ (desk table); capacity, not a grant.

No other row has a hard outside block. Launch-only, filed now (P-907): Google verification ("up to 10 days"), Gmail restricted review with yearly assessment ("several weeks"), WhatsApp business verification, SES production access, BoldSign Enterprise plan. Google filing needs a verified domain, homepage, privacy policy, demo video: unconfirmed which exist. Test-mode limits: Google tokens expire after 7 days; WhatsApp test number reaches 5 recipients (unconfirmed).

## 3. The founder's grants, in the order needed

| # | By (IST) | Where | Exact step | Rows | Kind |
|---|---|---|---|---|---|
| 1 | **4 Dec, today** | AWS, https://ca-central-1.console.aws.amazon.com/ | Sign in; session runs PF-8e reads; he clicks the SES verification email; types this week's spend cap (unconfirmed P-875's carries) | R1.1; R1.5 invitation | sign-in + yes |
| 2 | 5 Dec 09:30 | https://console.cloud.google.com/auth/overview (project expatready-staging) | Sign in; confirm or create the Testing client (one exists since 25 Nov); add test users; paste the client secret into the Mac prompt | R1.43, R1.112, R1.52 | sign-in + key (his alone) |
| 3 | 5 Dec 10:00 | https://developers.facebook.com/apps | Create the app with WhatsApp (test number is automatic); add recipients; paste the token on the Mac | R1.52 | account + key (his alone) |
| 4 | 5 Dec 10:30 | Lead's chat | Answer #3659 Q2-Q5 and question 9 (IMAP in Release 1). #3659 is closed: home unconfirmed | R1.43, R1.52 | answers |
| 5 | 5 Dec 11:00 | https://dashboard.stripe.com/test/apikeys ("New business" sandbox) | Sign in; paste `sk_test_` key on the Mac; confirm the repo secret's sandbox | R1.57, R1.22, R1.91 | sign-in + key |
| 6 | 5 Dec 11:30 | https://app-ca.boldsign.com | Sign in; yes to settings shown (vendor emails, ID check, AI off); paste key on the Mac | R1.54 | sign-in + key |
| 7 | 5 Dec 13:00 | Google console, Meta Business, AWS SES console | File Google verification, WhatsApp business verification, SES production access | launch, not Works | submissions |
| 8 | 6 Dec 14:00-17:00 (booked) | AWS console | Sign in; session deploys staging and the 1-day locked bucket (irreversible for a day), GuardDuty test file; he runs the R1.15 check on the Mac | R1.66, R1.97, R1.15, R1.105, R1.22 | sign-in + yes to deploy |
| 9 | 7 Dec 12:00-14:00 (book now) | Staging app and his phone | Invitation, password, authenticator code, one wrong code, passkey | R1.5, then R1.1 | his alone |
| 10 | 7 Dec 13:00 | Test copy, "Connect Google calendar" and "Connect your email" | Test Google account, Allow, disconnect | R1.43, R1.112, R1.52 | his alone |
| 11 | 7 Dec 16:00 | https://github.com/expat-ready/xpatready/actions (deploy run) | Review deployments › production › Approve and deploy | R1.1 | yes to a deploy |
| 12 | 13:00-14:00 daily (P-902) | GitHub pipeline or policy PRs | Merge them himself | all | yes |
| 13 | ~95% weekly meter | claude.ai | Sign in to the next account (P-904 (b)) | all | sign-in |

## 4. Count, if every grant is on time

| End of | Rows Works that day | Total of 110 |
|---|---|---|
| 5 Dec | 6: R1.64, R1.113, R1.121, R1.91, R1.58, R1.60 | 82 |
| 6 Dec | 7: R1.75, R1.95, R1.34, R1.114, R1.116, R1.57, R1.66 | 89 |
| 7 Dec | 19: R1.106, R1.107, R1.36, R1.3, R1.115, R1.117, R1.118, R1.119, R1.62, R1.54, R1.15, R1.97, R1.105, R1.22, R1.5, R1.1, R1.43, R1.112, R1.52 | 108 |
| after | 2: R1.98, R1.120 | 110 |

Ceiling, no rework. Planning case: about 100 (the six at-risk rows plus one or two slip to 8 Dec).

**Binding limit: serial merges.** Early labels and walks.yml proof remove waits, but each merge keeps its CI and queue cycle (median about 4.4 h): 3-4-merge chains take 13-18 h, migrations go one at a time, about 85 PRs in 3 days. Second: R1.5 → R1.1 needs the 7 Dec AWS session and a production stack ready (unconfirmed; production so far "skipped").
