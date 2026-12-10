# AI-worker strategy: how we build AI workers, chosen with evidence (AI-STRATEGY, 10 Dec 2026)

Row AI-STRATEGY (founder A618; P-989 (4)-(5), P-990 D2). Written by the evidence lane, 10 Dec 2026. Records only: no app code, no new library. Every outside claim has a source in §7, with its URL, date and a short quote of under 15 words. [Ours] marks a fact read from our own code or records on 10 Dec 2026. [Est.] marks an estimate, not a measurement.

## 1. The answer in one paragraph
**Keep building AI workers as plain code we control, made of small single-purpose AI steps on our own runner.** Our own code decides the order. The model only drafts; a checker round reviews the draft; then the answer lands as a proposal in the review queue, which a person accepts. This approach does not need LangGraph or a vendor agent loop, because our runner already does what those tools sell: pause for a person, resume, stop, cost cap, audit [Ours, §3]. It also passes the founder's test best, because the rails are code the model cannot call around. Anthropic's own guidance says to "start by using LLM APIs directly" (S3). OWASP says to put authorization "in downstream systems rather than relying on an LLM" (S20). The set-up co-pilot is then one more chain on the same runner, est. 3–5 lane-days. Reconsider the Claude Agent SDK only for open-ended work that has no fixed steps (§6).

## 2. The founder's test, made checkable
"Rails made for humans that AI cannot break; AI goes around them." Each approach is scored on six rails. A rail counts only if our code enforces it, never if the model is merely asked to follow it.

| Rail | What it means here |
|---|---|
| R1 Same door | AI output enters only through `insertProposals` (the one door into the review queue, P-149), the same door a person's proposal uses |
| R2 Permission in code | What the AI may touch is decided by our server's permissions, not by a prompt (S20) |
| R3 Person decides | Nothing lands until a person accepts; bulk accept for High only (P-121) (S19) |
| R4 Cost before spend | The cost check warns and stops before spending (P-179, `cost-gate.ts`) |
| R5 Audit and replay | Every round is saved; replay costs US$0; Stop ends exactly one run (P-227, P-110) |
| R6 No new tech without the gate | STANDARDS §1: "a new tool only for a concrete, evidenced gap" |

## 3. What we already have [Ours]
* `rounds.ts`: one step runner for every AI step. Each step has a draft round and a blind checker round. A round is either a guarded live call or a replay of the newest saved run at US$0. A wrong-shape answer is never used.
* `cost-gate.ts` and the p2 ledger: cost limits checked before any spend, a person's Continue recorded once, run cap US$5 (`p2/policy.ts`).
* `proposals.ts`: the one door into the review queue. A library change still needs a second person (BR-7). Undo is possible within 10 s.
* The model is called through `@anthropic-ai/sdk` 0.131.0 (the plain Messages API), route and model fixed in `p2/policy.ts` (`claude-opus-5-5`). Live AI is off on every copy unless switched on (P-175).
* Measured cost: **101 saved live runs, median US$0.40 a run, max US$4.92, total US$72.87** (read from `p2/runs/*-live-*.json` on 10 Dec, with the 10 `*.reconverted.json` copies left out). Field mapping, per form: draft runs (`studio-fieldmap-*`, 23 runs) cost US$0.12–2.20, median US$1.48; checker runs (`studio-fieldmap-check-*`, 20 runs) cost US$0.11–2.25, median US$0.55. Form finder runs cost US$0.15–0.25; the other step runs (PQR picks, form review, masters) cost US$0.09–0.63.
* Works today on main and reusable by the co-pilot: form finder C11.2, checklist reading C2.6, field mapping C3.1 with review C3.2, drafting C3.4, the 7-step "Draft questions and documents" run C4.11, PQR picks C4.7, run controls C11.8 and C3.3 (`design/post-110-plan.md` §1.2).

In short, our runner is already approach C below, with D's small steps.

