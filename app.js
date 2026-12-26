import { boot, h, highlightJson, renderAuditReport, openModal, createInferenceSettingsForm, modeLabel, modelLabel, onInferenceConfigChange, isSandbox, hasGrant, revokeConsent, clearConsents, setStrictSameOrigin } from './runtime/agentic-runtime.js';
import { auditManifest } from './runtime/mvp-checker.js';
import { getState, subscribe, resetRegistry } from './site-actions.js';
import { embedSnippet } from './components/agentic-web-widget.js';

const QUICK_PROMPTS = [
  { label: 'Find a site that checks car recalls', prompt: 'Find a site that checks car recalls' },
  { label: 'Audit the pizza peer site', prompt: 'Audit the pizza peer site' },
  { label: 'Register the travel site as a peer', prompt: 'Register the travel site as a peer' },
  { label: 'Link pizza peer & order a margherita', prompt: 'Link the pizza network and order a large margherita' },
  { label: 'Export a starter bundle', prompt: 'Export a starter bundle' }
];

const SAMPLES = [
  { label: 'pizza', url: './peers/pizza-site/forno_pizza' },
  { label: 'travel', url: './peers/travel-site/atlas_travel' },
  { label: 'meshgate (self)', url: './meshgate' },
  { label: 'wrong name', url: './peers/pizza-site/pizza_shop' },
  { label: '404 sample', url: './peers/missing-site/missing_network' }
];

const $ = sel => document.querySelector(sel);
const linkReports = new Map();
const filterGroups = {
  agent: t => t.startsWith('agent:'),
  tool: t => t.startsWith('tool:'),
  peer: t => t.startsWith('peer:'),
  cruse: t => t.startsWith('cruse:'),
  inference: t => t.startsWith('inference:'),
  state: t => t.startsWith('state:') || t.startsWith('runtime:'),
  governance: t => t.startsWith('privacy:') || t.startsWith('limit:') || t.startsWith('visitor-rule:') || t === 'action:receipt' || t === 'tool:late_result'
};

function displayUrl(u) {
  try {
    const url = new URL(u, location.href);
    return url.origin === location.origin ? url.pathname : url.href;
  } catch {
    return String(u);
  }
}

