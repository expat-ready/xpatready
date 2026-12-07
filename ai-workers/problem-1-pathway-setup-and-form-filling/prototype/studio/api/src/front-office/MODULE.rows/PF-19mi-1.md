Entry points: PF-19mi part 1 (R1.52): `mail-match/matcher.ts` `FrontOfficeMailMatcher` (MailMatcher for kinds `fo-lead`, an OPEN lead's person's email, and `fo-prospect`, an ACTIVE-stage prospect's primary contact or subject person's email; whole addresses, never a domain; read-only).
Tables: foPerson, foLead, foProspect, foStage (read only, PF-19mi part 1)
Tests: tests/check_pf19mi_inbound.ts
