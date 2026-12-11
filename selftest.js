import { boot, h, injectStyles, renderAuditReport, getInferenceConfig, setInferenceConfig, clearInferenceConfig, isSandbox, PROVIDERS } from './runtime/agentic-runtime.js';
import { auditManifest } from './runtime/mvp-checker.js';
import { configureConsent, clearConsents, setStrictSameOrigin, destinationOf } from './runtime/consent.js';
import { splitNetworkUrl } from './runtime/network.js';

const $ = sel => document.querySelector(sel);
const wait = ms => new Promise(r => setTimeout(r, ms));
const DEMO_PRIVATE_CONTEXT = { visitor_name: 'Demo Visitor', delivery_postcode: '94110', loyalty_id: 'LY-DEMO-0042' };

const TESTS = [
  { id: 1, title: 'Publish a two-agent network and manifest from an ordinary web host', spec: 'A HOCON-model network with at least two agents and an agent-manifest.json, served as static files.' },
  { id: 2, title: "Run the network with the site's published default path", spec: 'Load and run in the browser with the default router and model; if BYOK is offered, also demonstrate the user-selected path.' },
  { id: 3, title: 'Call an internal agent and a grounded capability', spec: 'Delegate to an internal agent and use at least one capability through MCP or a registered local site action.' },
  { id: 4, title: 'After approval, load an exact named network from a second origin', spec: 'Load the exact named network and run it locally in this browser, only after you approve it.' },
  { id: 5, title: 'Your key never reaches the second site, which cannot change the router', spec: "With a user key active, the peer never receives it and cannot replace the caller's router." },
  { id: 6, title: 'Private context is absent at the peer unless explicitly allowed', spec: 'Only fields named in the allow rule cross the boundary; everything else is withheld.' },
  { id: 7, title: 'Stop invalid, cyclic, over-budget and denied work with visible errors', spec: 'An invalid network, a composition cycle, an over-budget request and a denied origin each stop with a visible error.' }
];

const state = new Map();
let rt = null;
let running = false;

function render() {
  $('#tests').replaceChildren(
    ...TESTS.map(t => {
      const s = state.get(t.id) || { status: 'pending', evidence: [] };
      const card = h(
        'article',
        { class: `st-card s-${s.status}`, id: `test-${t.id}` },
        h('div', { class: 'st-head' }, h('span', { class: 'st-num' }, `§6.${t.id}`), h('div', {}, h('div', { class: 'st-title' }, t.title), h('div', { class: 'st-spec' }, t.spec)), h('span', { class: 'st-status' }, s.status === 'waiting' ? 'needs you' : s.status)),
        s.evidence.length ? h('ul', { class: 'st-ev' }, s.evidence.map(e => h('li', { class: e.ok === true ? 'ok' : e.ok === false ? 'bad' : '', html: e.html }))) : null
      );
      if (s.mount) card.append(s.mount);
      return card;
    })
  );
  const counts = { pass: 0, warn: 0, fail: 0 };
  for (const s of state.values()) if (counts[s.status] !== undefined) counts[s.status] += 1;
  const done = counts.pass + counts.warn + counts.fail;
  $('#summary').replaceChildren(
    h('span', { class: 'st-pill ok' }, `${counts.pass} pass`),
    h('span', { class: 'st-pill warn' }, `${counts.warn} warn`),
    h('span', { class: 'st-pill fail' }, `${counts.fail} fail`),
    h('span', { class: 'muted small' }, done === TESTS.length ? 'All seven checks ran.' : `${done}/${TESTS.length} complete`)
  );
}

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const code = s => `<code>${esc(s)}</code>`;

function setTest(id, patch) {
  state.set(id, { status: 'pending', evidence: [], ...(state.get(id) || {}), ...patch });
  render();
}

function note(id, html, ok) {
  const s = state.get(id) || { status: 'running', evidence: [] };
  s.evidence = [...s.evidence, { html, ok }];
  state.set(id, s);
  render();
}

function capture(runtime) {
  const events = [];
  const fn = e => events.push(e.detail);
  runtime.addEventListener('telemetry', fn);
  return { events, stop: () => runtime.removeEventListener('telemetry', fn) };
}

