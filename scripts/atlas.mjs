#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { auditManifest } from '../runtime/mvp-checker.js';
import { networkEntries, isUrlRef } from '../runtime/network.js';

const SOURCE = 'https://raw.githubusercontent.com/cognizant-ai-labs/agentic-web/main/docs/agentic_websites.md';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const outDir = path.join(root, 'atlas');
const badgeDir = path.join(outDir, 'badges');
const CONCURRENCY = 6;
const TIMEOUT_MS = 8000;
const LIST_WAITS_MS = [3000, 10000, 30000, 60000];
const STALE_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

function slugify(s) {
  return String(s || 'site')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'site';
}

function cleanCell(s) {
  return String(s || '')
    .replace(/\[([^\]]*)\]\(([^)]*)\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function parseTable(md) {
  const rows = [];
  for (const line of md.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
    if (cells.length < 5) continue;
    const [site, name, description, team, agent] = cells;
    if (/^\s*:?-{3,}/.test(site) || /^\s*url\s*$/i.test(site)) continue;
    const agentUrl = (agent.match(/\((https?:\/\/[^)\s]+)\)/) || agent.match(/(https?:\/\/\S+)/) || [])[1];
    const siteUrl = (site.match(/(https?:\/\/[^\s|)\]]+)/) || [])[1] || cleanCell(site);
    if (!agentUrl) continue;
    rows.push({ name: cleanCell(name) || siteUrl, description: cleanCell(description), team: cleanCell(team).replace(/^-$/, ''), siteUrl, agentUrl });
  }
  return rows;
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json', 'User-Agent': 'MeshGate-Atlas/1.0' } });
    if (!res.ok) return null;
    return JSON.parse(await res.text());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOfficialList() {
  for (let attempt = 0; ; attempt++) {
    let problem;
    try {
      const res = await fetch(SOURCE, { headers: { 'User-Agent': 'MeshGate-Atlas/1.0' }, signal: AbortSignal.timeout(20000) });
      if (res.ok) return await res.text();
      problem = `HTTP ${res.status}`;
      if (res.status !== 429 && res.status < 500) throw new Error(`Could not fetch the official list: ${problem}`);
    } catch (e) {
      if (!problem) problem = e.cause?.code || e.name;
      else if (!/^HTTP (429|5)/.test(problem)) throw e;
    }
    if (attempt === LIST_WAITS_MS.length) throw Object.assign(new Error(`Could not fetch the official list after ${attempt + 1} tries: ${problem}`), { temporary: true });
    console.log(`  ${problem}, trying again in ${LIST_WAITS_MS[attempt] / 1000}s`);
    await new Promise(r => setTimeout(r, LIST_WAITS_MS[attempt]));
  }
}

async function resolveNetworkUrl(agentUrl) {
  const u = new URL(agentUrl);
  if (!/\.json$/i.test(u.pathname)) return u.href.replace(/\/+$/, '');
  const dir = new URL('./', u).href;
  const manifest = await fetchJson(new URL('agent-manifest.json', dir).href);
  const entries = networkEntries(manifest);
  const hit = entries.find(e => typeof e.hocon === 'string' && new URL(e.hocon, dir).href === u.href);
  const entry = hit || (entries.length === 1 ? entries[0] : null);
  if (entry?.name) return new URL(entry.name, dir).href;
  return new URL(path.posix.basename(u.pathname).replace(/\.network\.json$/i, '').replace(/\.json$/i, ''), dir).href;
}

async function pool(items, worker) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await worker(items[i], i);
      }
    })
  );
  return out;
}

const COLORS = { A: '#2ea043', B: '#5bb98b', C: '#d29922', D: '#db6d28', F: '#cf222e', '?': '#6e7681' };

function badgeSvg(score, grade) {
  const left = 'MVP score';
  const right = score === null ? 'unreachable' : `${score} · ${grade}`;
  const lw = Math.round(left.length * 6.4 + 12);
  const rw = Math.round(right.length * 6.8 + 12);
  const color = COLORS[score === null ? '?' : grade] || COLORS['?'];
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + rw}" height="20" role="img" aria-label="${esc(left)}: ${esc(right)}"><title>${esc(left)}: ${esc(right)}</title><linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient><clipPath id="r"><rect width="${lw + rw}" height="20" rx="3" fill="#fff"/></clipPath><g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#24292f"/><rect x="${lw}" width="${rw}" height="20" fill="${color}"/><rect width="${lw + rw}" height="20" fill="url(#s)"/></g><g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="${lw / 2}" y="14">${esc(left)}</text><text x="${lw + rw / 2}" y="14">${esc(right)}</text></g></svg>\n`;
}