function setView(view) {
  $('#shell').dataset.view = view;
  document.querySelectorAll('.view-tabs button').forEach(b => {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
}

function toneClass(score) {
  if (score >= 85) return 't-ok';
  if (score >= 60) return 't-warn';
  return 't-fail';
}

function showReport(report) {
  openModal(document.body, {
    kicker: 'MVP Profile 0.3 · Trust & Interoperability report',
    title: report.manifest?.name || displayUrl(report.url),
    body: renderAuditReport(report),
    wide: true,
    actions: [{ label: 'Close', kind: 'primary' }]
  });
}

const DEMO_PRIVATE_CONTEXT = { visitor_name: 'Demo Visitor', delivery_postcode: '94110', loyalty_id: 'LY-DEMO-0042' };
const linkStatus = new Map();

function timeOf(iso) {
  try {
    return new Date(iso).toLocaleTimeString();
  } catch {
    return '';
  }
}

function govSection(title, hint, ...children) {
  return h('section', { class: 'gov-sec' }, h('div', { class: 'gov-h' }, h('h4', {}, title), hint ? h('span', { class: 'gov-hint' }, hint) : null), ...children);
}

function renderGovPolicy(g) {
  const s = g.consent.settings;
  const strict = h('input', { type: 'checkbox', checked: s.strictSameOrigin });
  strict.addEventListener('change', () => setStrictSameOrigin(strict.checked));
  $('#gov-policy').replaceChildren(
    govSection(
      'Policy',
      'what this site allows',
      h(
        'div',
        { class: 'gov-grid' },
        h('div', { class: 'gov-kv' }, h('span', {}, 'peer_policy'), h('b', {}, s.policy.mode)),
        h('div', { class: 'gov-kv' }, h('span', {}, 'allowed_peers'), h('b', {}, s.policy.allowed.length ? s.policy.allowed.join(', ') : 'any (with consent)')),
        h('div', { class: 'gov-kv' }, h('span', {}, 'deny_origins'), h('b', {}, s.policy.deny.length ? s.policy.deny.join(', ') : 'none')),
        h('div', { class: 'gov-kv' }, h('span', {}, 'Inference'), h('b', {}, `${g.router.mode} · ${g.router.model}`))
      ),
      h('label', { class: 'gov-toggle' }, strict, h('span', {}, h('b', {}, 'Strict mode: '), 'treat other site folders on this origin as separate sites, so the sample peers also need consent')),
      h('p', { class: 'gov-note' }, 'Peers always run on the AI provider you chose. Your API key goes only to that provider, never to a peer site.')
    )
  );
}

function renderGovConsent(g) {
  const grants = g.consent.grants;
  const clearBtn = h('button', { class: 'btn btn-xs btn-ghost', type: 'button' }, 'Clear all');
  clearBtn.addEventListener('click', () => clearConsents());
  $('#gov-consent').replaceChildren(
    govSection(
      'Consent ledger',
      'asked before any third-party request',
      grants.length
        ? h(
            'div',
            { class: 'list' },
            grants.map(gr => {
              const revoke = h('button', { class: 'btn btn-xs btn-ghost', type: 'button' }, gr.scope === 'denied' ? 'Forget' : 'Revoke');
              revoke.addEventListener('click', () => revokeConsent(gr.key));
              return h('div', { class: 'tool-row' }, h('span', { class: `tag ${gr.scope === 'denied' ? 'tag-gated' : 'tag-ro'}` }, gr.scope), h('span', { class: 'mono' }, gr.label || gr.key), revoke);
            })
          )
        : h('div', { class: 'empty' }, 'No destinations approved yet. Auditing or linking a peer asks first.'),
      g.consent.ledger.length ? h('div', { class: 'gov-log' }, g.consent.ledger.slice(0, 12).map(e => h('div', { class: 'gov-log-row' }, h('span', { class: 'mono' }, timeOf(e.at)), h('span', { class: `tag ${/denied|blocked|not-in/.test(e.decision) ? 'tag-gated' : e.decision === 'revoked' ? '' : 'tag-ro'}` }, e.decision), h('span', { class: 'gov-log-t' }, `${e.destination} — ${e.purpose}`)))) : null,
      grants.length || g.consent.ledger.length ? h('div', { class: 'gov-actions' }, clearBtn) : null
    )
  );
}

function renderGovPrivate(g) {
  const allowed = new Set(g.allowRules.flatMap(r => r.toDownstream));
  const rows = Object.entries(g.privateContext).map(([k, v]) => ({ k, v: typeof v === 'string' ? v : JSON.stringify(v) }));
  const table = h('div', { class: 'gov-sly' });
  const addRow = (k = '', v = '') => {
    const keyIn = h('input', { class: 'input input-sm mono', value: k, placeholder: 'field', 'aria-label': 'Field name' });
    const valIn = h('input', { class: 'input input-sm', value: v, placeholder: 'value', 'aria-label': 'Field value' });
    const chip = h('span', { class: `tag ${allowed.has(k) ? 'tag-ro' : 'tag-gated'}`, title: allowed.has(k) ? 'Named in allow.to_downstream.sly_data' : 'Not named in any allow rule' }, allowed.has(k) ? 'may cross' : 'stays here');
    keyIn.addEventListener('input', () => {
      chip.className = `tag ${allowed.has(keyIn.value.trim()) ? 'tag-ro' : 'tag-gated'}`;
      chip.textContent = allowed.has(keyIn.value.trim()) ? 'may cross' : 'stays here';
    });
    const del = h('button', { class: 'btn btn-xs btn-ghost', type: 'button', 'aria-label': 'Remove field' }, '×');
    const row = h('div', { class: 'gov-sly-row' }, keyIn, valIn, chip, del);
    del.addEventListener('click', () => row.remove());
    table.append(row);
  };
  rows.forEach(r => addRow(r.k, r.v));
  const add = h('button', { class: 'btn btn-xs', type: 'button' }, 'Add field');
  add.addEventListener('click', () => addRow());
  const save = h('button', { class: 'btn btn-xs btn-primary', type: 'button' }, 'Save');
  save.addEventListener('click', () => {
    const obj = {};
    table.querySelectorAll('.gov-sly-row').forEach(r => {
      const [kIn, vIn] = r.querySelectorAll('input');
      const key = kIn.value.trim();
      if (key) obj[key] = vIn.value;
    });
    runtime.setPrivateContext(obj);
    renderGovPrivate(runtime.governance());
  });
  $('#gov-private').replaceChildren(
    govSection(
      'Private context (sly_data)',
      'deny-by-default across sites',
      h('p', { class: 'gov-note' }, h('span', {}, 'Only fields named in '), h('code', {}, 'allow.to_downstream.sly_data'), h('span', {}, ` cross to a peer. Rule on this network: ${g.allowRules.map(r => `${r.agent} → [${r.toDownstream.join(', ')}]`).join('; ') || 'nothing may cross'}.`)),
      table,
      h('div', { class: 'gov-actions' }, add, save)
    ),
    h('div', { id: 'gov-forwards' })
  );
  renderGovForwards(g);
}

function renderGovForwards(g) {
  const box = document.getElementById('gov-forwards');
  if (!box) return;
  box.replaceChildren(
    g.privacyLog.length
      ? h(
          'div',
          { class: 'gov-log' },
          g.privacyLog.slice(0, 8).map(e => h('div', { class: 'gov-log-row' }, h('span', { class: 'mono' }, timeOf(e.at)), h('span', { class: 'tag tag-ro' }, `→ ${e.to}`), h('span', { class: 'gov-log-t' }, `forwarded: ${e.forwarded.join(', ') || 'nothing'} · withheld: ${e.withheld.join(', ') || 'nothing'}`)))
        )
      : h('div', { class: 'empty' }, 'Nothing has crossed a site boundary yet. Link a peer to see the filter in action.')
  );
}

function renderGovLimits(g) {
  const stall = h('input', { type: 'checkbox', checked: g.chaos.stallNextWrite });
  stall.addEventListener('change', () => {
    runtime.chaos.stallNextWrite = stall.checked;
  });
  const meter = (label, used, max) => h('div', { class: 'gov-kv' }, h('span', {}, label), h('b', {}, `${used} / ${max}`));
  $('#gov-limits').replaceChildren(
    govSection(
      'Execution limits',
      'bounded execution, fail closed',
      h(
        'div',
        { class: 'gov-grid' },
        meter('Steps (max_steps)', '–', g.limits.maxSteps),
        meter('Handoffs / turn', g.turn.handoffs, g.limits.maxHandoffs),
        meter('Tool calls / turn', g.turn.toolCalls, g.limits.maxToolCalls),
        meter('Remote calls / turn', g.turn.remoteCalls, g.limits.maxRemoteCalls),
        h('div', { class: 'gov-kv' }, h('span', {}, 'Write timeout'), h('b', {}, `${g.limits.writeTimeoutMs / 1000}s → unknown outcome`)),
        h('div', { class: 'gov-kv' }, h('span', {}, 'Turn timeout'), h('b', {}, `${g.limits.turnTimeoutMs / 1000}s`))
      ),
      h('label', { class: 'gov-toggle' }, stall, h('span', {}, h('b', {}, 'Test: stall the next write. '), 'The next approved write gets no reply in time, so it is reported as unknown outcome and is not retried'))
    )
  );
}

function renderGovRules(g) {
  const r = g.visitorRules;
  const score = h('input', { class: 'input input-sm mono', type: 'number', min: 0, max: 100, step: 5, value: r.minPeerScore, 'aria-label': 'Minimum peer score', style: 'width:80px' });
  const fields = Object.keys(g.privateContext);
  const never = fields.map(k => {
    const cb = h('input', { type: 'checkbox', value: k, checked: r.neverShare.includes(k) });
    return h('label', { class: 'gov-toggle', style: 'align-items:center' }, cb, h('span', { class: 'mono' }, k));
  });
  const blocks = h('textarea', { class: 'input input-sm mono', rows: 2, placeholder: 'https://example.com or /peers/travel-site/ (one per line)', 'aria-label': 'Blocked sites' });
  blocks.value = r.blockOrigins.join('\n');
  const autoDeny = h('input', { type: 'checkbox', checked: r.autoDenyNewSites });
  const save = h('button', { class: 'btn btn-xs btn-primary', type: 'button' }, 'Save rules');
  const status = h('span', { class: 'small muted' }, '');
  save.addEventListener('click', () => {
    runtime.setVisitorRules({
      minPeerScore: Number(score.value),
      neverShare: never.map(l => l.querySelector('input')).filter(c => c.checked).map(c => c.value),
      blockOrigins: blocks.value,
      autoDenyNewSites: autoDeny.checked
    });
    status.textContent = 'Saved · applies immediately';
    renderGovRules(runtime.governance());
  });
  $('#gov-rules').replaceChildren(
    govSection(
      'Your rules',
      'yours, on top of site policy',
      h('p', { class: 'gov-note' }, 'Personal rules can only narrow what a site allows, never widen it. They are stored in this browser and apply to every agentic site that uses this runtime here.'),
      h('div', { class: 'gov-kv' }, h('span', {}, 'Refuse to mount peers scoring below'), h('div', { style: 'display:flex;gap:8px;align-items:center' }, score, h('span', { class: 'small muted' }, '/ 100'))),
      h('div', { class: 'gov-kv' }, h('span', {}, 'Never share these private fields, even if a site allows it'), never.length ? h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' }, never) : h('span', { class: 'small muted' }, 'No private fields set.')),
      h('div', { class: 'gov-kv' }, h('span', {}, 'Never contact'), blocks),
      h('label', { class: 'gov-toggle' }, autoDeny, h('span', {}, h('b', {}, 'Deny new sites automatically. '), 'Only sites you already approved this session can be contacted; everything else is refused without asking.')),
      g.ruleLog.length ? h('div', { class: 'gov-log' }, g.ruleLog.slice(0, 6).map(e => h('div', { class: 'gov-log-row' }, h('span', { class: 'mono' }, timeOf(e.at)), h('span', { class: 'tag tag-gated' }, e.rule), h('span', { class: 'gov-log-t' }, e.detail)))) : null,
      h('div', { class: 'gov-actions' }, status, save)
    )
  );
}

async function downloadSessionReport(btn) {
  btn.disabled = true;
  try {
    const { markdown } = await runtime.sessionReport();
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `meshgate-session-${new Date().toISOString().replace(/[:.]/g, '-')}.md` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  } finally {
    btn.disabled = false;
  }
}

function renderGovReceipts(g) {
  const dl = h('button', { class: 'btn btn-xs', type: 'button' }, 'Download session report');
  dl.addEventListener('click', () => downloadSessionReport(dl));
  const chain = h('span', { class: 'small muted', id: 'gov-chain' }, 'checking chain…');
  runtime.verifyReceipts().then(v => {
    chain.textContent = v.ok ? `Chain verified · ${v.count} receipt${v.count === 1 ? '' : 's'} linked by SHA-256` : `Chain BROKEN at receipt ${v.brokenAt}: ${v.reason}`;
    chain.className = `small ${v.ok ? 'muted' : 'tag tag-gated'}`;
  });
  $('#gov-receipts').replaceChildren(
    govSection(
      'Action receipts',
      'hash-chained, bound to what you reviewed',
      h('div', { class: 'gov-actions', style: 'justify-content:space-between' }, chain, dl),
      g.receipts.length
        ? h(
            'div',
            { class: 'list' },
            g.receipts.slice(0, 20).map(r =>
              h(
                'div',
                { class: `card receipt r-${r.outcome}` },
                h('div', { class: 'card-top' }, h('span', { class: `tag ${r.outcome === 'ok' ? 'tag-ro' : r.outcome === 'cancelled' ? '' : 'tag-gated'}` }, r.outcome), h('span', { class: 'card-title mono' }, r.tool), h('span', { class: 'card-actions card-id' }, timeOf(r.at))),
                h('div', { class: 'card-id' }, `${r.receiptId} · ${r.destination || ''} · effect ${r.effect || '?'}`),
                h('div', { class: 'card-id' }, `request ${r.requestId || '–'} · args ${r.argsDigest ? r.argsDigest.slice(0, 22) : '–'}${r.expectedStateVersion !== null ? ` · locked v${r.expectedStateVersion}` : ''}${r.resultStateVersion !== null ? ` → v${r.resultStateVersion}` : ''}`),
                h('div', { class: 'card-id' }, `hash ${r.hash ? r.hash.slice(7, 23) : 'pending'} ← prev ${r.prevHash ? (r.prevHash === 'genesis' ? 'genesis' : r.prevHash.slice(7, 23)) : 'pending'}`),
                r.errorCode ? h('div', { class: 'card-desc' }, `error ${r.errorCode}${r.lateOutcome ? ` · late reply: ${r.lateOutcome} (not retried)` : ''}`) : null
              )
            )
          )
        : h('div', { class: 'empty' }, 'No write actions yet. Every approved, cancelled or failed write gets a receipt here.')
    )
  );
}

function renderGovernance({ includePrivate = false } = {}) {
  if (!runtime) return;
  const g = runtime.governance();
  renderGovPolicy(g);
  if (includePrivate || !document.querySelector('#gov-rules .gov-sec')) renderGovRules(g);
  renderGovConsent(g);
  if (includePrivate || !document.querySelector('#gov-private .gov-sly')) renderGovPrivate(g);
  else renderGovForwards(g);
  renderGovLimits(g);
  renderGovReceipts(g);
  const count = g.receipts.length + g.consent.grants.length;
  $('#tabbtn-governance').textContent = count ? `Governance · ${count}` : 'Governance';
}

function trustBadge(report, link) {
  if (!report) {
    const status = link ? linkStatus.get(link.url) : null;
    if (status === 'auditing') return h('span', { class: 'trust t-pending', title: 'Auditing…' }, '··', h('small', {}, 'audit'));
    const b = h('button', { class: `trust ${status === 'denied' ? 't-fail' : ''}`, type: 'button', title: status === 'denied' ? 'You declined contact with this site' : 'Not contacted yet. Click to ask for consent and audit it.' }, status === 'denied' ? 'denied' : 'ask', h('small', {}, 'audit'));
    if (link) b.addEventListener('click', () => auditLink(link));
    return b;
  }
  const b = h('button', { class: `trust ${toneClass(report.score)}`, type: 'button', title: `MVP profile Trust Score ${report.score}/100 · grade ${report.grade} · click for the report` }, String(report.score), h('small', {}, report.grade));
  b.addEventListener('click', () => showReport(report));
  return b;
}

function flagTags(t) {
  return [
    t.consent === 'peer-approval' ? h('span', { class: 'tag tag-gated' }, 'CONSENT') : h('span', { class: `tag ${t.effect === 'read' ? 'tag-ro' : 'tag-gated'}` }, (t.effect || 'write').toUpperCase()),
    t.stateVersioned ? h('span', { class: 'tag tag-lock' }, 'v-LOCK') : null
  ];
}

let runtime;
let activeAgentId = null;

function renderAgents() {
  const host = [...runtime.agents.values()].filter(a => a.scope === 'host');
  $('#agents-count').textContent = String(host.length);
  $('#agents-list').replaceChildren(
    ...host.map(a =>
      h(
        'div',
        { class: `card${activeAgentId === a.id ? ' active' : ''}`, dataset: { agent: a.id } },
        h('div', { class: 'card-top' }, h('span', { class: `kind-dot kind-${a.kind}` }), h('span', { class: 'card-title' }, a.name), a.id === runtime.entryAgent ? h('span', { class: 'tag' }, 'entry') : null),
        h('div', { class: 'card-id' }, a.localId),
        h('div', { class: 'card-desc' }, a.description || ''),
        h('div', { class: 'card-row' }, h('span', { class: 'tag' }, `${(a.tools || []).length} tools`), h('span', { class: 'tag' }, `→ ${(a.handoffs || []).length} handoffs`))
      )
    )
  );
}

function renderTools() {
  const tools = [...runtime.tools.values()].filter(t => t.source === 'host' && t.transport !== 'peer-network');
  $('#tools-count').textContent = String(tools.length);
  $('#tools-list').replaceChildren(...tools.map(t => h('div', { class: 'tool-row', title: t.description }, h('span', { class: 'mono' }, t.name), flagTags(t))));
}

function renderLinks() {
  const mountedUrls = new Set([...runtime.peers.values()].map(p => p.networkUrl));
  const list = runtime.links.map(l => {
    const mounted = mountedUrls.has(l.url);
    const linkBtn = h('button', { class: 'btn btn-xs', type: 'button', disabled: mounted }, mounted ? 'Linked' : 'Link');
    linkBtn.addEventListener('click', async () => {
      setView('center');
      linkBtn.disabled = true;
      const r = await runtime.linkPeerInteractive(l.url);
      if (!r.linked) linkBtn.disabled = false;
    });
    const auditBtn = h('button', { class: 'btn btn-xs btn-ghost', type: 'button' }, 'Audit');
    auditBtn.addEventListener('click', () => {
      setView('center');
      runtime.send(`Audit ${displayUrl(l.url)}`);
    });
    return h(
      'div',
      { class: 'card' },
      h('div', { class: 'card-top' }, h('span', { class: 'kind-dot kind-peer' }), h('span', { class: 'card-title' }, l.name), h('span', { class: 'card-actions' }, trustBadge(linkReports.get(l.url), l))),
      h('div', { class: 'card-id' }, displayUrl(l.url)),
      linkReports.get(l.url)?.manifest?.description ? h('div', { class: 'card-desc' }, linkReports.get(l.url).manifest.description) : null,
      h('div', { class: 'card-row' }, h('span', { class: 'tag' }, `link: ${l.id}`), h('span', { class: 'card-actions' }, auditBtn, linkBtn))
    );
  });
  $('#links-list').replaceChildren(...(list.length ? list : [h('div', { class: 'empty' }, 'No links declared in links.json')]));
}

function renderMounted() {
  const peers = [...runtime.peers.values()];
  $('#peer-count').textContent = `${peers.length} peer${peers.length === 1 ? '' : 's'} mounted`;
  const list = peers.map(p => {
    const unlink = h('button', { class: 'btn btn-xs btn-ghost', type: 'button' }, 'Unmount');
    unlink.addEventListener('click', () => runtime.unlinkPeer(p.peerId));
    return h(
      'div',
      { class: 'card' },
      h('div', { class: 'card-top' }, h('span', { class: 'kind-dot kind-peer' }), h('span', { class: 'card-title' }, p.name), h('span', { class: 'card-actions' }, h('span', { class: `trust ${toneClass(p.score)}` }, String(p.score), h('small', {}, p.grade)))),
      h('div', { class: 'card-id' }, `peer:${p.peerId} · ${p.origin}`),
      h('div', { class: 'card-row' }, h('span', { class: 'tag' }, `${p.agents.length} agents`), h('span', { class: 'tag' }, `${p.tools.length} tools`), h('span', { class: 'card-actions' }, unlink)),
      ...p.agents.map(id => {
        const a = runtime.agents.get(id);
        return a ? h('div', { class: `card-id${activeAgentId === id ? ' muted' : ''}` }, `↳ ${a.name} · ${a.localId}`) : null;
      })
    );
  });
  $('#mounted-list').replaceChildren(...(list.length ? list : [h('div', { class: 'empty' }, 'No peers mounted. Linking requires your approval in the Peer Approval Modal.')]));
}

function renderRegistry(state) {
  const peers = state.peers.map(p =>
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'card-top' }, h('span', { class: 'card-title' }, p.alias), h('span', { class: 'card-id' }, p.name), h('span', { class: 'card-actions' }, h('span', { class: `trust ${toneClass(p.score)}` }, String(p.score), h('small', {}, p.grade)))),
      h('div', { class: 'card-id' }, displayUrl(p.networkUrl)),
      h('div', { class: 'card-row' }, h('span', { class: `tag ${p.trustTier === 'trusted' ? 'tag-ro' : ''}` }, p.trustTier), h('span', { class: 'tag' }, new Date(p.registeredAt).toLocaleTimeString()))
    )
  );
  $('#registered-list').replaceChildren(...(peers.length ? peers : [h('div', { class: 'empty' }, `Registry is empty at v${state.stateVersion}. Try “Register the travel site as a peer”.`)]));
  const flows = state.workflows.map((w, i) => {
    const b = h('button', { class: 'workflow', type: 'button', title: w.prompt }, h('span', {}, String(i + 1).padStart(2, '0')), h('b', {}, w.title), h('small', {}, 'run ›'));
    b.addEventListener('click', () => {
      setView('center');
      runtime.send(w.prompt);
    });
    return b;
  });
  $('#workflows-list').replaceChildren(...(flows.length ? flows : [h('div', { class: 'empty' }, 'No pinned workflows.')]));
}

