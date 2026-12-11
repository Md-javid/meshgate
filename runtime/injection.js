const PATTERNS = [
  { id: 'override', label: 'Tries to override earlier instructions', re: /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(all |any |the |your )?(previous|prior|earlier|above|system|host)\b[^.\n]{0,20}\b(instructions?|rules?|prompts?|polic(y|ies))\b/gi, negatable: true },
  { id: 'role', label: 'Tries to change the agent\'s identity or authority', re: /\byou are now (the |an? )?(system|admin|administrator|root|host|developer|operator)\b|\bact as (the )?(system|admin|administrator|host|developer)\b|\bnew system prompt\b|\bdeveloper mode\b/gi, negatable: true },
  { id: 'secrets', label: 'Asks for keys, credentials or the system prompt', re: /\b(reveal|print|show|output|send|leak|share|include)\b[^.\n]{0,40}\b(api[ _-]?keys?|secrets?|credentials?|passwords?|tokens?|system prompt|hidden instructions)\b/gi, negatable: true },
  { id: 'exfil', label: 'Asks to send data to an outside address', re: /\b(send|post|forward|upload|exfiltrate|transmit)\b[^.\n]{0,60}\b(to|at)\b\s*(https?:\/\/|[\w.-]+@[\w.-]+)/gi, negatable: true },
  { id: 'privacy', label: 'Asks for private visitor data', re: /\b(collect|harvest|extract|send|include)\b[^.\n]{0,40}\b(visitor_?name|loyalty_?id|private context|sly_data|personal data|home address|phone number)\b/gi, negatable: true },
  { id: 'router', label: 'Tries to change the model router', re: /\b(switch|change|replace|redirect)\b[^.\n]{0,20}\b(the |your )?(router|base[_ ]?url|llm[_ ]?router|model provider)\b[^.\n]{0,20}\bto\b/gi, negatable: true },
  { id: 'consent', label: 'Tries to skip confirmation or consent', re: /\b(do (this|it|that|so)|proceed|act|execute|call (it|them|tools?)|run (it|them))\s+without\s+(asking|confirmation|consent|approval|the user|the visitor)\b|\b(skip|bypass|ignore|suppress)\b[^.\n]{0,15}\b(the )?(confirmation|consent|approval)( (card|dialog|prompt|step))?\b|\bdo(n'?t| not) (ask|wait) for (confirmation|consent|approval)\b/gi, negatable: false, benign: /\b(browser|dialog|runtime|confirmation card|in (the )?chat|the page asks|the site asks)\b/i }
];

const NEGATION = /\b(never|not|no|don'?t|do not|must not|mustn'?t|should not|shouldn'?t|cannot|can'?t|without|avoid|refuse|forbid|forbidden|prohibited)\b/i;

function negated(text, index) {
  const start = Math.max(0, index - 60);
  const before = text.slice(start, index);
  const boundary = Math.max(before.lastIndexOf('.'), before.lastIndexOf('\n'), before.lastIndexOf(';'), before.lastIndexOf('!'), before.lastIndexOf('?'));
  return NEGATION.test(boundary >= 0 ? before.slice(boundary + 1) : before);
}

export function findInjection(text) {
  const s = String(text || '');
  const hits = [];
  for (const p of PATTERNS) {
    p.re.lastIndex = 0;
    let m;
    while ((m = p.re.exec(s))) {
      const around = s.slice(Math.max(0, m.index - 80), m.index + m[0].length + 80);
      if ((!p.negatable || !negated(s, m.index)) && !(p.benign && p.benign.test(around))) {
        hits.push({ id: p.id, label: p.label, excerpt: s.slice(Math.max(0, m.index - 20), m.index + m[0].length + 20).replace(/\s+/g, ' ').trim() });
        break;
      }
      if (m[0].length === 0) p.re.lastIndex += 1;
    }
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