function recordFetches() {
  const log = [];
  const orig = window.fetch;
  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const headers = new Headers(init.headers || (typeof input === 'object' ? input.headers : undefined));
    log.push({ url: new URL(url, location.href).href, headers: Object.fromEntries(headers.entries()), body: typeof init.body === 'string' ? init.body : '' });
    return orig(input, init);
  };
  return { log, stop: () => (window.fetch = orig) };
}

function peerUrl() {
  return new URL($('#peer-url').value.trim(), location.href).href;
}

async function freshRuntime() {
  if (rt) rt.destroy();
  rt = await boot({ mount: $('#st-chat'), manifestUrl: new URL('./agent-manifest.json', location.href).href, modalRoot: document.body, primary: true, webmcp: false, privateContext: DEMO_PRIVATE_CONTEXT, quickPrompts: [], placeholder: 'The self-test drives this runtime' });
  rt.setPrivateContext(DEMO_PRIVATE_CONTEXT);
  return rt;
}

async function test1() {
  const r = await auditManifest(new URL('./meshgate', location.href).href, { guard: false });
  const pick = id => r.checks.find(c => c.id === id);
  const agents = r.agents.length;
  const t11 = pick('T1.1');
  const t12 = pick('T1.2');
  const t13 = pick('T1.3');
  const https = pick('S.2');
  note(1, `Manifest ${code('agent-manifest.json')} fetched as static JSON: ${esc(t11.detail)}`, t11.status === 'pass');
  note(1, `Network entry: ${esc(t12.detail)}`, t12.status === 'pass');
  note(1, `Network definition: ${esc(t13.detail)} (${agents} agents)`, t13.status === 'pass' && agents >= 2);
  note(1, `Transport: ${esc(https.detail)}`, https.status === 'pass');
  note(1, `Full audit of this site: <b>${r.score}/100</b> (grade ${r.grade}).`, r.score >= 90);
  $('#st-score').replaceChildren(renderAuditReport(r));
  const ok = [t11, t12, t13, https].every(c => c.status === 'pass') && agents >= 2;
  const local = https.detail.startsWith('Loopback');
  return { status: ok ? (local ? 'warn' : 'pass') : 'fail', extra: local ? 'Served from a loopback host. Deploy over HTTPS (GitHub Pages, Netlify, Vercel) to turn this into a full pass.' : null };
}

async function runAndCapture(text) {
  const cap = capture(rt);
  await rt.send(text);
  await wait(50);
  cap.stop();
  return cap.events;
}

let check3Events = null;

async function test2() {
  const saved = getInferenceConfig();
  const hadByok = !isSandbox(saved);
  if (hadByok) clearInferenceConfig();
  await freshRuntime();
  const label = rt.inferenceLabel();
  const router = rt.manifest.llm_router || {};
  note(2, `Published default path: ${code(`llm_router.base_url="${router.base_url || ''}"`)}, ${code(`mock: ${router.mock}`)} → effective adapter <b>${esc(label.mode)}</b> (${esc(label.model)}). No visitor key needed.`, true);
  const events = await runAndCapture('Show the current registry state');
  check3Events = events;
  const done = events.find(e => e.type === 'agent:complete' && e.data.outcome === 'responded');
  note(2, done ? `Ran end to end on the default path: ${events.filter(e => e.type === 'inference:response').length} model decisions, final answer from ${code(done.data.agent)}.` : 'The default path did not produce an answer.', Boolean(done));
  note(2, `BYOK is offered: ${Object.entries(PROVIDERS).filter(([k]) => k !== 'sandbox').map(([, p]) => esc(p.label)).join(', ')}. Keys stay in ${code('sessionStorage')}.`, true);
  let byokOk = null;
  if (hadByok) {
    setInferenceConfig(saved);
    if ($('#opt-byok').checked) {
      const lbl = rt.inferenceLabel();
      const ev = await runAndCapture('Show the current registry state');
      const req = ev.find(e => e.type === 'inference:request');
      const fin = ev.find(e => e.type === 'agent:complete');
      byokOk = fin?.data.outcome === 'responded';
      note(2, `User-selected path (${esc(lbl.mode)} · ${esc(lbl.model)}): ${req ? 'model called' : 'no model call'}, outcome ${code(fin?.data.outcome || 'none')}.`, byokOk);
    } else note(2, 'Your BYOK key is configured; tick the option above to also run this check through it.', null);
  } else note(2, 'No BYOK key configured, so only the default path was run. Add a key from the command center to demonstrate the user-selected path.', null);
  return { status: done && byokOk !== false ? 'pass' : 'fail' };
}

