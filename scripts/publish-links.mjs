#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const [folder, address] = process.argv.slice(2);
if (!folder || !/^https?:\/\//.test(address || '')) {
  console.error('Usage: node scripts/publish-links.mjs <copy of the site> <address it will be served at>');
  process.exit(1);
}
const root = path.resolve(folder);
if (fs.existsSync(path.join(root, '.git'))) {
  console.error('Run this on a copy of the site, never on the project itself: it rewrites files.');
  process.exit(1);
}
const base = `${address.replace(/\/+$/, '')}/`;

function save(file, before, after) {
  if (after === before) return;
  fs.writeFileSync(file, `${after}\n`);
  console.log(`Full addresses written to ${path.relative(root, file)}`);
}

function rewrite(file, change) {
  const before = JSON.stringify(JSON.parse(fs.readFileSync(file, 'utf8')), null, 2);
  save(file, before, JSON.stringify(change(JSON.parse(before)), null, 2));
}

function rewriteText(file, change) {
  const before = fs.readFileSync(file, 'utf8').trimEnd();
  save(file, before, change(before));
}

function eachString(value, change) {
  if (typeof value === 'string') return change(value);
  if (Array.isArray(value)) return value.map(v => eachString(v, change));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, eachString(v, change)]));
  return value;
}

for (const entry of fs.readdirSync(root, { recursive: true })) {
  const file = path.join(root, entry);
  const servedAt = new URL(entry.split(path.sep).join('/'), base).href;
  const full = target => (/^\.{1,2}\//.test(target) ? new URL(target, servedAt).href : target);
  if (path.basename(entry) === 'links.json') rewrite(file, doc => eachString(doc, full));
  else if (path.basename(entry) === 'agent-card.json') rewrite(file, doc => eachString(doc, text => (/^\/[\w./-]*$/.test(text) ? new URL(text.slice(1), base).href : text)));
  else if (path.basename(entry) === 'llms.txt') rewriteText(file, text => text.replace(/\]\(\/([^)\s]*)\)/g, (_, target) => `](${new URL(target, base).href})`));
  else if (entry.endsWith('.network.json')) rewrite(file, doc => (doc.link_labels ? { ...doc, link_labels: Object.fromEntries(Object.entries(doc.link_labels).map(([target, label]) => [full(target), label])) } : doc));
}