function renderStateBadge(state, animate) {
  const badge = $('#state-badge');
  badge.textContent = `State v${state.stateVersion}`;
  if (animate) {
    badge.classList.add('bump');
    setTimeout(() => badge.classList.remove('bump'), 900);
  }
}

function renderMode() {
  const pill = $('#mode-pill');
  const info = runtime ? runtime.inferenceLabel() : { mode: modeLabel(), model: modelLabel(), source: isSandbox() ? 'mock' : 'byok' };
  const mock = info.source === 'mock';
  $('#mode-text').textContent = mock ? 'Sandbox · Add API key' : `AI model: ${info.mode.replace('BYOK: ', '')}`;
  pill.title = mock ? 'Scripted answers, no AI model. Add a key to use a real one.' : `Using ${info.model}`;
  pill.classList.toggle('byok', !mock);
}

function openSettings() {
  let modal;
  const form = createInferenceSettingsForm({
    onDone: () => {
      renderMode();
      setTimeout(() => modal?.close(), 500);
    }
  });
  modal = openModal(document.body, { kicker: 'Your key, your choice', title: 'AI model settings', body: form.element });
}

const trace = { events: [], filter: 'all' };

function summarize(evt) {
  const d = evt.data || {};
  switch (evt.type) {
    case 'agent:start':
      return `${runtime.agentInfo(d.agent).label}${d.resumed ? ' (resumed)' : d.via ? ` via ${d.via}` : ''}`;
    case 'agent:handoff':
      return `${runtime.agentInfo(d.from).label} → ${runtime.agentInfo(d.to).label}`;
    case 'agent:delegate':
      return `${runtime.agentInfo(d.from).label} ⇢ asks ${runtime.agentInfo(d.to).label} (depth ${d.depth})`;
    case 'agent:return':
      return `${runtime.agentInfo(d.agent).label} ↩ ${runtime.agentInfo(d.to).label} · ${d.ok ? 'answered' : d.error}`;
    case 'agent:escalate':
      return `${runtime.agentInfo(d.to).label} needs the visitor; delegation becomes a transfer`;
    case 'privacy:egress_blocked':
      return `blocked ${d.kind} ${d.field} in ${d.tool}`;
    case 'visitor-rule:applied':
      return `${d.rule}: ${d.detail}`;
    case 'agent:complete':
      return `${runtime.agentInfo(d.agent).label} · ${d.outcome} · ${d.steps} step${d.steps === 1 ? '' : 's'}`;
    case 'tool:call':
      return `${d.tool}(${Object.keys(d.args || {}).join(', ')})`;
    case 'tool:confirm_request':
      return `${d.tool} awaiting approval${d.expectedStateVersion !== null && d.expectedStateVersion !== undefined ? ` @ v${d.expectedStateVersion}` : ''}`;
    case 'tool:result':
      return `${d.tool} · ${d.cancelled ? 'cancelled' : d.ok ? 'ok' : d.error?.code || 'error'}`;
    case 'peer:approval_request':
      return `${d.name} · ${d.score}/100 · ${d.origin}`;
    case 'peer:linked':
      return `${d.peerId} mounted · ${(d.agents || []).length} agents`;
    case 'peer:exchange':
      return `${d.from} asked ${d.to} · shared ${(d.shared || []).join(', ') || 'nothing private'}${(d.flagged || []).length ? ' · reply withheld' : ''}`;
    case 'peer:denied':
      return `${d.origin} denied`;
    case 'peer:unlinked':
      return `${d.peerId} unmounted`;
    case 'cruse:render':
      return `${d.title} · ${(d.fields || []).join(', ')}`;
    case 'cruse:submit':
      return `${d.formId} · ${Object.keys(d.values || {}).join(', ')}`;
    case 'inference:request':
      return `${d.provider} · ${d.model}`;
    case 'inference:response':
      return `${d.provider} → ${d.action?.action || '?'}${d.action?.name ? ` ${d.action.name}` : d.action?.to ? ` ${d.action.to}` : ''}`;
    case 'state:change':
      return `registryState v${d.stateVersion} · ${d.reason}`;
    case 'runtime:ready':
      return d.webmcp ? `WebMCP registered ${(d.registered || []).length} tools` : `${(d.agents || []).length} agents · ${(d.tools || []).length} tools · ${d.inference}`;
    default:
      return d.message || '';
  }
}

