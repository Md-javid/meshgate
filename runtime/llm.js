import { isObject } from './json-schema.js';

export const PROVIDERS = {
  sandbox: {
    label: 'Sandbox Mode',
    defaultModel: '',
    note: 'A scripted stand-in that runs in this tab. It uses the real agents, tools, forms, confirmation cards and site audits, but no AI model. No key is needed.'
  },
  otari: {
    label: 'Otari',
    baseUrl: 'https://api.otari.ai/api/v1',
    defaultModel: 'alibaba/qwen3.8-flash',
    keyStart: ['otk_'],
    note: 'The router the official examples use. Your key goes straight from this tab to `api.otari.ai` and nowhere else.'
  },
  'otari-eu': {
    label: 'Otari (EU)',
    baseUrl: 'https://eu.api.otari.ai/api/v1',
    defaultModel: 'alibaba/qwen3.8-flash',
    keyStart: ['otk_v1_eu_'],
    note: 'The European Otari router. Your key goes straight from this tab to `eu.api.otari.ai` and nowhere else.'
  },
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-3.8-flash',
    keyStart: ['AIza', 'AQ.'],
    note: 'Your key goes straight from this tab to `generativelanguage.googleapis.com` and nowhere else.'
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-5.5',
    keyStart: ['sk-proj-', 'sk-svcacct-'],
    note: 'Your key goes straight from this tab to `api.openai.com` and nowhere else.'
  },
  anthropic: {
    label: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-5-6',
    keyStart: ['sk-ant-'],
    headers: { 'anthropic-dangerous-direct-browser-access': 'true' },
    note: 'Your key goes straight from this tab to `api.anthropic.com` and nowhere else. Use a key with a small spending limit.'
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemma-4-31b-it:free',
    keyStart: ['sk-or-'],
    note: 'Your key goes straight from this tab to `openrouter.ai` and nowhere else. Any OpenRouter model name works.'
  },
  groq: {
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'openai/gpt-oss-120b',
    keyStart: ['gsk_'],
    note: 'Your key goes straight from this tab to `api.groq.com` and nowhere else.'
  },
  custom: {
    label: 'Other router (OpenAI-compatible)',
    defaultModel: '',
    needsBaseUrl: true,
    keyOptional: true,
    note: 'Any router that speaks the OpenAI chat-completions format, supports tool calls and allows calls from a browser, for example a local `http://localhost:11434/v1`. The key is optional if the router does not need one.'
  }
};

const RESULT_LIMIT = 6000;
const REPLY_TIMEOUT_MS = 90000;
const RETRY_STATUSES = new Set([429, 500, 502, 503, 529]);
const TOOL_NAME = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;
const PROPERTY_NAME = /^[A-Za-z0-9_.-]{1,64}$/;
const SCHEMA_TYPES = new Set(['object', 'array', 'string', 'integer', 'number', 'boolean']);
const SCHEMA_KEYS = ['minimum', 'maximum', 'minLength', 'maxLength', 'minItems', 'maxItems', 'default'];
const SCHEMA_FORMATS = new Set(['date', 'email']);
const REQUEST_KEYS = ['request', 'inquiry', 'query', 'question', 'message', 'input', 'input_string'];
const REQUEST_SCHEMA = { type: 'object', properties: { request: { type: 'string', description: 'What you need, with every detail it needs to know' } }, required: ['request'] };
const WAITING = { status: 'waiting', message: 'The visitor has not answered the confirmation card yet. Nothing ran. Do not call it again.' };
const LATER = { status: 'waiting', message: 'The visitor answered later. The outcome is in an update below.' };
const HANDED_OVER = { status: 'handed_over', message: 'This agent needed the visitor, so it took over the conversation. What it said follows below.' };
const SHOWN = { status: 'shown', message: 'The visitor can see it. If it asks for input, their answers arrive as a [cruse_submit] message.' };
const STOPPED = { status: 'not_started', message: 'Not run: the turn paused or stopped before this step. Call it again if it is still needed.' };

export function detectProvider(key) {
  const text = String(key || '').trim();
  let found = null;
  let length = 0;
  for (const [id, p] of Object.entries(PROVIDERS)) {
    for (const start of p.keyStart || []) {
      if (start.length > length && text.startsWith(start)) {
        found = id;
        length = start.length;
      }
    }
  }
  return found;
}

export function normalizeRouterUrl(raw) {
  const text = String(raw || '').trim();
  if (!text) throw new Error('A router address is required, for example https://api.otari.ai/api/v1');
  let u;
  try {
    u = new URL(text);
  } catch {
    throw new Error('The router address is not a valid web address');
  }
  const loopback = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && loopback)) throw new Error('Routers must use HTTPS (plain HTTP is only allowed on localhost)');
  if (u.username || u.password || u.search) throw new Error('Put the key in the key field, not in the router address');
  return u.href.replace(/\/+$/, '');
}

