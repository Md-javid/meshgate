import { isObject, inspectSchema } from './json-schema.js';

export const EFFECTS = ['read', 'write', 'irreversible'];
export const RUNTIME_TOOLBOX = new Set(['peer_direct_link', 'render_cruse']);

export function humanizeAgent(name) {
  return String(name || '')
    .replace(/_agent$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .trim();
}

export function isUrlRef(ref) {
  return typeof ref === 'string' && (/^https?:\/\//i.test(ref) || /^(\.{1,2}\/|\/)/.test(ref));
}

export function splitNetworkUrl(input, base) {
  const url = new URL(String(input).trim(), base);
  if (/\.json$/i.test(url.pathname)) return { manifestUrl: url.href, networkName: null, siteBase: new URL('./', url).href, networkUrl: null };
  const path = url.pathname.replace(/\/+$/, '');
  const name = decodeURIComponent(path.slice(path.lastIndexOf('/') + 1));
  const siteBase = new URL(`${path.slice(0, path.lastIndexOf('/') + 1)}`, url).href;
  return { manifestUrl: new URL('agent-manifest.json', siteBase).href, networkName: name, siteBase, networkUrl: new URL(name, siteBase).href };
}

export function networkEntries(manifest) {
  return Array.isArray(manifest?.networks) ? manifest.networks.filter(isObject) : [];
}

export function selectNetwork(manifest, name) {
  const entries = networkEntries(manifest);
  if (name === null || name === undefined) return entries[0] || null;
  return entries.find(e => e.name === name) || null;
}

function substitute(text, strings) {
  if (typeof text !== 'string' || !isObject(strings)) return text;
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (m, key) => (typeof strings[key] === 'string' ? strings[key] : m));
}

export function normalizeNetwork(doc) {
  const strings = isObject(doc?.commondefs?.replacement_strings) ? doc.commondefs.replacement_strings : {};
  const entries = (Array.isArray(doc?.tools) ? doc.tools : []).filter(isObject);
  const isToolbox = a => typeof a.toolbox === 'string' && a.toolbox.trim() !== '' && typeof a.class !== 'string';
  const toolbox = new Map(entries.filter(isToolbox).map(a => [a.name, a.toolbox.trim()]));
  const agents = entries.filter(a => !isToolbox(a)).map(a => ({
    name: a.name,
    description: substitute(a.function?.description || '', strings),
    parameters: isObject(a.function?.parameters) ? a.function.parameters : null,
    instructions: substitute(a.instructions || '', strings),
    refs: (Array.isArray(a.tools) ? a.tools : []).map(r => toolbox.get(r) ?? r),
    hasClass: typeof a.class === 'string',
    allow: isObject(a.allow) ? a.allow : null,
    raw: a
  }));
  return {
    description: doc?.metadata?.description || '',
    sampleQueries: Array.isArray(doc?.metadata?.sample_queries) ? doc.metadata.sample_queries : [],
    roles: isObject(doc?.metadata?.roles) ? doc.metadata.roles : {},
    maxSteps: Number.isInteger(doc?.max_steps) ? doc.max_steps : null,
    linkLabels: isObject(doc?.link_labels) ? doc.link_labels : {},
    cruse: isObject(doc?.cruse) ? doc.cruse : null,
    toolbox,
    agents
  };
}

export function validateNetwork(doc, { frontMan, isTool = () => false, isLink = () => false } = {}) {
  const errors = [];
  const warnings = [];
  if (!isObject(doc)) return { ok: false, errors: ['network definition is not a JSON object'], warnings, net: null };
  if (!Array.isArray(doc.tools) || !doc.tools.length) return { ok: false, errors: ['network declares no agents in "tools"'], warnings, net: null };
  const net = normalizeNetwork(doc);
  if (!net.agents.length) errors.push('network declares only tools, no agents');
  const provided = new Set(net.toolbox.values());
  const names = new Set();
  net.agents.forEach((a, i) => {
    if (typeof a.name !== 'string' || !a.name.trim()) {
      errors.push(`agent[${i}] has no name`);
      return;
    }
    if (names.has(a.name)) errors.push(`duplicate agent name "${a.name}"`);
    names.add(a.name);
    if (net.toolbox.has(a.name)) errors.push(`"${a.name}" is declared both as an agent and as a toolbox tool`);
    if (a.hasClass) errors.push(`"${a.name}" is a coded tool ("class"); executable definitions are not supported by this runtime`);
    if (!a.description) warnings.push(`"${a.name}" has no function.description`);
    if (!a.instructions && !a.hasClass) warnings.push(`"${a.name}" has no instructions`);
    if (!a.parameters) warnings.push(`"${a.name}" declares no function.parameters schema`);
    else {
      const problems = inspectSchema(a.parameters);
      if (problems.length) warnings.push(`"${a.name}" parameters: ${problems[0]}`);
    }
    for (const dir of ['to_downstream', 'to_upstream', 'from_downstream', 'from_upstream']) {
      const list = a.allow?.[dir]?.sly_data;
      if (list === undefined) continue;
      if (isObject(list) || typeof list === 'boolean') warnings.push(`"${a.name}" allow.${dir}.sly_data is not a list of field names; it is treated as "share nothing"`);
      else if (!Array.isArray(list) || list.some(k => typeof k !== 'string')) errors.push(`"${a.name}" allow.${dir}.sly_data must be a list of field names`);
      else if (list.includes('*')) warnings.push(`"${a.name}" allow.${dir}.sly_data uses "*"; private fields must be named explicitly, so the wildcard is ignored`);
    }
  });
  if (!frontMan) errors.push('no front_man declared for this network');
  else if (!names.has(frontMan)) errors.push(`front_man "${frontMan}" is not an agent in the network`);
  for (const a of net.agents) {
    for (const ref of a.refs) {
      if (typeof ref === 'string') {
        if (names.has(ref) || isTool(ref) || isLink(ref) || isUrlRef(ref)) continue;
        if (provided.has(ref)) {
          if (!RUNTIME_TOOLBOX.has(ref)) warnings.push(`"${a.name}" lists toolbox tool "${ref}", which this runtime does not have; it is left out`);
        } else errors.push(`"${a.name}" references unknown agent, tool or link "${ref}"`);
      } else if (isObject(ref) && typeof ref.url === 'string') {
        warnings.push(`"${a.name}" references MCP server ${ref.url}; it needs user approval and CORS at run time`);
      } else errors.push(`"${a.name}" has a malformed tool reference`);
    }
  }
  const graph = new Map(net.agents.map(a => [a.name, a.refs.filter(r => typeof r === 'string' && names.has(r))]));
  const seen = new Set();
  const stack = new Set();
  const visit = n => {
    if (stack.has(n)) {
      warnings.push(`composition cycle through "${n}"; the runtime stops it at execution time`);
      return;
    }
    if (seen.has(n)) return;
    seen.add(n);
    stack.add(n);
    (graph.get(n) || []).forEach(visit);
    stack.delete(n);
  };
  if (names.has(frontMan)) visit(frontMan);
  for (const n of names) if (!seen.has(n)) warnings.push(`"${n}" is unreachable from front_man`);
  return { ok: errors.length === 0, errors, warnings, net };
}
