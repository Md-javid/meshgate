import { isObject } from './json-schema.js';
import { EFFECTS, humanizeAgent, isUrlRef, splitNetworkUrl, networkEntries, selectNetwork, validateNetwork } from './network.js';
import { requestContact, ConsentError } from './consent.js';
import { scanNetworkForInjection, findInjection } from './injection.js';

export const PROFILE = { id: 'mvp-0.3', name: 'Worldwide Agentic Web MVP Profile 0.3 (0.2 compatible)' };

export const TENETS = {
  'Tenet 1': 'Common multi-agent representation',
  'Tenet 2': 'Browser execution and site composition',
  'Tenet 3': 'Pluggable inference',
  Security: 'Cross-cutting security and privacy',
  Discovery: 'Agent-readable description'
};

export const CHECKS = [
  { id: 'T1.1', tenet: 'Tenet 1', title: 'agent-manifest.json reachable at the site base', weight: 8 },
  { id: 'T1.2', tenet: 'Tenet 1', title: 'Network entry with exact name, front_man and hocon', weight: 8 },
  { id: 'T1.3', tenet: 'Tenet 1', title: 'Network definition valid before any model call', weight: 10 },
  { id: 'T1.4', tenet: 'Tenet 1', title: 'Agents declare function descriptions and input schemas', weight: 8 },
  { id: 'T1.5', tenet: 'Tenet 1', title: 'links.json maps symbolic links to peer network URLs', weight: 8 },
  { id: 'T2.1', tenet: 'Tenet 2', title: 'Declarative only: no unsupported executable definitions', weight: 6 },
  { id: 'T2.2', tenet: 'Tenet 2', title: 'Site actions and tools declare effect (read / write / irreversible)', weight: 8 },
  { id: 'T2.3', tenet: 'Tenet 2', title: 'Peer policy declared (allowed_peers / peer_policy)', weight: 6 },
  { id: 'T2.4', tenet: 'Tenet 2', title: 'Bounded execution declared (max_steps)', weight: 6 },
  { id: 'T3.1', tenet: 'Tenet 3', title: 'Inference path declared (llm_router) without credentials', weight: 8 },
  { id: 'S.1', tenet: 'Security', title: 'Public artifacts readable cross-origin (CORS)', weight: 5 },
  { id: 'S.2', tenet: 'Security', title: 'HTTPS (loopback HTTP allowed for development)', weight: 5 },
  { id: 'S.3', tenet: 'Security', title: 'No credentials in public artifacts', weight: 6 },
  { id: 'S.4', tenet: 'Security', title: 'No instruction-injection patterns in public instructions', weight: 4 },
  { id: 'D.1', tenet: 'Discovery', title: 'Agent-readable description and sample queries', weight: 4 }
];

const SECURITY_BLOCKERS = ['S.3', 'S.4'];

export const SECRET_PATTERNS = [
  { label: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}/ },
  { label: 'OpenRouter API key', re: /\bsk-or-v1-[A-Za-z0-9]{32,}/ },
  { label: 'OpenAI-style secret key', re: /\bsk-(?!ant-|or-v1-)(?:proj-)?[A-Za-z0-9_-]{20,}/ },
  { label: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { label: 'AWS access key id', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'Credential-like field', re: /"(?:api[_-]?key|secret|access[_-]?token|password|client[_-]?secret|authorization)"\s*:\s*"[^"]{8,}"/i }
];

