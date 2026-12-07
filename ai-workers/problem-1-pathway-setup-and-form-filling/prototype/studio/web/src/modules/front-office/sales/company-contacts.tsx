// FO-4c (concept fo-4-sales addendum-fo-4c S2; AG-2-77 rules 3-5; FO-2b's `GET|POST companies/:id/contacts`): a Corporate
// prospect's company and its live contacts, each with its role, on the prospect page (an Individual prospect has none).
// Add contact (key agent/prospect:edit) is a right panel: a name, an email or phone, and a role. A person who may already
// be on file is answered 409 KNOWN_PERSON: the panel offers "Use this person" (one the adder may open) and always "Add as
// new"; nothing is saved until the adder chooses. One role per person once; one primary contact per company (the Primary
// choice is off while one exists: AG-2-77 rule 6's Make primary is a later part, as are Change role and End).
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button, Field, Input, Notice, Panel, Pill, Select } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { CompanyContacts, CONTACT_ROLES, KnownMatches, ROLE_WORDS } from "./contract";
import { staffApi, StaffApiError } from "./session";
import { sureOr } from "@/components/ui/confirm-dialog";   // IR-15: the app's own confirm, not window.confirm

/** `POST companies/:id/contacts` answers the new link's id with the company's contacts. */
const AddedContact = CompanyContacts.extend({ id: z.string() });
const EMPTY = { givenNames: "", familyName: "", email: "", phone: "", role: "" };
type Form = typeof EMPTY;
type Choice = { personId?: string; confirmedNew?: true };
/** The panel's own checks before anything is sent (the server's words for the same refusals). */
function check(f: Form): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.givenNames.trim()) e.givenNames = "Enter the given name.";
  if (!f.email.trim() && !f.phone.trim()) e.email = "Add an email or a phone number.";
  if (!f.role) e.role = "Choose a role.";
  return e;
}

function AddContactPanel({ companyId, company, hasPrimary, open, onOpenChange, returnFocus }: { companyId: string; company: string; hasPrimary: boolean; open: boolean; onOpenChange: (o: boolean) => void; returnFocus: () => HTMLElement | null }) {
  const qc = useQueryClient(), toast = useToast();
  const [f, setF] = React.useState<Form>(EMPTY);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [matches, setMatches] = React.useState<z.infer<typeof KnownMatches> | null>(null);
  const sending = React.useRef(false);   // one Add at a time, also for two clicks in one frame
  const matchBox = React.useRef<HTMLDivElement>(null);
  // The keyboard lands on the choice once the box shows (break m5), after the browser has moved focus off the switched-off button.
  React.useEffect(() => { if (!matches) return; const t = setTimeout(() => matchBox.current?.focus(), 50); return () => clearTimeout(t); }, [matches]);
  const add = useMutation({
    mutationFn: async (c: Choice) => AddedContact.parse(await staffApi(`/front-office/companies/${encodeURIComponent(companyId)}/contacts`, { method: "POST", json: c.personId ? { role: f.role, personId: c.personId } : {
      role: f.role, givenNames: f.givenNames.trim(), familyName: f.familyName.trim() || undefined, email: f.email.trim() || undefined, phone: f.phone.trim() || undefined, ...c,
    } })),
    onSuccess: ({ id: added, ...out }) => {
      qc.setQueryData(["fo", "company-contacts", companyId], out);
      // The person linked: the list's newest line for this link (a picked person keeps their own name, break m2).
      const who = out.contacts.find((x) => x.id === added)?.name ?? (f.givenNames.trim() || "The contact");
      toast.push({ tone: "ok", text: `${who} added to ${company} as ${ROLE_WORDS[f.role] ?? f.role}.` });
      onOpenChange(false);
    },
    onError: (e) => {
      if (e instanceof StaffApiError && e.problem.code === "KNOWN_PERSON") { const m = KnownMatches.safeParse(e.problem.matches); setMatches(m.success ? m.data : [{ personId: null, name: "A person you cannot see" }]); return; }
      if (e instanceof StaffApiError && e.problem.fields && Object.keys(e.problem.fields).length) { setErrors(e.problem.fields); return; }
      setErrors({ form: e instanceof StaffApiError ? e.message : "Could not add the contact. Please try again." });
    },
    onSettled: () => { sending.current = false; },
  });
  const send = (c: Choice = {}) => {
    if (sending.current) return;
    const e = c.personId ? (f.role ? {} : { role: "Choose a role." }) : check(f);
    setErrors(e);
    if (Object.keys(e).length) { setTimeout(() => document.querySelector<HTMLElement>("[data-add-contact] [aria-invalid=true]")?.focus(), 0); return; }
    sending.current = true; add.mutate(c);
  };
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setF({ ...f, [k]: e.target.value });
    if (k !== "role") setMatches(null);   // a match was for the details as they were
    if (errors[k] || errors.form) setErrors({ ...errors, [k]: "", form: "" });
  };
  const err = (k: string) => errors[k] || null;
  return (
    <Panel open={open} returnFocus={returnFocus} onOpenChange={(o) => { if (!add.isPending) onOpenChange(o); }} title="Add contact" description={`A person at ${company}, with their role.`}
      confirmClose={() => !add.isPending && sureOr(Object.values(f).every((v) => !v.trim()), { message: "Discard this contact?", detail: "What you typed is not saved." })}
      footer={<>
        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={add.isPending}>Cancel</Button>
        <Button type="button" busy={add.isPending && !matches} disabled={!!matches} title={matches ? "Choose above: use the person on file, or add as new." : undefined} onClick={() => send()}>Add contact</Button>
      </>}>
      <form data-add-contact noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (!matches) send(); }}>
        <fieldset disabled={add.isPending} className="flex flex-col gap-3">
          {errors.form ? <Notice tone="danger" title={errors.form} /> : null}
          <Field label="Given names" error={err("givenNames")}><Input autoComplete="off" maxLength={100} value={f.givenNames} onChange={set("givenNames")} /></Field>
          <Field label="Family name (optional)" error={err("familyName")}><Input autoComplete="off" maxLength={100} value={f.familyName} onChange={set("familyName")} /></Field>
          <Field label="Email" hint={err("email") ? undefined : "An email or a phone number is needed."} error={err("email")}><Input type="email" autoComplete="off" maxLength={254} value={f.email} onChange={set("email")} /></Field>
          <Field label="Phone" error={err("phone")}><Input type="tel" inputMode="tel" autoComplete="off" maxLength={40} value={f.phone} onChange={set("phone")} /></Field>
          <Field label="Role" error={err("role")} hint={err("role") ? undefined : hasPrimary ? "The company has a primary contact already." : undefined}>
            <Select value={f.role} onChange={set("role")}>
              <option value="">Choose a role</option>
              {CONTACT_ROLES.map((r) => <option key={r} value={r} disabled={r === "PRIMARY" && hasPrimary}>{ROLE_WORDS[r]}</option>)}
            </Select>
          </Field>
        </fieldset>
        {matches ? (
          <div data-known-person role="status" tabIndex={-1} ref={matchBox} className="flex flex-col gap-2 rounded-lg border border-border p-3 text-sm outline-none focus:ring-[3px] focus:ring-ring/50">
            <p className="font-medium">This person may already be on file. Nothing is saved until you choose.</p>
            {matches.map((m, i) => m.personId ? (
              <div key={m.personId} className="flex flex-wrap items-center justify-between gap-2">
                <span data-match-line className="[overflow-wrap:anywhere]">Possible match: {m.name}</span>
                <Button type="button" size="sm" variant="outline" busy={add.isPending && add.variables?.personId === m.personId} onClick={() => send({ personId: m.personId! })}>Use this person</Button>
              </div>
            ) : <p key={i} data-match-line className="text-text-muted">Possible match with a record you cannot open — ask a manager.</p>)}
            <div className="flex justify-end"><Button type="button" size="sm" busy={add.isPending && !!add.variables?.confirmedNew} onClick={() => send({ confirmedNew: true })}>Add as new</Button></div>
          </div>
        ) : null}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Panel>
  );
}

