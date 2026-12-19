// INVOICE-BUILDER (FO-7s1 part 2, R1.56, QA-1549; concept screens/fo-7s-money/concept-invoices.md (b) "Builder", steps 1-2):
// "New invoice" on Invoices opens this right panel: Bill to (FO-7q part 3's won-party search: clients only, never a prospect,
// AG-6-1 r1) and the currency, or, opened from a signed retainer's page (`?retainer=<id>`), that retainer's client with its fee
// rows. Create is FO-7b's POST …/money/invoices (agent/invoice:create); the page then opens the draft, where lines are added
// (add-line.tsx) and the case is chosen (case-picker.tsx). The server decides everything: which rows a retainer bills (an
// "On signing" deposit row only when named, and this panel names none: the retainer read carries no row ids, a question on
// the PR), the currency of a retainer's draft (CAD) and every refusal, shown in its own words. One click makes one draft.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button, Field, Input, Notice, Panel, Select } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { sureOr } from "@/components/ui/confirm-dialog";
import { Made, money, PartyHits, type PartyHit } from "./contract";
import { useShortfall } from "../trust/state";   // review I1: the deposit row's words follow the trust state (concept (b) step 2)

/** The parts of FO-5's retainer read the panel shows (`GET /api/front-office/retainers/:id`). */
const RetainerRead = z.object({
  id: z.string(), status: z.string(), subject: z.string(), companyId: z.string().nullable().optional(), signerPersonId: z.string().nullable(),
  prospect: z.object({ number: z.string() }).nullable(),
  version: z.object({ values: z.record(z.string(), z.unknown()), fees: z.array(z.object({ label: z.string(), amountMinor: z.string().nullable(), currency: z.string(), when: z.string() })) }),
});
const SIGNED = ["SIGNED", "SIGNED_OFFLINE"];
/** Break m1: the words follow the retainer's own state (FO-5's statuses); a closed one is never told "until signed". */
const UNSIGNED_TITLE: Record<string, string> = { WITHDRAWN: "This retainer was withdrawn", DECLINED: "This retainer was declined", EXPIRED: "This retainer expired" };
const UNSIGNED_WORDS: Record<string, string> = {
  WITHDRAWN: "Nothing can be billed from it.", DECLINED: "Nothing can be billed from it.", EXPIRED: "Nothing can be billed from it.",
  CLIENT_SIGNED: "The client has signed; its fees can be billed from it once the firm signs too.",
};

/** Fresh on every open: the list mounts it with a new key each time (no reset effect). */
type Props = { open: boolean; onOpenChange: (o: boolean) => void; retainerId: string | null; returnFocus: () => HTMLElement | null };

