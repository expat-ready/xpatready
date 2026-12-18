Entry points: CS-98s1a (GJ7): `GET` and `POST /api/demo/clock {"advanceDays":n}` (`demo-clock.ts`): the recruitment clock's FakeClock on a local copy started with CLOCK_FIXTURE=on, off :4400; a bare 404 otherwise; forward only, 1 to 366 days; no database edit.
Tests: tests/check_cs98s1a_clock_fixture.ts, tests/journeys/j_98.ts