export function routerBase(cfg) {
  return cfg.provider === 'custom' ? normalizeRouterUrl(cfg.baseUrl) : PROVIDERS[cfg.provider]?.baseUrl || '';
}

export function toolName(id) {
  const text = String(id);
  if (TOOL_NAME.test(text)) return text;
  const safe = text.replace(/[^A-Za-z0-9_-]+/g, '_').slice(-64);
  return /^[A-Za-z_]/.test(safe) ? safe : `t_${safe}`.slice(0, 64);
}

export class ToolNames {
  constructor() {
    this.names = new Map();
    this.taken = new Set();
  }

  nameFor(id) {
    if (!this.names.has(id)) {
      const base = toolName(id);
      let name = base;
      for (let n = 2; this.taken.has(name); n++) name = `${base.slice(0, 63 - String(n).length)}_${n}`;
      this.names.set(id, name);
      this.taken.add(name);
    }
    return this.names.get(id);
  }
}

function clip(text, max) {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function pickType(schema) {
  const types = [].concat(schema.type ?? []).filter(t => SCHEMA_TYPES.has(t));
  if (types.length) return types[0];
  if (isObject(schema.properties)) return 'object';
  if (schema.items) return 'array';
  const sample = Array.isArray(schema.enum) ? schema.enum[0] : schema.const;
  if (typeof sample === 'number') return Number.isInteger(sample) ? 'integer' : 'number';
  return typeof sample === 'boolean' ? 'boolean' : 'string';
}

export function toolSchema(schema, depth = 0) {
  if (!isObject(schema) || depth > 8) return { type: 'string' };
  const options = [schema.anyOf, schema.oneOf].find(Array.isArray);
  if (options && schema.type === undefined) {
    const option = options.find(o => isObject(o) && o.type !== 'null') || {};
    return toolSchema({ description: schema.description, ...option }, depth + 1);
  }
  const type = pickType(schema);
  const out = { type };
  const hints = [];
  const allowed = Array.isArray(schema.enum) ? schema.enum : schema.const !== undefined ? [schema.const] : null;
  if (allowed && type === 'string') out.enum = allowed.map(String);
  else if (allowed) hints.push(`one of: ${allowed.map(v => JSON.stringify(v)).join(', ')}`);
  for (const key of SCHEMA_KEYS) if (schema[key] !== undefined && schema[key] !== null) out[key] = schema[key];
  if (typeof schema.format === 'string') {
    if (SCHEMA_FORMATS.has(schema.format)) out.format = schema.format;
    else hints.push(`format: ${schema.format}`);
  }
  if (typeof schema.pattern === 'string') hints.push(`must match ${schema.pattern}`);
  if (Array.isArray(schema.examples) && schema.examples.length) hints.push(`for example ${JSON.stringify(schema.examples[0])}`);
  const description = [schema.description || (depth ? schema.title : ''), hints.length ? `(${hints.join('; ')})` : ''].filter(Boolean).join(' ');
  if (description) out.description = clip(String(description), 600);
  if (type === 'array') out.items = toolSchema(isObject(schema.items) ? schema.items : { type: 'string' }, depth + 1);
  if (type === 'object') {
    out.properties = Object.fromEntries(
      Object.entries(isObject(schema.properties) ? schema.properties : {})
        .filter(([name]) => PROPERTY_NAME.test(name))
        .map(([name, value]) => [name, toolSchema(value, depth + 1)])
    );
    const required = (Array.isArray(schema.required) ? schema.required : []).filter(name => Object.hasOwn(out.properties, name));
    if (required.length) out.required = required;
  }
  return out;
}

export function requestSchema(parameters) {
  return isObject(parameters?.properties) && Object.keys(parameters.properties).length ? parameters : REQUEST_SCHEMA;
}

export function requestText(args, fallback = '') {
  if (!isObject(args)) return String(fallback).trim();
  const key = REQUEST_KEYS.find(k => typeof args[k] === 'string' && args[k].trim());
  const rest = Object.entries(args).filter(([k, v]) => k !== key && v !== undefined && v !== null && v !== '');
  if (!key) return rest.length ? JSON.stringify(Object.fromEntries(rest)) : String(fallback).trim();
  return rest.length ? `${args[key].trim()}\n\nDetails: ${JSON.stringify(Object.fromEntries(rest))}` : args[key].trim();
}

export function toolList(offer) {
  return [...offer].slice(0, 120).map(([name, t]) => {
    const parameters = toolSchema({ ...t.parameters, type: 'object' });
    delete parameters.description;
    return { type: 'function', function: { name, description: clip(String(t.description || name), 1000), parameters } };
  });
}

function isOutcome(entry) {
  return entry.kind === 'result' || entry.kind === 'cancelled';
}

function spoken(action) {
  if (action.action === 'respond' || action.action === 'say') return String(action.text || '').trim();
  if (action.action === 'render_cruse') return `(I showed the visitor a form: ${action.widget?.title || action.widget?.components?.find(c => c?.title)?.title || 'details needed'})`;
  if (action.action === 'handoff') return `(I handed the conversation over. ${action.reason || ''})`;
  return '';
}

function outcomeText(entry, nameFor) {
  if (entry.kind === 'cancelled') return JSON.stringify({ status: 'cancelled', message: 'The visitor said no. Nothing was executed. Do not repeat it unless they ask.' });
  if (!entry.ok) return clip(JSON.stringify({ error: entry.error }), RESULT_LIMIT);
  const r = entry.result;
  if (isObject(r) && r.linked === true && r.entryAgent) {
    const { linked, alreadyLinked, name, network, score, grade } = r;
    return JSON.stringify({ linked, alreadyLinked, name, network, score, grade, entryAgent: nameFor(r.entryAgent) });
  }
  return clip(JSON.stringify(r ?? { status: 'ok' }), RESULT_LIMIT);
}

export function recentEntries(entries, max = 40) {
  let turn = entries.length - 1;
  while (turn > 0 && entries[turn].kind !== 'text' && entries[turn].kind !== 'delegated_request') turn -= 1;
  let start = Math.max(0, Math.min(entries.length - max, turn));
  while (start > 0 && entries[start].replyId && entries[start - 1].replyId === entries[start].replyId) start -= 1;
  return entries.slice(start);
}

export function buildHistory(entries, { agentId, nameFor, labelFor = id => id, waiting = new Set(), via = '' }) {
  const out = [];
  const placed = new Set();
  const note = text => {
    const last = out[out.length - 1];
    if (last?.role === 'user') last.content += `\n\n${text}`;
    else out.push({ role: 'user', content: text });
  };
  const say = text => {
    const last = out[out.length - 1];
    if (last?.role === 'assistant' && !last.tool_calls) last.content += `\n\n${text}`;
    else out.push({ role: 'assistant', content: text });
  };
  const isNative = e => Boolean(e.wire) && e.wire.via === via;
  const movesOn = e => e.kind === 'text' || e.kind === 'cruse_submit' || (e.kind === 'action' && e.agent === agentId);
  const outcomesOf = (callId, from) => {
    const hits = [];
    for (let j = from; j < entries.length && !movesOn(entries[j]); j++) if (isOutcome(entries[j]) && entries[j].callId === callId) hits.push(entries[j]);
    return hits;
  };
  const unfinished = (call, at) => {
    if (call.action.action === 'render_cruse') return SHOWN;
    if (waiting.has(call.callId)) return WAITING;
    if (entries.some((x, j) => j > at && isOutcome(x) && x.callId === call.callId)) return LATER;
    return entries.some(x => x.kind === 'delegate' && x.callId === call.callId) ? HANDED_OVER : STOPPED;
  };
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (placed.has(e)) continue;
    if (e.kind === 'action' && e.agent === agentId) {
      const group = [e];
      while (e.replyId && entries[i + 1]?.replyId === e.replyId) group.push(entries[++i]);
      const calls = group.filter(isNative);
      const text = group.filter(g => !isNative(g)).map(g => spoken(g.action)).filter(Boolean).join('\n\n');
      if (calls.length) {
        out.push({
          role: 'assistant',
          content: text || null,
          tool_calls: calls.map(({ callId, wire }) => ({ id: wire.id || callId, type: 'function', function: { name: wire.name, arguments: wire.args }, ...(wire.extra ? { extra_content: wire.extra } : {}) }))
        });
        for (const c of calls) {
          const hits = outcomesOf(c.callId, i + 1);
          hits.forEach(hit => placed.add(hit));
          out.push({ role: 'tool', tool_call_id: c.wire.id || c.callId, name: c.wire.name, content: hits.length ? outcomeText(hits[hits.length - 1], nameFor) : JSON.stringify(unfinished(c, i)) });
        }
      } else if (text) say(text);
      for (const g of group) if (!isNative(g) && waiting.has(g.callId)) note(`[waiting for the visitor to answer the card for ${labelFor(g.action.name)} ${JSON.stringify(g.action.args || {})}]`);
      continue;
    }
    if (e.kind === 'text') note(e.resumedFrom ? `[back to the earlier request] ${e.content}` : e.content);
    else if (e.kind === 'delegated_request') {
      if (e.from !== agentId) note(`[request from ${labelFor(e.from)}] ${e.content}`);
    } else if (e.kind === 'action') {
      const text = spoken(e.action);
      if (text) note(`[${labelFor(e.agent)} said] ${JSON.stringify(text)}`);
    } else if (isOutcome(e)) note(`[${e.agent === agentId ? 'update' : labelFor(e.agent)}: ${labelFor(e.name)} ${clip(JSON.stringify(e.args || {}), 600)}] ${outcomeText(e, nameFor)}`);
    else if (e.kind === 'cruse_submit') note(`[cruse_submit ${e.formId}] ${JSON.stringify(e.values)}`);
    else if (e.kind === 'handoff') note(`[${labelFor(e.from)} handed over to ${labelFor(e.to)}] ${e.reason || ''}`.trim());
    else if (e.kind === 'error') note(`[problem] ${e.content}`);
  }
  if (out[0]?.role !== 'user') out.unshift({ role: 'user', content: '[conversation start]' });
  if (out[out.length - 1].role === 'assistant') note('[continue]');
  return out;
}

