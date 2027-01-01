#!/usr/bin/env node
/**
 * scripts/design-guard.mjs — enforces packages/frontend-config/design-constitution.json.
 *
 * Why this exists: when an agent (or a human) is handed a design "inspiration",
 * it tends to copy the inspiration's colors, radii, and shadows directly into
 * className strings, silently drifting away from the project's design language.
 * This guard makes that drift a build-time failure instead of a review debate.
 *
 * Run: pnpm design:guard
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;

const constitution = JSON.parse(
  readFileSync(join(ROOT, 'packages/frontend-config/design-constitution.json'), 'utf8'),
);

const patterns = constitution.bannedPatterns.map((p) => ({
  re: new RegExp(p.regex, 'g'),
  why: p.why,
}));

function walk(dir, exts, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '__tests__' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, exts, out);
    else if (
      exts.some((e) => entry.endsWith(e)) &&
      !entry.endsWith('.test.ts') &&
      !entry.endsWith('.test.tsx')
    ) {
      out.push(full);
    }
  }
  return out;
}

let violations = 0;

for (const scanPath of constitution.scanPaths) {
  const dir = join(ROOT, scanPath);
  let files = [];
  try {
    files = walk(dir, constitution.scanExtensions);
  } catch {
    continue; // path not present yet — nothing to scan
  }

  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      for (const { re, why } of patterns) {
        re.lastIndex = 0;
        const m = re.exec(line);
        if (m) {
          violations++;
          console.error(`${relative(ROOT, file)}:${i + 1}  →  "${m[0]}"  (${why})`);
        }
      }
    });
  }
}

if (violations > 0) {
  console.error(
    `\n✗ ${violations} design-language violation(s). Fix them, or update packages/frontend-config/design-constitution.json deliberately.`,
  );
  process.exit(1);
}

console.log('✓ design-guard: no violations — the code follows the design constitution.');
