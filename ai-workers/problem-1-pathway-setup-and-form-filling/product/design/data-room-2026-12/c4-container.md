# C4 level 2: containers, 8 Dec 2026

**Format:** the C4 model, level 2 "Container", Mermaid `C4Container`. **Sources:** `prototype/studio/` on `main` 471857333: `api/` (NestJS), `web/` (React + Vite), `engine/`, `prisma/` (PostgreSQL schema), `Dockerfile` (one image, `node:24.21.0-bookworm-slim` by digest), `deploy/cdk/` (the estate: CloudFront, load balancer, Fargate, RDS, S3, KMS, Secrets Manager, Cognito, CloudWatch, AWS Backup), `api/src/platform/jobs/platform-jobs.ts` (pg-boss in the database), `api/src/platform/integrations/adapters.ts` (outside services); qa verdicts R1.1, R1.13, R1.14, R1.15, R1.65, R1.97 in `qa/CAPABILITIES.md`.

```mermaid
C4Container
  title ExpatReady platform: containers (Release 1, 8 Dec 2026)
  Person(staff, "Firm staff")
  Person(client, "Client and family")
  Person(ours, "ExpatReady staff")
  System_Boundary(aws, "AWS ca-central-1") {
    Container(cdn, "CloudFront + load balancer", "AWS", "HTTPS in; the load balancer answers CloudFront only (PF-8cf)")
    Container(web, "Web app", "React, Vite, one UI kit", "Every screen; served by the API container")
    Container(api, "API", "Node 24, NestJS, zod contracts", "Rules, permissions, firm scope per query (R1.4), audit writes")
    Container(engine, "Engine", "TypeScript library in the API process", "Pathway rules, conditional questions, form filling")
    Container(jobs, "Background jobs", "pg-boss in the API process", "Retries, schedules, reminders, chain checker every 30 min")
    ContainerDb(db, "Database", "PostgreSQL on RDS, KMS-encrypted", "All records; walls between firms; point-in-time restore; copy in ca-west-1 (R1.14)")
    ContainerDb(files, "File store", "S3, firm-prefixed keys, versions", "Client documents, signed PDFs (R1.65)")
    ContainerDb(archive, "Audit archive", "S3 Object Lock, compliance mode", "Chain heads every 30 min (R1.97)")
    Container(idp, "Sign-in pools", "Cognito: firm staff, our staff", "Two-step sign-in (R1.5)")
    Container(secrets, "Secrets", "Secrets Manager + KMS", "No secret in the image or the repository (R1.15)")
    Container(obs, "Logs and alarms", "CloudWatch", "Structured lines, no personal data, 90 days (R1.13)")
    Container(mail, "Email", "SES", "Outbox with retries; firm sender names")
  }
  System_Ext(stripe, "Stripe")
  System_Ext(sign, "BoldSign")
  System_Ext(gcal, "Google Calendar")
  System_Ext(ai, "AI model provider")
  Rel(staff, cdn, "HTTPS")
  Rel(client, cdn, "HTTPS")
  Rel(ours, cdn, "HTTPS")
  Rel(cdn, api, "HTTPS")
  Rel(api, web, "Serves")
  Rel(api, engine, "Calls")
  Rel(api, db, "SQL, firm set per session")
  Rel(jobs, db, "Queue tables")
  Rel(api, files, "Put, get, presigned links")
  Rel(jobs, archive, "Chain head")
  Rel(api, idp, "Tokens, public keys")
  Rel(api, secrets, "Read at start")
  Rel(api, obs, "Logs, metrics")
  Rel(api, mail, "Send")
  Rel(api, stripe, "HTTPS")
  Rel(api, sign, "HTTPS")
  Rel(api, gcal, "HTTPS")
  Rel(api, ai, "HTTPS, live off by default")
```

## State of each container (from qa's register, 8 Dec)
* **Works:** database (R1.2), firm per query (R1.4), jobs (R1.9), logs and alarms (R1.13), backups and restore drill (R1.14), secrets (R1.15), file store (R1.65), audit archive (R1.97).
* **Partial:** hosting in Canada (R1.1: staging green, production not yet deployed); walls between firms (R1.3: one open finding, QA-897); staff sign-in (R1.5: 4 of 5 clauses).
* **Not drawn:** the local stand-ins used on developer copies (local mail, local disk, local sign-in): demo scaffolding, never in production (PRODUCT §1).
