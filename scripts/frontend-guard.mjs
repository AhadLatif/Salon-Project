#!/usr/bin/env node
/**
 * scripts/frontend-guard.mjs — architecture guard for apps/web + packages/ui.
 *
 * Complements design-guard.mjs (visual tokens). This one encodes the *engineering*
 * mistakes found in Frontend Audit Batch 1 so no agent/human re-introduces them.
 *
 * HOW IT WORKS (ratchet):
 *  - Every rule below maps to an audit finding (F-xx) and states the correct alternative.
 *  - Existing violations are frozen in packages/frontend-config/frontend-guard.baseline.json.
 *  - A NEW violation (count above baseline for that file+rule) fails the run.
 *  - Fixing violations is rewarded: run `pnpm frontend:guard --ratchet` to lower the baseline.
 *    The baseline can never be raised by the script. Never hand-edit it upward.
 *
 * ESCAPE HATCH (rare, reviewed): put on the same or previous line
 *     // guard-allow: <rule-id> — <reason of at least 10 chars>
 *  An allow without a reason is itself a violation.
 *
 * Run: pnpm frontend:guard
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const BASELINE_PATH = join(ROOT, 'packages/frontend-config/frontend-guard.baseline.json');
const SCAN = ['apps/web/src', 'packages/ui/src'];
const EXTS = ['.ts', '.tsx'];
const MAX_FILE_LINES = 400;

/** @typedef {{id:string, audit:string, why:string, fix:string, re?:RegExp, multiline?:boolean,
 *   only?:RegExp, skip?:RegExp, check?:(text:string, file:string)=>number[]}} Rule */

