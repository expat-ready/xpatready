Entry points: PF-4ps part (b1): `activity/service.ts` `Engagement.streamFor(firmId, personId, caseId?)`: with a case, that case's newest 20 sent updates (the cap per case, breaker Major 1 on #5372); `lastUpdate` stays the person's; without one, as FO-14 merged.
Tests: tests/check_pf4ps_portal_stream.ts
