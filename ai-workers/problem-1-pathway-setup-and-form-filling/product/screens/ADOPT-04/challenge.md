
## Proposal for the tech lead: select-suites.mjs reads lazyPage pages (CI `fast`, 14 Dec)

On this branch, `check-select-suites.sh` fails with "that page chooses fewer than 30 suites besides the web/src guards (358)", while main passes (106/0). The cause is that `product/tools/select-suites.mjs` maps a page to its route only through App.tsx's static `import { X } from "@/…"`. ADOPT-04 loads App.tsx's pages with `const X = lazyPage(() => import("@/…"))`, so `pages/history.tsx` finds no route and chooses every browser suite. A screens copy may not change `product/tools/` (P-314), so the lane proposes the patch below. With it applied locally, check-select-suites.sh gives 106 passed, 0 failed, and history.tsx maps to /releases and /activity again. Until it lands on main, `fast` stays red on this PR for this one line.

```diff
diff --git a/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/select-suites.mjs b/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/select-suites.mjs
index a779f22022..e39cdac524 100644
--- a/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/select-suites.mjs
+++ b/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/select-suites.mjs
@@ -218,6 +218,11 @@ for (const m of appSrc.matchAll(/import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+"(@\/
   const f = [...importsOf(APP)].find((x) => x.startsWith(`${S}/web/src/${m[2].slice(2)}.`) || x.startsWith(`${S}/web/src/${m[2].slice(2)}/index.`));
   if (f) appImports.set(f, m[1].split(",").map((s) => s.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop()).filter(Boolean));
 }
+// ADOPT-04: a page App.tsx loads on first use (const X = lazyPage(() => import("@/pages/x").then(...))) is its import too.
+for (const m of appSrc.matchAll(/const\s+([A-Z][A-Za-z0-9_]*)\s*=\s*lazyPage\(\s*(?:async\s*)?\(\)\s*=>[^;]*?import\(\s*"(@\/[^"]+)"\s*\)/g)) {
+  const f = [...importsOf(APP)].find((x) => x.startsWith(`${S}/web/src/${m[2].slice(2)}.`) || x.startsWith(`${S}/web/src/${m[2].slice(2)}/index.`));
+  if (f) appImports.set(f, [...(appImports.get(f) ?? []), m[1]]);
+}
 const webFiles = walk(`${S}/web/src`).filter((f) => /\.(tsx?|mjs)$/.test(f));
 function webPick(f) {
   const rel = f.slice(`${S}/web/`.length);
```