function plainText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map(p => (typeof p === 'string' ? p : typeof p?.text === 'string' ? p.text : '')).join('');
  return '';
}

function readArguments(raw) {
  if (isObject(raw)) return { args: raw, text: JSON.stringify(raw) };
  const text = String(raw ?? '').trim();
  if (!text) return { args: {}, text: '{}' };
  try {
    const args = JSON.parse(text);
    if (isObject(args)) return { args, text };
  } catch {
    return { args: null, text: '{}' };
  }
  return { args: null, text: '{}' };
}

export function readReply(data) {
  const choice = data?.choices?.[0];
  const message = choice?.message;
  if (!isObject(message)) {
    const problem = data?.error?.message || data?.error;
    throw new Error(typeof problem === 'string' ? problem : 'The AI provider sent an answer this runtime cannot read');
  }
  const text = (plainText(message.content) || plainText(message.refusal)).replace(/^\s*<think>[\s\S]*?<\/think>/, '').trim();
  const calls = (Array.isArray(message.tool_calls) ? message.tool_calls : [])
    .filter(c => typeof c?.function?.name === 'string' && c.function.name)
    .map(c => ({ id: typeof c.id === 'string' ? c.id : '', name: c.function.name, ...readArguments(c.function.arguments), extra: isObject(c.extra_content) ? c.extra_content : null }));
  return { text, calls, finish: choice.finish_reason || null, usage: isObject(data.usage) ? { input: data.usage.prompt_tokens ?? null, output: data.usage.completion_tokens ?? null } : null };
}

