#!/usr/bin/env node
import { auditManifest } from '../runtime/mvp-checker.js';

const args = process.argv.slice(2);
const flags = new Set(args.filter(a => a.startsWith('--') && !a.includes('=')));
const opts = Object.fromEntries(args.filter(a => a.startsWith('--') && a.includes('=')).map(a => a.slice(2).split('=')));
const targets = args.filter(a => !a.startsWith('--'));
const minScore = Number(opts.min ?? 0);

if (!targets.length || flags.has('--help')) {
  console.log(`Usage: node scripts/audit.mjs <network-url | manifest-url> [...more] [--json] [--min=75]

Audits agentic websites against the Worldwide Agentic Web MVP Profile (14 checks, score 0-100).
A network URL is the site base plus the network name, e.g. https://example.org/agents/transit.

  --json     print the full reports as JSON
  --min=N    exit with code 1 if any score is below N or the network cannot be loaded`);
  process.exit(targets.length ? 0 : 2);
}

const mark = { pass: '✔', warn: '!', fail: '✘' };
const reports = [];
let failed = false;

for (const target of targets) {
  let url;
  try {
    url = new URL(target).href;
  } catch {
    console.error(`✘ ${target}: give an absolute http(s) URL`);
    failed = true;
    continue;
  }
  const report = await auditManifest(url, { guard: false, pageOrigin: null, baseUrl: url });
  const { documents, ...pub } = report;
  reports.push(pub);
  const loadable = ['T1.2', 'T1.3'].every(id => report.checks.find(c => c.id === id)?.status === 'pass');
  if (report.score < minScore || !loadable) failed = true;
  if (flags.has('--json')) continue;
  console.log(`\n${report.manifest?.name || url}`);
  console.log(`  ${report.networkUrl || url}`);
  console.log(`  score ${report.score}/100 · grade ${report.grade} · ${report.summary.pass} pass, ${report.summary.warn} warn, ${report.summary.fail} fail${loadable ? '' : ' · NOT LOADABLE'}`);
  for (const c of report.checks) console.log(`  ${mark[c.status]} ${c.id.padEnd(5)} ${c.title}\n          ${c.detail}`);
}

if (flags.has('--json')) console.log(JSON.stringify(reports.length === 1 ? reports[0] : reports, null, 2));
process.exitCode = failed ? 1 : 0;
