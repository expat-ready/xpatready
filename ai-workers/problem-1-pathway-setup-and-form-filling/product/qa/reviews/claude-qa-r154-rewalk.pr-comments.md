Question for the tech lead: I recommend you dispatch `gh workflow run walks-boldsign.yml --ref main` now (BoldSign sandbox, no priced call, US$0): FO-6jb-f2 (#5747) is on main but has never walked on BoldSign. On green, qa scores R1.54 Works with that run id and closes QA-879; on red, qa reads the W2 recording again. Alternative: wait for the next scheduled boldsign walk, if any (none seen).

(superseded: the records changed after this approval)

Question for the tech lead: I recommend opening fix row FO-6jb-f3 for the runtime lane (tests only, `tests/journeys/j_54.ts`). The second signer on a BoldSign document (W3 the firm, W7 signer C) never gets the signature dialog; the walk clicks the `signature box` locator until it times out (walks-boldsign 47825035106, job 146649039293). Done when: replay W3's trace in artifact 16062198451, fix the driver from what the page shows, and walks-boldsign on main goes green. Then qa scores R1.54 from that run. qa cannot read the artifact from this cloud copy, because the proxy refuses productionresultssa32.blob.core.windows.net. The alternative, widening this environment's network for one host, is not worth it for one replay that the fixing lane has to read anyway.

Reviewer: Approve f08637df22884d444705f96ac5a482bdcfd5e800
