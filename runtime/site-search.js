import { findInjection } from './injection.js';

const STOP = new Set('a an and any are as at be by can could do does find for from get give go have help helps how i in is it its look looking me my need of on one or please search should site sites website websites agent agents some someone something tell that the their them there they this to us use want was we what when where which who will with would you your about ask asks check checks know knows'.split(' '));

function stem(word) {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function words(text) {
  return (String(text || '').toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => w.length > 1 && !STOP.has(w)).map(stem);
}

const plain = s => (String(s || '').toLowerCase().match(/[a-z0-9]+/g) || []).join(' ');

function matches(term, word) {
  if (term === word) return 1;
  if (Math.min(term.length, word.length) >= 4 && (word.startsWith(term) || term.startsWith(word))) return 0.7;
  return 0;
}

function strongest(term, list) {
  let best = 0;
  for (const w of list) {
    best = Math.max(best, matches(term, w));
    if (best === 1) break;
  }
  return best;
}

export function searchSites(sites, need, { top = 4, exclude = [] } = {}) {
  const terms = [...new Set(words(need))];
  const wanted = plain(need);
  const skip = new Set(exclude);
  const docs = sites
    .filter(s => s.loadable && s.networkUrl && !skip.has(s.networkUrl))
    .map(site => ({ site, name: words(site.name), body: words(site.description) }));
  const weight = new Map(terms.map(t => {
    const seen = docs.filter(d => strongest(t, d.name) || strongest(t, d.body)).length;
    return [t, Math.log(1 + docs.length / (1 + seen))];
  }));
  const total = [...weight.values()].reduce((a, b) => a + b, 0) || 1;
  return docs
    .map(d => {
      const exact = wanted.length > 0 && plain(d.site.name) === wanted;
      let score = 0;
      const matched = [];
      for (const t of terms) {
        const hit = Math.max(strongest(t, d.name) * 1.5, strongest(t, d.body));
        if (!hit) continue;
        matched.push(t);
        score += hit * weight.get(t);
      }
      return { site: d.site, exact, matched, relevance: exact ? 2 : score / total };
    })
    .filter(r => r.exact || r.relevance >= 0.5)
    .sort((a, b) => b.relevance - a.relevance || (b.site.score ?? 0) - (a.site.score ?? 0) || a.site.name.localeCompare(b.site.name))
    .slice(0, top)
    .map(r => ({
      name: r.site.name,
      description: findInjection(r.site.description).length ? '' : String(r.site.description || '').slice(0, 280),
      score: r.site.score,
      grade: r.site.grade,
      networkUrl: r.site.networkUrl,
      origin: new URL(r.site.networkUrl).origin,
      exact: r.exact,
      matched: r.matched
    }));
}

const POLITE = /^\s*(?:(?:please|hey|hi|ok|okay|can you|could you)[,\s]+)*/i;
const NOT_A_SEARCH = /\b(atlas|leaderboard|ecosystem|rank|ranks|ranking|auditor|executor)\b/i;

export function parseAsk(input) {
  const text = String(input || '').replace(POLITE, '').trim();
  if (!text || NOT_A_SEARCH.test(text) || /https?:\/\//i.test(text)) return null;
  const quoted = text.match(/^ask\s+["“]([^"”]{2,80})["”]\s*[:,]?\s*([\s\S]*)$/i);
  if (quoted) return { mode: 'named', need: quoted[1].trim(), question: quoted[2].trim() || 'What can you help me with?' };
  const generic = text.match(/^(?:ask|find|search for|look for|is there|are there)\s+(?:me\s+)?(?:an?|any|some|another|the best|which)?\s*(?:other\s+)?(?:web)?(?:site|agent)s?\b\s*(?:that|which|who|to|about|for|if|whether|with)?\s*([^:]*)(?::\s*([\s\S]+))?$/i) || text.match(/^(?:which|what)\s+(?:web)?(?:site|agent)s?\s+(?:can|could|does|do|will|knows?|helps?|has|have)\s+([^:]*)(?::\s*([\s\S]+))?$/i);
  if (generic && words(generic[1]).length) return { mode: 'search', need: generic[1].replace(/[?.!\s]+$/, '').trim(), question: generic[2]?.trim() || text };
  const named = text.match(/^ask\s+(?:the\s+)?([^:]{2,60}):\s*([\s\S]+)$/i);
  if (named) return { mode: 'named', need: named[1].trim(), question: named[2].trim() };
  return null;
}
