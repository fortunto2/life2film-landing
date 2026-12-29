// Every root-relative href in the built site must resolve to a file in dist/. Run after `astro build`
// (the deploy does). Added 20 Nov 2026 after ~100 links to locale pages that were never built
// (/ar/blog/…, /es/studio/, /ru/404/) had shipped from the language switcher and the nav.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = 'dist';
const files = [];
const built = new Set(); // every file under dist/, as a site path
const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else { built.add(p.slice(root.length)); if (p.endsWith('.html')) files.push(p); } } };
walk(root);
const resolves = (h) => built.has(h) || built.has(`${h.replace(/\/$/, '')}/index.html`) || built.has(`${h.replace(/\/$/, '')}.html`);
const missing = new Map();
for (const f of files) {
  for (const [, h] of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#?]*)/g)) {
    if (h.startsWith('//')) continue;
    if (!resolves(decodeURI(h))) missing.set(h, f);
  }
}
if (missing.size) {
  for (const [h, f] of [...missing].slice(0, 20)) console.error(`missing ${h}  (linked from ${f})`);
  console.error(`${missing.size} internal links point at nothing`);
  process.exit(1);
}
// Tool pages: ToolPage.css must be the LAST stylesheet (its rules tie on specificity with some tools'
// own and are the ones that win), and no file input may carry multiple="…" with a value (a browser
// reads multiple="false" as multiple). Both broke on 2 Dec 2026 with types and tests green: Astro
// orders stylesheets by import positions, and renders `multiple={false}` as multiple="false".
const wrong = [];
let toolPages = 0;
// Every script of ToolPage is on every tool page. A `<script>` inside `{film && (…)}` shifts Astro's
// numbering: from 25 to 29 Dec 2026 the page got the film's script in place of the one that deletes
// visitors' old file copies, on all but the 3 pages with a film, with types and tests green.
const pageScripts = [...built].filter((p) => /\/ToolPage\.astro_astro_type_script[^/]*\.js$/.test(p));
if (!pageScripts.length) wrong.push('no ToolPage script was built: the rule that every tool page loads them checked nothing');
for (const f of files) {
  if (!/[\\/]tools[\\/][^\\/]+[\\/]index\.html$/.test(f)) continue;
  const html = readFileSync(f, 'utf8');
  // Any attribute order: a rule that reads only `rel` before `href` checks nothing the day Astro writes them the other way.
  const sheets = [...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]).filter((t) => /\brel="stylesheet"/.test(t)).map((t) => t.match(/\bhref="([^"]+)"/)?.[1] ?? '');
  if (sheets.some((h) => /\/ToolPage\./.test(h))) {
    toolPages++;
    for (const s of pageScripts) if (!html.includes(`"${s}"`)) wrong.push(`script ${s} is not on the page: ${f}`);
    // A kit component shared with another page (ToolShort: the hub's trailer) gets its own chunk after
    // ToolPage.css; its rules are scoped to its own markup, so it cannot win a tie against a tool's rules.
    // CodeRow (2026-12-11): shared with the hub and Studio since code blocks moved to the kit; .code-row only.
    const SCOPED = /\/(ToolShort|CodeRow)\./;
    if (!/\/ToolPage\./.test(sheets.filter((h) => !SCOPED.test(h)).at(-1))) wrong.push(`ToolPage.css is not the last stylesheet: ${f}`);
  }
  if (/<input[^>]*\smultiple="/.test(html)) wrong.push(`a file input with multiple="…": ${f}`);
  // Installable: the page links a manifest that was built, whose scope is this page and whose start_url is inside it.
  const href = [...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]).find((t) => /\brel="manifest"/.test(t))?.match(/\bhref="([^"]+)"/)?.[1];
  const page = f.slice(root.length).replace(/index\.html$/, '');
  if (!href || !built.has(href)) wrong.push(`no built manifest linked: ${f}`);
  else {
    const m = JSON.parse(readFileSync(join(root, href), 'utf8'));
    if (m.scope !== page || m.id !== page || !m.start_url.startsWith(page) || !m.icons?.length) wrong.push(`manifest ${href} does not describe ${page}`);
    for (const i of m.icons ?? []) if (!built.has(i.src)) wrong.push(`manifest ${href}: icon ${i.src} is not built`);
  }
}
// Zero pages examined is not a pass: a renamed chunk or a new tag format must not read as «ok».
if (!toolPages) wrong.push('no tool page with a ToolPage stylesheet was found: the stylesheet-order rule checked nothing');
if (wrong.length) {
  for (const w of wrong.slice(0, 20)) console.error(w);
  console.error(`${wrong.length} tool pages are built wrong`);
  process.exit(1);
}
// Links to our other sites (from the shared registry) must answer 200 too: on 20 Nov 2026 every
// locale hub shipped visayes.app/ru/en/... for a week, and only an internal check had run.
const ours = /href="(https:\/\/(?:visayes\.app|superduperai\.co)\/[^"#?]*)/g;
const external = new Map();
for (const f of files) for (const [, u] of readFileSync(f, 'utf8').matchAll(ours)) external.set(u, f);
const dead = [];
await Promise.all([...external].map(async ([u, f]) => {
  const r = await fetch(u, { method: 'HEAD', redirect: 'follow' }).catch(() => null);
  if (!r || r.status !== 200) dead.push(`${r?.status ?? 'no answer'} ${u}  (linked from ${f})`);
}));
if (dead.length) {
  for (const d of dead.slice(0, 20)) console.error(d);
  console.error(`${dead.length} links to our other sites are dead`);
  process.exit(1);
}
console.log(`links ok: ${files.length} pages checked, ${toolPages} tool pages load ToolPage.css last, ${external.size} links to our other sites answer 200`);
