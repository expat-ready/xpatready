# Security policy

ExpatReady is software for Canadian immigration firms. This repository holds its reference application, which runs on **sample and test data only**: it holds no real client data. Never put real personal data into any copy of it.

## How to report

Report security issues **privately** through GitHub: open this repository's **Security** tab and choose **Report a vulnerability** (GitHub private vulnerability reporting).

Do not open a public issue, pull request or discussion for a security problem, and do not put the details in a commit.

Include:
* what you found and where (file, page, API route or address);
* the steps to reproduce it on your own local copy (how to run one: [`README.md`](README.md#run-the-app));
* what an attacker could do with it: whose data or money, and across which boundary.

## What to expect

* We aim to acknowledge a report within 3 working days.
* We will keep you updated while we investigate and fix it.
* Please give us a reasonable time to fix the issue before telling anyone else.
* There is no paid bug bounty.

## In scope

The code in this repository, run on your own local copy:
* **The app** in `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`: the API, the web app, the engine, the database schema and migrations, and the shared packages in `packages/`.
* **Walls between firms:** one firm's user, client or link reading or changing another firm's data.
* **Sign-in, sessions and permissions:** reaching a screen, route or action your role should not reach; a local-only sign-in stand-in that works outside a local environment.
* **Client links and the client portal:** a single-use or secure link that can be reused, guessed or used for another case.
* **Client money:** a payment, refund, trust or operating entry, or an invoice total that can be changed or made wrong by a user.
* **Documents:** uploads that bypass the file-type or virus checks, or a stored file served to someone who should not read it.
* **The audit trail:** an entry that can be edited, removed or skipped.
* **Inputs:** injection, cross-site scripting, request forgery or server-side request forgery.
* **Secrets and the pipeline:** a secret committed to the repository, or a workflow in `.github/` that a pull request from a fork can use to gain write access or read a secret.
* **Paid services:** a way to make the app spend money (for example a live AI call) without the switch the server requires.

## Out of scope

* Systems this repository does not hold: other services, government websites, and outside providers (payments, email, calendars, storage). Report those to their owners.
* Testing against any copy of the app you do not run yourself, denial-of-service or load tests, and social engineering.
* The Sample firms, people and data in the app: they are made up on purpose and are not a data leak.
* Scanner output with no demonstrated impact, and missing hardening headers alone.

## Supported versions

Only the newest commit on the `main` branch is supported.
