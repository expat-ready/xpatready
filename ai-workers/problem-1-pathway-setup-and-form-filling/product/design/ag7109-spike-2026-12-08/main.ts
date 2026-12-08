// AG7109-0 spike only (not app code): a bare viewer over the engine's browser worker. Draws text, boxes and the
// text, date and choice boxes; edits autosave as engine ops; Check form presses the form's own Validate; Save copy downloads.
const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
let id = 0; const waits = new Map<number, (m: any) => void>();
w.onmessage = (e) => { const m = e.data; const f = waits.get(m.id); if (f) { waits.delete(m.id); f(m); } };
const ask = (body: any, transfer: any[] = []) => new Promise<any>((res) => { const i = ++id; waits.set(i, res); w.postMessage({ v: 2, id: i, ...body }, transfer); });
const st = (s: string) => ((document.getElementById('status')!).textContent = s);
const log: any[] = []; (window as any).spike = { log, edits: [] as any[] };
const host = { name: 'spike-viewer', appType: 'spike', version: '0', variation: 'none', platform: 'web', language: 'en' };
const pack = { validateButton: 'Page1.ButtonsHeader.ValidateButton[0]', validatedFlag: 'Page1.PersonalDetails.ApplicationValidatedFlag', validatedValue: 'Yes', firstMissingField: 'globFirstField', barcodes: 'Barcodes', clearButton: 'Page1.ButtonsHeader.ValidateButton[1]' };
const S = 1.4;
function draw(tree: any) {
  const root = document.getElementById('pages')!; root.innerHTML = '';
  for (const p of tree.pages) {
    const pg = document.createElement('div'); pg.className = 'page'; pg.dataset.page = String(p.index);
    pg.style.width = p.widthPt * S + 'px'; pg.style.height = p.heightPt * S + 'px';
    for (const it of p.items) {
      if (it.kind === 'text') for (const ln of it.lines) { const d = document.createElement('div'); d.className = 't';
        d.style.left = ln.xPt * S + 'px'; d.style.top = (ln.yBaselinePt - (ln.runs[0]?.sizePt ?? 8)) * S + 'px'; d.style.fontSize = (ln.runs[0]?.sizePt ?? 8) * S + 'px';
        d.textContent = ln.runs.map((r: any) => r.text).join(''); pg.appendChild(d); }
      else if (it.kind === 'box' && it.edges?.length) { const d = document.createElement('div'); const r = it.rect;
        Object.assign(d.style, { left: r.xPt * S + 'px', top: r.yPt * S + 'px', width: r.widthPt * S + 'px', height: r.heightPt * S + 'px', border: '0.5px solid #888' }); pg.appendChild(d); }
      else if (it.kind === 'field' && it.presence === 'visible' && ['textEdit', 'numericEdit', 'dateTimeEdit', 'choiceList'].includes(it.widget)) {
        const d = document.createElement('div'); const r = it.contentRect; d.className = 'f' + (it.access === 'open' ? '' : ' ro');
        Object.assign(d.style, { left: r.xPt * S + 'px', top: r.yPt * S + 'px', width: Math.max(r.widthPt, 8) * S + 'px', height: Math.max(r.heightPt, 8) * S + 'px' });
        let el: HTMLInputElement | HTMLSelectElement;
        if (it.widget === 'choiceList' && it.items) { el = document.createElement('select'); for (const o of [{ value: '', label: '' }, ...it.items]) { const op = document.createElement('option'); op.value = o.value; op.textContent = o.label; el.appendChild(op); } }
        else { el = document.createElement('input'); if (it.maxChars) (el as HTMLInputElement).maxLength = it.maxChars; }
        el.value = it.value; el.dataset.som = it.som; el.title = it.som; el.disabled = it.access !== 'open'; if (it.ariaLabel) el.setAttribute('aria-label', it.ariaLabel);
        el.addEventListener('change', () => edit(it.som, it.value, el.value)); d.appendChild(el); pg.appendChild(d);
      }
    }
    root.appendChild(pg);
  }
}
async function edit(som: string, before: string, value: string) {
  st('saving edit…'); const op = { kind: 'setValue', som, value, at: Date.now(), answers: [] };
  const r = await ask({ kind: 'op', op }); (window as any).spike.lastApplied = r;
  if (r.kind === 'applied') { log.push(op); (window as any).spike.edits.push({ som, before, after: value, at: new Date(op.at).toISOString() }); if (r.renderTree) draw(r.renderTree); st('saved (autosave: op ' + r.opCount + ')'); }
  else st('edit refused: ' + r.kind + ' ' + JSON.stringify(r.reason ?? r.message ?? r.call));
}
document.getElementById('check')!.onclick = async () => {
  st('checking…'); const op = { kind: 'validate', at: Date.now(), answers: [] }; const r = await ask({ kind: 'op', op }); (window as any).spike.check = r;
  if (r.kind === 'applied') { log.push(op); if (r.renderTree) draw(r.renderTree); const v = r.validation; st(v?.complete ? 'Check form: complete (flag ' + v.flag + ')' : 'Check form: stops at ' + v?.firstMissingField + ' — ' + (r.messages?.[0]?.text ?? '')); }
  else if (r.kind === 'answerRequired') st('Check form asks: ' + r.call.text);
  else st('Check form: ' + r.kind + ' ' + JSON.stringify(r.reason ?? r.message));
};
document.getElementById('save')!.onclick = async () => {
  st('writing…'); const r = await ask({ kind: 'download', at: Date.now() }); (window as any).spike.download = { kind: r.kind, validated: r.validated, code: r.code, message: r.message, reason: r.reason };
  if (r.kind === 'downloaded') { if (r.op) log.push(r.op); const b = new Blob([r.bytes], { type: 'application/pdf' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'imm5257-edited.pdf'; document.body.appendChild(a); a.click(); st('saved copy (validated ' + r.validated + ')'); }
  else st('save failed: ' + JSON.stringify(r));
};
(async () => {
  const name = new URLSearchParams(location.search).get('pdf') ?? 'form.pdf'; const usePack = !new URLSearchParams(location.search).has('nopack');
  const bytes = new Uint8Array(await (await fetch('/' + name)).arrayBuffer()); const t0 = performance.now();
  const r = await ask({ kind: 'open', pdf: bytes, ...(usePack ? { pack } : {}), host, timezone: 'America/Toronto', at: Date.now(), answers: [], ops: [] }, [bytes.buffer]);
  (window as any).spike.tree = r.renderTree; (window as any).spike.open = { kind: r.kind, ms: Math.round(performance.now() - t0), code: r.code, message: r.message, reason: r.reason, call: r.call, pages: r.renderTree?.pages.length, report: r.report, fields: r.renderTree ? r.renderTree.pages.flatMap((p: any) => p.items.filter((i: any) => i.kind === 'field')).length : 0 };
  if (r.kind === 'opened') { draw(r.renderTree); st('opened: ' + r.renderTree.pages.length + ' pages'); } else st('cannot open for editing: ' + JSON.stringify(r.code ?? r.kind) + ' ' + (r.message ?? r.reason?.message ?? r.call?.text ?? ''));
  (window as any).spike.ready = true;
})();