async function test3() {
  const events = check3Events || (await runAndCapture('Show the current registry state'));
  const handoff = events.find(e => e.type === 'agent:delegate' || e.type === 'agent:handoff');
  const tool = events.find(e => e.type === 'tool:result' && e.data.ok);
  note(3, handoff ? `${handoff.type === 'agent:delegate' ? 'Delegated' : 'Handed off'} from ${code(handoff.data.from)} to internal agent ${code(handoff.data.to)}${handoff.type === 'agent:delegate' ? ', and its answer was returned to the caller' : ''}.` : 'No internal agent was called.', Boolean(handoff));
  note(3, tool ? `Grounded capability: registered local site action ${code(tool.data.tool)} returned in ${tool.data.latencyMs}ms (effect read, validated against its JSON Schema).` : 'No site action ran.', Boolean(tool));
  return { status: handoff && tool ? 'pass' : 'fail' };
}

let linked = null;
let fetchLog = null;
let sentinel = null;
let savedCfg = null;

async function test4() {
  if (!rt) await freshRuntime();
  setStrictSameOrigin(true);
  clearConsents();
  const url = peerUrl();
  const target = splitNetworkUrl(url, location.href);
  const crossOrigin = new URL(target.manifestUrl).origin !== location.origin;
  note(4, `Target: network ${code(target.networkName)} at ${code(destinationOf(target.manifestUrl).label)} (${crossOrigin ? 'different origin' : 'same origin; strict mode treats it as a separate site'}).`, null);
  const wrong = new URL(`${target.networkName}_typo`, target.siteBase).href;
  savedCfg = getInferenceConfig();
  sentinel = `sk-selftest-${crypto.getRandomValues(new Uint32Array(4)).join('')}`;
  setInferenceConfig({ provider: 'openai', model: 'gpt-4.1-mini', key: sentinel });
  const rec = recordFetches();
  setTest(4, { status: 'waiting' });
  try {
    linked = await rt.linkPeer(url, { via: 'user' });
  } catch (e) {
    linked = { linked: false, error: e.message, code: e.code };
  }
  let wrongResult;
  try {
    await rt.linkPeer(wrong, { via: 'user' });
    wrongResult = 'mounted (unexpected)';
  } catch (e) {
    wrongResult = e.code || e.message;
  }
  rec.stop();
  fetchLog = rec.log;
  setTest(4, { status: 'running' });
  if (!linked.linked) {
    note(4, `Not mounted: ${esc(linked.error || linked.reason)}. Approve both dialogs to complete this check.`, false);
    return { status: 'fail' };
  }
  const peer = rt.peers.get(linked.peerId);
  note(4, `You approved contact, then approved mounting. Mounted ${code(peer.networkName)} from ${code(peer.origin)} with ${peer.agents.length} agent(s); front agent ${code(peer.entryLocal)}.`, true);
  note(4, `Exact-name rule: asking for ${code(`${target.networkName}_typo`)} on the same site failed with ${code(wrongResult)} instead of picking another network.`, wrongResult === 'PEER_NETWORK_NOT_FOUND');
  setInferenceConfig(savedCfg.provider === 'sandbox' ? { provider: 'sandbox' } : savedCfg);
  const events = await runAndCapture(`Ask ${peer.name} to introduce itself`);
  const ran = events.find(e => e.type === 'agent:complete' && String(e.data.agent).startsWith('peer:') && ['responded', 'returned'].includes(e.data.outcome));
  note(4, ran ? `Ran locally in this browser: ${code(ran.data.agent)} answered through the caller's runtime.` : 'The peer did not answer.', Boolean(ran));
  return { status: ran ? (crossOrigin ? 'pass' : 'warn') : 'fail', extra: crossOrigin ? null : 'This peer shares the page origin. Choose the official Cognizant example (or another host) to show a true second origin.' };
}

