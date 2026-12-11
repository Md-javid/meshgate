import { getVisitorRules, visitorBlockFor } from './visitor-rules.js';

const GRANTS_KEY = 'agentic-web.consent.v1';
const SETTINGS_KEY = 'agentic-web.consent-settings.v1';
const ONCE_TTL_MS = 30000;
const MAX_LEDGER = 200;

const listeners = new Set();
const ledger = [];
const pending = new Map();
const onceGrants = new Map();
const deniedThisPage = new Set();
let prompt = null;
let promptOwner = null;
let settings = { hostBase: null, policy: { mode: 'consent', allowed: [], deny: [] }, strictSameOrigin: readSettings().strictSameOrigin !== false };

function readSettings() {
  try {
    return JSON.parse(sessionStorage.getItem(SETTINGS_KEY)) || {};
  } catch {
    return {};
  }
}

function readGrants() {
  try {
    return JSON.parse(sessionStorage.getItem(GRANTS_KEY)) || {};
  } catch {
    return {};
  }
}

function writeGrants(map) {
  try {
    sessionStorage.setItem(GRANTS_KEY, JSON.stringify(map));
  } catch {
    return false;
  }
  return true;
}

function notify() {
  for (const fn of listeners) {
    try {
      fn();
    } catch (e) {
      console.error(e);
    }
  }
}

function pageHref() {
  return typeof location !== 'undefined' ? location.href : 'https://localhost/';
}

function pageOrigin() {
  return typeof location !== 'undefined' ? location.origin : null;
}

export class ConsentError extends Error {
  constructor(code, message, destination) {
    super(message);
    this.code = code;
    this.destination = destination;
  }
}

export function destinationOf(url) {
  const u = new URL(url, pageHref());
  if (u.origin !== pageOrigin()) return { key: u.origin, origin: u.origin, label: u.origin, sameOrigin: false };
  const dir = u.href.slice(0, u.href.lastIndexOf('/') + 1);
  return { key: dir, origin: u.origin, label: new URL(dir).pathname, sameOrigin: true };
}

function covers(key, href, d) {
  return d.sameOrigin ? href.startsWith(key) : key === d.origin;
}

function record(entry) {
  ledger.unshift({ at: new Date().toISOString(), ...entry });
  if (ledger.length > MAX_LEDGER) ledger.pop();
  notify();
}

export function configureConsent({ hostBase, policy } = {}) {
  if (hostBase) settings.hostBase = hostBase;
  if (policy) {
    settings.policy = {
      mode: ['consent', 'closed'].includes(policy.mode) ? policy.mode : 'consent',
      allowed: (Array.isArray(policy.allowed) ? policy.allowed : []).filter(s => typeof s === 'string'),
      deny: (Array.isArray(policy.deny) ? policy.deny : []).filter(s => typeof s === 'string')
    };
  }
  notify();
}

export function setStrictSameOrigin(on) {
  settings.strictSameOrigin = Boolean(on);
  try {
    sessionStorage.setItem(SETTINGS_KEY, JSON.stringify({ strictSameOrigin: settings.strictSameOrigin }));
  } catch {
    notify();
    return;
  }
  notify();
}

export function consentSettings() {
  return { ...settings, policy: { ...settings.policy } };
}

export function setConsentPrompt(fn, owner = null) {
  prompt = fn;
  promptOwner = owner;
}

export function clearConsentPrompt(owner) {
  if (promptOwner === owner) {
    prompt = null;
    promptOwner = null;
  }
}

export function hasConsentPrompt() {
  return typeof prompt === 'function';
}

export function onConsentChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function consentLedger() {
  return ledger.slice();
}

export function consentGrants() {
  const now = Date.now();
  const session = Object.entries(readGrants()).map(([key, g]) => ({ key, label: g.label, scope: 'session', purpose: g.purpose, at: g.at }));
  const once = [...onceGrants.entries()].filter(([, g]) => g.expires > now).map(([key, g]) => ({ key, label: g.label, scope: 'once', purpose: g.purpose, at: g.at }));
  const denied = [...deniedThisPage].map(key => ({ key, label: key.startsWith('http') && pageOrigin() && key.startsWith(pageOrigin()) ? new URL(key).pathname : key, scope: 'denied' }));
  return [...session, ...once, ...denied];
}