/** @type {Rule[]} */
const RULES = [
  {
    id: 'no-as-any',
    audit: 'F-05',
    why: 'casts away the typed OpenAPI client; route/shape drift becomes invisible to tsc',
    fix: 'use the typed client paths; if the spec is wrong, fix the spec (backend) — do not cast',
    re: /\bas any\b|biome-ignore[^\n]*noExplicitAny/,
  },
  {
    id: 'no-token-in-web-storage',
    audit: 'F-01',
    why: 'XSS-readable bearer token; defeats the HttpOnly refresh cookie',
    fix: 'access tokens live in memory only (lib/api-client.ts); bootstrap via refreshAccessToken()',
    re: /(?:local|session)Storage\.\w+\([^)\n]*token/i,
  },
  {
    id: 'no-web-storage-in-state-init',
    audit: 'F-07',
    why: 'reading storage/window in a useState initializer makes SSR and client first paint disagree',
    fix: 'initialise to a neutral value on both sides and resolve in useEffect / useSyncExternalStore',
    re: /useState(?:<[^>]*>)?\(\s*(?:\(\)\s*=>\s*)?[^)\n]*(?:localStorage|sessionStorage|window\.|document\.)/,
  },
  {
    id: 'no-native-dialogs',
    audit: 'F-16',
    why: 'blocking OS dialogs look alien and have no pending state',
    fix: 'use the design-system ConfirmDialog / Dialog and wire isPending',
    re: /(?<![\w.$])(?:window\.)?(?:confirm|alert|prompt)\(/,
  },
  {
    id: 'no-style-attribute',
    audit: 'F-19',
    why: 'style={obj} evades the inline-style ban (the guard previously only caught style={{)',
    fix: 'use token classes; dynamic colour goes through the single ColorDot component only',
    re: /\bstyle=\{|React\.CSSProperties|\bCSSProperties\b/,
  },
  {
    id: 'no-hex-without-hash',
    audit: 'F-19',
    why: "'E11D48' stored without # and re-prefixed later is hex evasion",
    fix: 'palette colours are named tokens (--service-1…) resolved by className',
    re: /['"][0-9a-fA-F]{6}['"]/,
  },
  {
    id: 'no-arbitrary-text-size',
    audit: 'F-20',
    why: 'text-[9px]/[10px] bypass the type scale and fall below readable minimum',
    fix: 'use the scale in globals.css @theme (text-2xs / text-xs / text-sm …)',
    re: /\btext-\[\d+(?:\.\d+)?(?:px|rem|em)\]/,
  },
  {
    id: 'no-transition-all-or-hover-scale',
    audit: 'F-25',
    why: 'transition-all animates layout; hover-scale + active-scale doubles press feedback',
    fix: 'transition-[color,background-color,transform,opacity]; press feedback comes from Button only',
    re: /\btransition-all\b|\bhover:scale-/,
  },
  {
    id: 'no-link-wrapping-button',
    audit: 'F-36',
    why: '<a><button> is invalid HTML, two tab stops, announced twice',
    fix: '<Button asChild><Link href=…>…</Link></Button>',
    re: /<Link\b[^>]*>\s*<Button\b/g,
    multiline: true,
  },
  {
    id: 'no-string-query-keys',
    audit: 'F-06',
    why: 'string-literal keys typo silently and couple features to each other',
    fix: 'per-feature key factory (e.g. serviceKeys.list(...)); invalidate via exported keys only',
    re: /queryKey:\s*\[\s*['"`]|invalidateQueries\(\s*\{\s*queryKey:\s*\[\s*['"`]/,
  },
  {
    id: 'no-local-response-handler',
    audit: 'F-05',
    why: 'copy-pasted handleResponse copies drift from the validation-details contract',
    fix: 'use the single unwrap() exported from lib/api-client.ts',
    re: /\bfunction\s+handleResponse\b/,
  },
  {
    id: 'no-raw-fetch-outside-api-layer',
    audit: 'F-05',
    why: 'API calls scattered in components bypass auth, refresh, error mapping and cancellation',
    fix: 'call a function from the feature api.ts, which uses lib/api-client.ts',
    re: /(?<![\w.])fetch\(/,
    skip: /(?:^|\/)(?:api-client|api)\.ts$|\/lib\/api-client\//,
  },
  {
    id: 'no-float-money',
    audit: 'F-18',
    why: 'Number()/toFixed on money is float arithmetic; AGENTS.md forbids it',
    fix: 'format decimal strings via the shared <Money/>/formatMoney (Intl.NumberFormat, no math)',
    re: /\.toFixed\(\s*2\s*\)|Number\([^)\n]*(?:price|amount|total|fee)[^)\n]*\)/i,
  },
  {
    id: 'no-hand-rolled-overlay',
    audit: 'F-30',
    why: 'fixed inset-0 menus/drawers lack Escape, focus trap, aria and portal stacking',
    fix: 'use Radix-based Dialog / DropdownMenu / Sheet from @salon/ui',
    re: /\bfixed\s+inset-0\b/,
    skip: /^packages\/ui\//,
  },
  {
    id: 'no-fake-async-feature',
    audit: 'F-13',
    why: 'setTimeout + canned result + success toast pretends a feature exists',
    fix: 'show ComingSoon (disabled control + "Soon") until the backend supports it',
    re: /setTimeout\([^)]*\d{3,}[^)]*\)[\s\S]{0,200}?toast\.success|simulat(?:e|ed|ing)\b/i,
    multiline: true,
  },
  {
    id: 'no-silent-query-default',
    audit: 'F-11',
    why: 'data = [] without reading isError turns a failed load into a misleading empty state',
    fix: 'handle isPending / isError (ErrorState + retry) before rendering the empty state',
    skip: /\/hooks?\.ts$|\/api\.ts$/,
    check(text) {
      if (/\bisError\b|ErrorState|\.error\b/.test(text)) return [];
      const lines = [];
      text.split('\n').forEach((l, i) => {
        if (/\bdata:\s*\w+\s*=\s*\[\]/.test(l)) lines.push(i + 1);
      });
      return lines;
    },
  },
  {
    id: 'max-file-lines',
    audit: 'F-40',
    why: `files over ${MAX_FILE_LINES} lines are god components: unreviewable and untestable`,
    fix: 'split into schema.ts, use-<feature>-form.ts, and small presentational components',
    skip: /\.d\.ts$|\/schema\.d\.ts$|\.test\.tsx?$/,
    check(text) {
      return text.split('\n').length > MAX_FILE_LINES ? [1] : [];
    },
  },
];

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e === 'node_modules' || e.startsWith('.')) continue;
    const full = join(dir, e);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (EXTS.some((x) => e.endsWith(x))) out.push(full);
  }
  return out;
}

const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