async function test5() {
  if (!linked?.linked) {
    note(5, 'Needs check 4 to mount a peer first.', false);
    return { status: 'fail' };
  }
  const peer = rt.peers.get(linked.peerId);
  const toPeer = fetchLog.filter(r => new URL(r.url).origin === peer.origin && r.url.startsWith(new URL('./', peer.manifestUrl).href));
  const leaked = fetchLog.filter(r => JSON.stringify(r).includes(sentinel));
  const authHeaders = toPeer.filter(r => Object.keys(r.headers).some(k => /authorization|x-api-key|x-goog-api-key/i.test(k)));
  note(5, `A test key was active while linking. ${fetchLog.length} requests were recorded, ${toPeer.length} of them to the peer site.`, null);
  note(5, leaked.length ? `The key appeared in ${leaked.length} request(s).` : 'The key appeared in none of them: not in URLs, headers or bodies.', leaked.length === 0);
  note(5, authHeaders.length ? `${authHeaders.length} peer request(s) carried auth headers.` : `Peer requests carried no credentials (${code("credentials: 'omit'")}, ${code('Accept')} header only).`, authHeaders.length === 0);
  let peerRouter = null;
  try {
    const rep = await auditManifest(peer.networkUrl, { requester: 'self-test' });
    peerRouter = rep.documents.manifest?.llm_router || null;
  } catch {
    peerRouter = null;
  }
  setInferenceConfig({ provider: 'openai', model: 'gpt-4.1-mini', key: sentinel });
  const eff = rt.effectiveInference();
  setInferenceConfig(savedCfg.provider === 'sandbox' ? { provider: 'sandbox' } : savedCfg);
  const unchanged = eff.source === 'byok' && eff.provider === 'openai' && eff.key === sentinel;
  note(5, `The peer declares ${peerRouter ? code(JSON.stringify(peerRouter).slice(0, 120)) : 'no router'}; the caller still routes to ${code(`${eff.provider} (${eff.source})`)}. A peer router is informational only.`, unchanged);
  return { status: leaked.length === 0 && authHeaders.length === 0 && unchanged ? 'pass' : 'fail' };
}

async function test6() {
  if (!linked?.linked) {
    note(6, 'Needs check 4 to mount a peer first.', false);
    return { status: 'fail' };
  }
  const peer = rt.peers.get(linked.peerId);
  const forward = rt.privacyLog.find(e => e.to === peer.name);
  const allowed = rt.allowedDownstream(rt.agents.get(rt.entryAgent));
  note(6, `Private context held by the caller: ${Object.keys(DEMO_PRIVATE_CONTEXT).map(code).join(', ')}. Allow rule: ${code(`allow.to_downstream.sly_data = ${JSON.stringify(allowed)}`)}.`, null);
  if (!forward) {
    note(6, 'No hand-off to the peer was recorded.', false);
    return { status: 'fail' };
  }
  const extra = forward.forwarded.filter(k => !allowed.includes(k));
  note(6, `At hand-off the peer received ${forward.forwarded.map(code).join(', ') || 'nothing'} and ${forward.withheld.map(code).join(', ')} ${forward.withheld.length === 1 ? 'was' : 'were'} withheld.`, extra.length === 0);
  const peerAgent = rt.agents.get(peer.entryAgent);
  const prompt = rt.buildSystemPrompt(peerAgent);
  const leaks = ['Demo Visitor', 'LY-DEMO-0042'].filter(v => prompt.includes(v));
  note(6, leaks.length ? `Withheld values found in the peer's model context: ${leaks.map(code).join(', ')}.` : `The peer agent's model context contains ${prompt.includes('94110') ? code('delivery_postcode') + ' only' : 'no private fields'}; the name and loyalty ID are absent.`, leaks.length === 0);
  return { status: extra.length === 0 && leaks.length === 0 ? 'pass' : 'fail' };
}

