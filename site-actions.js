import { auditManifest, publicReport } from './runtime/mvp-checker.js';
import { searchSites } from './runtime/site-search.js';

const STORAGE_KEY = 'meshgate.registryState.v2';
const MIN_TRUST_SCORE = 40;
const MAX_WORKFLOWS = 12;
const AUDIT_TTL_MS = 60000;
const LOADABILITY_CHECKS = ['T1.2', 'T1.3'];

function loadable(report) {
  return LOADABILITY_CHECKS.every(id => report.checks.find(c => c.id === id)?.status === 'pass');
}

function securityBlocked(report) {
  return (report.securityBlockers || []).length > 0;
}

async function loadAtlas() {
  const res = await fetch(new URL('./atlas/atlas.json', import.meta.url).href, { cache: 'no-store' });
  if (!res.ok) throw codeError('ATLAS_UNAVAILABLE', 'The atlas has not been generated yet (run node scripts/atlas.mjs).');
  return res.json();
}

const listeners = new Set();
const auditCache = new Map();

const nowIso = () => new Date().toISOString();

function seedWorkflows(at) {
  return [
    { id: 'wf-audit-links', title: 'Audit every declared link', prompt: 'Audit all declared peer links', pinnedAt: at },
    { id: 'wf-show-state', title: 'Show registry state', prompt: 'Show the current registry state', pinnedAt: at }
  ];
}

function seedState() {
  const at = nowIso();
  return {
    stateVersion: 1,
    peers: [],
    audits: [],
    workflows: seedWorkflows(at),
    externalEdits: 0,
    lastMutation: { action: 'seed', at, fromVersion: 0 },
    updatedAt: at
  };
}

function isValidState(s) {
  return Boolean(s) && Number.isInteger(s.stateVersion) && Array.isArray(s.peers) && Array.isArray(s.audits) && Array.isArray(s.workflows);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidState(parsed)) return parsed;
    }
  } catch {
    return seedState();
  }
  return seedState();
}

let state = loadState();

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    return false;
  }
  return true;
}

function notify(reason) {
  const snapshot = getState();
  for (const fn of listeners) {
    try {
      fn(snapshot, reason);
    } catch (e) {
      console.error(e);
    }
  }
}

export function getState() {
  return structuredClone(state);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const registryState = new Proxy(Object.create(null), {
  get: (_, key) => {
    const v = state[key];
    return v !== null && typeof v === 'object' ? structuredClone(v) : v;
  },
  set: () => {
    throw new TypeError('registryState is read-only. Mutate it through confirmation-gated website_* actions.');
  },
  deleteProperty: () => {
    throw new TypeError('registryState is read-only. Mutate it through confirmation-gated website_* actions.');
  },
  has: (_, key) => key in state,
  ownKeys: () => Reflect.ownKeys(state),
  getOwnPropertyDescriptor: (_, key) => (key in state ? { value: state[key], enumerable: true, configurable: true, writable: false } : undefined)
});

function codeError(code, message, extra = {}) {
  const e = new Error(message);
  e.code = code;
  Object.assign(e, extra);
  return e;
}

function apply(action, mutate) {
  const draft = structuredClone(state);
  const output = mutate(draft) || {};
  const at = nowIso();
  const fromVersion = state.stateVersion;
  draft.stateVersion = fromVersion + 1;
  draft.lastMutation = { action, at, fromVersion };
  draft.updatedAt = at;
  state = draft;
  persist();
  notify(action);
  return { ...output, fromVersion, stateVersion: draft.stateVersion };
}

function commit(action, expectedStateVersion, mutate) {
  if (!Number.isInteger(expectedStateVersion)) {
    throw codeError('STATE_VERSION_REQUIRED', `${action} must be proposed against an explicit stateVersion.`);
  }
  if (expectedStateVersion !== state.stateVersion) {
    throw codeError('STATE_VERSION_CONFLICT', `Proposed against v${expectedStateVersion}, but registryState is now v${state.stateVersion}. Nothing was changed.`, {
      expected: expectedStateVersion,
      actual: state.stateVersion
    });
  }
  return apply(action, mutate);
}

export function simulateExternalMutation() {
  return apply('external_edit', draft => {
    draft.externalEdits = (draft.externalEdits || 0) + 1;
    return { externalEdits: draft.externalEdits };
  });
}

export function resetRegistry() {
  return apply('reset', draft => {
    draft.peers = [];
    draft.audits = [];
    draft.workflows = seedWorkflows(nowIso());
    draft.externalEdits = 0;
    return {};
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', e => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    try {
      const next = JSON.parse(e.newValue);
      if (isValidState(next) && next.stateVersion !== state.stateVersion) {
        state = next;
        notify('cross-tab-sync');
      }
    } catch {
      return;
    }
  });
}