## 4. The four approaches
### A. Graph-style agent frameworks (LangGraph; similar: CrewAI)
* **What it is:** a "low-level orchestration framework for building stateful agents" (S8), MIT licence. Steps are nodes in a graph, and the framework stores state between them. CrewAI is a "framework for orchestrating role-playing, autonomous AI agents" (S11).
* **Why it is proven:** LangGraph lists Klarna, Replit and Elastic among its users (S8). That claim is the vendor's own and was not checked independently. It offers durable execution ("persist through failures", S8) and interrupts that "pause graph execution at specific points" (S9) and wait for a person.
* **How it performs:** we found no published benchmark that compares frameworks [Est.: our search, 10 Dec]. The reliability evidence we found measures models and tasks: consistency over repeated runs (pass^k, S7) drops well below a single run's success (τ-bench, S7b).
* **What practitioners say:** HumanLayer's 12-Factor Agents report tried "every agent framework out there", including LangGraph. Its listed path is: get to "70-80% quality bar", then "start over from scratch" (S12). Anthropic warns that frameworks "create extra layers of abstraction that can obscure the underlying prompts and responses" (S3).
* **Cost:** the open-source library is free. LangSmith and the hosted platform are priced per seat and per deployment, but the price is **not known**: langchain.com could not be opened from this session. Tokens cost the same as in any other approach.
* **Fit with our runner:** it would duplicate `rounds.ts` (state, resume, interrupts) in Python or LangGraph.js, beside a NestJS server that already has them. Our rails stay in our API, so R1–R3 still hold, but only because we would wrap the framework in them. R6 fails: a new framework for a gap we do not have.

### B. Vendor agent SDKs (Claude Agent SDK; similar: OpenAI Agents SDK, Google ADK)
* **What it is:** the Claude Agent SDK gives "the same tools, agent loop, and context management" as Claude Code (S13). It is "the same infrastructure that powers Claude Code" (S14), with built-in tools to read and write files, run commands and search the web (S13). OpenAI's is "a lightweight, powerful framework for multi-agent workflows" (MIT, S16). Google ADK is "a flexible and modular framework" (Apache-2.0, S17).
* **Why it is proven:** it is Claude Code's own harness, used every day by this project's lanes. Anthropic calls it "a powerful, general-purpose agent harness" (S15).
* **Guardrails it has:** a fixed permission order of hooks, then deny rules, then ask rules, then mode, then allow rules, then `canUseTool` (S18). Deny rules hold even in the bypass mode (S18). A tool can be removed outright with `disallowed_tools` (S18). OpenAI's SDK can "pause agent execution until a person approves" a tool call (S22).
* **How it performs:** the model chooses the next step in a loop. Anthropic notes that "agents are stateful and errors compound" (S6). Agents use about 4× the tokens of a chat (S6).
* **What practitioners say:** approval prompts alone "can lead to 'approval fatigue'" (S23), so fixed boundaries are needed as well.
* **Cost:** the SDK itself is free, under Anthropic's Commercial Terms (S19b). Tokens: Opus 5.5 costs US$4 input and US$20 output per million (S1), and the loop uses more tokens than fixed steps (S6).
* **Fit with our runner:** the SDK can be made safe. Its only tools would be our API calls, with `insertProposals` as the only write, so R1–R3 hold. But its value is open-ended exploration, which set-up does not need: the steps are known (§5). It would add a second runtime and the Claude Code binary to the server (S13), which fails R6 for this job. Keep it as the option for a later worker whose steps cannot be listed in advance.

### C. Plain code with full control (our code decides the steps; the model is called at fixed points)
* **What it is:** "Workflows are systems where LLMs and tools are orchestrated through predefined code paths" (S2). The model returns typed answers: structured outputs "guarantee schema-compliant responses" (S5), and our code validates them anyway (S5).
* **Why it is proven:** Anthropic's agent guidance found that "the most successful implementations weren't using complex frameworks" (S2), and recommends "finding the simplest solution possible" (S2). 12-Factor Agents finds that production agents are "mostly deterministic code" (S12). Its rule is that "your code controls how it's done" (S24), and its approval example reads "break the loop and wait for human approval" (S25).
* **How it performs:** each step is tested on its own, so the error rate can be measured per step. Fixed steps avoid the compounding errors of a loop (S6). Consistency must still be measured over repeats (pass^k, S7).
* **What practitioners say:** the most-cited guidance (S2, S12, S24) agrees with this approach. The cost is that you write the orchestration yourself.
* **Cost:** tokens only. Our measured median is US$0.40 a run [Ours, §3], replay costs US$0, and there are no seats or platform fees.
* **Fit with our runner:** this **is** our runner. All six rails hold by construction: the model has no tools of its own, so it cannot call around a rail.