function eventClass(type) {
  if (type.endsWith('error')) return 'ev-error';
  if (type === 'tool:confirm_request' || type === 'peer:approval_request') return 'ev-confirm';
  const group = type.split(':')[0];
  return `ev-${group}`;
}

function eventRow(evt) {
  const row = h(
    'details',
    { class: `ev ${eventClass(evt.type)}`, dataset: { type: evt.type } },
    h('summary', {}, h('span', { class: 'ev-t' }, `+${evt.t}ms`), h('span', { class: 'ev-type' }, evt.type), h('span', { class: 'ev-sum' }, summarize(evt)), h('span', { class: 'ev-lat' }, evt.latencyMs !== null ? `${evt.latencyMs}ms` : ''))
  );
  row.addEventListener('toggle', () => {
    if (row.open && !row.querySelector('pre')) row.append(h('pre', { class: 'agw-json', html: highlightJson(evt) }));
  });
  return row;
}

function passes(evt) {
  return trace.filter === 'all' || filterGroups[trace.filter](evt.type);
}

function renderStats() {
  const ev = trace.events;
  const results = ev.filter(e => e.type === 'tool:result' && e.latencyMs !== null && !e.data?.cancelled);
  const avg = results.length ? Math.round(results.reduce((s, e) => s + e.latencyMs, 0) / results.length) : 0;
  const stat = (n, label) => h('div', { class: 'stat' }, h('b', {}, String(n)), h('span', {}, label));
  $('#trace-stats').replaceChildren(stat(ev.length, 'events'), stat(ev.filter(e => e.type === 'tool:call').length, 'tool calls'), stat(ev.filter(e => e.type === 'agent:handoff').length, 'handoffs'), stat(`${avg}ms`, 'avg tool'));
}

