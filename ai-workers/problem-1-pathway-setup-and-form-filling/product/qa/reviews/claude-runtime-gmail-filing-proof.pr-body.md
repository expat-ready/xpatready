Title: runtime: R1.80 GMAIL-FILING-PROOF — a read-only staging check that Gmail email is filed to lead L-00002 (the workflow input gmail_filing as a proposed patch)

No migration, no schema, no money or permission change. No shared contract changed. No app code changed: two new test files and a proposed patch. **No workflow file is changed by this PR**: a lane never edits `.github/` (gate files are the founder's merge), so the workflow change is the proposed patch `product/qa/reviews/claude-runtime-gmail-filing-proof.workflow.patch`, for the founder (or the desk under the founder's standing approval) to apply.

Duplicate check: searched BACKLOG.md, qa BUGS.md, main's code (`gmail_filing`, `gmail-filing`) and the 32 open PRs (titles and branches: gmail, filing, mailbox, staging-walk); none.

## For the founder (three lines)
1. A new check, `check_staging_gmail_filing.ts`, signs in to staging as the smoke staff user (stored password and authenticator key, read only inside the job), finds lead **L-00002** by its number, and says **PASS** when an email filed by the live Gmail sync is on that lead. It only reads: it writes nothing and changes no setting.
2. The button for it (Actions → staging-walk → Run workflow on main → tick **gmail_filing**) arrives only when the patch is applied: one command, below. Until then nothing about the walk changes.
3. One rule differs from the request's words ("filed at or after the mailbox's last sync"), with the reason below. The tech lead should say yes or change it before the 95% call.

## Explainer
What changed: a read-only check of the Gmail filing on staging, its local proof against a fake API, and a proposed `gmail_filing` input for `staging-walk.yml`.
Why: item R1.80 (LIVE-CONNECTIONS-DEMO, inventory row 4, "Gmail: read and file the client's email"). The founder wants it proven by an automated job, with no person signing in. Before this, `staging-walk.yml` had one input, `film`, and nothing read a lead's email, so there was no job to start.
What could break: nothing on a run without the input. With it ticked, the job signs in once as the smoke staff user, under the same gate (main only), quiet-staging wait (up to 30 minutes), role, secret read and 4-minute sign-in budget as the walk. So it cannot meet a deploy's smoke test. On such a run there is no walk, no film and no deactivation walk.

## What and why
* `prototype/studio/tests/check_staging_gmail_filing.ts` (new). It works over HTTP only, as `check_r15c4_deactivation_walk.ts` does:
  1. Sign in: `POST /api/platform/session/sign-in` (email, password), then `.../sign-in/code` with an RFC 6238 code made in the job. Its code step is later than the one the run started in.
  2. Find the lead by its number: `GET /api/front-office/leads?view=all` (then `view=closed`) and pick the row whose `number` is `L-00002` (`GMAIL_FILING_LEAD` can name another). It never uses a fixed id.
  3. Read the Gmail mailboxes: `GET /api/platform/mailboxes` (the firm's mailboxes need `agent/integration-mail-receive:manage`; the user's own are always listed). For each, with provider `GOOGLE`, it reads the status, error code and `lastCheckedAt` (the last sync).
  4. Read the lead's filed email: `GET /api/platform/emails?kind=fo-lead&id=<id>`. This is the read behind the lead page's **Emails** section (`thread-panel.tsx` `EmailSection`). A lead page has no tab named "Activity"; this section is where filed email shows, and each thread names its mailbox (`via ••••@domain`).
  5. Sign out its own session. Every other request is a GET.
