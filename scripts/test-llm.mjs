#!/usr/bin/env node
import assert from 'node:assert/strict';
import { PROVIDERS, askModel, buildHistory, detectProvider, normalizeRouterUrl, readReply, recentEntries, requestSchema, requestText, toolList, toolName, toolSchema, ToolNames } from '../runtime/llm.js';

const fill = n => 'x'.repeat(n);
for (const [start, id] of [['otk_', 'otari'], ['otk_v1_eu_', 'otari-eu'], ['AIza', 'gemini'], ['AQ.', 'gemini'], ['sk-proj-', 'openai'], ['sk-ant-', 'anthropic'], ['sk-or-', 'openrouter'], ['gsk_', 'groq']]) assert.equal(detectProvider(` ${start}${fill(32)} `), id, start);
for (const key of ['', 'hello', `sk-${fill(40)}`]) assert.equal(detectProvider(key), null, 'an unclear key is not guessed');

assert.equal(normalizeRouterUrl('https://router.example/v1//'), 'https://router.example/v1');
assert.equal(normalizeRouterUrl('http://localhost:11434/v1'), 'http://localhost:11434/v1');
for (const bad of ['', 'nonsense', 'http://router.example/v1', 'https://me:pass@router.example/v1', 'https://router.example/v1?key=abc']) assert.throws(() => normalizeRouterUrl(bad), undefined, bad);

const names = new ToolNames();
assert.equal(names.nameFor('website_get_state'), 'website_get_state');
assert.equal(names.nameFor('peer:pizza/front_desk'), 'peer_pizza_front_desk');
assert.equal(names.nameFor('peer:pizza/front.desk'), 'peer_pizza_front_desk_2', 'two ids never share a name');
assert.equal(names.nameFor('peer:pizza/front_desk'), 'peer_pizza_front_desk', 'a name never changes');
for (const id of ['9lives', `https://partner.example/${fill(90)}`, 'näme with spaces', '']) assert.match(toolName(id), /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/, id);

const schema = toolSchema({
  type: 'object',
  required: ['url', 'gone', 'ghost'],
  additionalProperties: false,
  $schema: 'x',
  properties: {
    url: { type: 'string', format: 'uri', pattern: '^https', description: 'Where' },
    day: { type: 'string', format: 'date' },
    size: { enum: ['s', 'm'] },
    level: { type: 'integer', enum: [1, 2], minimum: 1 },
    maybe: { type: ['string', 'null'] },
    either: { oneOf: [{ type: 'null' }, { type: 'number' }] },
    list: { type: 'array' },
    'bad name!': { type: 'string' }
  }
});
assert.deepEqual(schema, {
  type: 'object',
  properties: {
    url: { type: 'string', description: 'Where (format: uri; must match ^https)' },
    day: { type: 'string', format: 'date' },
    size: { type: 'string', enum: ['s', 'm'] },
    level: { type: 'integer', minimum: 1, description: '(one of: 1, 2)' },
    maybe: { type: 'string' },
    either: { type: 'number' },
    list: { type: 'array', items: { type: 'string' } }
  },
  required: ['url']
});
const [tool] = toolList(new Map([['get_menu', { description: fill(3000), parameters: undefined }]]));
assert.deepEqual(tool.function.parameters, { type: 'object', properties: {} });
assert.ok(tool.function.description.length <= 1001);

assert.equal(requestText({ request: ' Hello ' }), 'Hello');
assert.equal(requestText({ inquiry: 'Order', size: 'large', note: '' }), 'Order\n\nDetails: {"size":"large"}');
assert.equal(requestText({ city: 'Lyon' }), '{"city":"Lyon"}');
assert.equal(requestText({}, 'the visitor asked this'), 'the visitor asked this');
assert.deepEqual(requestSchema({ type: 'object', properties: {} }).required, ['request']);