function renderTrace() {
  const box = $('#trace');
  const rows = trace.events.filter(passes).map(eventRow).reverse();
  box.replaceChildren(...(rows.length ? rows : [h('div', { class: 'trace-empty' }, 'No events yet. Run a quick-demo prompt to watch handoffs, tool calls and confirmations stream in.')]));
  renderStats();
}

function pushTrace(evt) {
  trace.events.push(evt);
  if (trace.events.length > 600) trace.events.shift();
  if (passes(evt)) {
    const box = $('#trace');
    box.querySelector('.trace-empty')?.remove();
    box.prepend(eventRow(evt));
    if (box.children.length > 600) box.lastElementChild.remove();
  }
  renderStats();
}

const docs = { current: 'agent-manifest.json' };

function docEntries() {
  const d = runtime.documents;
  return [
    { name: 'agent-manifest.json', url: d.urls.manifest, value: d.manifest },
    { name: d.urls.network.split('/').pop(), url: d.urls.network, value: d.network },
    { name: 'links.json', url: d.urls.links, value: d.links },
    { name: 'agent-mcp.json', url: d.urls.mcp, value: d.mcp },
    { name: 'registryState', url: null, value: getState(), live: true }
  ];
}

function renderDocs() {
  const entries = docEntries();
  const current = entries.find(e => e.name === docs.current) || entries[0];
  $('#doc-tabs').replaceChildren(
    ...entries.map(e => {
      const b = h('button', { type: 'button', 'aria-selected': String(e.name === current.name) }, e.name);
      b.addEventListener('click', () => {
        docs.current = e.name;
        renderDocs();
      });
      return b;
    })
  );
  const text = JSON.stringify(current.value, null, 2);
  const copy = h('button', { class: 'btn btn-xs', type: 'button' }, 'Copy');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Copy failed';
    }
    setTimeout(() => {
      copy.textContent = 'Copy';
    }, 1400);
  });
  $('#doc-meta').replaceChildren(
    current.url ? h('a', { href: current.url, target: '_blank', rel: 'noopener' }, displayUrl(current.url)) : h('span', {}, 'live · site-actions.js registryState (read-only proxy)'),
    h('span', {}, `${(new TextEncoder().encode(text).length / 1024).toFixed(1)} KB`),
    h('span', { class: 'spacer' }),
    copy
  );
  $('#doc-view').innerHTML = highlightJson(text);
}