/** The company and its contacts on a Corporate prospect's page. */
export function CompanyContactsSection({ companyId, mayEdit }: { companyId: string; mayEdit: boolean }) {
  const contacts = useQuery({ queryKey: ["fo", "company-contacts", companyId], queryFn: async () => CompanyContacts.parse(await staffApi(`/front-office/companies/${encodeURIComponent(companyId)}/contacts`)) });
  const [adding, setAdding] = React.useState(false), [n, setN] = React.useState(0);   // a fresh panel each time it opens
  const opener = React.useRef<HTMLButtonElement>(null);   // focus goes back to Add contact when the panel closes (break M1, WCAG 2.4.3)
  const c = contacts.data;
  return (
    <section aria-labelledby="fo-company" data-company-contacts className="rounded-xl border border-border bg-surface-raised p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="fo-company" className="text-sm font-semibold">Company and contacts</h2>
        {mayEdit && c ? <Button ref={opener} size="sm" variant="outline" data-add-contact-open onClick={() => { setN((x) => x + 1); setAdding(true); }}>Add contact</Button> : null}
      </div>
      {contacts.isPending ? <p className="mt-2 text-sm text-text-muted">Loading the contacts…</p>
        : contacts.isError ? <p role="alert" className="mt-2 text-sm text-text-danger">{contacts.error instanceof StaffApiError ? contacts.error.message : "Could not load the contacts."} <Button variant="link" size="sm" onClick={() => contacts.refetch()}>Try again</Button></p>
        : (
          <>
            <p className="mt-2 text-sm"><span className="text-text-muted">Company: </span><span data-company-name className="font-medium [overflow-wrap:anywhere]">{c!.company.name}</span></p>
            {c!.contacts.length ? (
              <ul className="mt-2 flex flex-col divide-y divide-border">
                {c!.contacts.map((x) => (
                  <li key={x.id} data-contact className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{x.name}</span>
                    <Pill tone={x.role === "PRIMARY" ? "info" : "neutral"}><span data-contact-role>{ROLE_WORDS[x.role] ?? x.role}</span></Pill>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-text-muted">No contacts yet.{mayEdit ? " Add the person you deal with." : ""}</p>}
            {mayEdit ? <AddContactPanel key={n} companyId={companyId} company={c!.company.name} hasPrimary={c!.contacts.some((x) => x.role === "PRIMARY")} open={adding} onOpenChange={setAdding} returnFocus={() => opener.current} /> : null}
          </>
        )}
    </section>
  );
}