export function NewInvoicePanel({ open, onOpenChange, retainerId, returnFocus }: Props) {
  const token = useStaffToken(), nav = useNavigate(), toast = useToast();
  const [typed, setTyped] = React.useState(""), [term, setTerm] = React.useState(""), [party, setParty] = React.useState<PartyHit | null>(null);
  const [currency, setCurrency] = React.useState<"CAD" | "USD">("CAD");
  const [problem, setProblem] = React.useState<string | null>(null), [partyError, setPartyError] = React.useState<string | null>(null), [busy, setBusy] = React.useState(false);
  const sending = React.useRef(false), change = React.useRef<HTMLButtonElement>(null), search = React.useRef<HTMLInputElement>(null);   // re-check N3: Change puts the focus back in the search
  const trust = useShortfall(open && !!retainerId);   // succeeds only while trust shows (FO-7v), the Money menu's own probe; the deposit words wait for its answer (re-review Nit B)
  React.useEffect(() => { const t = setTimeout(() => setTerm(typed.trim()), 250); return () => clearTimeout(t); }, [typed]);
  const ret = useQuery({ queryKey: ["fo", "money", "builder-retainer", token, retainerId], enabled: open && !!token && !!retainerId, retry: false,
    queryFn: async () => RetainerRead.parse(await staffApi(`/front-office/retainers/${encodeURIComponent(retainerId!)}`)) });
  const hits = useQuery({ queryKey: ["fo", "money", "parties", token, term], enabled: open && !!token && !retainerId && term.length >= 2 && !party, retry: false,
    queryFn: async () => PartyHits.parse(await staffApi(`/front-office/money/parties?q=${encodeURIComponent(term)}`)) });
  // Break M1: opened from a retainer, the panel only ever bills that retainer (its id is always sent, so the server's own
  // retainer checks run: signed, this firm, its client). It never starts a typed draft for the retainer's signer, who may be
  // a prospect: a typed draft is made from Invoices › New invoice, whose search lists won clients only.
  const r = ret.data, signed = !!r && SIGNED.includes(r.status), fromRetainer = !!retainerId && signed;
  const retainerClient = r ? (r.subject === "COMPANY" && r.companyId ? { companyId: r.companyId } : r.signerPersonId ? { personId: r.signerPersonId } : null) : null;
  const clientName = r ? String(r.version.values[r.subject === "COMPANY" ? "company.name" : "client.name"] ?? "") || "the retainer's client" : null;
  const dirty = !!typed || !!party;
  const create = async () => {
    if (sending.current) return;   // a double click makes one draft (the button is also busy)
    setProblem(null); setPartyError(null);
    if (retainerId && !fromRetainer) return;   // Start draft is disabled then too
    const who = retainerId ? retainerClient : party ? (party.kind === "PERSON" ? { personId: party.id } : { companyId: party.id }) : null;
    if (!who) { if (retainerId) setProblem("This retainer names no client to bill. Open it and check its signer."); else setPartyError("Choose a client to bill."); return; }
    sending.current = true; setBusy(true);
    try {
      const made = Made.parse(await staffApi(`/front-office/money/invoices`, { method: "POST", json: { ...who, ...(fromRetainer ? { retainerId } : { currency }) } }));
      toast.push({ tone: "ok", text: fromRetainer ? "Draft invoice started from the signed retainer." : "Draft invoice started." });
      onOpenChange(false);
      nav(`/money/invoices/${made.id}`);
    } catch (x) { setProblem(x instanceof StaffApiError ? x.message : "Nothing was saved. Please try again."); }
    finally { sending.current = false; setBusy(false); }
  };
  const fees = r?.version.fees ?? [];
  return (
    <Panel open={open} onOpenChange={onOpenChange} returnFocus={returnFocus} confirmClose={() => sureOr(!dirty, "Discard this new invoice?")}
      title="New invoice" description="Starts a draft. It is numbered only when you issue it."
      footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button><Button type="submit" form="new-invoice-form" busy={busy} disabled={!!retainerId && !fromRetainer} data-new-invoice-create>Start draft</Button></>}>
      <form id="new-invoice-form" className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); void create(); }}>
        {problem ? <Notice tone="danger" title="Not started"><span data-new-invoice-problem>{problem}</span></Notice> : null}
        {retainerId ? (
          ret.isError ? <Notice tone="danger" title="Could not read the retainer"><span data-builder-retainer-error>{ret.error instanceof StaffApiError ? ret.error.message : "Please reload the page."}</span></Notice>
            : !r ? <p className="text-sm text-text-muted" role="status">Reading the retainer…</p> : (
              <>
                <div className="text-sm"><span className="text-xs font-medium text-text-muted">Bill to</span><p className="font-medium [overflow-wrap:anywhere]" data-builder-client>{clientName} <span className="text-xs font-normal text-text-muted">(as named on the retainer)</span></p>{r.prospect ? <p className="text-xs text-text-muted">From prospect {r.prospect.number}</p> : null}</div>
                {!signed ? <Notice tone="warn" title={UNSIGNED_TITLE[r.status] ?? "This retainer isn't signed"}><span data-builder-unsigned={r.status}>{UNSIGNED_WORDS[r.status] ?? "Its fees can be billed from it only once it is signed."} A typed invoice is started from New invoice on Invoices, for a client only (a prospect is billed once won).</span></Notice> : (
                  <>
                    <p className="text-sm" data-builder-from-retainer>The draft starts from this signed retainer: its fee rows with an amount not billed yet become the first lines, in CAD. A deposit row is never copied. You can add typed lines on the draft.</p>
                    <ul className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm" aria-label="The retainer's fee rows" data-builder-fees>
                      {fees.map((f, i) => (
                        <li key={i} className="flex flex-wrap justify-between gap-2 px-3 py-2" data-builder-fee={f.when}>
                          <span className="[overflow-wrap:anywhere]">{f.label}{f.when === "ON_SIGNING" && !trust.isPending ? <DepositWords trustShows={trust.isSuccess} party={retainerClient} /> : null}</span>
                          <span className="tabular-nums">{f.amountMinor === null ? "No amount" : money(Number(f.amountMinor), f.currency)}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )
        ) : (
          <>
            <Field label="Bill to" error={partyError} hint="Only clients appear here; a prospect can't be invoiced.">
              {party ? (
                <div className="flex min-h-9 flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-1.5 text-sm" data-builder-party={party.kind}>
                  <span className="font-medium [overflow-wrap:anywhere]">{party.name}<span className="ml-1 text-xs font-normal text-text-muted">{party.kind === "COMPANY" ? "Company" : "Person"}</span></span>
                  <Button ref={change} type="button" variant="link" size="sm" onClick={() => { setParty(null); setTyped(""); requestAnimationFrame(() => search.current?.focus()); }} data-builder-party-change>Change</Button>
                </div>
              ) : <Input ref={search} value={typed} onChange={(e) => { setTyped(e.target.value); setPartyError(null); }} placeholder="Type 2 letters of the name" autoComplete="off" data-builder-search />}
            </Field>
            {!party && term.length >= 2 ? (
              hits.isError ? <p className="text-sm text-danger" data-builder-search-error>{hits.error instanceof StaffApiError ? hits.error.message : "Could not search. Try again."}</p>
                : !hits.data ? <p className="text-sm text-text-muted" role="status">Searching…</p>
                  : !hits.data.items.length ? <p className="text-sm text-text-muted" role="status" data-builder-no-match>No client matches "{term}".</p>
                    : <ul className="flex flex-col divide-y divide-border rounded-lg border border-border" aria-label="Matching clients" data-builder-hits>
                      {hits.data.items.map((h) => <li key={`${h.kind}:${h.id}`}><button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px]" onClick={() => { setParty(h); requestAnimationFrame(() => change.current?.focus()); }} data-builder-hit={h.name}><span className="[overflow-wrap:anywhere]">{h.name}</span><span className="text-xs text-text-muted">{h.kind === "COMPANY" ? "Company" : "Person"}</span></button></li>)}
                    </ul>
            ) : null}
            <Field label="Currency" hint="Every line of an invoice is in this one currency."><Select value={currency} onChange={(e) => setCurrency(e.target.value === "USD" ? "USD" : "CAD")} data-builder-currency><option value="CAD">CAD</option><option value="USD">USD</option></Select></Field>
          </>
        )}
      </form>
    </Panel>
  );
}

/** Review I1 (concept (b) step 2): a deposit row ("On signing") is never copied onto an invoice from here. While trust shows,
 *  the deposit is asked for from trust: the words say so and link to the client's Money page, where New trust request is.
 *  Otherwise it is billed later like any fee, as a typed line on the draft (the server copies a deposit row only when its id
 *  is named, and the retainer read carries no row ids: Question 2 on the PR). */
export function DepositWords({ trustShows, party }: { trustShows: boolean; party: { personId: string } | { companyId: string } | null }) {
  const to = party ? ("personId" in party ? `/money/parties/person/${party.personId}` : `/money/parties/company/${party.companyId}`) : null;
  return trustShows
    ? <span className="block text-xs text-text-muted" data-builder-deposit="trust">This row is a deposit: request it from trust instead.{to ? <> <Link to={to} className="text-text-link underline underline-offset-2" data-builder-deposit-link>New trust request on the client's Money page</Link></> : null}</span>
    : <span className="block text-xs text-text-muted" data-builder-deposit="no-trust">A deposit ("On signing"): not copied from here. Bill it after the work as a typed Fee line on the draft.</span>;
}
