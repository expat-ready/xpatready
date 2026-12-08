-- Lead 58 on #5715 (Q2): a withdrawal names what made it, as `<table>:<id>` (a WhatsApp STOP reply: fo_wa_message:<id>),
-- so a STOP's withdrawal row points at the inbound message. Additive (P-823): one nullable column, no default; existing
-- rows and callers that give none keep NULL. The table's write-once trigger still refuses any later UPDATE.
ALTER TABLE "msg_consent_withdrawal" ADD COLUMN "source_ref" TEXT;