export function revokeConsent(key) {
  const map = readGrants();
  delete map[key];
  writeGrants(map);
  onceGrants.delete(key);
  deniedThisPage.delete(key);
  record({ destination: key, decision: 'revoked', purpose: 'Revoked by visitor' });
}

export function clearConsents() {
  writeGrants({});
  onceGrants.clear();
  deniedThisPage.clear();
  record({ destination: '*', decision: 'revoked', purpose: 'All consents cleared by visitor' });
}

function isHostOwned(href) {
  const u = new URL(href);
  if (u.origin !== pageOrigin()) return false;
  if (!settings.strictSameOrigin) return true;
  const dir = u.href.slice(0, u.href.lastIndexOf('/') + 1);
  return Boolean(settings.hostBase) && dir === settings.hostBase;
}

function matchesList(list, href, d) {
  return list.some(entry => {
    try {
      const e = new URL(entry, pageHref());
      return entry.endsWith('/') || e.pathname !== '/' ? href.startsWith(e.href) : e.origin === d.origin;
    } catch {
      return entry === d.origin;
    }
  });
}

export function hasGrant(url) {
  const href = new URL(url, pageHref()).href;
  const d = destinationOf(href);
  if (isHostOwned(href)) return true;
  if (Object.keys(readGrants()).some(k => covers(k, href, d))) return true;
  const now = Date.now();
  return [...onceGrants.entries()].some(([k, g]) => g.expires > now && covers(k, href, d));
}

export async function requestContact(url, { purpose = 'Fetch public agent data', requester = 'runtime', hostOwned = false } = {}) {
  const href = new URL(url, pageHref()).href;
  const d = destinationOf(href);
  if (hostOwned || isHostOwned(href)) return { allowed: true, scope: 'host' };
  if (matchesList(settings.policy.deny, href, d)) {
    record({ destination: d.label, key: d.key, decision: 'blocked-by-policy', purpose, requester });
    throw new ConsentError('ORIGIN_BLOCKED_BY_POLICY', `${d.label} is on this site's deny list; it was not contacted.`, d);
  }
  if (settings.policy.mode === 'closed' && !matchesList(settings.policy.allowed, href, d)) {
    record({ destination: d.label, key: d.key, decision: 'not-in-allowed-peers', purpose, requester });
    throw new ConsentError('ORIGIN_NOT_ALLOWED', `${d.label} is not in this site's allowed_peers; it was not contacted.`, d);
  }
  const personal = visitorBlockFor(href, d.origin);
  if (personal) {
    record({ destination: d.label, key: d.key, decision: 'blocked-by-your-rule', purpose, requester });
    throw new ConsentError('ORIGIN_BLOCKED_BY_VISITOR', `${d.label} is on your personal block list (${personal}); it was not contacted.`, d);
  }
  if (hasGrant(href)) return { allowed: true, scope: 'granted' };
  if (getVisitorRules().autoDenyNewSites) {
    record({ destination: d.label, key: d.key, decision: 'auto-denied-by-your-rule', purpose, requester });
    throw new ConsentError('ORIGIN_DENIED', `Your rule "deny new sites automatically" blocked contact with ${d.label}; nothing was fetched.`, d);
  }
  if ([...deniedThisPage].some(k => covers(k, href, d))) throw new ConsentError('ORIGIN_DENIED', `You declined contact with ${d.label} earlier in this session; it was not contacted.`, d);
  if (!prompt) return { allowed: true, scope: 'no-interactive-runtime' };
  if (pending.has(d.key)) return pending.get(d.key);
  const ask = (async () => {
    const decision = await prompt({ destination: d, url: href, purpose, requester });
    if (decision === 'session') {
      const map = readGrants();
      map[d.key] = { label: d.label, purpose, at: new Date().toISOString() };
      writeGrants(map);
    } else if (decision === 'once') onceGrants.set(d.key, { label: d.label, purpose, at: new Date().toISOString(), expires: Date.now() + ONCE_TTL_MS });
    else deniedThisPage.add(d.key);
    record({ destination: d.label, key: d.key, decision: decision === 'session' ? 'allowed-session' : decision === 'once' ? 'allowed-once' : 'denied', purpose, requester });
    if (decision !== 'session' && decision !== 'once') throw new ConsentError('ORIGIN_DENIED', `You declined contact with ${d.label}; nothing was fetched.`, d);
    return { allowed: true, scope: decision };
  })();
  pending.set(d.key, ask);
  try {
    return await ask;
  } finally {
    pending.delete(d.key);
  }
}