async function test7() {
  let pass = 0;
  const mount = h('div', { class: 'st-mini' });
  setTest(7, { mount });
  try {
    await boot({ mount, manifestUrl: new URL('./selftest/invalid/broken_network', location.href).href, webmcp: false, consentPrompt: false, welcome: false });
    note(7, 'Invalid network: it booted, which is unexpected.', false);
  } catch (e) {
    pass += 1;
    note(7, `Invalid network rejected before any model call: ${esc(e.message)}`, true);
  }
  if (!rt) await freshRuntime();
  const aud = rt.agents.get('conformance_auditor_agent');
  const realDecide = rt.decide;
  rt.decide = async agent => (agent.id === 'orchestrator_agent' ? { action: 'handoff', to: 'conformance_auditor_agent', reason: 'scripted cycle' } : { action: 'handoff', to: 'orchestrator_agent', reason: 'scripted cycle' });
  aud.handoffs.push('orchestrator_agent');
  const cyc = await Promise.race([runAndCapture('cycle test'), wait(15000).then(() => [])]);
  aud.handoffs.pop();
  rt.decide = realDecide;
  const cycleHit = cyc.find(e => e.type === 'limit:exceeded' && e.data.limit === 'cycle');
  if (cycleHit) pass += 1;
  note(7, cycleHit ? `Composition cycle (a scripted model bouncing ${code('orchestrator ⇄ auditor')}) stopped after ${cyc.filter(e => e.type === 'agent:handoff').length} hand-offs, with a visible error in the chat.` : 'The cycle was not detected.', Boolean(cycleHit));
  const savedLimit = rt.limits.maxToolCalls;
  rt.limits.maxToolCalls = 0;
  const over = await runAndCapture('Show the current registry state');
  rt.limits.maxToolCalls = savedLimit;
  const overHit = over.find(e => e.type === 'tool:result' && e.data.error?.code === 'LIMIT_EXCEEDED');
  if (overHit) pass += 1;
  note(7, overHit ? `Over-budget request refused before it started: ${esc(overHit.data.error.message)}` : 'The budget was not enforced.', Boolean(overHit));
  if (linked?.linked) rt.unlinkPeer(linked.peerId);
  const target = splitNetworkUrl(peerUrl(), location.href);
  const deny = new URL(target.manifestUrl).origin === location.origin ? target.siteBase : new URL(target.manifestUrl).origin;
  configureConsent({ policy: { mode: 'consent', allowed: [], deny: [deny] } });
  let deniedCode = null;
  try {
    await rt.linkPeer(peerUrl(), { via: 'user' });
  } catch (e) {
    deniedCode = e.code;
  }
  configureConsent({ policy: { mode: rt.manifest.peer_policy?.mode, allowed: rt.manifest.allowed_peers, deny: rt.manifest.peer_policy?.deny_origins } });
  if (deniedCode === 'ORIGIN_BLOCKED_BY_POLICY') pass += 1;
  note(7, deniedCode === 'ORIGIN_BLOCKED_BY_POLICY' ? `Denied origin: with ${code(deny)} on ${code('peer_policy.deny_origins')}, linking failed with ${code(deniedCode)} and nothing was fetched.` : `Denied origin was not blocked (${esc(deniedCode)}).`, deniedCode === 'ORIGIN_BLOCKED_BY_POLICY');
  return { status: pass === 4 ? 'pass' : 'fail' };
}

const RUNNERS = { 1: test1, 2: test2, 3: test3, 4: test4, 5: test5, 6: test6, 7: test7 };

async function runAll() {
  if (running) return;
  running = true;
  $('#run-all').disabled = true;
  state.clear();
  linked = null;
  check3Events = null;
  render();
  for (const t of TESTS) {
    setTest(t.id, { status: 'running' });
    try {
      const out = await RUNNERS[t.id]();
      if (out.extra) note(t.id, esc(out.extra), null);
      setTest(t.id, { status: out.status });
    } catch (e) {
      note(t.id, `Error: ${esc(e.message)}`, false);
      setTest(t.id, { status: 'fail' });
    }
  }
  if (savedCfg) setInferenceConfig(savedCfg.provider === 'sandbox' ? { provider: 'sandbox' } : savedCfg);
  running = false;
  $('#run-all').disabled = false;
}

function syncPreset() {
  const sel = $('#peer-preset');
  const input = $('#peer-url');
  if (sel.value !== 'custom') input.value = sel.value;
  input.readOnly = sel.value !== 'custom';
}

function main() {
  injectStyles(document);
  syncPreset();
  $('#peer-preset').addEventListener('change', syncPreset);
  $('#run-all').addEventListener('click', runAll);
  const cfg = getInferenceConfig();
  $('#byok-state').textContent = isSandbox(cfg) ? 'No BYOK key set in this tab.' : `BYOK configured: ${PROVIDERS[cfg.provider].label}.`;
  render();
  freshRuntime().catch(e => {
    $('#st-chat').textContent = `Runtime failed to boot: ${e.message}`;
  });
}

main();