const via = 'https://router.example/v1';
const call = (agent, callId, name, args, more = {}) => ({ kind: 'action', agent, callId, replyId: `r_${callId}`, action: { action: 'tool', name, args }, wire: { id: `wire_${callId}`, name, args: JSON.stringify(args), extra: null, via }, ...more });
const result = (agent, callId, name, value) => ({ kind: 'result', agent, callId, name, args: {}, ok: true, result: value });
const history = (entries, options = {}) => buildHistory(entries, { agentId: 'front', nameFor: id => toolName(id), via, ...options });
const paired = messages => {
  assert.equal(messages[0].role, 'user', 'starts with the visitor');
  assert.notEqual(messages.at(-1).role, 'assistant', 'never ends with the model');
  messages.forEach((m, i) => {
    if (m.role === 'assistant' && m.tool_calls) m.tool_calls.forEach((c, n) => assert.equal(messages[i + 1 + n]?.tool_call_id, c.id, 'each call is followed by its own result'));
    if (m.role === 'tool') assert.ok(messages.slice(0, i).some(x => x.tool_calls?.some(c => c.id === m.tool_call_id)), 'no result without a call');
  });
  return messages;
};
const text = content => ({ kind: 'text', content });

const two = paired(history([text('Hi'), call('front', 'a', 'get_menu', {}, { replyId: 'same' }), call('front', 'b', 'get_hours', { day: 'mon' }, { replyId: 'same' }), result('front', 'a', 'get_menu', { items: 3 }), result('front', 'b', 'get_hours', { open: 9 })]));
assert.deepEqual(two.map(m => m.role), ['user', 'assistant', 'tool', 'tool'], 'calls of one reply stay together');
assert.deepEqual(two[1].tool_calls.map(c => c.function), [{ name: 'get_menu', arguments: '{}' }, { name: 'get_hours', arguments: '{"day":"mon"}' }]);
assert.equal(two[3].content, '{"open":9}');

const open = [text('Order'), call('front', 'a', 'order', { n: 1 })];
assert.equal(JSON.parse(paired(history(open, { waiting: new Set(['a']) }))[2].content).status, 'waiting');
assert.equal(JSON.parse(paired(history(open))[2].content).status, 'not_started');
const late = paired(history([...open, text('Hello?'), result('front', 'a', 'order', { done: true })]));
assert.deepEqual(late.map(m => m.role), ['user', 'assistant', 'tool', 'user']);
assert.match(late[3].content, /^Hello\?\n\n\[update: order \{\}\] \{"done":true\}$/, 'an answer that comes later is still told to the model');
assert.equal(JSON.parse(paired(history([...open, { kind: 'cancelled', agent: 'front', callId: 'a', name: 'order' }]))[2].content).status, 'cancelled');

const handed = [text('Order'), call('front', 'a', 'helper', { request: 'Order it' }), { kind: 'delegate', from: 'front', to: 'helper', callId: 'a' }, { kind: 'delegated_request', from: 'front', to: 'helper', content: 'Order it' }, call('helper', 'b', 'order', { n: 1 }), result('helper', 'b', 'order', { done: true }), { kind: 'action', agent: 'helper', action: { action: 'respond', text: 'Ordered.' } }, text('Thanks')];
const front = paired(history(handed));
assert.equal(JSON.parse(front[2].content).status, 'handed_over');
assert.match(front[3].content, /\[helper said\] "Ordered\."/);
const helper = paired(buildHistory(handed, { agentId: 'helper', nameFor: toolName, via }));
assert.match(helper[0].content, /\[request from front\] Order it/);
assert.equal(helper[2].content, '{"done":true}');

const moved = history([text('Hi'), call('front', 'a', 'get_menu', {}), result('front', 'a', 'get_menu', { items: 3 })], { via: 'https://other.example/v1' });
assert.deepEqual(moved.map(m => m.role), ['user'], 'after switching providers, older calls become plain notes');
assert.match(moved[0].content, /get_menu \{\}\] \{"items":3\}/);
paired(history([call('front', 'a', 'x', {}), result('front', 'a', 'x', 1)]));
paired(history([text('Hi'), { kind: 'action', agent: 'front', action: { action: 'respond', text: 'Hello' } }]));