function explain(status, label) {
  if (status === 401 || status === 403) return `${label} did not accept the key`;
  if (status === 402) return `${label} says the account has no credit left`;
  if (status === 404) return `${label} does not know this model or address`;
  if (status === 429) return `${label} says there were too many requests, or the quota is used up`;
  return status >= 500 ? `${label} has a problem on its side` : `${label} refused the request`;
}

export async function askModel(cfg, { system, messages, tools = [], timeoutMs = REPLY_TIMEOUT_MS }) {
  const provider = PROVIDERS[cfg.provider];
  const base = routerBase(cfg);
  if (!provider || !base) throw new Error(`Unsupported provider "${cfg.provider}"`);
  const label = cfg.provider === 'custom' ? new URL(base).host : provider.label;
  const scrub = text => (cfg.key ? text.split(cfg.key).join('[your key]') : text);
  const headers = { 'Content-Type': 'application/json', ...(provider.headers || {}) };
  if (cfg.key) headers.Authorization = `Bearer ${cfg.key}`;
  const body = JSON.stringify({
    model: cfg.model || provider.defaultModel,
    messages: [{ role: 'system', content: system }, ...messages],
    ...(tools.length ? { tools, tool_choice: 'auto' } : {})
  });
  for (let attempt = 1; ; attempt++) {
    let res;
    let text;
    try {
      res = await fetch(`${base}/chat/completions`, { method: 'POST', headers, body, signal: AbortSignal.timeout(timeoutMs) });
      text = await res.text();
    } catch (e) {
      if (e?.name === 'TimeoutError') throw new Error(`${label} did not answer within ${Math.round(timeoutMs / 1000)} seconds`);
      throw new Error(`Could not reach ${label}. Check your connection, and that this provider allows calls from a browser`);
    }
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    if (res.ok) {
      try {
        return readReply(data);
      } catch (e) {
        throw new Error(scrub(`${label}: ${e.message}`));
      }
    }
    if (attempt === 1 && RETRY_STATUSES.has(res.status)) {
      await new Promise(r => setTimeout(r, 1200));
      continue;
    }
    const detail = data?.error?.message || data?.error || data?.message || text.slice(0, 240);
    throw new Error(scrub(`${explain(res.status, label)} (HTTP ${res.status}${detail ? `: ${clip(typeof detail === 'string' ? detail : JSON.stringify(detail), 300)}` : ''})`));
  }
}
