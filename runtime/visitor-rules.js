const KEY = 'agentic-web.visitor-rules.v1';
const DEFAULTS = { minPeerScore: 0, neverShare: [], blockOrigins: [], autoDenyNewSites: false };
const listeners = new Set();

function sanitize(r) {
  const src = r && typeof r === 'object' ? r : {};
  const list = v => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[\n,]+/) : []).map(s => String(s).trim()).filter(Boolean).slice(0, 50);
  const score = Number(src.minPeerScore);
  return {
    minPeerScore: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0,
    neverShare: [...new Set(list(src.neverShare))],
    blockOrigins: [...new Set(list(src.blockOrigins))],
    autoDenyNewSites: src.autoDenyNewSites === true
  };
}

export function getVisitorRules() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw));
  } catch {
    return { ...DEFAULTS };
  }
  return { ...DEFAULTS };
}

export function setVisitorRules(patch) {
  const next = sanitize({ ...getVisitorRules(), ...patch });
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    listeners.forEach(fn => fn(next));
    return next;
  }
  listeners.forEach(fn => fn(next));
  return next;
}

export function resetVisitorRules() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    listeners.forEach(fn => fn({ ...DEFAULTS }));
    return { ...DEFAULTS };
  }
  listeners.forEach(fn => fn({ ...DEFAULTS }));
  return { ...DEFAULTS };
}

export function onVisitorRulesChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function visitorBlockFor(href, origin) {
  const base = typeof location !== 'undefined' ? location.href : 'https://localhost/';
  for (const entry of getVisitorRules().blockOrigins) {
    try {
      const e = new URL(entry, base);
      const isPath = entry.endsWith('/') || e.pathname !== '/';
      if (isPath ? href.startsWith(e.href) : e.origin === origin) return entry;
    } catch {
      if (entry === origin) return entry;
    }
  }
  return null;
}