const long = [text('first'), ...Array.from({ length: 60 }, (_, i) => result('front', `z${i}`, 'x', i)), text('second'), result('front', 'q', 'x', 1)];
assert.equal(recentEntries(long).length, 40);
const longTurn = [text('first'), ...Array.from({ length: 60 }, (_, i) => result('front', `z${i}`, 'x', i))];
assert.equal(recentEntries(longTurn).length, 61, 'the current turn is never cut');

const reply = message => readReply({ choices: [{ message, finish_reason: 'stop' }] });
assert.equal(reply({ content: '<think>hmm</think>\nHello' }).text, 'Hello');
assert.equal(reply({ content: [{ type: 'text', text: 'A' }, { type: 'text', text: 'B' }] }).text, 'AB');
const parsed = reply({ content: null, tool_calls: [{ id: '1', function: { name: 'a', arguments: '' } }, { id: '2', function: { name: 'b', arguments: '{oops' } }, { id: '3', extra_content: { google: { thought_signature: 's' } }, function: { name: 'c', arguments: '{"x":1}' } }] }).calls;
assert.deepEqual(parsed.map(c => c.args), [{}, null, { x: 1 }]);
assert.deepEqual(parsed[2].extra, { google: { thought_signature: 's' } });
assert.throws(() => readReply({ error: { message: 'No such model' } }), /No such model/);
assert.throws(() => readReply(null), /cannot read/);

const realFetch = globalThis.fetch;
const key = `otk_${fill(32)}`;
const cfg = { provider: 'otari', key, model: '', baseUrl: '' };
const sent = [];
const answers = [];
globalThis.fetch = async (url, options) => {
  sent.push({ url, ...options, body: JSON.parse(options.body) });
  const next = answers.shift();
  if (next instanceof Error) throw next;
  return new Response(typeof next.body === 'string' ? next.body : JSON.stringify(next.body), { status: next.status || 200 });
};
try {
  const good = { body: { choices: [{ message: { content: 'Hello' } }], usage: { prompt_tokens: 5, completion_tokens: 1 } } };
  answers.push(good);
  const out = await askModel(cfg, { system: 'Be kind', messages: [{ role: 'user', content: 'Hi' }], tools: [tool] });
  assert.deepEqual([out.text, out.usage], ['Hello', { input: 5, output: 1 }]);
  assert.equal(sent[0].url, 'https://api.otari.ai/api/v1/chat/completions');
  assert.equal(sent[0].headers.Authorization, `Bearer ${key}`);
  assert.deepEqual(Object.keys(sent[0].body), ['model', 'messages', 'tools', 'tool_choice']);
  assert.equal(sent[0].body.model, PROVIDERS.otari.defaultModel);
  assert.ok(!JSON.stringify(sent[0].body).includes(key) && !sent[0].url.includes(key), 'the key is only in its header');

  answers.push({ status: 503, body: 'busy' }, good);
  await askModel(cfg, { system: '', messages: [] });
  assert.equal(sent.length, 3, 'one retry when the provider is busy');
  assert.ok(!('tools' in sent[2].body) && !('tool_choice' in sent[2].body));

  answers.push({ status: 401, body: { error: { message: `Bad key ${key}` } } });
  await assert.rejects(askModel(cfg, { system: '', messages: [] }), e => /did not accept the key/.test(e.message) && !e.message.includes(key), 'an error never shows the key');
  answers.push(new TypeError('Failed to fetch'));
  await assert.rejects(askModel(cfg, { system: '', messages: [] }), /Could not reach Otari/);
  answers.push(good);
  await askModel({ provider: 'custom', baseUrl: 'http://localhost:1234/v1', model: 'm', key: '' }, { system: '', messages: [] });
  assert.ok(!('Authorization' in sent.at(-1).headers), 'no key, no key header');
} finally {
  globalThis.fetch = realFetch;
}

console.log('✔ AI provider messages, tool names and errors');
