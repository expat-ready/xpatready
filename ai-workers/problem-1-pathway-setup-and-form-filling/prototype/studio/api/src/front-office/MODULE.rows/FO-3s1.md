Tables: foCalendarConnection (one per person; the provider's tokens as one SecretBoxPort sealed value, CHECK sb1/fake1 only; registered in platform/secret-box/stores.ts), foCalendarEvent (one per booking and host; its key (firm_id, connection_id, host_staff_id) is the host's own connection); every key firm-first (firm_id, …); PF-12's wall
Entry points: ports/calendar.port.ts (CalendarPort; busy returns times only), ports/fakes/calendar.fake.ts (fakeCalendar: busy blocks, forced revoke, no answer, call log)
Tests: tests/check_fo3s1_calendar_schema.ts
