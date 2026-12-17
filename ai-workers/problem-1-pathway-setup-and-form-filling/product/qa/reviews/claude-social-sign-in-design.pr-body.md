Title: runtime: SOCIAL-SIGN-IN design — invited staff sign in with Google (Microsoft off), on Cognito's built-in federation

## What and why
The founder's ask (17 Dec 15:3x IST, typed) and the follow-up at 15:4x IST ("use Amazon Cognito's own built-in federation … Cut DESIGN to one short page"). One page: `product/screens/social-sign-in/concept.md`. Records only (one .md design and this body); no code. The three build PRs follow on `claude/social-sign-in-cdk`, `claude/social-sign-in-api`, `claude/social-sign-in-web`.

Duplicate check: searched BACKLOG.md, DECISIONS.md, open PRs, `main`'s code, qa/BUGS.md; none (`PLATFORM_GOOGLE_CLIENT_ID` on main is the Calendar/Gmail connector, R1.43, untouched).

## The one finding that changes the founder's rule
AWS, `docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa.html` (read 17 Dec 2026): "In the case of federated users, Amazon Cognito delegates all authentication processes to the IdP and doesn't offer them additional authentication factors." So "our code kept after social sign-in" cannot come from Cognito's built-ins. The design keeps it with a small server step (RFC 6238, the check our stand-in already has) and one extra entry in the person's authenticator app, once. Disagreeing openly with "no custom code" on this one point, because the founder's security rule wins over the speed rule.

## Questions
1. **Founder (never blocking; no answer = keep the code):** after a Google sign-in, keep our 6-digit code (recommended, built as the default), or skip it only for Microsoft work accounts whose `amr` includes `mfa`? The skip needs a new pool attribute (a schema change), so it is not a built-in today.
2. **Founder:** Microsoft now or later? Recommended later, per firm on request: each firm's tenant is its own Cognito provider, and OIDC users get 50 free MAU, not 10,000 (Cognito pricing page, via search, 17 Dec 2026).
3. **Lead:** accept Microsoft linked on `tid` (fixed by the per-tenant issuer) + Entra `sub` (immutable, our app's own), instead of `tid + oid`: Cognito links only on the provider's subject (`Cognito_Subject`, AdminLinkProviderForUser API page).

Cost: US$0. Live AI off.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnpy95PGCuzs6YFWGM
