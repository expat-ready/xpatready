// PF-4bs-2s (R1.5): My account › Profile's "Two-step sign-in" line from GET /api/platform/me/account's `twoStep` (read from
// the sign-in provider: on Cognito the pool, provider.ts twoStep), one pure function so a check reads the same words.
const METHOD: Record<string, string> = { TOTP: "On (authenticator app)" };
const plain = (code: string) => (code.charAt(0) + code.slice(1).toLowerCase()).replace(/_/g, " ");
export function twoStepWords(t: { method: string | null } | null): string {
  if (t === null) return "Could not be read from the sign-in provider. Try again later.";
  return t.method ? METHOD[t.method] ?? `On (${plain(t.method)})` : "Not set up yet.";
}
