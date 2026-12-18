-- SALES-ROLE (founder P-1049; SA-06 v3.20 SA6-D12, Appendix C key names): what the Sales / Intake starter role holds.
-- Data only: rows added to platform_role_permission; every key already has its catalogue row (PF-6b), so
-- platform_permission_key gains nothing and no other role changes. Default: no access unless a key below says so.
--   Leads and prospects (a lead is a prospect at its first stage, AG-02): show, view.own, view.all, create, edit,
--     log-call, lose, sequence; and agent/conflict:check, which FO-13c gives every role holding agent/prospect:edit.
--     Not: convert (opens a client, a case-side record), assign, bulk, delete, merge, export, configure-*,
--     view-dashboard, view-performance.
--   Bookings: agent/booking:list, :create, :edit; agent/booking-event-type:list. Not the type settings
--     (booking-event-type:edit, :configure-availability).
--   Retainers, draft and send: agent/retainer:list, :show, :draft, :send. Not countersign (LICENCE), void, offline-sign,
--     download, export, configure-template.
--   Client and case LISTS, read only: agent/client:view.own, :view.all and agent/case:view.own, :view.all (the scope
--     pair that decides which rows a list shows, SA-6-24). Not agent/case:show or agent/client:show (no detail), no
--     create, edit or export, no form, document, invoice, payment, money-report or settings key.
-- Every key here is GENERAL in the catalogue: the role brings no MONEY or LICENCE key.
-- Rollback (in this order): end any live platform_role_grant of SALES_INTAKE and revoke open invitations naming it
--   (Team, with a reason); then DELETE FROM "platform_role_permission" WHERE role = 'SALES_INTAKE'; and delete this
--   folder's row from _prisma_migrations.
INSERT INTO "platform_role_permission" ("role", "permission_key") VALUES
  ('SALES_INTAKE', 'agent/prospect:show'), ('SALES_INTAKE', 'agent/prospect:view.own'), ('SALES_INTAKE', 'agent/prospect:view.all'),
  ('SALES_INTAKE', 'agent/prospect:create'), ('SALES_INTAKE', 'agent/prospect:edit'), ('SALES_INTAKE', 'agent/prospect:log-call'),
  ('SALES_INTAKE', 'agent/prospect:lose'), ('SALES_INTAKE', 'agent/prospect:sequence'), ('SALES_INTAKE', 'agent/conflict:check'),
  ('SALES_INTAKE', 'agent/booking:list'), ('SALES_INTAKE', 'agent/booking:create'), ('SALES_INTAKE', 'agent/booking:edit'),
  ('SALES_INTAKE', 'agent/booking-event-type:list'),
  ('SALES_INTAKE', 'agent/retainer:list'), ('SALES_INTAKE', 'agent/retainer:show'), ('SALES_INTAKE', 'agent/retainer:draft'),
  ('SALES_INTAKE', 'agent/retainer:send'),
  ('SALES_INTAKE', 'agent/client:view.own'), ('SALES_INTAKE', 'agent/client:view.all'),
  ('SALES_INTAKE', 'agent/case:view.own'), ('SALES_INTAKE', 'agent/case:view.all');
