-- CP1-ACTIVITY (BACKLOG row CP1-ACTIVITY; R1.62; CR-647, CP-1-89; schema file prisma/schema/front-office-activity.prisma,
-- owner front office): one new kind on the client's progress stream, VIEW_DOCUMENT (a client opened their documents
-- list). Additive: one enum value; no table, row, check, trigger or function is changed. The new value is never used in
-- this transaction. Rollback: rollback.sql in this folder (stops in words if a VIEW_DOCUMENT event is kept).
ALTER TYPE "FoPortalActivityKind" ADD VALUE IF NOT EXISTS 'VIEW_DOCUMENT';
