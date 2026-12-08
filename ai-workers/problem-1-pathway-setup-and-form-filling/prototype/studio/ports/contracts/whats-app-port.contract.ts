// FO-11 (b), (c) (P-606 (8)): WhatsAppPort's contract (ports/whatsapp.ts), run by the fake (fakeWhatsApp) and by Meta's
// adapter against recorded Meta answers (api/src/front-office/whatsapp/meta.adapter.ts), both in tests/check_fo11_whatsapp.ts.
// The port file's promises: a sign-up code gives a token once; the number is read only inside its own account; Canada
// storage is taken when offered and said null when not (registered either way); templates come with Meta's statuses; a
// refused token is TOKEN_REVOKED, no answer TIMEOUT; an error never repeats a token or a code.
import { defineContract, expect, expectRefused } from "./contract.ts";
import { WhatsAppRefused, type WhatsAppPort } from "../whatsapp.ts";

/** What the contract drives: the port, and Meta's side as a test sets it. */
export type WhatsAppHarness = {
  port: WhatsAppPort;
  /** The account and number Meta holds for the firm. */
  account: { wabaId: string; phoneNumberId: string };
  /** A fresh code the browser would hand over after Embedded Signup (one use). */
  code(): string;
  offerCanada(on: boolean): void;
  revoke(): void;
  stall(): void;
  restore(): void;
};
export type WhatsAppHarnessMaker = () => Promise<WhatsAppHarness> | WhatsAppHarness;

const code = (c: string) => (e: unknown) => e instanceof WhatsAppRefused && e.code === c;
const quiet = (secret: string) => (e: unknown) => e instanceof Error && !e.message.includes(secret);

export const whatsAppPortContract = defineContract("WhatsAppPort", (make: WhatsAppHarnessMaker) => [
  { name: "a sign-up code gives the firm's token once; the same code again is CODE_INVALID, never repeating the code", run: async () => {
    const h = await make(), c = h.code();
    const { accessToken } = await h.port.exchangeCode(c);
    expect(accessToken.length >= 16, "a token comes back");
    await expectRefused(() => h.port.exchangeCode(c), "the code used twice", (e) => code("CODE_INVALID")(e) && quiet(c)(e));
  } },
  { name: "the number is read inside its own account; another account's id is NOT_FOUND", run: async () => {
    const h = await make(), { accessToken } = await h.port.exchangeCode(h.code());
    const n = await h.port.readNumber(accessToken, h.account.wabaId, h.account.phoneNumberId);
    expect(n.phoneNumberId === h.account.phoneNumberId && n.wabaId === h.account.wabaId && n.displayPhoneNumber.length > 0, "the number as Meta shows it", n);
    await expectRefused(() => h.port.readNumber(accessToken, "999999999999999", h.account.phoneNumberId), "a number outside the account named", code("NOT_FOUND"));
  } },
  { name: "register asks Canada storage and takes it when offered; when not, it registers without it and says null", run: async () => {
    const h = await make(), { accessToken } = await h.port.exchangeCode(h.code());
    const ca = await h.port.register(accessToken, h.account.phoneNumberId, "123456", "CA");
    expect(ca.dataRegion === "CA", "Canada storage taken", ca);
    h.offerCanada(false);
    const us = await h.port.register(accessToken, h.account.phoneNumberId, "123456", "CA");
    expect(us.dataRegion === null, "Canada not offered: null, registered all the same", us);
  } },
  { name: "a number registered with one two-step PIN refuses another as PIN_MISMATCH, never repeating either PIN", run: async () => {
    const h = await make(), { accessToken } = await h.port.exchangeCode(h.code());
    await h.port.register(accessToken, h.account.phoneNumberId, "123456", "CA");
    await h.port.register(accessToken, h.account.phoneNumberId, "123456", "CA");
    await expectRefused(() => h.port.register(accessToken, h.account.phoneNumberId, "654321", "CA"), "another PIN", (e) => code("PIN_MISMATCH")(e) && quiet("654321")(e) && quiet("123456")(e));
  } },
  { name: "templates come with Meta's statuses and body parameters; subscribe succeeds", run: async () => {
    const h = await make(), { accessToken } = await h.port.exchangeCode(h.code());
    await h.port.subscribe(accessToken, h.account.wabaId);
    const t = await h.port.templates(accessToken, h.account.wabaId);
    expect(t.some((x) => x.status === "APPROVED") && t.some((x) => x.status !== "APPROVED"), "approved and not-approved templates both listed", t);
    const approved = t.find((x) => x.status === "APPROVED")!;
    expect(approved.bodyParams >= 1 && !!approved.body, "an approved template's body and its parameter count", approved);
  } },
  { name: "a revoked token is TOKEN_REVOKED and no answer is TIMEOUT, neither repeating the token", run: async () => {
    const h = await make(), { accessToken } = await h.port.exchangeCode(h.code());
    h.revoke();
    await expectRefused(() => h.port.templates(accessToken, h.account.wabaId), "a revoked token", (e) => code("TOKEN_REVOKED")(e) && quiet(accessToken)(e));
    h.stall();
    await expectRefused(() => h.port.templates(accessToken, h.account.wabaId), "no answer", code("TIMEOUT"));
    h.restore();
    expect((await h.port.templates(accessToken, h.account.wabaId)).length > 0, "restored: templates again");
  } },
]);
