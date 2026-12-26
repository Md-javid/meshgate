#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { validateNetwork, networkEntries } from '../runtime/network.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const EXPECTED_INVALID = new Set([path.join('selftest', 'invalid')]);
let problems = 0;

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    console.error(`✘ ${path.relative(root, file)}: ${e.message}`);
    problems += 1;
    return null;
  }
}

function findManifests(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.claude', '_site'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...findManifests(full));
    else if (entry.name === 'agent-manifest.json') out.push(full);
  }
  return out;
}

for (const file of findManifests(root)) {
  const dir = path.dirname(file);
  const rel = path.relative(root, dir) || '.';
  const expectInvalid = EXPECTED_INVALID.has(rel);
  const manifest = readJson(file);
  if (!manifest) continue;
  const links = fs.existsSync(path.join(dir, 'links.json')) ? readJson(path.join(dir, 'links.json')) : null;
  const actionNames = (manifest.actions?.agentTools || []).map(t => (typeof t === 'string' ? t : t?.name));
  const tools = new Set([...actionNames.flatMap(n => [n, `website_${n}`]), ...(manifest.public_tools || []).map(t => t.name)]);
  const entries = networkEntries(manifest);
  if (!entries.length) {
    console.error(`✘ ${rel}: manifest has no networks`);
    problems += 1;
  }
  for (const entry of entries) {
    const netFile = path.join(dir, entry.hocon || '');
    const network = fs.existsSync(netFile) ? readJson(netFile) : null;
    if (!network) {
      console.error(`✘ ${rel}/${entry.name}: network file ${entry.hocon} missing`);
      problems += 1;
      continue;
    }
    const linkMap = links?.networks?.[entry.name] || {};
    const result = validateNetwork(network, { frontMan: entry.front_man, isTool: r => tools.has(r), isLink: r => Object.prototype.hasOwnProperty.call(linkMap, r) });
    if (expectInvalid) {
      if (result.ok) {
        console.error(`✘ ${rel}/${entry.name}: fixture should be invalid but validated`);
        problems += 1;
      } else console.log(`✔ ${rel}/${entry.name}: rejected as intended (${result.errors.length} errors)`);
      continue;
    }
    if (!result.ok) {
      console.error(`✘ ${rel}/${entry.name}: ${result.errors.join('; ')}`);
      problems += 1;
    } else console.log(`✔ ${rel}/${entry.name}: ${result.net.agents.length} agents, front_man ${entry.front_man}${result.warnings.length ? ` (${result.warnings.length} warnings)` : ''}`);
  }
}

for (const file of ['.well-known/agent-card.json', 'peers/pizza-site/.well-known/agent-card.json', 'serve.json', 'vercel.json']) {
  if (readJson(path.join(root, file))) console.log(`✔ ${file} parses`);
}
for (const file of ['llms.txt', 'self-test.html', 'index.html', '.nojekyll']) {
  if (fs.existsSync(path.join(root, file))) console.log(`✔ ${file} present`);
  else {
    console.error(`✘ ${file} missing`);
    problems += 1;
  }
}

for (const [file, topic] of [['./test-search.mjs', 'site search'], ['./test-llm.mjs', 'AI provider messages'], ['./test-starter.mjs', 'starter site']]) {
  await import(file).catch(e => {
    console.error(`✘ ${topic}: ${e.message}`);
    problems += 1;
  });
}

console.log(problems ? `\n${problems} problem(s)` : '\nAll checks passed');
process.exitCode = problems ? 1 : 0;
