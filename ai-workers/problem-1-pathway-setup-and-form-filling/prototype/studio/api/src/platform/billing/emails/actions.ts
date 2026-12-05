// R1.91-3: the audit actions of a cancel set or undone in Stripe's portal (written by webhook.ts from Stripe's subscription,
// read by billing-emails.ts as its outbox). Their own file, so webhook.ts imports no sender (no import cycle).
export const CANCEL_SET_ACTION = "platform.subscription.cancel_set", CANCEL_UNDONE_ACTION = "platform.subscription.cancel_undone";
