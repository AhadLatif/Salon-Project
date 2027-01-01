#!/usr/bin/env node
/**
 * scripts/agents-guard.mjs enforces agent context hygiene and routing invariants.
 *
 * Checks:
 *  1. Root AGENTS.md stays concise (<= 100 lines) and nested AGENTS.md files stay <= 60 lines.
 *  2. CLAUDE.md shims point cleanly to adjacent @AGENTS.md.
 *  3. When .agents/ is present (local dev):
 *     - Every .agents/rules/*.md has frontmatter with trigger != always_on and a description.
 *     - Rule rationale links point inside .agents/, not into gitignored docs/.
 *     - Every .agents/skills/<name>/SKILL.md has name + description without auto-trigger bypasses.
 *     - Explicit-only skills keep disable-model-invocation: true.
 *  4. Relative file links in AGENTS.md and .agents/ resolve to existing files (skipping
 *     machine-local docs/ or .agents/ targets when those directories are absent in CI).
 *
 * Run: pnpm agents:guard
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const MAX_ROOT_LINES = 100;
const MAX_NESTED_LINES = 60;
const EXPLICIT_ONLY_SKILLS = new Set(['caveman-help', 'prototype', 'review-animations']);
const BANNED_DESCRIPTION_PATTERNS = [
  { re: /\bauto-triggers?\b/i, label: 'auto-trigger phrasing' },
  { re: /\bMANDATORY TRIGGERS\b/, label: 'MANDATORY TRIGGERS phrasing' },
  { re: /\bSTRONG TRIGGERS\b/, label: 'STRONG TRIGGERS phrasing' },
];

const HAS_DOCS = existsSync(join(ROOT, 'docs'));
const HAS_AGENTS = existsSync(join(ROOT, '.agents'));

const errors = [];

function fail(file, message) {
  const rel = file.startsWith(ROOT) ? relative(ROOT, file) : file;
  errors.push(`${rel}: ${message}`);
}

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const raw = match[1];
  const fields = {};
  let currentKey = null;
  for (const line of raw.split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kv && !line.startsWith(' ') && !line.startsWith('\t')) {
      currentKey = kv[1];
      const val = kv[2].trim();
      fields[currentKey] = val === '>' || val === '|' ? '' : val.replace(/^["']|["']$/g, '');
    } else if (currentKey && (line.startsWith('  ') || line.startsWith('\t'))) {
      fields[currentKey] = `${fields[currentKey]} ${line.trim()}`.trim();
    }
  }
  return fields;
}

function checkRelativeLinks(filePath, content) {
  // Strip fenced code blocks before scanning for markdown links.
  const stripped = content.replace(/```[\s\S]*?```/g, '');
  const linkRe = /\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  const dir = dirname(filePath);
  for (const m of stripped.matchAll(linkRe)) {
    const target = m[2];
    if (
      target.startsWith('http://') ||
      target.startsWith('https://') ||
      target.startsWith('mailto:') ||
      target.startsWith('#') ||
      target.startsWith('file://')
    ) {
      continue;
    }
    const cleanTarget = target.split('#')[0];
    if (!cleanTarget) continue;
    const resolved = resolve(dir, cleanTarget);
    const relToRoot = relative(ROOT, resolved);
    if (!HAS_DOCS && (relToRoot === 'docs' || relToRoot.startsWith('docs/'))) continue;
    if (!HAS_AGENTS && (relToRoot === '.agents' || relToRoot.startsWith('.agents/'))) continue;
    if (!existsSync(resolved)) {
      fail(filePath, `broken relative link -> ${target}`);
    }
  }
}

function findAgentFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (
      entry === 'node_modules' ||
      entry === '.git' ||
      entry === '.next' ||
      entry === 'dist' ||
      entry === 'docs' ||
      entry === '.agents'
    ) {
      continue;
    }
    const full = join(dir, entry);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      findAgentFiles(full, out);
    } else if (entry === 'AGENTS.md' || entry === 'CLAUDE.md') {
      out.push(full);
    }
  }
  return out;
}

// 1. Check AGENTS.md and CLAUDE.md files across repo
const agentFiles = findAgentFiles(ROOT);
const rootAgents = join(ROOT, 'AGENTS.md');
if (!existsSync(rootAgents)) {
  fail('AGENTS.md', 'missing root AGENTS.md');
}

for (const file of agentFiles) {
  const content = readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/).length;
  const name = basename(file);
  if (file === rootAgents) {
    if (lines > MAX_ROOT_LINES) {
      fail(file, `has ${lines} lines (max ${MAX_ROOT_LINES})`);
    }
    checkRelativeLinks(file, content);
  } else if (name === 'AGENTS.md') {
    if (lines > MAX_NESTED_LINES) {
      fail(file, `nested AGENTS.md has ${lines} lines (max ${MAX_NESTED_LINES})`);
    }
    checkRelativeLinks(file, content);
  } else if (name === 'CLAUDE.md') {
    if (content.trim() !== '@AGENTS.md') {
      fail(file, 'CLAUDE.md shim must contain only "@AGENTS.md"');
    }
    if (!existsSync(join(dirname(file), 'AGENTS.md'))) {
      fail(file, 'CLAUDE.md shim has no adjacent AGENTS.md');
    }
  }
}

// 2. Check .agents/ rules, workflows, and skills when present
if (HAS_AGENTS) {
  const rulesDir = join(ROOT, '.agents/rules');
  if (existsSync(rulesDir)) {
    for (const entry of readdirSync(rulesDir)) {
      if (!entry.endsWith('.md')) continue;
      const file = join(rulesDir, entry);
      const content = readFileSync(file, 'utf8');
      const fm = parseFrontmatter(content);
      if (!fm) {
        fail(file, 'missing YAML frontmatter');
        continue;
      }
      if (!fm.trigger) {
        fail(file, 'missing frontmatter "trigger" field');
      } else if (fm.trigger === 'always_on') {
        fail(file, 'trigger must not be "always_on" — scope with model_decision');
      }
      if (fm.trigger === 'model_decision' && !fm.description) {
        fail(file, 'model_decision rule must include a non-empty "description"');
      }
      if (/\[Why this rule exists\]\([^)]*docs\//i.test(content)) {
        fail(file, 'rationale link must point to .agents/RATIONALE.md, not docs/');
      }
      checkRelativeLinks(file, content);
    }
  }

  const workflowsDir = join(ROOT, '.agents/workflows');
  if (existsSync(workflowsDir)) {
    for (const entry of readdirSync(workflowsDir)) {
      if (!entry.endsWith('.md')) continue;
      const file = join(workflowsDir, entry);
      checkRelativeLinks(file, readFileSync(file, 'utf8'));
    }
  }

  const skillsDir = join(ROOT, '.agents/skills');
  if (existsSync(skillsDir)) {
    for (const skill of readdirSync(skillsDir)) {
      const skillFile = join(skillsDir, skill, 'SKILL.md');
      if (!existsSync(skillFile)) continue;
      const content = readFileSync(skillFile, 'utf8');
      const fm = parseFrontmatter(content);
      if (!fm) {
        fail(skillFile, 'missing YAML frontmatter');
        continue;
      }
      if (!fm.name) fail(skillFile, 'missing frontmatter "name"');
      if (!fm.description) {
        fail(skillFile, 'missing frontmatter "description"');
      } else {
        for (const { re, label } of BANNED_DESCRIPTION_PATTERNS) {
          if (re.test(fm.description)) {
            fail(skillFile, `description contains ${label} (conflicts with skill router)`);
          }
        }
      }
      if (EXPLICIT_ONLY_SKILLS.has(skill) && fm['disable-model-invocation'] !== 'true') {
        fail(skillFile, 'explicit-only skill must set "disable-model-invocation: true"');
      }
    }
  }

  const rationale = join(ROOT, '.agents/RATIONALE.md');
  if (!existsSync(rationale)) {
    fail('.agents/RATIONALE.md', 'missing rationale record');
  } else {
    checkRelativeLinks(rationale, readFileSync(rationale, 'utf8'));
  }
}

if (errors.length > 0) {
  console.error('✗ agents-guard: agent configuration violation(s):\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  console.error(`\nTotal: ${errors.length} violation(s).`);
  process.exit(1);
}

console.log(
  `✓ agents-guard: no violations (${HAS_AGENTS ? 'root + nested + .agents/' : 'root + nested; .agents/ absent'}).`,
);