* Smoke user or Owner: the check signs in as the smoke staff user. Staging stores no Owner secret (only `SMOKE_STAFF_TOTP` and `CONTENT_STAFF`). If the smoke user may not list leads or read emails, the check FAILs and names the missing key (`agent/prospect:show` or `agent/communication:view`) rather than reach for another account.
* Nothing printed holds the email, the password, the key, a code, a token, an email's text, or any address beyond `••••@domain`. Subjects are cut to 80 characters with control characters removed. A line holding a sign-in value is withheld whole. `SMOKE_INSECURE=1` is a FAIL: nothing is read.
* With **no arguments**, the check prints `SKIP  gmail-filing: staging only (...); the regression suite is tests/check_staging_gmail_filing_fake.ts` and exits 0. `run-suites.sh` runs every `tests/check_*.ts` plainly, with no URL and no secret, and its `SKIP` list (which keeps `check_r15_staging_walk.ts` out) is a guard script this lane may not change. So the check says itself that it proves nothing there. Any wrong arguments still exit 2. The tech lead may prefer the name in `run-suites.sh`'s `SKIP` list instead (a gate file: the founder's merge).
* `prototype/studio/tests/check_staging_gmail_filing_fake.ts` (new): the local proof (below). It starts the check with `--tsconfig <studio>/api/tsconfig.json` by its absolute path, and drops tsx's inherited relative `TSX_TSCONFIG_PATH`, which broke the child under the suite runner (pr-suites run 1 on this PR).
* `product/qa/reviews/claude-runtime-gmail-filing-proof.workflow.patch` (proposed, not applied). It adds:
  * the input `gmail_filing` (boolean, default false, after `film`);
  * `GMAIL_FILING: ${{ inputs.gmail_filing }}` in the walk step's environment, never pasted into the script;
  * a refusal when `film` and `gmail_filing` are both ticked;
  * after the quiet wait and the secret read, the new check alone when ticked, its lines in the job summary, and its exit code as the job's.
  It also adds a header paragraph. Triggers, permissions, the role and the one secret read are unchanged. The film input's references are untouched, so `check_film_staging_signin.ts` W1–W4 still hold on the patched file (checked).

## The rule, and where it differs from the request (for the tech lead)
The request: PASS when a filed Gmail entry is **at or after** the mailbox's last sync time; FAIL when absent **or older than the sync**. That cannot pass on staging as the code stands:
* `sync.ts` stamps `filedAt` as it files each message, then stamps `lastCheckedAt` **after** the page (line 151). It does this on every pass, about every 5 minutes, even with nothing new. So every filed email is older than the last sync.
* The emails read answers `sentAt` for each message, not `filedAt` (`threads.ts` `EmailMessageView`). No staff API shows a filed time.

What the check proves instead: **PASS** when the lead holds a received email whose thread came through a Gmail mailbox, sent no later than that mailbox's last sync (so a sync has run since it arrived), and that mailbox is CONNECTED, has no error code, and synced within the last 15 minutes (three 5-minute passes; the 15 is my own Sample choice). That is "filed by the Gmail sync, and the sync is live now". **FAIL** when:
* there is no received email;
* none came through a Gmail mailbox;
* the only one is newer than the last sync (no sync has filed it yet);
* or no Gmail mailbox is CONNECTED and synced within 15 minutes.

If the tech lead wants "a fresh email" proven too (a test email sent after a given time), that needs a time input or a sent test email. It is a follow-up, not built here. This PR sends no email.