function absoluteUrl(url) {
  return new URL(String(url).trim(), typeof location !== 'undefined' ? location.href : undefined).href;
}

function safeHref(url) {
  try {
    return absoluteUrl(url);
  } catch {
    return String(url);
  }
}

async function auditCached(url, { refresh = false } = {}) {
  const href = absoluteUrl(url);
  const hit = auditCache.get(href);
  if (!refresh && hit && Date.now() - hit.at < AUDIT_TTL_MS) return hit.report;
  const report = await auditManifest(href);
  auditCache.set(href, { at: Date.now(), report });
  return report;
}

export function getCachedAudit(url) {
  try {
    return auditCache.get(absoluteUrl(url))?.report || null;
  } catch {
    return null;
  }
}

function auditSummary(report) {
  return {
    id: `audit-${Math.random().toString(36).slice(2, 8)}`,
    url: report.url,
    name: report.manifest?.name || report.url,
    origin: report.origin,
    score: report.score,
    grade: report.grade,
    summary: report.summary,
    gaps: report.checks.filter(c => c.status !== 'pass').map(c => ({ id: c.id, title: c.title, status: c.status })),
    auditedAt: report.auditedAt
  };
}

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 40) || 'agentic-site';
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(d) {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  };
}

export function createZip(files) {
  const enc = new TextEncoder();
  const { time, date } = dosDateTime(new Date());
  const locals = [];
  const centrals = [];
  let offset = 0;
  const entries = Object.entries(files);
  for (const [name, content] of entries) {
    const nameBytes = enc.encode(name);
    const data = typeof content === 'string' ? enc.encode(content) : content;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    locals.push(new Uint8Array(local.buffer), nameBytes, data);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(10, 0, true);
    central.setUint16(12, time, true);
    central.setUint16(14, date, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, data.length, true);
    central.setUint32(24, data.length, true);
    central.setUint16(28, nameBytes.length, true);
    central.setUint16(30, 0, true);
    central.setUint16(32, 0, true);
    central.setUint16(34, 0, true);
    central.setUint16(36, 0, true);
    central.setUint32(38, 0, true);
    central.setUint32(42, offset, true);
    centrals.push(new Uint8Array(central.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const centralSize = centrals.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(4, 0, true);
  end.setUint16(6, 0, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  end.setUint16(20, 0, true);
  return new Blob([...locals, ...centrals, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

const STARTER_ACTIONS = `const KEY = 'agentic-site.state';
const listeners = new Set();
let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    return { stateVersion: 1, notes: [] };
  }
  return { stateVersion: 1, notes: [] };
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    return false;
  }
  return true;
}

export function getState() {
  return structuredClone(state);
}

export function subscribe(fn) {
  listeners.add(fn);
  return function () { listeners.delete(fn); };
}

export const actions = [
  {
    name: 'get_state',
    description: 'Return the versioned site state.',
    effect: 'read',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    handler: async function () { return getState(); }
  },
  {
    name: 'add_note',
    description: 'Append a visitor note. Requires confirmation and is locked to the current stateVersion.',
    effect: 'write',
    inputSchema: { type: 'object', required: ['text'], properties: { text: { type: 'string', title: 'Note', minLength: 1, maxLength: 280 } }, additionalProperties: false },
    preview: function (args, s) {
      return [{ op: '+', path: 'notes[' + s.notes.length + ']', value: args.text }];
    },
    handler: async function (args, ctx) {
      if (!ctx || ctx.expectedStateVersion !== state.stateVersion) {
        const e = new Error('State changed since this action was proposed. Nothing was changed.');
        e.code = 'STATE_VERSION_CONFLICT';
        throw e;
      }
      const from = state.stateVersion;
      const next = structuredClone(state);
      next.notes.push({ text: String(args.text), at: new Date().toISOString() });
      next.stateVersion = from + 1;
      state = next;
      save();
      listeners.forEach(function (fn) { fn(getState(), 'add_note'); });
      return { fromVersion: from, stateVersion: state.stateVersion, notes: state.notes.length };
    }
  }
];
`;

export function buildStarterBundle({ siteName, description, agentName, includeWidget = true }) {
  const slug = slugify(siteName);
  const networkName = slug.replace(/-/g, '_');
  const agentSlug = slugify(agentName || 'Concierge').replace(/-/g, '_');
  const agentId = `${agentSlug}_agent`;
  const hubNetwork = new URL('./meshgate', import.meta.url).href;
  const widgetSrc = new URL('./components/agentic-web-widget.js', import.meta.url).href;
  const desc = description || `${siteName} is an Open Agentic Website.`;
  const json = v => `${JSON.stringify(v, null, 2)}\n`;
  const files = {};

  files['agent-manifest.json'] = json({
    brand: siteName,
    description: desc,
    version: '0.1.0',
    profile: 'mvp-0.3',
    extensions: ['meshgate-public-tools/v1'],
    networks: [
      {
        name: networkName,
        front_man: agentId,
        hocon: `./${networkName}.network.json`,
        description: desc,
        tags: ['agentified-website'],
        sample_queries: ['What is this site?', 'Show the site state', 'Leave a note saying hello']
      }
    ],
    llm_router: { base_url: '', mock: true, byok_router: 'https://api.otari.ai/api/v1' },
    allowed_peers: [],
    peer_policy: { mode: 'consent', deny_origins: [] },
    agent_mcp: { protocol: 'nsdeploy-agent-mcp/v1', network: networkName, front_man: agentId, available: false, reason: 'This is a static bundle; a public MCP facade requires an application host.' },
    deployment: { mode: 'static', self_contained_runtime: false, browser_mock: true, direct_byok: true, public_mcp_facade: false },
    actions: { version: 1, module: './site-actions.js', agentTools: ['get_state', 'add_note'] },
    public_tools: [
      {
        name: 'get_info',
        description: `Static facts about ${siteName}.`,
        effect: 'read',
        transport: 'static-resource',
        resource: './site-info.json',
        inputSchema: { type: 'object', properties: { query: { type: 'string', maxLength: 80 } }, additionalProperties: false }
      }
    ],
    widget: { welcome: `Welcome to **${siteName}**.`, quickPrompts: ['What is this site?', 'Show the site state', 'Leave a note saying hello'] }
  });

  files[`${networkName}.network.json`] = json({
    metadata: { description: `${siteName} agent network.`, sample_queries: ['What is this site?', 'Leave a note saying hello'] },
    max_steps: 8,
    cruse: { version: 1 },
    link_labels: { [hubNetwork]: 'MeshGate Federation Hub' },
    commondefs: { replacement_strings: { site_name: siteName } },
    tools: [
      {
        name: agentId,
        function: {
          description: `Answers questions about {site_name} and records visitor notes with confirmation.`,
          parameters: { type: 'object', properties: { request: { type: 'string', description: "The visitor's request" } }, required: ['request'] }
        },
        instructions: 'Answer questions about {site_name} using get_info. Use website_get_state to read state. Use website_add_note only when the visitor asks to leave a note; the browser asks for confirmation.',
        tools: ['get_info', 'website_get_state', 'website_add_note']
      },
      ...['get_info', 'website_get_state', 'website_add_note'].map(name => ({ name, toolbox: name }))
    ]
  });

  files['links.json'] = json({ version: 1, networks: { [networkName]: { meshgate: hubNetwork } } });
  files['agent-mcp.json'] = json({ protocol: 'nsdeploy-agent-mcp/v1', network: networkName, front_man: agentId, available: false, reason: 'This is a static bundle; a public MCP facade requires an application host.' });
  files['site-info.json'] = json({ items: [{ id: 'about', name: siteName, description: desc }] });
  files['site-actions.js'] = STARTER_ACTIONS;

  if (includeWidget) {
    files['index.html'] = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(siteName)}</title>
  <link rel="agent-manifest" href="./agent-manifest.json">
  <style>
    body { margin: 0; min-height: 100vh; background: #0a0a0b; color: #ededef; font: 15px/1.6 system-ui, sans-serif; }
    main { max-width: 680px; margin: 0 auto; padding: 64px 16px; }
    p { color: #a1a1aa; }
  </style>
  <script type="module" src="${escapeHtml(widgetSrc)}"></script>
</head>
<body>
  <main>
    <h1>${escapeHtml(siteName)}</h1>
    <p>${escapeHtml(desc)}</p>
    <p>This site publishes an MVP Profile agent manifest, network and links file, and embeds the agentic web widget.</p>
  </main>
  <agentic-web-widget manifest="./agent-manifest.json"></agentic-web-widget>
</body>
</html>
`;
  }

  files['README.md'] = `# ${siteName}

Generated by the MeshGate starter kit (Worldwide Agentic Web MVP Profile 0.3 file shapes).

## Files

| File | Purpose |
| --- | --- |
| agent-manifest.json | Public index: networks (name, front_man, hocon), router, peer policy, actions |
| ${networkName}.network.json | Resolved Neuro SAN network definition |
| links.json | Publisher-owned symbolic links to peer networks |
| agent-mcp.json | Agent MCP facade descriptor (unavailable on static hosting) |
| site-actions.js | Site actions with effect read / write and stateVersion locking |
| site-info.json | Static resource behind get_info |
${includeWidget ? '| index.html | Page with the embedded agentic-web-widget |\n' : ''}
## Run

\`\`\`
npx serve .
\`\`\`

Your network URL is \`http://localhost:3000/${networkName}\`. Audit it from MeshGate by pasting that URL into the Connect / Audit Peer box.

When you deploy, serve the JSON files over HTTPS with \`Access-Control-Allow-Origin: *\` so other agentic sites can load your network.
`;

  return { slug, networkName, files };
}

function triggerDownload(blob, filename) {
  if (typeof document === 'undefined') return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

function findPeer(s, peerId) {
  const key = String(peerId || '').toLowerCase();
  return s.peers.findIndex(p => p.id === key || p.alias === key);
}

const urlProp = (title, examples) => ({ type: 'string', title, description: 'A network URL (site base + network name) or an agent-manifest.json URL', format: 'uri-reference', minLength: 1, maxLength: 2048, examples });

export const actions = [
  {
    name: 'get_state',
    description: 'Return the versioned host registryState: connected peers, saved audit reports, and pinned agent workflows.',
    effect: 'read',
    inputSchema: {
      type: 'object',
      properties: { section: { type: 'string', title: 'Section', enum: ['all', 'peers', 'audits', 'workflows'], default: 'all' } },
      additionalProperties: false
    },
    async handler({ section = 'all' } = {}) {
      const s = getState();
      if (section === 'all') return s;
      return { stateVersion: s.stateVersion, [section]: s[section] };
    }
  },
  {
    name: 'audit_peer_url',
    description: 'Fetch a peer agent-manifest.json and network definition, run the MVP profile checks, and return a structured Trust and Interoperability report.',
    effect: 'read',
    remote: true,
    destinations: args => [args.url],
    inputSchema: {
      type: 'object',
      required: ['url'],
      properties: {
        url: urlProp('Network URL', ['./peers/pizza-site/forno_pizza']),
        strict: { type: 'boolean', title: 'Strict mode', description: 'Treat warnings as failures for the verdict', default: false }
      },
      additionalProperties: false
    },
    async handler({ url, strict = false }) {
      const report = publicReport(await auditCached(url, { refresh: true }));
      const clean = report.summary.fail === 0 && (!strict || report.summary.warn === 0);
      const verdict = clean ? 'conformant' : !strict && report.score >= MIN_TRUST_SCORE ? 'conditionally-conformant' : 'non-conformant';
      const canLoad = loadable(report);
      const blocked = securityBlocked(report);
      return { ...report, strict, verdict: canLoad && !blocked ? verdict : 'non-conformant', loadable: canLoad, registrable: canLoad && !blocked && report.score >= MIN_TRUST_SCORE, minTrustScore: MIN_TRUST_SCORE };
    }
  },
  {
    name: 'register_peer',
    description: 'Audit and add a verified peer network to the host registry. Locked to the stateVersion at proposal time.',
    effect: 'write',
    remote: true,
    destinations: args => [args.url],
    inputSchema: {
      type: 'object',
      required: ['url', 'alias', 'trustTier'],
      properties: {
        url: urlProp('Network URL', ['./peers/travel-site/atlas_travel']),
        alias: { type: 'string', title: 'Alias', description: 'Lowercase letters, digits and dashes', pattern: '^[a-z0-9][a-z0-9-]{1,31}$', examples: ['travel'] },
        trustTier: { type: 'string', title: 'Trust tier', enum: ['sandboxed', 'trusted'], default: 'sandboxed' },
        notes: { type: 'string', title: 'Notes', maxLength: 280 }
      },
      additionalProperties: false
    },
    preview(args, s) {
      return [
        { op: '+', path: `peers[${s.peers.length}]`, value: { id: `peer-${args.alias}`, alias: args.alias, networkUrl: safeHref(args.url), trustTier: args.trustTier || 'sandboxed' } },
        { op: '+', path: 'audits[0]', value: 'MVP audit snapshot captured at execution' },
        { op: '~', path: 'stateVersion', value: `${s.stateVersion} → ${s.stateVersion + 1}` }
      ];
    },
    async handler(args, ctx = {}) {
      const networkUrl = absoluteUrl(args.url);
      const alias = String(args.alias).trim().toLowerCase();
      const report = await auditCached(networkUrl);
      if (!loadable(report)) {
        throw codeError('NETWORK_NOT_LOADABLE', `${networkUrl} does not resolve to a valid network (${report.checks.filter(c => LOADABILITY_CHECKS.includes(c.id) && c.status !== 'pass').map(c => c.detail).join('; ')}). Nothing was changed.`);
      }
      if (securityBlocked(report)) {
        throw codeError('SECURITY_BLOCKED', `${networkUrl} fails security checks ${report.securityBlockers.join(', ')} (credentials or prompt injection in its public files). It cannot be registered.`);
      }
      if (report.score < MIN_TRUST_SCORE) {
        throw codeError('TRUST_SCORE_TOO_LOW', `${networkUrl} scored ${report.score}/100; registration requires at least ${MIN_TRUST_SCORE}.`, { score: report.score });
      }
      return commit('register_peer', ctx.expectedStateVersion, draft => {
        if (draft.peers.some(p => p.alias === alias)) throw codeError('DUPLICATE_PEER', `Alias "${alias}" is already registered.`);
        if (draft.peers.some(p => p.networkUrl === networkUrl)) throw codeError('DUPLICATE_PEER', `${networkUrl} is already registered.`);
        const peer = {
          id: `peer-${alias}`,
          alias,
          name: report.manifest?.name || alias,
          networkUrl,
          network: report.networkName,
          origin: report.origin,
          trustTier: args.trustTier || 'sandboxed',
          score: report.score,
          grade: report.grade,
          agents: report.agents.map(a => a.id),
          notes: args.notes || '',
          registeredAt: nowIso()
        };
        draft.peers.push(peer);
        draft.audits = [auditSummary(report), ...draft.audits.filter(a => a.url !== networkUrl)].slice(0, 25);
        return { registered: peer };
      });
    }
  },
  {
    name: 'remove_peer',
    description: 'Remove a registered peer from the host registry. Locked to the stateVersion at proposal time.',
    effect: 'write',
    inputSchema: {
      type: 'object',
      required: ['peerId'],
      properties: { peerId: { type: 'string', title: 'Peer', minLength: 1, maxLength: 64 } },
      additionalProperties: false
    },
    preview(args, s) {
      const idx = findPeer(s, args.peerId);
      if (idx < 0) return [{ op: '!', path: 'peers', value: `no registered peer matches "${args.peerId}"` }];
      const p = s.peers[idx];
      return [
        { op: '-', path: `peers[${idx}]`, value: { id: p.id, alias: p.alias, networkUrl: p.networkUrl } },
        { op: '~', path: 'stateVersion', value: `${s.stateVersion} → ${s.stateVersion + 1}` }
      ];
    },
    async handler(args, ctx = {}) {
      return commit('remove_peer', ctx.expectedStateVersion, draft => {
        const idx = findPeer(draft, args.peerId);
        if (idx < 0) throw codeError('PEER_NOT_FOUND', `No registered peer matches "${args.peerId}".`);
        const [removed] = draft.peers.splice(idx, 1);
        return { removed };
      });
    }
  },
  {
    name: 'pin_workflow',
    description: 'Pin a reusable prompt workflow to the registry. Locked to the stateVersion at proposal time.',
    effect: 'write',
    inputSchema: {
      type: 'object',
      required: ['title', 'prompt'],
      properties: {
        title: { type: 'string', title: 'Title', minLength: 2, maxLength: 60 },
        prompt: { type: 'string', title: 'Prompt', minLength: 2, maxLength: 400 }
      },
      additionalProperties: false
    },
    preview(args, s) {
      return [
        { op: '+', path: `workflows[${s.workflows.length}]`, value: { title: args.title, prompt: args.prompt } },
        { op: '~', path: 'stateVersion', value: `${s.stateVersion} → ${s.stateVersion + 1}` }
      ];
    },
    async handler(args, ctx = {}) {
      return commit('pin_workflow', ctx.expectedStateVersion, draft => {
        if (draft.workflows.length >= MAX_WORKFLOWS) throw codeError('WORKFLOW_LIMIT', `At most ${MAX_WORKFLOWS} workflows can be pinned.`);
        const pinned = { id: `wf-${slugify(args.title)}-${Math.random().toString(36).slice(2, 6)}`, title: String(args.title).trim(), prompt: String(args.prompt).trim(), pinnedAt: nowIso() };
        draft.workflows.push(pinned);
        return { pinned };
      });
    }
  },
  {
    name: 'unpin_workflow',
    description: 'Remove a pinned workflow. Locked to the stateVersion at proposal time.',
    effect: 'write',
    inputSchema: {
      type: 'object',
      required: ['workflowId'],
      properties: { workflowId: { type: 'string', title: 'Workflow', minLength: 1, maxLength: 80 } },
      additionalProperties: false
    },
    preview(args, s) {
      const idx = s.workflows.findIndex(w => w.id === args.workflowId);
      if (idx < 0) return [{ op: '!', path: 'workflows', value: `no workflow "${args.workflowId}"` }];
      return [
        { op: '-', path: `workflows[${idx}]`, value: { id: s.workflows[idx].id, title: s.workflows[idx].title } },
        { op: '~', path: 'stateVersion', value: `${s.stateVersion} → ${s.stateVersion + 1}` }
      ];
    },
    async handler(args, ctx = {}) {
      return commit('unpin_workflow', ctx.expectedStateVersion, draft => {
        const idx = draft.workflows.findIndex(w => w.id === args.workflowId);
        if (idx < 0) throw codeError('WORKFLOW_NOT_FOUND', `No pinned workflow "${args.workflowId}".`);
        const [unpinned] = draft.workflows.splice(idx, 1);
        return { unpinned };
      });
    }
  },
  {
    name: 'atlas_lookup',
    description: 'Query the Agentic Web Atlas: every site on the official list, audited nightly. Returns the top sites, a name search, or sites with a given grade, plus the most common gaps.',
    effect: 'read',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', title: 'Name, team or URL contains', maxLength: 80 },
        grade: { type: 'string', title: 'Grade', enum: ['A', 'B', 'C', 'D', 'F'] },
        top: { type: 'integer', title: 'How many', minimum: 1, maximum: 20, default: 5 }
      },
      additionalProperties: false
    },
    async handler({ query = '', grade, top = 5 } = {}) {
      const atlas = await loadAtlas();
      const q = String(query).toLowerCase().trim();
      const ranked = atlas.sites.slice().sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name));
      const results = ranked
        .map((s, i) => ({ rank: i + 1, ...s }))
        .filter(s => !q || `${s.name} ${s.team} ${s.siteUrl}`.toLowerCase().includes(q))
        .filter(s => !grade || (s.grade || 'F') === grade)
        .slice(0, top)
        .map(s => ({ rank: s.rank, name: s.name, team: s.team || null, score: s.score, grade: s.grade, networkUrl: s.networkUrl, gaps: s.gaps.map(g => g.id) }));
      const commonGaps = Object.entries(atlas.checkStats)
        .map(([id, v]) => ({ id, sites: v.fail + v.warn }))
        .filter(g => g.sites > 0)
        .sort((a, b) => b.sites - a.sites)
        .slice(0, 3);
      return { generatedAt: atlas.generatedAt, totals: atlas.totals, query: q || null, grade: grade || null, results, commonGaps, atlasPage: new URL('./atlas.html', import.meta.url).href };
    }
  },
  {
    name: 'find_sites',
    description: 'Find websites whose agents can help with something the visitor needs, using the public list of audited agentic websites. Contacts none of them. Returns name, description, trust score and networkUrl; pass a networkUrl to peer_direct_link to ask that site.',
    effect: 'read',
    inputSchema: {
      type: 'object',
      required: ['need'],
      properties: {
        need: { type: 'string', title: 'What do you need?', description: 'A few plain words, or the exact name of a site', minLength: 2, maxLength: 200 },
        top: { type: 'integer', title: 'How many', minimum: 1, maximum: 8, default: 4 }
      },
      additionalProperties: false
    },
    async handler({ need, top = 4 }) {
      const atlas = await loadAtlas();
      const self = new URL('./meshgate', import.meta.url).href;
      return { need, searched: atlas.sites.filter(s => s.loadable).length, listBuiltAt: atlas.generatedAt, results: searchSites(atlas.sites, need, { top, exclude: [self] }) };
    }
  },
  {
    name: 'export_bundle',
    description: 'Generate and download a starter bundle in the official MVP Profile file shapes (manifest, network, links, site actions, widget-ready index.html) as a zip.',
    effect: 'read',
    inputSchema: {
      type: 'object',
      required: ['siteName'],
      properties: {
        siteName: { type: 'string', title: 'Site name', minLength: 2, maxLength: 60 },
        description: { type: 'string', title: 'Description', maxLength: 280 },
        agentName: { type: 'string', title: 'Front agent name', maxLength: 40, default: 'Concierge' },
        includeWidget: { type: 'boolean', title: 'Include widget-ready index.html', default: true }
      },
      additionalProperties: false
    },
    async handler(args) {
      const { slug, files } = buildStarterBundle(args);
      const prefixed = Object.fromEntries(Object.entries(files).map(([name, content]) => [`${slug}/${name}`, content]));
      const blob = createZip(prefixed);
      const filename = `${slug}-agentic-starter.zip`;
      const downloaded = triggerDownload(blob, filename);
      return { filename, sizeBytes: blob.size, files: Object.keys(files), downloaded };
    }
  }
];
