import { h, injectStyles, openModal, renderAuditReport } from './runtime/agentic-runtime.js';
import { auditManifest, CHECKS } from './runtime/mvp-checker.js';
import { configureConsent, setConsentPrompt } from './runtime/consent.js';

const $ = sel => document.querySelector(sel);
const CHECK_TITLES = Object.fromEntries(CHECKS.map(c => [c.id, c.title]));
const GRADE_COLOR = { A: 'var(--ok)', B: 'var(--ok)', C: 'var(--warn)', D: 'var(--warn)', F: 'var(--fail)' };
const view = { q: '', grade: '', gap: '', sort: 'score', dir: -1 };
let atlas = null;

const tip = $('#tip');
function showTip(e, title, body) {
  tip.replaceChildren(h('b', {}, title), h('span', {}, body));
  tip.hidden = false;
  const x = Math.min(window.innerWidth - tip.offsetWidth - 12, e.clientX + 14);
  const y = Math.min(window.innerHeight - tip.offsetHeight - 12, e.clientY + 14);
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}
const hideTip = () => {
  tip.hidden = true;
};

function badgeUrl(slug) {
  return new URL(`./atlas/badges/${slug}.svg`, location.href).href;
}

function tiles() {
  const t = atlas.totals;
  const top = Object.entries(atlas.checkStats)
    .map(([id, v]) => [id, v.fail + v.warn])
    .sort((a, b) => b[1] - a[1])[0];
  const tile = (value, label, sub) => h('div', { class: 'tile' }, h('span', {}, label), h('b', {}, String(value)), sub ? h('small', {}, sub) : null);
  $('#tiles').replaceChildren(
    tile(t.sites, 'Sites listed', 'official agentic_websites.md'),
    tile(t.loadable, 'Loadable networks', `${Math.round((t.loadable / Math.max(1, t.sites)) * 100)}% resolve and validate`),
    tile(`${t.averageScore}`, 'Average score', 'out of 100'),
    tile(t.edges, 'Federation links', `${t.externalLinks} more point outside the list`),
    tile(top ? top[0] : '–', 'Most common gap', top ? `${CHECK_TITLES[top[0]] || ''} · ${top[1]} sites` : '')
  );
}

