#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const store = () => {
  const saved = new Map();
  return { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: k => saved.delete(k) };
};
for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: store(), configurable: true });

const { buildStarterBundle } = await import('../site-actions.js');
const { files } = buildStarterBundle({ siteName: 'Corner Bakery', description: 'Fresh bread every day.' });
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'starter-'));
for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(folder, name), text);
const page = pathToFileURL(path.join(folder, 'index.html'));
globalThis.location = page;

const router = 'http://localhost:9/v1';
const asked = [];
const replies = [];
globalThis.fetch = async (input, init = {}) => {
  const url = String(input?.url || input);
  if (url.startsWith(router)) {
    asked.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ choices: [{ message: replies.shift() }] }), { status: 200 });
  }
  const file = path.join(folder, path.basename(new URL(url).pathname));
  return fs.existsSync(file) ? new Response(fs.readFileSync(file), { status: 200 }) : new Response('missing', { status: 404 });
};
const call = (name, args) => ({ content: null, tool_calls: [{ id: `call_${name}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] });
const until = async (what, test) => {
  for (let i = 0; i < 200; i += 1) {
    const found = test();
    if (found) return found;
    await new Promise(r => setTimeout(r, 10));
  }
  throw new Error(`timed out waiting for ${what}`);
};

try {
  const { boot, setInferenceConfig } = await import('../runtime/agentic-runtime.js');
  const rt = await boot({ manifestUrl: new URL('./agent-manifest.json', page).href, webmcp: false, modalRoot: {} });
  const events = [];
  rt.addEventListener('telemetry', e => events.push(e.detail));
  const answered = text => until(text, () => rt.transcript.find(e => e.action?.action === 'respond' && String(e.action.text).includes(text)));

  await rt.send('Show the site state');
  await answered('State Version');
  assert.ok(rt.transcript.some(e => e.name === 'website_get_state' && e.ok), 'demo mode picks the tool that matches the words');

  setInferenceConfig({ provider: 'custom', baseUrl: router, model: 'test-model', key: '' });
  replies.push(call('website_add_note', { text: 'hello' }), { content: 'Saved your note.' });
  await rt.send('Leave a note saying hello');
  const card = await until('the confirmation', () => [...rt.proposals.values()][0]);
  assert.equal(asked.length, 1);
  const names = asked[0].tools.map(t => t.function.name);
  for (const name of ['get_info', 'website_get_state', 'website_add_note']) assert.ok(names.includes(name), `${name} is offered`);
  assert.ok(asked[0].messages[0].content.includes('Answer questions about Corner Bakery'), 'the published instructions are sent');
  assert.equal(rt.hostState().notes.length, 0, 'nothing is saved before approval');
  await rt.approve(card.id);
  await answered('Saved your note.');
  assert.equal(rt.hostState().notes[0].text, 'hello');
  assert.equal(asked[1].messages.at(-1).role, 'tool');
  console.log('✔ starter site: demo mode, AI mode and the approval step');
} finally {
  fs.rmSync(folder, { recursive: true, force: true });
}
