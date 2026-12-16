# IR-11 review (independent reviewer, Opus, P-303)

## Round 1 — head a3779313651b89d046969c3f5b4b57bbd6dc89d3
- The 110 README R1 lines were compared with the 110 `| R1.` rows of qa/CAPABILITIES.md by script: 0 name mismatches, 0 Status mismatches, nothing missing on either side; bold only on non-Works rows. Counts 98 / 11 / 1 match.
- Product sentence: front office (R1.26–R1.37 Works), client money (R1.56, R1.58 Works; card payment R1.57 Partial is not claimed), cases (R1.72, R1.63, R1.75, R1.80 Works), configurator (R1.84, R1.72 Works). OK.
- Run steps checked against cloud-setup.sh, start.sh, stop.sh, api/src/sources.ts aiLive, api/src/platform/config/settings.ts:178. OK.
- SECURITY.md: the in-scope items are kinds of attack, not claims of status; no partner-team specifics; the 3-working-day promise is unchanged from main. OK.
- package.json description: supported by studio/api, web, engine and start.sh:16. OK.
- No personal names; check-docs exit 0.
- Reviewer: Changes requested a3779313651b89d046969c3f5b4b57bbd6dc89d3
  1. README:181: the bare `RULES.md` does not resolve from the root; link product/RULES.md. Fixed in b942451cb.

## Round 2 — diff-only, head b942451cb97b4d62b2ec6853bedfb1c94f04d60e
- One line changed (README:181); the link target exists; P-175 is at product/RULES.md:112. Change 1 done; round 1's findings still hold (no other text changed).
- Reviewer: Approve b942451cb97b4d62b2ec6853bedfb1c94f04d60e
