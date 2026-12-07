// PF-120 part 3b (R1.120; SA-5-48, -21, -22, -50; P-916): our console's Templates page, the catalogue. Part 1's
// `GET /api/system/templates` read once and filtered in the browser (kind, module, channel and a search; the filters live in
// the address): each template's kind, module, channels, the version firms get per channel ("Not published" otherwise) and a
// Draft tag. A name opens its workspace (template-page.tsx). Without the list key: the console's no-key words, nothing asked.
import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Pill, Select, Table } from "@/components/ui/controls";
import { SystemFrame, takeArrival, useSystemStaff } from "./frame";
import { systemApi, SystemApiError, useSystemToken } from "./session";
import { NOT_YOURS } from "./placeholders/sections";
import { CHANNEL_WORDS, CHANNELS, filterTemplates, KIND_WORDS, KINDS, publishedWords, TEMPLATE_KEYS, TemplateList, TEMPLATES_COPY as C } from "./templates-contract";

export const templatesQueryKey = (token: string | null) => ["sys", "templates", token] as const;

function TemplatesBody() {
  const token = useSystemToken(), me = useSystemStaff();
  const [params, setParams] = useSearchParams();
  const may = me.keys.includes(TEMPLATE_KEYS.list);
  const list = useQuery({ queryKey: templatesQueryKey(token), enabled: !!token && may, retry: false, refetchOnWindowFocus: false, queryFn: async () => TemplateList.parse(await systemApi("/templates")) });
  const put = (k: string, v: string | null) => setParams((old) => { const p = new URLSearchParams(old); if (v) p.set(k, v); else p.delete(k); return p; }, { replace: true });
  const [q, setQ] = React.useState(params.get("q") ?? "");
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { if (list.data && takeArrival()) heading.current?.focus(); }, [!!list.data]);   // eslint-disable-line react-hooks/exhaustive-deps -- the first answer after a sign-in
  const title = <header><h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">{C.title}</h1><p className="mt-1 text-sm text-text-muted">{C.lead}</p></header>;
  if (!may) return <div className="mx-auto flex max-w-7xl flex-col gap-4" data-templates-page>{title}<Notice tone="warn"><span data-not-yours="/system/templates">{NOT_YOURS}</span></Notice></div>;
  const refused = list.error instanceof SystemApiError ? list.error : null;
  if (list.isError) return <div className="mx-auto flex max-w-7xl flex-col gap-4" data-templates-page>{title}
    <Notice tone="danger" title={refused?.status === 403 ? "Not available" : refused?.problem.title ?? "Not available"} action={refused?.status === 403 ? null : <Button variant="outline" size="sm" onClick={() => void list.refetch()}>Retry</Button>}>
      <span data-templates-error>{refused ? refused.message : C.loadFailed}</span></Notice></div>;
  if (!list.data) return <div className="mx-auto flex max-w-7xl flex-col gap-4" data-templates-page>{title}<p role="status" className="text-sm text-text-muted" data-loading>Loading the templates…</p></div>;
  const all = list.data.templates;
  const f = { kind: params.get("kind"), module: params.get("module"), channel: params.get("channel"), q: params.get("q") };
  const rows = filterTemplates(all, f);
  const modules = [...new Set(all.map((t) => t.owningModule))].sort((a, b) => a.localeCompare(b));
  const filtered = !!(f.kind || f.module || f.channel || f.q);
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4" data-templates-page>
      {title}
      {all.length ? <div className="flex flex-wrap items-end gap-3" role="group" aria-label="Filters">
        <Field label="Search" className="w-64"><Input value={q} placeholder="Name or key" data-filter="q" onChange={(e) => setQ(e.target.value)}
          onBlur={() => put("q", q.trim() || null)} onKeyDown={(e) => { if (e.key === "Enter") put("q", q.trim() || null); }} /></Field>
        <Field label="Kind" className="w-52"><Select value={f.kind ?? ""} onChange={(e) => put("kind", e.target.value || null)} data-filter="kind">
          <option value="">All kinds</option>{KINDS.map((k) => <option key={k} value={k}>{KIND_WORDS[k]} ({all.filter((t) => t.kind === k).length})</option>)}</Select></Field>
        <Field label="Module" className="w-48"><Select value={f.module ?? ""} onChange={(e) => put("module", e.target.value || null)} data-filter="module">
          <option value="">All modules</option>{modules.map((m) => <option key={m} value={m}>{m}</option>)}</Select></Field>
        <Field label="Channel" className="w-40"><Select value={f.channel ?? ""} onChange={(e) => put("channel", e.target.value || null)} data-filter="channel">
          <option value="">All channels</option>{CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_WORDS[c]}</option>)}</Select></Field>
      </div> : null}
      {!all.length ? <p data-templates-empty className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">{C.empty}</p>
        : !rows.length ? <div data-templates-no-match className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">
          <p>{C.noMatch}</p><Button variant="outline" size="sm" onClick={() => { setQ(""); setParams(new URLSearchParams(), { replace: true }); }} data-clear-filters>Clear filters</Button></div>
          : <Table label="Templates" head={["Name", "Kind", "Module", "Channels", "Published", "Draft"]}>
            {rows.map((t) => { const pub = publishedWords(t); return <tr key={t.key} data-template-row={t.key}>
              <td className="min-w-56 [overflow-wrap:anywhere]"><Link to={`/system/templates/${encodeURIComponent(t.key)}`} className="font-medium text-text-link underline-offset-2 hover:underline">{t.name}</Link>
                <span className="block font-mono text-xs text-text-muted">{t.key}</span></td>
              <td data-template-kind>{KIND_WORDS[t.kind] ?? t.kind}</td>
              <td>{t.owningModule}</td>
              <td>{t.channels.map((c) => CHANNEL_WORDS[c] ?? c).join(" · ")}</td>
              <td data-template-published>{pub ?? <Pill tone="warn">{C.notPublished}</Pill>}</td>
              <td data-template-draft>{t.drafts.length ? <Pill tone="info">Draft</Pill> : null}</td>
            </tr>; })}
          </Table>}
      {all.length ? <p className="text-xs text-text-muted" data-templates-count>{filtered ? `${rows.length} of ${all.length}` : all.length} {all.length === 1 ? "template" : "templates"}</p> : null}
    </div>
  );
}

export function TemplatesPage() {
  return <SystemFrame crumbs={[{ label: C.title }]}><TemplatesBody /></SystemFrame>;
}
