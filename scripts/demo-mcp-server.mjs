#!/usr/bin/env node
import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 3002);
const RATES = { USD: 1, EUR: 0.92, GBP: 0.79, JPY: 151.4, INR: 83.2 };
const feedback = [];
const sessions = new Set();

const TOOLS = [
  {
    name: 'get_time',
    title: 'Current time',
    description: 'Return the current date and time, optionally in an IANA time zone.',
    annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties: { timezone: { type: 'string', description: 'IANA zone, e.g. Europe/Lisbon' } }, additionalProperties: false }
  },
  {
    name: 'convert_currency',
    title: 'Convert currency',
    description: 'Convert an amount between USD, EUR, GBP, JPY and INR using fixed demo rates.',
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: 'object',
      required: ['amount', 'from', 'to'],
      properties: {
        amount: { type: 'number', minimum: 0 },
        from: { type: 'string', enum: Object.keys(RATES) },
        to: { type: 'string', enum: Object.keys(RATES) }
      },
      additionalProperties: false
    }
  },
  {
    name: 'log_feedback',
    title: 'Log feedback',
    description: 'Store a short feedback message on the demo server (a write).',
    annotations: { readOnlyHint: false, destructiveHint: false },
    inputSchema: {
      type: 'object',
      required: ['message'],
      properties: { message: { type: 'string', minLength: 1, maxLength: 280 }, rating: { type: 'integer', minimum: 1, maximum: 5 } },
      additionalProperties: false
    }
  }
];

function call(name, args) {
  if (name === 'get_time') {
    const zone = args.timezone || 'UTC';
    let text;
    try {
      text = new Date().toLocaleString('en-GB', { timeZone: zone, dateStyle: 'full', timeStyle: 'long' });
    } catch {
      return { isError: true, content: [{ type: 'text', text: `Unknown time zone "${zone}"` }] };
    }
    return { content: [{ type: 'text', text: `${text} (${zone})` }], structuredContent: { zone, iso: new Date().toISOString() } };
  }
  if (name === 'convert_currency') {
    const { amount, from, to } = args;
    if (!(from in RATES) || !(to in RATES) || typeof amount !== 'number') return { isError: true, content: [{ type: 'text', text: 'amount, from and to are required' }] };
    const value = Math.round((amount / RATES[from]) * RATES[to] * 100) / 100;
    return { content: [{ type: 'text', text: `${amount} ${from} = ${value} ${to} (demo rates)` }], structuredContent: { amount, from, to, value } };
  }
  if (name === 'log_feedback') {
    const entry = { id: feedback.length + 1, message: String(args.message || '').slice(0, 280), rating: args.rating ?? null, at: new Date().toISOString() };
    feedback.push(entry);
    return { content: [{ type: 'text', text: `Feedback #${entry.id} stored.` }], structuredContent: entry };
  }
  return { isError: true, content: [{ type: 'text', text: `Unknown tool ${name}` }] };
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, accept, mcp-session-id, mcp-protocol-version, authorization');
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
}

function reply(res, status, payload, extra = {}) {
  cors(res);
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  if (payload === null) {
    res.writeHead(status);
    res.end();
    return;
  }
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') return reply(res, 204, null);
  if (req.url !== '/mcp') return reply(res, 404, { error: 'Use POST /mcp' });
  if (req.method !== 'POST') return reply(res, 405, { error: 'POST only' });
  let raw = '';
  req.on('data', c => {
    raw += c;
    if (raw.length > 100000) req.destroy();
  });
  req.on('end', () => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return reply(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    }
    const { id, method, params = {} } = msg;
    if (method === 'initialize') {
      const session = crypto.randomUUID();
      sessions.add(session);
      return reply(res, 200, { jsonrpc: '2.0', id, result: { protocolVersion: params.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'meshgate-demo-mcp', version: '1.0.0' } } }, { 'Mcp-Session-Id': session });
    }
    if (method === 'notifications/initialized') return reply(res, 202, null);
    const session = req.headers['mcp-session-id'];
    if (!session || !sessions.has(session)) return reply(res, 400, { jsonrpc: '2.0', id, error: { code: -32000, message: 'Missing or unknown Mcp-Session-Id; call initialize first' } });
    if (method === 'tools/list') return reply(res, 200, { jsonrpc: '2.0', id, result: { tools: TOOLS } });
    if (method === 'tools/call') return reply(res, 200, { jsonrpc: '2.0', id, result: call(params.name, params.arguments || {}) });
    return reply(res, 200, { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  });
});

server.listen(PORT, () => console.log(`Demo MCP server on http://localhost:${PORT}/mcp (tools: ${TOOLS.map(t => t.name).join(', ')})`));