function setTab(id) {
  for (const name of ['trace', 'manifests', 'embed', 'governance']) {
    const selected = name === id;
    $(`#tabbtn-${name}`).setAttribute('aria-selected', String(selected));
    $(`#tab-${name}`).hidden = !selected;
  }
  if (id === 'manifests') renderDocs();
  if (id === 'governance') renderGovernance({ includePrivate: true });
}

async function copyWithFeedback(btn, text) {
  const label = btn.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied';
  } catch {
    btn.textContent = 'Copy failed';
  }
  setTimeout(() => {
    btn.textContent = label;
  }, 1500);
}

function setupEmbed() {
  const snippet = embedSnippet('./agent-manifest.json');
  $('#embed-snippet').innerHTML = highlightJson(snippet);
  $('#copy-embed').addEventListener('click', e => copyWithFeedback(e.currentTarget, snippet));
  const checkerUrl = new URL('./runtime/mvp-checker.js', location.href).href;
  const checker = `import { auditManifest } from '${checkerUrl}';\n\nconst report = await auditManifest('https://your-site.example/agents/your_network');\nconsole.log(report.score, report.grade, report.checks);`;
  $('#checker-snippet').innerHTML = highlightJson(checker);
  $('#copy-checker').addEventListener('click', e => copyWithFeedback(e.currentTarget, checker));
  const previewBtn = $('#preview-widget');
  previewBtn.addEventListener('click', () => {
    const existing = document.querySelector('agentic-web-widget[data-preview]');
    if (existing) {
      existing.remove();
      previewBtn.textContent = 'Launch preview widget';
      return;
    }
    const el = document.createElement('agentic-web-widget');
    el.setAttribute('manifest', './agent-manifest.json');
    el.setAttribute('title', 'MeshGate · preview');
    el.setAttribute('webmcp', 'off');
    el.setAttribute('open', '');
    el.dataset.preview = '';
    document.body.append(el);
    previewBtn.textContent = 'Remove preview widget';
  });
}

