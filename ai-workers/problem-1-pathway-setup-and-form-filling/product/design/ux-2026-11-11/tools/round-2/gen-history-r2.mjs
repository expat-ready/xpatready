// Appends round 2 to score-history.md (round 1's rows are never edited). Usage: node gen-history-r2.mjs scores-r2.json ../../score-history.md
import fs from "fs";
const [, , f, hist] = process.argv; const s = JSON.parse(fs.readFileSync(f, "utf8")); const D = s.dims;
let h = fs.readFileSync(hist, "utf8");
if (h.includes("## Round 2 ")) { console.log("round 2 already in", hist); process.exit(0); }
const low = Object.entries(s.journey.per_dimension).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([d, v]) => d + " " + v).join(", ");
const n = Object.keys(s.screens).length, nNew = Object.values(s.screens).filter((x) => x.new_since_round_1).length;
const row = `| 2 (after the Bake, before wave 2) | ${s.date} | main ${s.commit} | empty, the six, configured checkpoint, finished story (fresh isolated copies) | UX lane (read-only, fresh session) | ${n} (${s.journey.screens} on the journey; ${nNew} new since round 1) | **${s.journey.weighted}** | ${s.off_journey.weighted} (round-1 set ${s.off_journey_round_1_set.weighted}; new screens ${s.new_screens.weighted}) | ${s.product_weighted} (round-1 set ${s.product_weighted_round_1_set}) | ${low} |\n`;
h = h.replace(/(\| 1 \(baseline, inventory complete\)[^\n]*\n)/, `$1${row}`);
h = h.replace(/(\| 1 \| 6\.1 \| 6\.1 \| 4\.7[^\n]*\n)/, `$1| 2 | ${D.map((d) => s.journey.per_dimension[d]).join(" | ")} | **${s.journey.weighted}** |\n`);
let sec = `\n## Round 2 (${s.date}, main ${s.commit}): every screen\n\nSame rubric, weights and journey set as round 1 (\`round-2-2026-12-05.md\`). R1 = the round-1 weighted score. "carried" = counts within 3 % of round 1 and the same page, so the round-1 scores stand (said, not re-judged). First look (${s.first_look.path.join(" › ")}): **${s.first_look.weighted}**.\n\n| Round | Screen | J | New | ${D.join(" | ")} | W | R1 |\n|---|---|---|---|${D.map(() => "---").join("|")}|---|---|\n`;
const order = Object.entries(s.screens).sort((a, b) => (b[1].on_journey - a[1].on_journey) || (a[1].new_since_round_1 - b[1].new_since_round_1));
for (const [id, x] of order) sec += `| 2 | ${id}${x.carried_from_round_1 ? " (carried)" : ""} | ${x.on_journey ? "J" : ""} | ${x.new_since_round_1 ? "new" : ""} | ${D.map((d) => x.scores[d]).join(" | ")} | ${x.scores.weighted} | ${x.round_1_weighted ?? ""} |\n`;
h = h.replace(/\n## Targets \(03-plan-to-9\.md §5\)/, `${sec}\n## Targets (03-plan-to-9.md §5)`);
h = h.replace(/\| 2 \| Wave 1 \(UX-0, shared pieces, Bake rows\) \| ≥ 6\.7 \| \|/, `| 2 | Wave 1 (UX-0, shared pieces, Bake rows) | ≥ 6.7 | Measured 5 Dec: **${s.journey.weighted}** (no UX-n row of wave 1 merged; see round-2-2026-12-05.md) |`);
fs.writeFileSync(hist, h); console.log("appended round 2:", s.journey.weighted);