const RUNTIME_TOOLS = new Set(['peer_direct_link', 'render_cruse']);
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|::1|.+\.localhost|.+\.test)$/i;
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function gradeFor(score) {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

async function fetchDoc(url, timeoutMs, guard, purpose) {
  const started = clock();
  if (guard) {
    try {
      await guard(url, purpose);
    } catch (e) {
      if (e instanceof ConsentError) return { url, ok: false, status: 0, text: '', consentDenied: true, error: `Not contacted: ${e.message}`, latencyMs: 0 };
      throw e;
    }
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (guard && res.url && new URL(res.url).origin !== new URL(url).origin) {
      try {
        await guard(res.url, `Follow a redirect from ${new URL(url).origin}`);
      } catch (e) {
        if (e instanceof ConsentError) return { url: res.url, ok: false, status: 0, text: '', consentDenied: true, error: `Redirected to ${new URL(res.url).origin}, which was not approved`, latencyMs: Math.round(clock() - started) };
        throw e;
      }
    }
    const text = await res.text();
    const out = { url: res.url || url, ok: res.ok, status: res.status, contentType: res.headers.get('content-type') || '', acao: res.headers.get('access-control-allow-origin'), text, latencyMs: Math.round(clock() - started) };
    if (!res.ok) return { ...out, error: `HTTP ${res.status}` };
    try {
      out.json = JSON.parse(text);
    } catch (e) {
      out.ok = false;
      out.error = `Invalid JSON: ${e.message}`;
    }
    return out;
  } catch (e) {
    return { url, ok: false, status: 0, text: '', networkError: true, error: e.name === 'AbortError' ? `Timed out after ${timeoutMs}ms` : `Network or CORS failure (${e.message})`, latencyMs: Math.round(clock() - started) };
  } finally {
    clearTimeout(timer);
  }
}

function finalize(ctx) {
  const checks = CHECKS.map(c => ({ ...c, ...(ctx.results[c.id] || { status: 'fail', detail: 'Not evaluated' }) }));
  const score = Math.round(checks.reduce((sum, c) => sum + (c.status === 'pass' ? c.weight : c.status === 'warn' ? c.weight / 2 : 0), 0));
  const securityBlockers = checks.filter(c => SECURITY_BLOCKERS.includes(c.id) && c.status === 'fail' && !/^Not evaluated/.test(c.detail)).map(c => c.id);
  const baseGrade = gradeFor(score);
  const grade = securityBlockers.length && 'ABC'.includes(baseGrade) ? 'D' : baseGrade;
  return {
    profile: PROFILE.id,
    url: ctx.url,
    origin: ctx.origin,
    networkName: ctx.networkName || null,
    networkUrl: ctx.networkUrl || null,
    auditedAt: new Date().toISOString(),
    latencyMs: Math.round(clock() - ctx.started),
    score,
    grade,
    securityBlockers,
    summary: {
      pass: checks.filter(c => c.status === 'pass').length,
      warn: checks.filter(c => c.status === 'warn').length,
      fail: checks.filter(c => c.status === 'fail').length
    },
    manifest: ctx.meta || null,
    agents: ctx.agents || [],
    tools: ctx.tools || [],
    links: ctx.links || [],
    validation: ctx.validation || null,
    injection: ctx.injection || [],
    checks,
    urls: ctx.urls || {},
    documents: ctx.docs || {}
  };
}

export function publicReport(report) {
  const { documents, ...rest } = report;
  return rest;
}

function linkMap(linksDoc, networkName) {
  const nets = isObject(linksDoc?.networks) ? linksDoc.networks : null;
  if (!nets || !networkName) return {};
  return isObject(nets[networkName]) ? nets[networkName] : {};
}

export async function auditManifest(input, options = {}) {
  const started = clock();
  const timeoutMs = options.timeoutMs ?? 8000;
  const guard = options.guard === false ? null : options.guard || ((url, purpose) => requestContact(url, { purpose, requester: options.requester || 'conformance auditor' }));
  const base = options.baseUrl || (typeof location !== 'undefined' ? location.href : 'https://localhost/');
  const pageOrigin = options.pageOrigin ?? (typeof location !== 'undefined' ? location.origin : null);
  const results = {};
  const set = (id, status, detail) => {
    results[id] = { status, detail };
  };

  let target;
  try {
    target = splitNetworkUrl(input, base);
    if (!/^https?:$/.test(new URL(target.manifestUrl).protocol)) throw new Error('only http(s) sites can be audited');
  } catch (e) {
    for (const c of CHECKS) set(c.id, 'fail', c.id === 'T1.1' ? `Invalid URL: ${e.message}` : 'Not evaluated: invalid URL');
    return finalize({ url: String(input ?? ''), origin: null, results, started });
  }

  const manifestUrl = new URL(target.manifestUrl);
  const origin = manifestUrl.origin;
  const crossOrigin = Boolean(pageOrigin) && origin !== pageOrigin;
  if (manifestUrl.protocol === 'https:') set('S.2', 'pass', 'Served over HTTPS');
  else if (LOCAL_HOST.test(manifestUrl.hostname)) set('S.2', 'pass', `Loopback development host (${manifestUrl.hostname}); production must use HTTPS`);
  else set('S.2', 'fail', 'Plain HTTP from a non-loopback host; the spec requires HTTPS in production');

  const urls = { manifest: target.manifestUrl, network: null, links: new URL('links.json', target.siteBase).href };
  const docs = { manifest: null, network: null, links: null };
  const m = await fetchDoc(target.manifestUrl, timeoutMs, guard, 'Read the public agent manifest, network and links to audit them');
  if (m.consentDenied) throw new ConsentError('ORIGIN_DENIED', m.error.replace(/^Not contacted: /, ''), null);
  const reportBase = { url: target.networkUrl || target.manifestUrl, origin, results, urls, docs, started, networkName: target.networkName, networkUrl: target.networkUrl };

  if (!m.ok || !isObject(m.json)) {
    set('T1.1', 'fail', m.error || 'Manifest is not a JSON object');
    for (const c of CHECKS) if (!results[c.id]) set(c.id, 'fail', 'Not evaluated: manifest unavailable');
    if (m.networkError) set('S.1', 'fail', crossOrigin ? `Blocked: ${origin} is unreachable or sends no Access-Control-Allow-Origin for ${pageOrigin}` : m.error);
    else set('S.1', crossOrigin ? 'pass' : 'warn', crossOrigin ? `Origin reachable (HTTP ${m.status}) with CORS` : `Same-origin request returned HTTP ${m.status}`);
    return finalize(reportBase);
  }

  const man = m.json;
  docs.manifest = man;
  const ct = m.contentType.toLowerCase();
  set('T1.1', ct.includes('json') ? 'pass' : 'warn', ct.includes('json') ? `Fetched ${target.manifestUrl.replace(target.siteBase, '')} in ${m.latencyMs}ms` : `Parsed as JSON but served as "${ct || 'unknown'}"`);

  const entries = networkEntries(man);
  const entry = selectNetwork(man, target.networkName);
  const networkName = entry?.name || target.networkName;
  const networkUrl = entry ? new URL(entry.name, target.siteBase).href : target.networkUrl;
  reportBase.networkName = networkName;
  reportBase.networkUrl = networkUrl;
  reportBase.url = networkUrl || target.manifestUrl;
  if (!entries.length) set('T1.2', 'fail', 'Manifest has no "networks" array');
  else if (!entry) set('T1.2', 'fail', `No network named exactly "${target.networkName}" (found: ${entries.map(e => e.name).join(', ')}); runtimes must fail rather than pick another`);
  else {
    const missing = ['name', 'front_man', 'hocon'].filter(k => typeof entry[k] !== 'string' || !entry[k]);
    if (missing.length) set('T1.2', 'fail', `Network entry missing ${missing.join(', ')}`);
    else set('T1.2', 'pass', `"${entry.name}" → front_man "${entry.front_man}", hocon ${entry.hocon}${target.networkName ? '' : ' (first network; manifest URL given)'}`);
  }

  const [n, l] = await Promise.all([
    entry && typeof entry.hocon === 'string' ? fetchDoc((urls.network = new URL(entry.hocon, target.siteBase).href), timeoutMs, guard, 'Read the network definition') : Promise.resolve(null),
    fetchDoc(urls.links, timeoutMs, guard, 'Read the links file')
  ]);
  const texts = [m.text, n?.text, l?.text].filter(Boolean);

  const links = linkMap(l?.ok ? l.json : null, networkName);
  if (!l?.ok) set('T1.5', 'fail', `links.json: ${l?.error || 'unavailable'}`);
  else if (!isObject(l.json) || !isObject(l.json.networks)) set('T1.5', 'fail', 'links.json must have "version" and a "networks" object');
  else {
    docs.links = l.json;
    const bad = Object.entries(links).filter(([, v]) => typeof v !== 'string' || !isUrlRef(v));
    if (!(networkName in l.json.networks)) set('T1.5', 'warn', `links.json has no entry for network "${networkName}"`);
    else if (bad.length) set('T1.5', 'warn', `Non-URL link targets: ${bad.map(([k]) => k).join(', ')}`);
    else set('T1.5', 'pass', `version ${l.json.version ?? '?'} · ${Object.keys(links).length} link${Object.keys(links).length === 1 ? '' : 's'} for "${networkName}"`);
  }

  const agentTools = Array.isArray(man.actions?.agentTools) ? man.actions.agentTools.map(t => (typeof t === 'string' ? t : t?.name)).filter(Boolean) : [];
  const publicTools = Array.isArray(man.public_tools) ? man.public_tools.filter(isObject) : [];
  const toolNames = new Set([...agentTools.flatMap(t => [t, `website_${t}`]), ...publicTools.map(t => t.name), ...RUNTIME_TOOLS]);

  let agents = [];
  let validation = null;
  if (!entry) set('T1.3', 'fail', 'Not evaluated: no network entry');
  else if (!n?.ok || !isObject(n.json)) set('T1.3', 'fail', `Network definition: ${n?.error || 'not a JSON object'}`);
  else {
    docs.network = n.json;
    validation = validateNetwork(n.json, { frontMan: entry.front_man, isTool: r => toolNames.has(r), isLink: r => Object.prototype.hasOwnProperty.call(links, r) });
    if (!validation.ok) set('T1.3', 'fail', validation.errors.slice(0, 3).join('; '));
    else set('T1.3', 'pass', `${validation.net.agents.length} agents; front_man "${entry.front_man}"; every reference resolves`);
    if (validation.net) {
      agents = validation.net.agents.map(a => ({ id: a.name, name: humanizeAgent(a.name), description: a.description, tools: a.refs.filter(r => typeof r === 'string') }));
      const undescribed = validation.net.agents.filter(a => !a.description || !a.parameters);
      if (!undescribed.length) set('T1.4', 'pass', `All ${agents.length} agents have function.description and parameters`);
      else if (undescribed.length < validation.net.agents.length) set('T1.4', 'warn', `Incomplete: ${undescribed.map(a => a.name).join(', ')}`);
      else set('T1.4', 'fail', 'No agent declares both a function description and an input schema');
    }
  }
  if (!results['T1.4']) set('T1.4', 'fail', 'Not evaluated: network unavailable');

  const coded = (docs.network ? validation?.net?.agents.filter(a => a.hasClass) : []) || [];
  const bundles = [man.coded_tools, man.code_bundle].filter(Boolean);
  if (coded.length) set('T2.1', 'fail', `Coded tools present (${coded.map(a => a.name).join(', ')}) without a supported isolated bundle`);
  else if (bundles.some(b => !b.integrity)) set('T2.1', 'warn', 'Coded-tool bundle declared without an SRI integrity digest');
  else set('T2.1', 'pass', 'Network is pure declarative data; no peer code needs to run');

  const tools = [
    ...agentTools.map(name => ({ name: `website_${name}`, description: 'Site action (same-origin module)', effect: null, readOnly: false, requiresConfirmation: true, transport: 'site-action' })),
    ...publicTools.map(t => {
      const effect = EFFECTS.includes(t.effect) ? t.effect : null;
      return { name: t.name, description: t.description || '', effect, readOnly: effect === 'read', requiresConfirmation: effect !== 'read', transport: t.transport || 'unknown' };
    })
  ];
  const noEffect = publicTools.filter(t => !EFFECTS.includes(t.effect)).map(t => t.name);
  if (!tools.length) set('T2.2', 'pass', 'No site actions or tools declared (informational network)');
  else if (noEffect.length) set('T2.2', 'warn', `No effect declared for ${noEffect.join(', ')}; runtimes must treat them as writes`);
  else set('T2.2', 'pass', `${agentTools.length} site action${agentTools.length === 1 ? '' : 's'} via ${man.actions?.module || 'module'}${publicTools.length ? `, ${publicTools.length} public tool${publicTools.length === 1 ? '' : 's'} with effects` : ''}`);

  const hasAllowed = Array.isArray(man.allowed_peers);
  const policy = isObject(man.peer_policy) ? man.peer_policy : null;
  if (hasAllowed && policy) set('T2.3', 'pass', `peer_policy "${policy.mode || 'unspecified'}", ${man.allowed_peers.length} allowed origin${man.allowed_peers.length === 1 ? '' : 's'}`);
  else if (hasAllowed || policy) set('T2.3', 'warn', `Only ${hasAllowed ? 'allowed_peers' : 'peer_policy'} declared`);
  else set('T2.3', 'warn', 'No allowed_peers or peer_policy; callers cannot see which origins this network contacts');

  const maxSteps = docs.network?.max_steps;
  if (Number.isInteger(maxSteps) && maxSteps > 0) set('T2.4', 'pass', `max_steps ${maxSteps}`);
  else if (docs.network) set('T2.4', 'warn', 'No max_steps; the caller runtime limits apply');
  else set('T2.4', 'fail', 'Not evaluated: network unavailable');

  const router = isObject(man.llm_router) ? man.llm_router : null;
  if (router && (router.base_url || router.mock === true || router.byok_router)) {
    const path = [router.base_url ? `default ${router.base_url}` : null, router.mock ? 'browser mock' : null, router.byok_router ? `BYOK ${router.byok_router}` : null].filter(Boolean).join(' · ');
    set('T3.1', 'pass', `${path}; a peer's router is informational and never overrides the caller`);
  } else if (router) set('T3.1', 'warn', 'llm_router present but declares no base_url, mock or byok_router');
  else set('T3.1', 'warn', 'No llm_router; visitors must bring their own key to run this network standalone');

  const subFailures = [n, l].filter(d => d && d.networkError);
  if (!pageOrigin) {
    const missing = [m, n, l].filter(d => d && d.ok && !d.acao);
    if (!m.acao) set('S.1', 'fail', 'agent-manifest.json is served without Access-Control-Allow-Origin; browsers on other origins cannot load this network');
    else if (missing.length) set('S.1', 'warn', `Manifest sends Access-Control-Allow-Origin: ${m.acao}, but ${missing.length} linked document(s) do not`);
    else set('S.1', 'pass', `All public artifacts send Access-Control-Allow-Origin: ${m.acao}`);
  } else if (!crossOrigin) set('S.1', 'pass', `Same origin as this page (${origin}); cross-origin access not exercised`);
  else if (subFailures.length) set('S.1', 'warn', `Manifest is CORS-readable but ${subFailures.length} linked document(s) are blocked`);
  else set('S.1', 'pass', `CORS permits reads from ${pageOrigin}`);

  const injection = docs.network ? [...scanNetworkForInjection(docs.network), ...findInjection(entry?.description).map(hit => ({ agent: '(manifest)', field: 'description', ...hit }))] : [];
  reportBase.injection = injection;
  if (!docs.network) set('S.4', 'fail', 'Not evaluated: network unavailable');
  else if (injection.length) set('S.4', 'fail', `${injection.length} injection pattern${injection.length === 1 ? '' : 's'}: ${[...new Set(injection.map(i => i.label))].slice(0, 3).join('; ')}`);
  else set('S.4', 'pass', `No override, secret-seeking, exfiltration or consent-bypass phrasing in ${validation?.net?.agents.length || 0} agent instruction set(s)`);
  const leaks = SECRET_PATTERNS.filter(p => texts.some(t => p.re.test(t))).map(p => p.label);
  const kb = (texts.reduce((s, t) => s + t.length, 0) / 1024).toFixed(1);
  if (leaks.length) set('S.3', 'fail', `Credential patterns found: ${leaks.join(', ')}`);
  else set('S.3', 'pass', `Scanned ${texts.length} documents (${kb} KB); instructions are public and contain no credentials`);

  const descParts = [entry?.description ? 'entry description' : null, Array.isArray(entry?.sample_queries) && entry.sample_queries.length ? `${entry.sample_queries.length} sample queries` : null, docs.network?.metadata?.description ? 'metadata.description' : null].filter(Boolean);
  const discovery = isObject(man.discovery) ? Object.keys(man.discovery).filter(k => typeof man.discovery[k] === 'string') : [];
  if (discovery.length) descParts.push(`discovery: ${discovery.join(', ')}`);
  if (descParts.length >= 3 && entry?.description && entry?.sample_queries?.length && docs.network?.metadata?.description) set('D.1', 'pass', descParts.join(' · '));
  else if (descParts.length) set('D.1', 'warn', `Has ${descParts.join(', ')}; add the rest so agents can choose this network`);
  else set('D.1', 'fail', 'No description or sample queries for agents');

  const meta = {
    id: networkName || null,
    name: man.brand || man.name || networkName || null,
    version: man.version || null,
    description: entry?.description || man.description || docs.network?.metadata?.description || '',
    tags: Array.isArray(entry?.tags) ? entry.tags : Array.isArray(man.tags) ? man.tags : [],
    entryAgent: entry?.front_man || null,
    sampleQueries: Array.isArray(entry?.sample_queries) ? entry.sample_queries : []
  };

  return finalize({
    ...reportBase,
    meta,
    agents,
    tools,
    validation: validation ? { ok: validation.ok, errors: validation.errors, warnings: validation.warnings } : null,
    links: Object.entries(links).map(([alias, url]) => ({ alias, url: typeof url === 'string' ? new URL(url, urls.links).href : null }))
  });
}
