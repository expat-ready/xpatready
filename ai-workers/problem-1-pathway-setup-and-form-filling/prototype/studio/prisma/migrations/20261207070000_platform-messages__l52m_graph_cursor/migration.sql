-- L-52m (PF-19mc, the Microsoft half; Lead 47's ruling 1, 7 Dec): a connected Microsoft 365 mailbox syncs by Microsoft
-- Graph's delta query, whose saved state is an opaque token ("Save and apply the entire @odata.deltaLink URL including
-- this token", message-delta, read 7 Dec), one for Inbox and one for Sent Items. msg_mailbox.sync_cursor (TEXT) now also
-- takes that state, `graph:<inbox>:<sent>`, each a `d` ($deltatoken) or `s` ($skiptoken) and the token percent-encoded
-- (ports/mailbox.ts MailboxCursor, which also caps each token at 2,000). Only the token is stored, never the link: the
-- adapter rebuilds the address on Graph's own host, so a changed row can never send a token elsewhere. Gmail's history
-- ids read as before. PostgreSQL caps a regex bound at 255, so each token's length (its kind letter and at most 2,000
-- characters, as MailboxCursor) is checked apart (break r1 m3: the same values both ways).

ALTER TABLE "msg_mailbox" DROP CONSTRAINT "msg_mailbox_cursor_check",
  ADD CONSTRAINT "msg_mailbox_cursor_check" CHECK ("sync_cursor" IS NULL OR "sync_cursor" ~ '^[0-9]{1,30}(:[0-9]{1,30})?$'
    OR ("sync_cursor" ~ '^graph:[ds][A-Za-z0-9%._~-]+:[ds][A-Za-z0-9%._~-]+$'
        AND length(split_part("sync_cursor", ':', 2)) <= 2001 AND length(split_part("sync_cursor", ':', 3)) <= 2001));