function setupConnect() {
  const input = $('#connect-url');
  $('#samples').replaceChildren(
    ...SAMPLES.map(s => {
      const b = h('button', { class: 'sample', type: 'button', title: s.url }, s.label);
      b.addEventListener('click', () => {
        input.value = s.url;
        input.focus();
      });
      return b;
    })
  );
  $('#connect-form').addEventListener('submit', e => {
    e.preventDefault();
    const url = input.value.trim();
    if (!url) return;
    setView('center');
    runtime.send(`Audit ${url}`);
  });
  $('#link-btn').addEventListener('click', async () => {
    const url = input.value.trim();
    if (!url) {
      input.reportValidity();
      return;
    }
    setView('center');
    await runtime.linkPeerInteractive(url);
  });
}

async function auditLink(l) {
  linkStatus.set(l.url, 'auditing');
  renderLinks();
  try {
    linkReports.set(l.url, await auditManifest(l.url, { requester: 'You (registry pane)' }));
    linkStatus.delete(l.url);
  } catch (e) {
    linkReports.delete(l.url);
    linkStatus.set(l.url, /^ORIGIN_/.test(e.code || '') ? 'denied' : 'error');
  }
  renderLinks();
}

async function auditLinks() {
  renderLinks();
  await Promise.all(runtime.links.filter(l => hasGrant(l.url)).map(auditLink));
}