### D. Mini or micro agents (small single-purpose AI steps chained by our own code)
* **What it is:** "build small, focused agents that do one thing well" (S26). Agents are "one building block in a larger, mostly deterministic system" (S26). In its general form each small agent may hold a few tools; the same page sets a limit of 3–10, at most 20, steps (S26). **The variant recommended here is narrower:** each small step is a tool-less typed round, as `rounds.ts` runs today, and our code makes every call.
* **Why it is proven:** Anthropic's research system uses "an orchestrator-worker pattern" (S6) in production.
* **How it performs:** many agents are costly and fragile. Multi-agent systems use "about 15× more tokens than chats" (S6). Some domains are "not a good fit for multi-agent systems today" (S6), namely those with shared context and many dependencies. The MAST study is "the first comprehensive study of MAS challenges" (S27), drawn from over 1,000 annotated traces (S27).
* **What practitioners say:** keep each agent small and the backbone deterministic (S26). Agents that share context should not be split up (S6).
* **Cost:** tokens, rising with every agent that is added (S6).
* **Fit with our runner:** our steps already have this shape (C11.2, C3.1, C4.11 are each one job). With tool-less steps, all six rails hold by construction, as in C. If a small agent holds tools, the rails hold only when its only tools are our API calls and `insertProposals` is its only write; that is the same caveat as A and B. Run many agents in parallel only where the work truly is parallel (S6).

## 5. Fit table and cost

| Approach | R1 same door | R2 permission in code | R3 person decides | R4 cost before spend | R5 audit, replay | R6 no new tech | Fits our runner | Cost beyond tokens | Token use |
|---|---|---|---|---|---|---|---|---|---|
| A LangGraph-style framework | only if wrapped | yes (our API) | yes (interrupts) | ours, to rebuild | its checkpointer plus ours | **no** (new framework) | duplicates `rounds.ts` | free library; LangSmith not known | like C/D |
| B Vendor agent SDK | only if its tools are our API | yes (deny rules, `canUseTool`) | yes (ask, `canUseTool`) | ours, to wire in | its transcript plus ours | **no** for set-up | second runtime | free (Commercial Terms) | about 4× chat (S6) |
| C Plain code, fixed steps | **yes** | **yes** | **yes** | **yes** (`cost-gate.ts`) | **yes** (replay US$0) | **yes** | is our runner | none | lowest; median US$0.40 a run [Ours] |
| D Micro agents on C (tool-less steps) | **yes** | **yes** | **yes** | **yes** | **yes** | **yes** | same steps | none | rises per agent; up to about 15× (S6) |
| D with tool-holding agents | only if its tools are our API | only if its tools are our API | yes (our queue) | yes (ours) | yes (ours) | yes | same steps | none | rises per agent; up to about 15× (S6) |

Why the founder's rule favours C and tool-less D: in A, B and tool-holding D the model holds tools and chooses which to call, so a rail holds only if every tool is wrapped and none is missed. In C and tool-less D the model holds no tools. It returns a typed proposal, and our code alone calls the API. Prompt injection is "far from a solved problem" (S21), and a 1% attack success rate "still represents meaningful risk" (S21). A model that cannot act cannot be steered into acting.

**Set-up co-pilot cost per firm set-up [Est.]:** a combination needs one form finder run (US$0.15–0.25), then field mapping for each form, 5–10 forms at draft plus checker US$0.23–4.45 a form (median US$1.48 + US$0.55 ≈ US$2.03; §3), then the 7-step draft run (7 steps of draft plus checker at US$0.09–0.63 each, about US$1.30–8.80). **At the medians that is about US$12–25 per combination (5–10 forms); the full range is about US$3–55.** Each run is held under the US$5 run cap. Demo and tests use replay at US$0. Batch processing halves token prices where a step need not answer at once (S1).

## 6. Recommendation and why
**Choose C with D's small steps on our own runner. No framework, no new library, no new service, so the STANDARDS §1 gate is not needed.**
1. C, with D's small steps kept tool-less, is the only approach where all six rails hold by construction, not by configuration (§5).
2. It is what the best-cited guidance recommends for tasks with known steps (S2, S12, S24, S26). Set-up steps are known: find forms, map fields, draft questions and documents, then review.
3. It reuses capabilities that already Work, so the co-pilot adds a chain, not a platform.
4. It has the lowest token use and is measured today: median US$0.40 a run [Ours].

**When to reconsider:** a future worker whose steps cannot be listed in advance, such as open-ended research across a firm's files. Then run the Claude Agent SDK through the STANDARDS §1 gate, with `disallowed_tools` for everything except our API tools, deny rules, and `insertProposals` as its only write (S18). LangGraph is not recommended: it duplicates our runner in a second stack.

**Set-up co-pilot effort in this approach [Est., the Lead's 10 Dec estimate, unchanged]: 3–5 lane-days, moderate rather than very complicated.** That is 1 screens row (a panel that asks for the missing items: programs, combinations, the firm's sources), 1–2 runtime rows (a chain over C11.2 → C2.6 → C3.1 per form → C4.11, with its state and resume, written as plain code beside `rounds.ts`) and 1 qa capability walk. It needs no new AI pattern: every step is an existing round writing through `insertProposals`.

