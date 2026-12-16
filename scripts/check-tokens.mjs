#!/usr/bin/env node
// The token check (DESIGN-SYSTEM.md §12): finds values that should be design tokens. No dependencies.
//
//   node scripts/check-tokens.mjs            summary per folder, then the files in enforced folders
//   node scripts/check-tokens.mjs --list     every finding, file:line
//   node scripts/check-tokens.mjs src/components/stories   only that path
//
// It warns everywhere. In the folders listed in ENFORCED it fails, so `npm run lint` fails: an owner adds a
// folder once it's migrated, and it stays clean from then on.
import fs from "node:fs";
import path from "node:path";

/** Folders that must stay clean. Each owner adds theirs once it's migrated. */
const ENFORCED = [];

/** Files that define the tokens, and folders whose pages don't load the app's CSS (a path ending in / is a folder). */
const EXEMPT = [
  "src/styles/globals.css",
  // API routes: the one-screen pages they return for a sign-in pop-up have no access to the tokens
  "src/pages/api/",
];

const ROOT = process.cwd();
const args = process.argv.slice(2);
const LIST = args.includes("--list");
const targets = args.filter((a) => !a.startsWith("--"));
const START = targets.length ? targets : ["src"];

const RULES = [
  // Colours typed by hand
  {
    id: "hex",
    why: "a hex colour: use a colour token (DESIGN-SYSTEM.md §3.1)",
    re: /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/g,
    // "PR #107" and "issue #12" are numbers, not colours
    skip: (m, src, i) => /^#\d+$/.test(m) && /[A-Za-z(]\s?$|\s$/.test(src.slice(Math.max(0, i - 2), i)) && !/[:\[(,"'`]\s?$/.test(src.slice(Math.max(0, i - 2), i)),
  },
  { id: "rgb", why: "an rgb() or hsl() colour: use a colour token (§3.1)", re: /\b(?:rgba?|hsla?)\(/g, notIn: [".css"] },
  // Tailwind's own palette: a different set of colours from CraftHQ's (text-white on a coloured fill is allowed)
  {
    id: "palette",
    why: "a Tailwind palette colour: use a semantic class (§12)",
    re: /(?<![\w-])(?:[a-z0-9-]+:)*(?:bg|text|border(?:-[trblxy])?|ring|outline|fill|stroke|divide|decoration|accent|caret|from|via|to|shadow)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}|black|white)(?:\/[\w.[\]]+)?(?![\w-])/g,
    skip: (m) => /(?:^|:)text-white$/.test(m),
  },
  // Arbitrary values where a token exists
  { id: "text-size", why: "a font size or line height by hand: use a type role (§3.2)", re: /(?<![\w-])(?:[a-z0-9-]+:)*(?:text|leading)-\[[\d.]+(?:px|rem|em)?\]/g },
  { id: "tracking", why: "letter-spacing by hand: tracking comes with the type role (§3.2)", re: /(?<![\w-])(?:[a-z0-9-]+:)*tracking-\[[^\]]+\]/g },
  { id: "radius", why: "a radius by hand: use rounded-sm to rounded-2xl, card, sheet or full (§3.5)", re: /(?<![\w-])(?:[a-z0-9-]+:)*rounded(?:-[a-z]{1,2})?-\[[^\]]+\]/g },
  { id: "shadow", why: "a hand-made shadow: elevation is a ring and a surface (§3.5)", re: /(?<![\w-])(?:[a-z0-9-]+:)*(?:drop-)?shadow-\[[^\]]+\]/g },
  { id: "z", why: "a z-index by hand: use z-(--z-…) (§3.5)", re: /(?<![\w-])(?:[a-z0-9-]+:)*-?z-(?:\[[^\]]+\]|(?![01](?![\d]))\d+)/g },
  { id: "motion", why: "a duration or easing by hand: use the motion tokens (§3.7)", re: /(?<![\w-])(?:[a-z0-9-]+:)*(?:(?:duration|delay|ease)-\[[^\]]+\]|(?:duration|delay)-\d+\b)/g },
  { id: "colour-var", why: "a colour through an arbitrary value: use its class (bg-card, text-muted-foreground) (§12)", re: /(?<![\w-])(?:[a-z0-9-]+:)*(?:bg|text|border(?:-[trblxy])?|ring|ring-offset|outline|fill|stroke|divide|from|via|to|accent|caret|decoration|placeholder|shadow)-\[(?:var\(--(?!bar-h|z-|duration-|ease-|spacing)|#|rgb|color-mix)[^\]]*\]/g },
  { id: "opacity", why: "an opacity added to a colour by hand: use a state-layer token (§3.5)", re: /(?<![\w-])(?:[a-z0-9-]+:)*(?:bg|text|border|ring|outline)-(?:black|white)\/(?:\[[^\]]+\]|\d+)/g },
  { id: "size", why: "a size by hand: use the spacing steps or a layout token (§3.3, §3.4)", re: /(?<![\w-])(?:[a-z0-9-]+:)*(?:-?(?:p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y|inset|top|bottom|left|right)|w|h|size|min-w|min-h|max-w|max-h|basis)-\[[\d.]+(?:px|rem)\]/g },
  // CSS files
  { id: "css-shadow", why: "a box-shadow typed by hand: use a ring token (§3.5)", re: /box-shadow:\s*(?!none|var\()[^;]*\d+px[^;]*;/g, onlyIn: [".css"] },
  { id: "css-z", why: "a z-index typed by hand: use var(--z-…) (§3.5)", re: /z-index:\s*\d+/g, onlyIn: [".css"] },
];

const EXT = new Set([".ts", ".tsx", ".astro", ".css", ".mjs", ".js"]);

function walk(p, out) {
  const st = fs.statSync(p);
  if (st.isDirectory()) {
    for (const name of fs.readdirSync(p)) if (!name.startsWith(".") && name !== "node_modules") walk(path.join(p, name), out);
  } else if (EXT.has(path.extname(p))) out.push(p);
  return out;
}

/** Blank out comments (keeping line breaks), so notes about colours don't count. */
function stripComments(src, ext) {
  let s = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  if (ext !== ".css") s = s.replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, pre) => pre + " ".repeat(m.length - pre.length));
  if (ext === ".astro") s = s.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "));
  return s;
}

const rel = (f) => path.relative(ROOT, f).split(path.sep).join("/");
const files = START.flatMap((s) => walk(path.resolve(ROOT, s), [])).filter((f) => !EXEMPT.some((e) => rel(f) === e || (e.endsWith("/") && rel(f).startsWith(e))));
const findings = [];
for (const file of files) {
  const ext = path.extname(file);
  const raw = fs.readFileSync(file, "utf8");
  const src = stripComments(raw, ext);
  const rawLines = raw.split("\n");
  const lineAt = (i) => src.slice(0, i).split("\n").length;
  // A reviewed exception: the line says why ("tokens-ok: framer-motion needs a literal value").
  // CSS @property initial values must be literals.
  const allowed = (n) => /tokens-ok/.test(rawLines[n - 1] ?? "") || /tokens-ok/.test(rawLines[n - 2] ?? "") || /^\s*initial-value:/.test(rawLines[n - 1] ?? "");
  for (const r of RULES) {
    if (r.onlyIn && !r.onlyIn.includes(ext)) continue;
    if (r.notIn && r.notIn.includes(ext)) continue;
    for (const m of src.matchAll(r.re)) {
      if (r.skip?.(m[0], src, m.index)) continue;
      const line = lineAt(m.index);
      if (allowed(line)) continue;
      findings.push({ file: rel(file), line, rule: r.id, match: m[0] });
    }
  }
}

const areaOf = (f) => {
  const parts = f.split("/");
  return parts.slice(0, parts[1] === "components" || parts[1] === "pages" ? 3 : 2).join("/");
};
const enforced = (f) => ENFORCED.some((d) => f === d || f.startsWith(d.replace(/\/$/, "") + "/"));

const byArea = new Map();
for (const f of findings) {
  const a = areaOf(f.file);
  if (!byArea.has(a)) byArea.set(a, new Map());
  const m = byArea.get(a);
  m.set(f.rule, (m.get(f.rule) ?? 0) + 1);
}

if (LIST) {
  for (const f of findings) console.log(`${f.file}:${f.line}  ${f.rule.padEnd(10)} ${f.match}`);
  console.log("");
}
const total = findings.length;
if (total === 0) {
  console.log("Token check: no findings.");
} else {
  console.log(`Token check: ${total} value${total === 1 ? "" : "s"} that should be tokens (DESIGN-SYSTEM.md §12).`);
  for (const [area, rules] of [...byArea].sort((a, b) => a[0].localeCompare(b[0]))) {
    const n = [...rules.values()].reduce((x, y) => x + y, 0);
    console.log(`  ${area.padEnd(40)} ${String(n).padStart(4)}  ${[...rules].map(([k, v]) => `${k} ${v}`).join(", ")}`);
  }
  if (!LIST) console.log("Run `node scripts/check-tokens.mjs --list` for each one, with the rule it breaks:");
  if (!LIST) for (const r of RULES) console.log(`  ${r.id.padEnd(10)} ${r.why}`);
}
const failing = findings.filter((f) => enforced(f.file));
if (failing.length) {
  console.error(`\n${failing.length} of them are in folders that must stay clean (ENFORCED in scripts/check-tokens.mjs):`);
  for (const f of failing) console.error(`  ${f.file}:${f.line}  ${f.match}`);
  process.exit(1);
}