function gapsChart() {
  const rows = Object.entries(atlas.checkStats)
    .map(([id, v]) => ({ id, ...v, total: v.fail + v.warn }))
    .filter(r => r.total > 0)
    .sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
  const max = Math.max(1, ...rows.map(r => r.total));
  $('#gaps').replaceChildren(
    ...rows.flatMap(r => {
      const bar = h(
        'div',
        { class: 'gap-bar', tabindex: '0', 'aria-label': `${r.id}: ${r.fail} fail, ${r.warn} warn` },
        r.fail ? h('span', { class: 'f', style: `width:${(r.fail / max) * 85}%` }) : null,
        r.warn ? h('span', { class: 'w', style: `width:${(r.warn / max) * 85}%` }) : null,
        h('em', {}, `${r.fail ? `✘ ${r.fail}` : ''}${r.fail && r.warn ? '  ' : ''}${r.warn ? `! ${r.warn}` : ''}`)
      );
      bar.addEventListener('mousemove', e => showTip(e, `${r.id} · ${CHECK_TITLES[r.id] || ''}`, `${r.fail} fail · ${r.warn} warn · ${r.pass} pass of ${atlas.totals.sites} sites. Click to filter the table.`));
      bar.addEventListener('mouseleave', hideTip);
      bar.addEventListener('click', () => {
        $('#gap-filter').value = r.id;
        view.gap = r.id;
        table();
        $('#lb').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return [h('div', { class: 'gap-row' }, h('span', { class: 'gap-id' }, r.id), bar), h('div', { class: 'gap-title' }, CHECK_TITLES[r.id] || '')];
    })
  );
}

function federationMap() {
  const svg = $('#map');
  const W = svg.clientWidth || 640;
  const H = svg.clientHeight || 420;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const degree = new Map();
  for (const e of atlas.edges) {
    degree.set(e.from, (degree.get(e.from) || 0) + 1);
    degree.set(e.to, (degree.get(e.to) || 0) + 1);
  }
  const bySlug = new Map(atlas.sites.map(s => [s.slug, s]));
  const nodes = [...degree.keys()].filter(k => bySlug.has(k)).map((slug, i, arr) => {
    const a = (i / arr.length) * Math.PI * 2 * 7.13;
    const rr = 0.15 + 0.3 * ((i * 0.618) % 1);
    return { slug, site: bySlug.get(slug), deg: degree.get(slug), x: W / 2 + Math.cos(a) * W * rr, y: H / 2 + Math.sin(a) * H * rr, vx: 0, vy: 0 };
  });
  const index = new Map(nodes.map(n => [n.slug, n]));
  const links = atlas.edges.filter(e => index.has(e.from) && index.has(e.to)).map(e => ({ a: index.get(e.from), b: index.get(e.to) }));
  const k = Math.sqrt((W * H) / Math.max(1, nodes.length)) * 1.1;
  let temp = W / 8;
  for (let step = 0; step < 400; step++) {
    for (const n of nodes) {
      n.vx = 0;
      n.vy = 0;
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const p = nodes[i];
        const q = nodes[j];
        const dx = p.x - q.x || 0.01;
        const dy = p.y - q.y || 0.01;
        const d = Math.sqrt(dx * dx + dy * dy);
        const f = (k * k) / d / d;
        p.vx += dx * f;
        p.vy += dy * f;
        q.vx -= dx * f;
        q.vy -= dy * f;
      }
    }
    for (const { a, b } of links) {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const f = d / k;
      a.vx -= dx * f;
      a.vy -= dy * f;
      b.vx += dx * f;
      b.vy += dy * f;
    }
    for (const n of nodes) {
      n.vx += (W / 2 - n.x) * 0.09;
      n.vy += (H / 2 - n.y) * 0.12;
      const m = Math.sqrt(n.vx * n.vx + n.vy * n.vy) || 1;
      n.x += (n.vx / m) * Math.min(m, temp);
      n.y += (n.vy / m) * Math.min(m, temp);
    }
    temp = Math.max(0.5, temp * 0.985);
  }
  const xs = nodes.map(n => n.x);
  const ys = nodes.map(n => n.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = 20;
  for (const n of nodes) {
    n.x = pad + ((n.x - minX) / Math.max(1, maxX - minX)) * (W - pad * 2);
    n.y = pad + ((n.y - minY) / Math.max(1, maxY - minY)) * (H - pad * 2);
  }
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };
  svg.replaceChildren();
  for (const { a, b } of links) svg.append(el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y }));
  for (const n of nodes) {
    const r = Math.min(16, 7 + n.deg * 1.4);
    const grade = n.site.grade || 'F';
    const c = el('circle', { cx: n.x, cy: n.y, r, fill: GRADE_COLOR[grade] || 'var(--fail)', tabindex: '0', 'aria-label': `${n.site.name}, score ${n.site.score ?? 'n/a'}, ${n.deg} links` });
    c.addEventListener('mousemove', e => showTip(e, n.site.name, `${n.site.score ?? '–'}/100 · grade ${grade} · ${n.deg} federation link${n.deg === 1 ? '' : 's'}${n.site.team ? ` · ${n.site.team}` : ''}`));
    c.addEventListener('mouseleave', hideTip);
    c.addEventListener('click', () => focusRow(n.slug));
    svg.append(c);
    if (r >= 9) {
      const t = el('text', { x: n.x, y: n.y });
      t.textContent = grade;
      svg.append(t);
    }
  }
  $('#map-hint').textContent = `${nodes.length} linked sites · ${links.length} links`;
}

function focusRow(slug) {
  view.q = '';
  view.grade = '';
  view.gap = '';
  $('#q').value = '';
  $('#grade-filter').value = '';
  $('#gap-filter').value = '';
  table();
  const row = document.querySelector(`tr[data-slug="${CSS.escape(slug)}"]`);
  if (!row) return;
  row.scrollIntoView({ behavior: 'smooth', block: 'center' });
  row.classList.add('flash');
  setTimeout(() => row.classList.remove('flash'), 1600);
}

async function copy(text, btn) {
  const label = btn.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied';
  } catch {
    btn.textContent = 'Copy failed';
  }
  setTimeout(() => {
    btn.textContent = label;
  }, 1400);
}

async function reaudit(site, btn) {
  btn.disabled = true;
  btn.textContent = 'Auditing…';
  try {
    const report = await auditManifest(site.networkUrl || site.agentUrl, { requester: 'You (atlas)' });
    openModal(document.body, { kicker: 'Live re-audit from your browser', title: site.name, body: renderAuditReport(report), wide: true, actions: [{ label: 'Close', kind: 'primary' }] });
  } catch (e) {
    openModal(document.body, { kicker: 'Live re-audit', title: site.name, body: h('p', { class: 'muted', style: 'margin:0' }, e.message), actions: [{ label: 'Close', kind: 'primary' }] });
  } finally {
    btn.disabled = false;
    btn.textContent = 'Re-audit';
  }
}

function rows() {
  const ranked = atlas.sites
    .slice()
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name))
    .map((s, i) => ({ ...s, rank: i + 1 }));
  const q = view.q.toLowerCase();
  return ranked
    .filter(s => !q || `${s.name} ${s.team} ${s.siteUrl} ${s.description}`.toLowerCase().includes(q))
    .filter(s => !view.grade || (s.grade || 'F') === view.grade)
    .filter(s => !view.gap || s.gaps.some(g => g.id === view.gap))
    .sort((a, b) => {
      const k = view.sort;
      const av = k === 'score' ? a.score ?? -1 : a[k] ?? '';
      const bv = k === 'score' ? b.score ?? -1 : b[k] ?? '';
      return (typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))) * view.dir;
    });
}

