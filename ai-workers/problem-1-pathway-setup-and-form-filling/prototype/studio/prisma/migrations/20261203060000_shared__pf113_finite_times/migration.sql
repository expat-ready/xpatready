-- PF-113 part 1b (R1.113; Lead 6's ruling on Copilot's review of #4657, 3 Dec): every timestamp in maintenance mode's
-- facts is a finite date. PostgreSQL's timestamptz takes 'infinity' and '-infinity'; a direct call of
-- plat_maintenance_set(true, 'en', 'fr', 'infinity', …) stored one, and the guard's toISOString() threw on it and stopped
-- the API (the #4657 question). Additive: two new CHECK constraints, one on each of PF-113 part 1's tables (an end and
-- the time of the change on the state; an end and the time of the event on each event). No table, row or function
-- changes. Area: shared (platform-maintenance's tables; the same area as 20261202233700_shared__pf113_maintenance).
-- The state row holding a non-finite date stops this migration, naming its constraint: turn maintenance mode off first
-- (off clears the end). The events are insert-only, so one already written can never be repaired: their check is added
-- NOT VALID (Copilot on #4740): every new event is checked, an old one stays as written and the read path reads its
-- non-finite date as none (state.ts finiteDate). The app never wrote one (its end comes from an ISO date and time).
-- Rollback: rollback.sql beside this file.
ALTER TABLE "plat_maintenance" ADD CONSTRAINT "plat_maintenance_times_finite"
  CHECK (("estimated_end" IS NULL OR isfinite("estimated_end")) AND ("changed_at" IS NULL OR isfinite("changed_at")));
ALTER TABLE "plat_maintenance_event" ADD CONSTRAINT "plat_maintenance_event_times_finite"
  CHECK (("estimated_end" IS NULL OR isfinite("estimated_end")) AND isfinite("at")) NOT VALID;
