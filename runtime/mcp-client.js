export const MCP_PROTOCOL_VERSION = '2025-06-18';

function mcpError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

function parseSse(text) {
  const messages = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const data = block
      .split(/\r?\n/)
      .filter(l => l.startsWith('data:'))
      .map(l => l.slice(5).trimStart())
      .join('\n');
    if (!data) continue;
    try {
      messages.push(JSON.parse(data));
    } catch {
      continue;
    }
  }
  return messages;
}

export class McpClient {
  constructor(url, { timeoutMs = 10000, clientName = 'MeshGate', clientVersion = '2.2.0' } = {}) {
    this.url = url;
    this.timeoutMs = timeoutMs;
    this.clientInfo = { name: clientName, version: clientVersion };
    this.sessionId = null;
    this.nextId = 1;
    this.ready = null;
    this.serverInfo = null;
  }

  async rpc(method, params, { notification = false } = {}) {
    const id = notification ? undefined : this.nextId++;
    const body = { jsonrpc: '2.0', method, ...(params !== undefined ? { params } : {}), ...(id !== undefined ? { id } : {}) };
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
    if (this.sessionId) headers['Mcp-Session-Id'] = this.sessionId;
    if (method !== 'initialize') headers['MCP-Protocol-Version'] = MCP_PROTOCOL_VERSION;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    let res;
    try {
      res = await fetch(this.url, { method: 'POST', headers, body: JSON.stringify(body), credentials: 'omit', signal: ctrl.signal });
    } catch (e) {
      throw mcpError(e.name === 'AbortError' ? 'MCP_TIMEOUT' : 'MCP_UNAVAILABLE', e.name === 'AbortError' ? `MCP server ${this.url} did not answer within ${this.timeoutMs / 1000}s` : `MCP server ${this.url} is unreachable or blocks this origin (CORS): ${e.message}`);
    } finally {
      clearTimeout(timer);
    }
    const session = res.headers.get('mcp-session-id');
    if (session) this.sessionId = session;
    if (notification) return null;
    const text = await res.text();
    if (!res.ok) throw mcpError('MCP_HTTP_ERROR', `MCP server answered HTTP ${res.status} to ${method}`);
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    let msg;
    if (ct.includes('text/event-stream')) msg = parseSse(text).find(m => m.id === id);
    else {
      try {
        msg = JSON.parse(text);
      } catch {
        msg = null;
      }
      if (Array.isArray(msg)) msg = msg.find(m => m.id === id);
    }
    if (!msg) throw mcpError('MCP_PROTOCOL_ERROR', `No JSON-RPC response for ${method}`);
    if (msg.error) throw mcpError('MCP_ERROR', `${method}: ${msg.error.message || 'error'}`);
    return msg.result;
  }

  initialize() {
    if (!this.ready) {
      this.ready = (async () => {
        const result = await this.rpc('initialize', { protocolVersion: MCP_PROTOCOL_VERSION, capabilities: {}, clientInfo: this.clientInfo });
        this.serverInfo = result?.serverInfo || null;
        await this.rpc('notifications/initialized', undefined, { notification: true });
        return result;
      })().catch(e => {
        this.ready = null;
        throw e;
      });
    }
    return this.ready;
  }

  async listTools() {
    await this.initialize();
    const out = [];
    let cursor;
    for (let page = 0; page < 10; page++) {
      const r = await this.rpc('tools/list', cursor ? { cursor } : {});
      out.push(...(Array.isArray(r?.tools) ? r.tools : []));
      if (!r?.nextCursor) break;
      cursor = r.nextCursor;
    }
    return out;
  }

  async callTool(name, args) {
    await this.initialize();
    const r = await this.rpc('tools/call', { name, arguments: args || {} });
    const text = (Array.isArray(r?.content) ? r.content : [])
      .filter(c => c && c.type === 'text')
      .map(c => c.text)
      .join('\n');
    if (r?.isError) throw mcpError('MCP_TOOL_ERROR', text || `${name} reported an error`);
    return { text, structured: r?.structuredContent ?? null, content: r?.content ?? [] };
  }
}
