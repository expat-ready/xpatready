# PF-4bs part 2b: challenge to the concept's attempt cap

**The concept line:** §2 door 3 says the sealed attempt is "tested under the doors' 2000-character cap".

**Evidence:** Cognito's API reference gives `Session` a maximum length of 2,048 characters. The SDK's type files do not carry the limit, so this is from the reference, not the repo; it is listed as not verified against a real pool in `tests/fixtures/pf4bs-cognito/fake-sign-in.ts`. The sealed attempt holds the Session, the pool username, the step, the staff id, an expiry and a nonce, and sealing adds about a third. The round 1 reviewer and breaker measured it: a Session of about 1,330 characters already passes 2,000, and a 2,048-character Session seals to about 2,900.

**What part 2b does:** `ATTEMPT_MAX` is 3,400 in both the seal check and `CodeInput`. The fake now sends 2,048-character Sessions, and DW8 checks that the attempt stays under the cap.

**For the Lead:** please change the concept line to "under the doors' 3,400-character cap", or rule otherwise (for example, seal more compactly and keep 2,000).