## What PASS and FAIL look like (the job's log and summary)
PASS (exit 0, the job green):
```
PASS  gmail-filing: signed in as the smoke staff user (password, then an authenticator code)
PASS  gmail-filing: found lead L-00002 by its number
INFO  gmail-filing: Gmail mailbox (FIRM) ••••@<firm domain>: CONNECTED, last sync 2026-12-17T09:57:00Z
INFO  gmail-filing: lead L-00002 holds 2 filed email(s); newest first:
INFO  gmail-filing:   2026-12-17T09:30:00Z  received from ••••@<client domain> via ••••@<firm domain>: "<subject>"
PASS  gmail-filing: lead L-00002 holds an email from ••••@<client domain> ("<subject>", sent 2026-12-17T09:30:00Z) filed by the Gmail sync of ••••@<firm domain>, which last synced 2026-12-17T09:57:00Z (within 15 minutes, CONNECTED)
PASS  gmail-filing: done (read only: nothing written, no setting changed)
```
FAIL (exit 1, the job red). The same INFO lines give each Gmail mailbox's status and last sync, and the lead's newest five entries (direction, sender's domain, subject, sent time). The last line says why, for example:
```
FAIL  gmail-filing: lead L-00002 holds no received email: nothing filed by a mailbox sync yet
FAIL  gmail-filing: no Gmail mailbox has synced in the last 15 minutes while CONNECTED with no error: the sync is not live (the lines above give each one's status and last sync)
FAIL  gmail-filing: lead L-00002's Gmail email is newer than its mailbox's last sync, or came through a mailbox whose sync is not live
FAIL  gmail-filing: no Gmail mailbox is connected that this user can see (Settings › Connections for the firm's, My account › Email for one's own)
FAIL  gmail-filing: the smoke staff user may not read emails (GET /api/platform/emails answered 403 MISSING_PERMISSION: agent/communication:view is missing)
```
A run skipped because staging stayed busy for 30 minutes is green with the walk's usual skip notice: nothing was proven, so run it again.

## Dispatch steps (after the patch is applied and merged)
1. Apply the patch on a branch from main and open its PR (a gate file: the founder merges by hand):
   `git apply ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-runtime-gmail-filing-proof.workflow.patch`
2. Merge this PR and the workflow PR.
3. GitHub → **Actions → staging-walk → Run workflow**, branch **main**, tick **gmail_filing** (leave **film** unticked) → **Run workflow**.
4. Read the run's summary, "Gmail filing proof (GMAIL-FILING-PROOF, R1.80)": PASS or FAIL as above. No artifact is made. The masked-screenshots upload step stays as it is (`if: always() && !inputs.film`, so the film test's W3 holds), so it notes "no files found" as a warning on this run.

Before the PASS can come, staging needs a Gmail mailbox connected (inventory row 4: the founder's Google steps) and an email from L-00002's person's address in it. This PR does neither.

## Done when; stop after 3 tries on any step
This PR is open with the check, the fake-API proof passing, and the workflow patch. The founder (or the desk under the founder's standing approval) applies the patch, merges, and starts the run.

## Tests (local, against a fake API on 127.0.0.1; never staging)
`tsx studio/tests/check_staging_gmail_filing_fake.ts` (with `TSX=<path to tsx>` when the studio's packages are not installed), run on this head under Node 24.21.0 (CI's) and Node 22, from the repository root with `--tsconfig api/tsconfig.json` as the suite runner starts it: **16/16 PASS**, exit 0.
* G1: a Gmail email filed before a 3-minute-old sync gives PASS and exit 0. The lead is found by its number (its id is random), and in the closed view too.
* G2: no email gives FAIL and exit 1, with the last sync time printed.
* G3: the only email is newer than the last sync: FAIL, with the newest entries printed.
* G4: a 2-hour-old sync, or a FAILED mailbox (error `revoked`): FAIL, "the sync is not live".
* G5: an email through a non-Gmail mailbox only gives FAIL; so does no visible Gmail mailbox (the firm's mailboxes hidden: says the key).
* G6: a 403 on leads or emails gives FAIL naming the missing key.
* G7: read only. Every request is a GET except its own sign-in, code and sign-out, and it signs out after every PASS and FAIL.
* G8: no secret field, token, email text or whole address is printed.
* G9: no arguments (the regression runner) gives a SKIP line and exit 0, nothing requested. A plain-http URL off this machine gives exit 2. A bad secret gives FAIL, nothing requested. A refused password gives FAIL, nothing read.
* P1: the patch applies cleanly to main's workflow. The input is boolean, default false, read from the environment. Ticked, it runs only the check, after the quiet wait and the secret read, and refuses `film` with it. Triggers, permissions and the secret read are unchanged, and the film checks' counts hold.

Mutation: check_staging_gmail_filing.ts without the "sent no later than the last sync" test → G3 fails (exit 1)
Mutation: check_staging_gmail_filing.ts without the 15-minute live-sync test → G4 fails (exit 1)

CI on the first head, fixed in the second commit: pr-suites (the check run with no arguments: exit 2; the child's relative tsconfig path), types (`env` typed as `NodeJS.ProcessEnv`) and gates (eslint `no-control-regex`: the subject cleaner now tests code points, not a regular expression). `tsc --strict` (nodenext) passes on both files locally.

Live AI off; US$0. No password typed, no sign-in by hand, no mailbox read, no secret printed: the check has run only against the fake API, never staging.
