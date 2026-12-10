Records only: no app code, no migration, no shared contract changed.

## What and why
Row **AI-STRATEGY** (founder A618; P-989 (4)-(5), P-990 D2): before any AI worker is built, choose how we build AI workers, with evidence. New page `design/ai-worker-strategy.md`:
* compares 4 approaches: graph-style frameworks (LangGraph, CrewAI); vendor agent SDKs (Claude Agent SDK, OpenAI Agents SDK, Google ADK); plain code with fixed model steps; micro agents chained by our code;
* for each one: why it is proven, how it performs, what practitioners say, its cost, and its fit with our runner (`rounds.ts`, `cost-gate.ts`, `proposals.ts`);
* turns the founder's rule ("rails made for humans that AI cannot break; AI goes around them") into six checkable rails, R1 to R6, and scores every approach on them in a fit table;
* 29 sources, each with its URL, date and a quote of under 15 words, plus our own measured cost: 101 live runs, median US$0.40.

**Recommendation:** plain code with small single-purpose AI steps on our own runner. That means no framework and no new library, so the STANDARDS §1 gate is not needed. The set-up co-pilot is est. 3–5 lane-days.
**Demo closing scene, as a concept:** the Works runs C11.2 → C4.11 → C3.1/C3.2, shown in replay at US$0, then one labelled slide. Model: Claude Opus 5.5. Tools: our own API only.

## Questions
* **Founder question:** build the co-pilot as our own guided chain, or adopt the Claude Agent SDK loop now? Recommendation: our own chain.
* **For the tech lead:** this cloud session could not reach octomind.dev, cognition.ai, simonwillison.net, langchain.com or arxiv.org, so those sources are listed as not used, and the LangSmith price is "not known". The recommendation does not depend on them.

## Checks
Done when: `design/ai-worker-strategy.md` exists with at least 4 approaches, every claim cited with URL, date and a short quote, the fit table, cost per approach, a recommendation, the demo scene's concept, model and tools, the co-pilot effort and one founder question; `check-docs.sh` exits 0; an independent reviewer in a fresh context confirms the citations and approves.
Stop after 3 tries on any failing step and report the exact error.
* `bash product/tools/check-docs.sh`: exit 0 ("docs OK").
* Reviewer (fresh context), round 1 on 8088a1360f: Changes (3 Important: run count double-counted reconverted copies; co-pilot cost sum; D tool caveat; 2 Nit). All fixed in the next commit; round 2 reviews the diff.

Duplicate check: searched BACKLOG*.md, open PRs (records PRs too), main's design/ folder and code for "AI-STRATEGY" and "ai-worker-strategy"; none (only the row itself, shaped in #6234).
Docs read: none (no new library API).
Cost: US$0 beyond the session. On the demo: nothing changes at :4400 (records only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJov4WK4LEcV3KZmTmV
