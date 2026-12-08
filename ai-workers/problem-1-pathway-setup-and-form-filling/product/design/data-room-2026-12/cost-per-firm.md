# Running cost per firm, ESTIMATE, 8 Dec 2026

**An estimate, not a bill.** Cost Explorer has never been read for this estate; every unit price below is carried from `design/aws-staging-needs-2026-12-03.md` §4 (approximate ca-central-1 list prices, each marked "to confirm on aws.amazon.com" there) and is not re-checked here. **Format:** the AWS Well-Architected Framework's cost-optimisation pillar measure "cost per unit of business output", with the firm as the unit (C22, P-562: about 100 firms). US$, per month, 730 hours.

## 1. Fixed estate (does not grow with firms until capacity runs out)
| Stage | What runs | About, US$ a month | Source |
|---|---|---|---|
| Production | `db.m7g.large` Multi-AZ, 50 GB, 2 NAT, load balancer, 4 public IPv4, 2 Fargate tasks, small items | **475 to 530** | `aws-staging-needs` §4, "production's estate" (marked rough, less certain) |
| Staging | `db.t4g.medium` single zone, 1 NAT, load balancer, 3 IPv4, 2 tasks, KMS, Secrets, CloudWatch, small items | **220 to 275** (140 to 195 at 0 tasks) | `aws-staging-needs` §4 table |
| **Both** | | **695 to 805** (615 to 725 with staging idle) | sum |

## 2. Fixed cost per firm
| Firms | Both stages | Production only |
|---|---|---|
| 10 | 70 to 81 | 48 to 53 |
| 50 | 14 to 16 | 9.5 to 10.6 |
| 100 | **7.0 to 8.1** | **4.8 to 5.3** |
| 1,000 | not valid: capacity not measured (DD-5 load test at 10×) | — |

## 3. Variable cost per firm (grows with use)
| Item | Driver | Per firm | Status |
|---|---|---|---|
| Email (SES) | messages sent | not known: SES price per 1,000 emails not read this run | to read from AWS's price page |
| File storage (S3, versions, backups in 2 regions) | GB of documents per firm | not known: no firm's document volume measured | DD-5 or first firm |
| Sign-in (Cognito) | monthly active staff and clients | about 0 for a test stage (free allowance believed to cover it, to confirm) | `aws-staging-needs` §4 |
| AI drafting and document reading | live runs | capped: US$5 a run, US$100 in total for the prototype (PRODUCT §5); live off by default | production price model not decided (P-561 open) |
| E-signature (BoldSign) | envelopes | not known: no plan chosen (adapter not bound on main) | founder (C21) |
| Card payments (Stripe) | per charge | on our subscription invoices: ours; on a firm's client payments (R1.57): who bears them depends on the payment set-up, not read this run | Stripe's published price, not read this run |
| Support and on call | people | not counted (C17, C19) | founder |

## 4. Reading it
* At about 100 firms the estate costs **about US$7 to 8 a firm a month**, before email, storage, e-signature and AI. Production alone is about US$5.
* Below about 20 firms the fixed estate dominates (over US$35 a firm a month).
* **Gaps to close the estimate:** read the real bill once production exists (Cost Explorer); a budget alarm on the account (C22: none in `deploy/cdk/lib` today; the only "budget" there is the SLO error budget in `observability.ts`); the variable rows from the first firm's use.
* Prices charged to firms (R1.89 pricing page reads them from the plan table) are not compared here: plan prices are the founder's.