async function main() {
  console.log(`Fetching ${SOURCE}`);
  const rows = parseTable(await fetchOfficialList());
  if (!rows.length) throw new Error('The official list has no site table in the expected format, so the scoreboard was left as it is');
  console.log(`Parsed ${rows.length} sites; auditing with concurrency ${CONCURRENCY}`);
  const usedSlugs = new Set();
  const sites = await pool(rows, async (row, i) => {
    let slug = slugify(row.name);
    while (usedSlugs.has(slug)) slug = `${slug}-${i}`;
    usedSlugs.add(slug);
    let networkUrl = null;
    try {
      networkUrl = await resolveNetworkUrl(row.agentUrl);
      const r = await auditManifest(networkUrl, { guard: false, pageOrigin: null, baseUrl: networkUrl, timeoutMs: TIMEOUT_MS });
      const loadable = ['T1.2', 'T1.3'].every(id => r.checks.find(c => c.id === id)?.status === 'pass');
      const refs = [...(r.links || []).map(l => l.url), ...(r.agents || []).flatMap(a => (a.tools || []).filter(t => isUrlRef(t) && /^https?:/i.test(t)))].filter(Boolean);
      process.stdout.write(`  ${String(r.score).padStart(3)} ${r.grade} ${row.name}\n`);
      return {
        slug,
        name: row.name,
        description: row.description,
        team: row.team,
        siteUrl: row.siteUrl,
        agentUrl: row.agentUrl,
        networkUrl: r.networkUrl || networkUrl,
        score: r.score,
        grade: r.grade,
        loadable,
        summary: r.summary,
        gaps: r.checks.filter(c => c.status !== 'pass').map(c => ({ id: c.id, status: c.status, detail: c.detail.slice(0, 160) })),
        checks: Object.fromEntries(r.checks.map(c => [c.id, c.status])),
        agents: (r.agents || []).length,
        refs: [...new Set(refs)],
        error: null
      };
    } catch (e) {
      process.stdout.write(`  ERR   ${row.name}: ${e.message}\n`);
      return { slug, name: row.name, description: row.description, team: row.team, siteUrl: row.siteUrl, agentUrl: row.agentUrl, networkUrl, score: null, grade: null, loadable: false, summary: null, gaps: [], checks: {}, agents: 0, refs: [], error: e.message };
    }
  });

  const byNetwork = new Map(sites.filter(s => s.networkUrl).map(s => [s.networkUrl.replace(/\/+$/, ''), s.slug]));
  const byOrigin = new Map();
  for (const s of sites) {
    try {
      const o = new URL(s.networkUrl || s.siteUrl).origin;
      if (!byOrigin.has(o)) byOrigin.set(o, s.slug);
    } catch {
      continue;
    }
  }
  const edges = [];
  let external = 0;
  for (const s of sites) {
    for (const ref of s.refs) {
      const clean = ref.replace(/\/+$/, '');
      let target = byNetwork.get(clean);
      if (!target) {
        try {
          const o = new URL(clean).origin;
          const candidate = byOrigin.get(o);
          if (candidate && candidate !== s.slug) target = candidate;
        } catch {
          target = null;
        }
      }
      if (target && target !== s.slug) edges.push({ from: s.slug, to: target });
      else if (!target) external += 1;
    }
  }
  const uniqueEdges = [...new Map(edges.map(e => [`${e.from}>${e.to}`, e])).values()];

  const checkIds = [...new Set(sites.flatMap(s => Object.keys(s.checks)))].sort();
  const checkStats = Object.fromEntries(checkIds.map(id => [id, { pass: 0, warn: 0, fail: 0 }]));
  for (const s of sites) for (const [id, st] of Object.entries(s.checks)) checkStats[id][st] += 1;

  const scored = sites.filter(s => typeof s.score === 'number');
  const atlas = {
    generatedAt: new Date().toISOString(),
    source: SOURCE,
    profile: 'mvp-0.3',
    totals: {
      sites: sites.length,
      audited: scored.length,
      loadable: sites.filter(s => s.loadable).length,
      averageScore: scored.length ? Math.round(scored.reduce((a, s) => a + s.score, 0) / scored.length) : 0,
      edges: uniqueEdges.length,
      externalLinks: external
    },
    checkStats,
    sites: sites.map(({ refs, ...rest }) => ({ ...rest, links: refs.length })),
    edges: uniqueEdges
  };

  fs.mkdirSync(badgeDir, { recursive: true });
  for (const f of fs.readdirSync(badgeDir)) if (f.endsWith('.svg')) fs.unlinkSync(path.join(badgeDir, f));
  for (const s of sites) fs.writeFileSync(path.join(badgeDir, `${s.slug}.svg`), badgeSvg(s.score, s.grade));
  fs.writeFileSync(path.join(outDir, 'atlas.json'), `${JSON.stringify(atlas, null, 2)}\n`);
  console.log(`\nWrote atlas/atlas.json: ${atlas.totals.sites} sites, ${atlas.totals.loadable} loadable, average ${atlas.totals.averageScore}/100, ${atlas.totals.edges} federation edges`);
}

function ageOfScoreboard() {
  try {
    return Date.now() - Date.parse(JSON.parse(fs.readFileSync(path.join(outDir, 'atlas.json'), 'utf8')).generatedAt);
  } catch {
    return Infinity;
  }
}

main().catch(e => {
  if (e.temporary && ageOfScoreboard() < STALE_AFTER_MS) {
    console.log(`::warning::${e.message}. The last scoreboard stays in place until the next run.`);
    return;
  }
  console.error(e.message);
  process.exitCode = 1;
});