**The demo's closing scene (P-990 D2): concept only, never a working screen.**
* **Concept:** "Today, step by step; next, one assistant." Show the Works runs by hand in replay at US$0: form finder C11.2 → "Draft questions and documents" C4.11 → field mapping C3.1 with review C3.2. Then one labelled slide: the co-pilot asks the firm for what is missing and runs these same steps itself. Every result still lands in To review, and a person accepts it.
* **Model:** Claude Opus 5.5 (`claude-opus-5-5`), the only model our policy allows. Anthropic's model guide says to "start with Claude Opus 5.5 for most workloads" (S10). It costs US$4 input and US$20 output per million tokens (S1, S4). Shown in replay, so the demo costs US$0.
* **Tools:** our own API only: the existing runs (C11.2, C2.6, C3.1, C4.11), the cost check, and the review queue's one door. The AI calls no browser, no file system and no free web.
* **What investors hear:** the AI proposes through the same doors a person uses; it never writes around them.

**Founder question:** Do we build the set-up co-pilot as our own guided chain of the existing AI steps (plain code, no framework; est. 3–5 lane-days from Thu 17 Dec), or adopt a vendor agent loop (Claude Agent SDK) now? **Recommendation: our own chain.** All six rails hold by construction, there is no new technology, and the steps are already Works. The SDK stays the named option for a later open-ended worker.