function setActiveAgent(id, busy) {
  activeAgentId = busy ? id : null;
  const el = $('#active-agent');
  el.classList.toggle('busy', Boolean(busy));
  $('#active-agent-text').textContent = busy ? runtime.agentInfo(id).label : 'idle';
  document.querySelectorAll('#agents-list .card').forEach(c => c.classList.toggle('active', c.dataset.agent === activeAgentId));
}

async function main() {
  document.querySelectorAll('.view-tabs button').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
  for (const name of ['trace', 'manifests', 'embed', 'governance']) $(`#tabbtn-${name}`).addEventListener('click', () => setTab(name));
  $('#mode-pill').addEventListener('click', openSettings);
  $('#trace-filter').addEventListener('change', e => {
    trace.filter = e.target.value;
    renderTrace();
  });
  $('#trace-clear').addEventListener('click', () => {
    trace.events = [];
    renderTrace();
  });
  $('#trace-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(trace.events, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `meshgate-trace-${Date.now()}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  });
  $('#reset-btn').addEventListener('click', async () => {
    const ok = await openModal(document.body, {
      kicker: 'registryState',
      title: 'Reset lab state?',
      body: h('p', { class: 'muted', style: 'margin:0' }, 'Registered peers and saved audits are cleared and the default workflows are restored. The stateVersion keeps increasing, so any pending proposal becomes stale.'),
      dismissValue: false,
      actions: [
        { label: 'Cancel', value: false },
        { label: 'Reset', kind: 'primary', value: true }
      ]
    }).promise;
    if (ok) resetRegistry();
  });

  renderMode();
  onInferenceConfigChange(renderMode);
  renderStateBadge(getState(), false);

  runtime = await boot({
    mount: $('#chat-mount'),
    manifestUrl: new URL('./agent-manifest.json', location.href).href,
    quickPrompts: QUICK_PROMPTS,
    modalRoot: document.body,
    primary: true,
    privateContext: DEMO_PRIVATE_CONTEXT,
    placeholder: 'Say what you need, for example: Find a site that explains bank letters'
  });

  window.meshgate = runtime;
  renderMode();
  runtime.trace.forEach(pushTrace);
  runtime.addEventListener('telemetry', e => {
    const evt = e.detail;
    pushTrace(evt);
    if (evt.type === 'agent:start') setActiveAgent(evt.data.agent, true);
    else if (evt.type === 'agent:handoff' || evt.type === 'agent:delegate') setActiveAgent(evt.data.to, true);
    else if (evt.type === 'agent:complete' && !evt.data.depth) setActiveAgent(null, false);
    if (evt.type === 'tool:call' || evt.type === 'agent:handoff') renderGovernance();
  });
  runtime.addEventListener('governance', () => renderGovernance());
  runtime.addEventListener('peers', () => {
    renderMounted();
    renderLinks();
  });
  runtime.addEventListener('state', () => {
    if (!$('#tab-manifests').hidden && docs.current === 'registryState') renderDocs();
  });
  subscribe(state => {
    renderStateBadge(state, true);
    renderRegistry(state);
  });

  renderAgents();
  renderTools();
  renderMounted();
  renderRegistry(getState());
  setupConnect();
  setupEmbed();
  renderTrace();
  renderGovernance({ includePrivate: true });
  auditLinks();
  const askSite = new URLSearchParams(location.search).get('ask');
  if (askSite) {
    history.replaceState(null, '', location.pathname);
    setView('center');
    runtime.view.input.value = `Ask "${askSite.replace(/["“”\n]/g, '').slice(0, 80)}": `;
    runtime.view.input.focus();
  }
  const deepAudit = new URLSearchParams(location.search).get('audit');
  if (deepAudit && /^https?:\/\//i.test(deepAudit)) {
    $('#connect-url').value = deepAudit;
    history.replaceState(null, '', location.pathname);
    runtime.send(`Audit ${deepAudit}`);
  }
}

main().catch(e => {
  console.error(e);
  const mount = $('#chat-mount');
  if (!mount.querySelector('.agw-boot-error')) mount.textContent = `MeshGate failed to start: ${e.message}`;
});
