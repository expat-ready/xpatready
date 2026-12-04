Entry points: front-office/calendar/google.adapter.ts GoogleCalendarAdapter (CalendarPort for Google: least scopes, freeBusy times only, events insert/patch/delete with SEQUENCE, Meet only when chosen, revoked → REVOKED, 5 s → TIMEOUT); ports/contracts/calendar-port.contract.ts (run by the fake and the adapter)
Tests: tests/check_fo3s2_google_adapter.ts
