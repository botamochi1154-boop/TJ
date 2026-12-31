// フランス語の訳漏れ・使われていない訳・{ } の食い違いを調べる。問題があれば終了コード1
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../src/", import.meta.url).pathname;
const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(f) && !f.startsWith("i18n")) files.push(p);
  }
})(root);

const used = new Set();
for (const f of files) {
  for (const m of readFileSync(f, "utf8").matchAll(/\bt[tkn]?\(\s*("(?:[^"\\]|\\.)*")/g)) used.add(JSON.parse(m[1]));
}
const src = readFileSync(join(root, "lib/i18n-fr.ts"), "utf8");
const fr = new Map();
for (const m of src.matchAll(/^\s*("(?:[^"\\]|\\.)*"):\s*\n?\s*("(?:[^"\\]|\\.)*"),?$/gm)) fr.set(JSON.parse(m[1]), JSON.parse(m[2]));

const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
const missing = [...used].filter((k) => !fr.has(k));
const unused = [...fr.keys()].filter((k) => !used.has(k));
const badVars = [...fr].filter(([k, v]) => used.has(k) && v.split("|").some((part) => vars(part) !== vars(k)) && !(v.includes("|") && v.split("|").every((part) => vars(part).split(",").every((x) => !x || vars(k).includes(x)))));

console.log(`使われているキー ${used.size} / 訳 ${fr.size}`);
if (missing.length) console.log("\n訳がない:\n" + missing.map((k) => "  " + JSON.stringify(k)).join("\n"));
if (unused.length) console.log("\n使われていない訳:\n" + unused.map((k) => "  " + JSON.stringify(k)).join("\n"));
if (badVars.length) console.log("\n{ } が合わない:\n" + badVars.map(([k, v]) => `  ${JSON.stringify(k)} → ${JSON.stringify(v)}`).join("\n"));
process.exit(missing.length || badVars.length ? 1 : 0);