## 7. Sources (all opened on 10 Dec 2026 unless marked)
| # | Source | Date | Quote (under 15 words) | Supports |
|---|---|---|---|---|
| S1 | https://platform.claude.com/docs/en/about-claude/pricing | undated, read 10 Dec 2026 | "with a 50 percent discount on both input and output tokens" | Opus 5.5 US$4/US$20 per MTok, Sonnet 5.5 US$2/US$10, Haiku 5.5 US$0.10/US$0.50 (≤100k); batch half price |
| S2 | https://www.anthropic.com/engineering/building-effective-agents | 19 Dec 2024 | "Workflows are systems where LLMs and tools are orchestrated through predefined code paths." | definition of C; also "finding the simplest solution possible"; "the most successful implementations weren't using complex frameworks" |
| S3 | same page as S2 | 19 Dec 2024 | "We suggest that developers start by using LLM APIs directly" | against framework abstraction; also "extra layers of abstraction that can obscure the underlying prompts" |
| S4 | https://www.anthropic.com/news/claude-opus-5-5 | 22 Sep 2026 | "Input and output tokens are $4 and $20 per million" | Opus 5.5 price |
| S5 | https://platform.claude.com/docs/en/build-with-claude/structured-outputs | undated, read 10 Dec 2026 | "Structured outputs guarantee schema-compliant responses through constrained decoding" | typed answers; the page warns that not every constraint is enforced |
| S6 | https://www.anthropic.com/engineering/multi-agent-research-system | 13 Jun 2025 | "multi-agent systems use about 15× more tokens than chats" | D cost; also "orchestrator-worker pattern", "not a good fit for multi-agent systems today", "Agents are stateful and errors compound"; single agents about 4× chat |
| S7 | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | 9 Jan 2026 | pass^k "measures the probability that all k trials succeed" | consistency must be measured over repeats |
| S7b | https://github.com/sierra-research/tau-bench | undated, read 10 Dec 2026 | "a benchmark emulating dynamic conversations between a user" | leaderboard: airline Pass^1 0.460 falls to Pass^4 0.225 (claude-3-5-sonnet, tool calling); a single pass overstates reliability |
| S8 | https://github.com/langchain-ai/langgraph | undated, read 10 Dec 2026 | "Low-level orchestration framework for building stateful agents." | A; "Trusted by companies ... including Klarna, Replit, Elastic"; "Build agents that persist through failures"; MIT |
| S9 | https://github.com/langchain-ai/docs/blob/main/src/oss/langgraph/interrupts.mdx | undated, read 10 Dec 2026 | "Interrupts allow you to pause graph execution at specific points" | A human-in-the-loop |
| S10 | https://platform.claude.com/docs/en/about-claude/models/overview | undated, read 10 Dec 2026 | "start with Claude Opus 5.5 for most workloads" | model choice; current IDs |
| S11 | https://github.com/crewAIInc/crewAI | undated, read 10 Dec 2026 | "Framework for orchestrating role-playing, autonomous AI agents." | A alternative |
| S12 | https://github.com/humanlayer/12-factor-agents | undated (refers to talks of 2025), read 10 Dec 2026 | "I've tried every agent framework out there" | practitioner report: "Get to 70-80% quality bar", "Start over from scratch"; "A lot of them are mostly deterministic code" |
| S13 | https://code.claude.com/docs/en/agent-sdk/overview | undated, read 10 Dec 2026 | "The Agent SDK gives you the same tools, agent loop, and context management" | B; runs the Claude Code binary; built-in file, command and web tools |
| S14 | https://www.anthropic.com/news/claude-sonnet-4-5 | 29 Sep 2025 | "The Claude Agent SDK is the same infrastructure that powers Claude Code" | B origin |
| S15 | https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents | 26 Nov 2025 | "The Claude Agent SDK is a powerful, general-purpose agent harness" | B scope |
| S16 | https://github.com/openai/openai-agents-python | undated, read 10 Dec 2026 | "A lightweight, powerful framework for multi-agent workflows" | B alternative, MIT |
| S17 | https://github.com/google/adk-python | undated, read 10 Dec 2026 | "Agent Development Kit (ADK) is a flexible and modular framework" | B alternative, Apache-2.0 |
| S18 | https://code.claude.com/docs/en/agent-sdk/permissions | undated, read 10 Dec 2026 | "If no earlier step resolves the request, call your canUseTool callback" | B order: hooks, deny, ask, mode, allow, canUseTool; deny rules hold in bypass mode; `disallowed_tools` removes a tool |
| S19 | https://github.com/OWASP/www-project-top-10-for-large-language-model-applications/blob/main/2_0_vulns/LLM06_ExcessiveAgency.md | OWASP Top 10 for LLM 2025, read 10 Dec 2026 | "require a human to approve high-impact actions before they are taken." | R3; also "Limit the extensions ... to only the minimum necessary" |
| S19b | https://github.com/anthropics/claude-agent-sdk-typescript | undated, read 10 Dec 2026 | "Use of this SDK is governed by Anthropic's Commercial Terms of Service" | B licence and cost |
| S20 | same page as S19 | 2025 list, read 10 Dec 2026 | "Implement authorization in downstream systems rather than relying on an LLM" | R2: the founder's rule in OWASP's words |
| S21 | https://www.anthropic.com/research/prompt-injection-defenses | 24 Nov 2025 | "prompt injection is far from a solved problem" | why the model holds no tools; also "A 1% attack success rate ... still represents meaningful risk" |
| S22 | https://github.com/openai/openai-agents-python/blob/main/docs/human_in_the_loop.md | undated, read 10 Dec 2026 | "pause agent execution until a person approves or rejects sensitive tool calls." | B approval step |
| S23 | https://www.anthropic.com/engineering/claude-code-sandboxing | 20 Oct 2025 | "can lead to 'approval fatigue'" | approvals alone wear down; boundaries in code are needed |
| S24 | https://github.com/humanlayer/12-factor-agents/blob/main/content/factor-04-tools-are-structured-outputs.md | undated, read 10 Dec 2026 | "your code controls how it's done." | C: AI proposes, code acts |
| S25 | https://github.com/humanlayer/12-factor-agents/blob/main/content/factor-08-own-your-control-flow.md | undated, read 10 Dec 2026 | "break the loop and wait for human approval" | C: code decides when a person must approve |
| S26 | https://github.com/humanlayer/12-factor-agents/blob/main/content/factor-10-small-focused-agents.md | undated, read 10 Dec 2026 | "build small, focused agents that do one thing well." | D; "one building block in a larger, mostly deterministic system"; 3–10, at most 20, steps |
| S27 | https://github.com/multi-agent-systems-failure-taxonomy/MAST | 2025 (arXiv 2503.13657), read 10 Dec 2026 | "we present the first comprehensive study of MAS challenges" | D failure risk; over 1K annotated traces |

**Not reachable from this cloud session (10 Dec), so not used:** octomind.dev (a team's 2024 report on leaving LangChain), cognition.ai ("Don't Build Multi-Agents", 2025), simonwillison.net ("the lethal trifecta", 2025), docs.langchain.com, langchain.com/pricing, arxiv.org (the MAST and τ-bench papers' abstracts). The proxy refused these hosts. Their points are covered here only through sources that could be opened (S6, S12, S19–S21, S7b). LangSmith's price is "not known". A reviewer on the Mac can open them to add a second practitioner voice; that would not change the recommendation.
