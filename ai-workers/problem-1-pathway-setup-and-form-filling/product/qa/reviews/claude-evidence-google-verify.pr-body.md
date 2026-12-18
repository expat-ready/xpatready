Title: records: Google verification pack for staff sign-in (CR-735, GOOGLE-VERIFY-PREP)

Status: ready for review (records only; not labelled).

**Records only:** one new file, `product/evidence/google-verification-pack-2026-12-18.md`, plus this body. No app code, no Google sign-in, nothing submitted or created on Google; live AI off; cost US$0.

**Why.** Lead 14's brief GOOGLE-VERIFY-PREP (CR-735, an outside dependency): the team's 15 Dec set says Google verification takes "at least 10 weeks before launch" (`evidence/requirements-diff-2026-12-18.md` §7.6, https://github.com/expat-ready/xpatready/pull/7669). P-1092: check that claim against Google's own pages.

**Plan.** (1) Read the scopes from the code of https://github.com/expat-ready/xpatready/pull/7585, https://github.com/expat-ready/xpatready/pull/7588 and https://github.com/expat-ready/xpatready/pull/7591. (2) Quote Google's help pages (URL, quote, date read). (3) List each item Google asks for and where ours stands. (4) Draft the text to paste. (5) Write the founder's click steps. (6) Name the fallback.

**Findings (all quoted in the file, read 18 Dec 2026):**
- Sign-in asks only `openid email profile`, which are non-sensitive. That means **brand verification only, not app verification**: Google says "a few minutes", or "2-3 business days" if reviewed by hand. The "10 weeks" is on no Google page read. It fits Gmail (`gmail.readonly` is restricted: "several weeks" plus a yearly CASA assessment), not sign-in.
- Verification covers a whole Google Cloud project. The runbook in https://github.com/expat-ready/xpatready/pull/7585 puts the sign-in client in the staging project, next to the Gmail and Calendar clients. Recommendation: a separate production project for sign-in.
- **Blocker:** Google wants every redirect-URI domain verified. Ours is `*.amazoncognito.com`, so production needs a Cognito custom domain on expatready.com.
- Fallback: the 100-new-user cap applies only to apps with sensitive or restricted scopes. A sign-in-only project published without a name or logo has no cap.
- The file also closes most of https://github.com/expat-ready/xpatready/pull/5914's open point O-1 (Gmail scope classes, CASA every 12 months, video rules).

**Sources read.** `support.google.com` and `developers.google.com` were refused twice (curl, web-fetch agent). On the third try they were allowed in this cloud environment, and every Google quote was read then. The AWS quote comes from docs.aws.amazon.com.

Done when: the pack page is on this PR with every requirement sourced (URL, quote, date), and a "For the tech lead (Lead 14)" comment gives the verification type with Google's stated time, the missing items with owners, and the length of the founder's step list. Stop after 3 tries.

Duplicate check: searched BACKLOG*.md, open PRs, `product/design/` and `product/evidence/` for "OAuth verification", "brand verification", "CASA". Found https://github.com/expat-ready/xpatready/pull/5914 (Gmail/Calendar CASA pack) and https://github.com/expat-ready/xpatready/pull/5913 (domain check). Both are merged and cover other scopes. This pack covers sign-in and cites both; no duplicate.

Checks: records-only (no suites selected). Mutation: none (no code). Explainer: none (records). Docs read: none (no new library API). Context share: about 40%.

On the demo: nothing changes on :4400.

**Questions for the tech lead: answered by Lead 15** (18 Dec, 08:4x IST, via Founder desk 6; recorded in file §8):
1. Should sign-in get its own production Google project? Answer: yes; the founder creates it.
2. Who shapes the CDK row for the sign-in domain? Answer: the Lead shapes GOOGLE-SIGNIN-DOMAIN.
3. Who builds the home and privacy pages? Answer: a screens lane, by ~20 Dec. The text stays Sample until the founder decides to publish. (Unconfirmed: no counsel.)
4. Can staff unlink Google sign-in? Answer: yes, from their own security settings, only while they keep a password and an authenticator. Built after Sunday.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsRpzXyQ5N4iZqt63Q