/** Returns [{rule, line}] for one file, honouring guard-allow comments. */
function scanFile(rel, text) {
  const lines = text.split('\n');
  const found = [];
  const badAllows = [];

  lines.forEach((l, i) => {
    const m = l.match(/guard-allow:\s*([\w-]+)(.*)$/);
    if (m && !/[—-]\s*\S.{9,}/.test(m[2])) badAllows.push(i + 1);
  });
  for (const ln of badAllows) found.push({ rule: 'allow-needs-reason', line: ln });

  const allowed = (ruleId, line) =>
    [line, line - 1].some((n) =>
      new RegExp(`guard-allow:\\s*${ruleId}\\b`).test(lines[n - 1] ?? ''),
    );

  for (const rule of RULES) {
    if (rule.skip?.test(rel)) continue;
    let hits = [];
    if (rule.check) {
      hits = rule.check(text, rel);
    } else if (rule.multiline) {
      const re = new RegExp(
        rule.re.source,
        rule.re.flags.includes('g') ? rule.re.flags : `${rule.re.flags}g`,
      );
      for (const m of text.matchAll(re)) hits.push(lineOf(text, m.index));
    } else {
      lines.forEach((l, i) => {
        if (rule.re.test(l)) hits.push(i + 1);
      });
    }
    for (const line of hits) if (!allowed(rule.id, line)) found.push({ rule: rule.id, line });
  }
  return found;
}

const ruleById = new Map(RULES.map((r) => [r.id, r]));
ruleById.set('allow-needs-reason', {
  id: 'allow-needs-reason',
  audit: 'process',
  why: 'a guard-allow without a reason is silent evasion',
  fix: '// guard-allow: <rule-id> — <why this is safe, ≥10 chars>',
});

const args = new Set(process.argv.slice(2));
const counts = {}; // "file::rule" -> n
const detail = {}; // "file::rule" -> [lines]

for (const base of SCAN) {
  for (const file of walk(join(ROOT, base))) {
    const rel = relative(ROOT, file);
    for (const { rule, line } of scanFile(rel, readFileSync(file, 'utf8'))) {
      const key = `${rel}::${rule}`;
      counts[key] = (counts[key] ?? 0) + 1;
      (detail[key] ?? []).push(line);
    }
  }
}

let baseline = {};
try {
  baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
} catch {
  /* no baseline yet */
}

if (args.has('--init')) {
  if (Object.keys(baseline).length > 0) {
    console.error('Baseline already exists. Use --ratchet to lower it. Refusing to overwrite.');
    process.exit(1);
  }
  writeFileSync(BASELINE_PATH, `${JSON.stringify(sort(counts), null, 2)}\n`);
  console.log(
    `Baseline created: ${Object.keys(counts).length} entries (${total(counts)} violations frozen).`,
  );
  process.exit(0);
}

function total(o) {
  return Object.values(o).reduce((a, b) => a + b, 0);
}
function sort(o) {
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
}

const regressions = [];
const improved = [];
for (const [key, n] of Object.entries(counts)) {
  const allowedN = baseline[key] ?? 0;
  if (n > allowedN) regressions.push({ key, n, allowedN });
}
for (const [key, allowedN] of Object.entries(baseline)) {
  const n = counts[key] ?? 0;
  if (n < allowedN) improved.push({ key, n, allowedN });
}

if (args.has('--ratchet')) {
  if (regressions.length) {
    console.error('Cannot ratchet while there are regressions. Fix them first.');
  } else {
    const next = {};
    for (const [k, n] of Object.entries(counts)) next[k] = Math.min(n, baseline[k] ?? n);
    writeFileSync(BASELINE_PATH, `${JSON.stringify(sort(next), null, 2)}\n`);
    console.log(`Baseline lowered: ${total(baseline)} → ${total(next)} frozen violations.`);
    process.exit(0);
  }
}

if (regressions.length) {
  console.error('✗ frontend-guard: NEW architecture violations (not in baseline)\n');
  for (const { key, n, allowedN } of regressions) {
    const [file, ruleId] = key.split('::');
    const r = ruleById.get(ruleId);
    console.error(`${file}  [${ruleId} · audit ${r.audit}]  ${n} found, ${allowedN} allowed`);
    console.error(`   lines: ${detail[key]?.slice(0, 8).join(', ') ?? 'N/A'}`);
    console.error(`   why : ${r.why}`);
    console.error(`   fix : ${r.fix}\n`);
  }
  console.error('Fix the code. Do NOT raise the baseline or add guard-allow to silence this.');
  process.exit(1);
}

const remaining = total(counts);
console.log(
  `✓ frontend-guard: no new violations. ${remaining} legacy violation(s) frozen in baseline.`,
);
if (improved.length) {
  console.log(
    `  ${improved.length} baseline entr${improved.length === 1 ? 'y has' : 'ies have'} improved — run: pnpm frontend:guard --ratchet`,
  );
}