function table() {
  const list = rows();
  $('#lb tbody').replaceChildren(
    ...list.map(s => {
      const grade = s.grade || 'F';
      const re = h('button', { class: 'btn btn-xs', type: 'button' }, 'Re-audit');
      re.addEventListener('click', () => reaudit(s, re));
      const badge = h('button', { class: 'btn btn-xs btn-ghost', type: 'button', title: 'Copy README badge Markdown' }, 'Badge');
      badge.addEventListener('click', () => copy(`[![MVP score](${badgeUrl(s.slug)})](${new URL(`./atlas.html#${s.slug}`, location.href).href})`, badge));
      const ask = s.loadable ? h('a', { class: 'btn btn-xs', href: `./index.html?ask=${encodeURIComponent(s.name)}`, title: 'Ask this site a question through MeshGate' }, 'Ask') : null;
      const open = h('a', { class: 'btn btn-xs btn-ghost', href: `./index.html?audit=${encodeURIComponent(s.networkUrl || s.agentUrl)}` }, 'Open');
      return h(
        'tr',
        { dataset: { slug: s.slug }, id: s.slug },
        h('td', { class: 'mono' }, String(s.rank)),
        h('td', { class: 'site-name' }, h('a', { href: s.siteUrl, target: '_blank', rel: 'noopener' }, s.name), h('small', { title: s.description }, s.description || s.networkUrl || '')),
        h('td', { class: 'hide-md muted' }, s.team || '—'),
        h(
          'td',
          {},
          h(
            'div',
            { class: 'score-cell' },
            h('span', { class: 'score-num' }, s.score ?? '–'),
            h('span', { class: 'score-track' }, h('span', { style: `width:${s.score ?? 0}%;background:${GRADE_COLOR[grade]}` })),
            h('span', { class: `grade g-${grade}` }, grade)
          )
        ),
        h('td', {}, s.gaps.length ? h('div', { class: 'gaps' }, s.gaps.slice(0, 5).map(g => h('span', { class: `tag ${g.status === 'fail' ? 'tag-gated' : ''}`, title: `${g.id} ${CHECK_TITLES[g.id] || ''}: ${g.detail}` }, `${g.status === 'fail' ? '✘' : '!'} ${g.id}`))) : h('span', { class: 'tag tag-ro' }, 'no gaps')),
        h('td', { class: 'hide-md mono' }, String(s.links)),
        h('td', {}, h('div', { class: 'row-actions' }, ask, re, open, badge))
      );
    })
  );
  document.querySelectorAll('#lb th[data-sort]').forEach(th => {
    if (th.dataset.sort === view.sort) th.setAttribute('aria-sort', view.dir < 0 ? 'descending' : 'ascending');
    else th.removeAttribute('aria-sort');
  });
}

async function main() {
  injectStyles(document);
  configureConsent({ hostBase: new URL('./', location.href).href });
  setConsentPrompt(({ destination, purpose }) =>
    openModal(document.body, {
      kicker: 'Consent before contact',
      title: `Contact ${destination.label}?`,
      body: h('p', { class: 'muted', style: 'margin:0' }, `${purpose}. Only public files are read, no credentials are sent, and nothing is fetched until you choose.`),
      dismissValue: 'deny',
      actions: [
        { label: 'Deny', value: 'deny' },
        { label: 'Allow once', value: 'once' },
        { label: 'Allow for this session', kind: 'primary', value: 'session' }
      ]
    }).promise
  );
  const res = await fetch('./atlas/atlas.json', { cache: 'no-store' });
  if (!res.ok) {
    $('#meta').textContent = 'No atlas data yet. Run: node scripts/atlas.mjs';
    return;
  }
  atlas = await res.json();
  $('#meta').textContent = `Generated ${new Date(atlas.generatedAt).toLocaleString()} · profile ${atlas.profile} · ${atlas.totals.audited} audited · source: agentic_websites.md`;
  const gapSel = $('#gap-filter');
  Object.keys(atlas.checkStats)
    .filter(id => atlas.checkStats[id].fail + atlas.checkStats[id].warn > 0)
    .forEach(id => gapSel.append(h('option', { value: id }, `${id} · ${CHECK_TITLES[id] || ''}`)));
  tiles();
  gapsChart();
  federationMap();
  table();
  $('#q').addEventListener('input', e => {
    view.q = e.target.value;
    table();
  });
  $('#grade-filter').addEventListener('change', e => {
    view.grade = e.target.value;
    table();
  });
  gapSel.addEventListener('change', e => {
    view.gap = e.target.value;
    table();
  });
  document.querySelectorAll('#lb th[data-sort]').forEach(th =>
    th.addEventListener('click', () => {
      const k = th.dataset.sort;
      view.dir = view.sort === k ? -view.dir : k === 'score' || k === 'links' ? -1 : 1;
      view.sort = k;
      table();
    })
  );
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(federationMap, 200);
  });
  if (location.hash) focusRow(location.hash.slice(1));
}

main();
