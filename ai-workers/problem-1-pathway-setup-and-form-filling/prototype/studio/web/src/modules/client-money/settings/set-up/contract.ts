// L-60: the firm's payment settings on Getting paid. `GET` answers any staff member whether they are saved; `POST` is the
// Owner's one set-up (step-up first; a second call changes nothing). Words: the API's refusal "Set up payments first" (FO-7t).
import { z } from "zod";

export const SETTINGS_PATH = "/front-office/money/payment-settings";
/** The one body the set-up takes: an empty body changes nothing (PF-28). */
export const SET_UP = { setUp: true } as const;
export const PaymentSettings = z.object({ saved: z.boolean(), savedAt: z.string().nullable() });
export const SetUpDone = z.object({ saved: z.literal(true), created: z.boolean(), savedAt: z.string().nullable() });
export const WORDS = {
  title: "Set up payments",
  owner: "Your firm's payment settings are not saved yet. Set them up first: then you can answer the trust question and connect card payments.",
  others: "Your firm's Owner has not set up payments yet.",
  button: "Set up payments",
  done: "Payment settings saved. You can now answer the trust question.",
  already: "Payment settings were already saved, so nothing was changed.",
  failed: "Not saved. Please try again.",
} as const;
