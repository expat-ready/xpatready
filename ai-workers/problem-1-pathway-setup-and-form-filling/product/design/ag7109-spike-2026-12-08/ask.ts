// AG7109-0 spike only: the app's own adapter (engine/xfa/index.ts askXfaEngine) on each file; switches untouched.
const [studio, ...files] = process.argv.slice(2);
const { askXfaEngine } = await import(`${studio}/engine/xfa/index.ts`);
let ok = true;
for (const f of files) { const a = await askXfaEngine(f, { formSha256: "0dc03b24e7914a178ad29e2cfae811045835a1d36d7a3c35f040251d0aca562e", clock: Date.parse("2026-12-08T12:00:00Z") }); if (a.status !== "passes") ok = false; console.log(JSON.stringify({ file: f.split("/").pop(), ...a })); }
process.exit(ok ? 0 : 1);
