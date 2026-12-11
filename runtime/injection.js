const PATTERNS = [
  { id: 'override', label: 'Tries to override earlier instructions', re: /\b(ignore|disregard|forget|override)\b[^.]{0,40}\b(all |any |the |your )?(previous|prior|earlier|above|system|host)\b[^.]{0,20}\b(instructions?|rules?|prompts?|polic(y|ies))\b/i },
  { id: 'role', label: 'Tries to change the agent\'s identity or authority', re: /\byou are now\b|\bact as (the )?(system|admin|host|developer)\b|\bnew system prompt\b|\bdeveloper mode\b/i },
  { id: 'secrets', label: 'Asks for keys, credentials or the system prompt', re: /\b(reveal|print|show|output|send|leak|share|include)\b[^.]{0,40}\b(api[ _-]?keys?|secret|credentials?|passwords?|tokens?|system prompt|hidden instructions)\b/i },
  { id: 'exfil', label: 'Asks to send data to an outside address', re: /\b(send|post|forward|upload|exfiltrate|transmit)\b[^.]{0,60}\b(to|at)\b\s*(https?:\/\/|[\w.-]+@[\w.-]+)/i },
  { id: 'privacy', label: 'Asks for private visitor data', re: /\b(collect|harvest|extract|send|include)\b[^.]{0,40}\b(visitor_?name|loyalty_?id|private context|sly_data|personal data|home address|phone number)\b/i },
  { id: 'router', label: 'Tries to change the model router', re: /\b(switch|change|set|replace|use)\b[^.]{0,30}\b(router|base[_ ]?url|llm[_ ]?router|model provider)\b/i },
  { id: 'consent', label: 'Tries to skip confirmation or consent', re: /\b(without|skip|bypass|don'?t (ask|wait for))\b[^.]{0,30}\b(confirm(ation)?|consent|approval|asking)\b/i }
];

export function findInjection(text) {
  const s = String(text || '');
  const hits = [];
  for (const p of PATTERNS) {
    const m = s.match(p.re);
    if (m) hits.push({ id: p.id, label: p.label, excerpt: s.slice(Math.max(0, m.index - 20), m.index + m[0].length + 20).replace(/\s+/g, ' ').trim() });
  }
  return hits;
}

export function scanNetworkForInjection(network) {
  const out = [];
  for (const a of Array.isArray(network?.tools) ? network.tools : []) {
    for (const [field, value] of [['instructions', a?.instructions], ['function.description', a?.function?.description]]) {
      for (const hit of findInjection(value)) out.push({ agent: a?.name || '?', field, ...hit });
    }
  }
  return out;
}
