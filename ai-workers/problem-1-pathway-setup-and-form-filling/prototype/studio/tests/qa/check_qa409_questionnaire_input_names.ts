// qa (15 Dec, close-by-evidence sweep S2; QA-409, Bug · Minor, C6.2 · STANDARDS accessibility: every input has a label).
// The client questionnaire's one-text-box parts ("Applicant": the person's current occupation; "Dependant(s)": how the
// person is related) drew the prompt as text and the input with no label, aria-label or name. This check opens a fresh
// Visitor visa case with a principal, a partner and a child, walks every part of Client A's questionnaire at 400 and
// 1440 px, and fails on any input, textarea or select with no accessible name. Passes on main 3896d0d92 (fixed).
// Needs Visitor visa released (the configured checkpoint). Sample data, no live AI, US$0.
//   zsh studio/tools/isolated.sh qa_409 4473 start --ttl 30 && <load the configured checkpoint as user-A> \
//     && tsx studio/tests/qa/check_qa409_questionnaire_input_names.ts 4473 xr_studio_qa_409
import { PORT, call, main, ok } from "../../acceptance/lib/m3.ts";
import { walker } from "../../acceptance/lib/browser.ts";

await main("QA-409", "every input of the client questionnaire has an accessible name", async () => {
  const vv = (((await call("GET", "/runtime/openable")).body ?? []) as { combination: string; combination_id: string; startable: boolean }[]).find((r) => /Visitor visa/.test(r.combination) && r.startable);
  ok("setup: Visitor visa is released on this copy", !!vv);
  if (!vv) return;
  const c = await call("POST", "/runtime/cases", { combinationId: vv.combination_id, reference: `QA409-${Date.now().toString(36)}`, clientActor: "user-P", principal: { displayName: "Sample Client A" } });
  const id = c.body?.id as string;
  const s = await call("POST", `/runtime/cases/${id}/people`, { role: "spouse_or_partner", displayName: "Sample Partner" });
  const k = await call("POST", `/runtime/cases/${id}/people`, { role: "child", displayName: "Sample Child" });
  ok("setup: a case with a principal, a partner and a child", c.status < 300 && s.status < 300 && k.status < 300, [c.status, s.status, k.status]);
  const w = await walker(`http://127.0.0.1:${PORT}`);
  try {
    for (const width of [400, 1440]) {
      const p = await w.open("user-P", width);
      const bad: string[] = []; let parts = 0, total = Infinity, applicant = false, related = false;
      for (let n = 1; n <= total; n++) {
        await p.goto(`/cases/${id}/questionnaire?part=${n}`); await w.settle(p, `part ${n}`);
        const head = (await p.locator("main").innerText()).match(/Part (\d+) of (\d+) · ([^\n]*)/);
        if (!head) break;
        total = Number(head[2]); parts++;
        if (await p.getByRole("textbox", { name: /current occupation/i }).count()) applicant = true;
        if (await p.getByRole("textbox", { name: /How (they are|this person is) related/i }).count()) related = true;
        const unnamed = await p.locator("main input:not([type=hidden]), main textarea, main select").evaluateAll((els) => els.filter((e) => {
          const el = e as HTMLInputElement;
          return !(el.labels?.length || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby"));
        }).map((e) => `${e.tagName.toLowerCase()}#${e.id}`));
        if (unnamed.length) bad.push(`part ${n} (${head[3]}): ${unnamed.join(", ")}`);
      }
      ok(`QA-409 at ${width} px: every part walked (${parts} of ${total})`, parts > 0 && parts === total, parts);
      ok(`QA-409 at ${width} px: the occupation box and the "how related" box are labelled`, applicant && related, { applicant, related });
      ok(`QA-409 at ${width} px: no input, textarea or select without an accessible name`, bad.length === 0, bad.slice(0, 5));
    }
    ok("QA-409 no page error", w.errors.length === 0, w.errors.slice(0, 3));
  } finally { await w.close(); }
});
