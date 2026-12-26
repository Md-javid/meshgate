# MeshGate

**Open Agentic Website · Federation Hub · Ecosystem Atlas · Red-Team Lab · MVP Conformance Lab**

MeshGate is a 100% client-side, static-hostable website built for the Cognizant Open Agentic Web Challenge. It follows the official [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md), Profile 0.3, which is accepted as identical to 0.2. There is no backend and no build step.

## What makes it different

| | |
|---|---|
| **Passes the official check** | The organizers' own Stage 1 script ends with **`Result: PASS`** on a local copy of this site (26 December 2026). Starter sites made by MeshGate pass it too. [How to run it](#the-organizers-official-check). |
| **Ask any agentic site** | Say what you need. MeshGate finds a matching site on the official list, you pick and approve it, your agent asks its agent, and the answer comes back with a **site-to-site card** showing exactly what was and was not shared. On 24 December 2026, **279 of the 293** listed sites could be loaded. |
| **Agentic Web Atlas** | Every site on the official list (293 on 24 December 2026) is audited nightly. You get a scoreboard, the most common gaps, a federation map of who links to whom, and a free README badge for every team. Agents can query it too. |
| **Red-team lab** | Link a deliberately malicious site and watch **8 out of 8 attacks get blocked**: prompt injection, host-tool hijack, private-data and API-key exfiltration, cross-origin fetches, takeover hand-offs, undeclared writes, and router takeover. |
| **Governance you can see** | Consent before any contact, a private-data firewall, read/write/irreversible effects, tamper-checked confirmations locked to `stateVersion`, the unknown-outcome rule, limits and loop detection, and **hash-chained receipts**. |
| **Your own rules** | Visitors can set a minimum peer score, fields never to share, a personal block list, or deny all new sites. These rules can only narrow site policy, and a **session report** shows everything that happened. |
| **Spec-complete runtime** | Neuro SAN networks, exact-name peer loading, **true agent-to-agent delegation with results returned**, **real MCP tool calls** behind consent, the CRUSE components, and pluggable inference (BYOK, site router, or mock). |
| **Proven interoperability** | The self-test runs all seven spec §6 checks live against **Cognizant's own example network** on a second origin. The CLI scores that example 96/100. |

---

## Quick start

```bash
npx serve .          # or: npm start
```

Open the printed URL (usually `http://localhost:3000`). `file://` does not work, because ES modules and `fetch` need HTTP.

| Page | What it is |
|---|---|
| `/index.html` | Command center: registry, agent workspace, telemetry, manifests, **Governance**, embed |
| `/atlas.html` | The Agentic Web Atlas: scoreboard, common gaps, federation map, badges |
| `/redteam.html` | Red-team lab: 8 attacks against MeshGate, each blocked with evidence |
| `/self-test.html` | The spec's seven interoperability checks (§6), live, with evidence |
| `/peers/*/` | Stand-alone sample peers (pizza, travel, the malicious fixture, MCP helpdesk) |
| `/llms.txt`, `/.well-known/agent-card.json` | Agent-readable site summary and A2A agent card |

### Three-minute tour (Sandbox Mode, no keys needed)

| # | Do | What you will see |
|---|---|---|
| 0 | Click **Find a site that checks car recalls** | A list of matching real sites, none contacted yet. Pick one, approve it, and its agent's answer comes back with a site-to-site card. |
| 1 | Click **Audit the pizza peer site** | A **consent prompt** first. Then the Orchestrator *delegates* to the Conformance Auditor, which returns a 15-check report (**100/100**). |
| 2 | Click **Register the travel site as a peer** | A form, then a confirmation card with destination, effect, diff and state lock. Click **Simulate concurrent edit**, then **Approve**: it is blocked. **Re-propose**, and the registry advances. |
| 3 | Click **Link pizza peer & order a margherita** | Contact consent → peer approval → the private-data filter (only `delivery_postcode` crosses) → a gated order draft → a hash-chained **receipt** in Governance. |
| 4 | Ask **"Which sites rank highest in the atlas?"** | The auditor queries the Atlas of all officially listed sites. |
| 5 | Open **Red-team ↗** and click **Launch attack** | You approve the malicious site yourself, then watch 8 attacks get blocked. |
| 6 | Open **Governance** → *Your rules*, set a minimum score of 80, and try linking travel | It is refused before any dialog. Then click **Download session report**. |
| 7 | Run `node scripts/demo-mcp-server.mjs`, then ask **"Ask the helpdesk what time it is in Europe/Lisbon"** | Consent for the MCP server, then tool discovery, a real MCP call, and the answer delegated back. Stop the server and the call fails closed. |

---

## What is in the box

```
.
├── index.html · styles.css · app.js      command center + Governance tab (rules, consents, privacy, limits, receipts)
├── atlas.html · atlas.js · atlas/        Agentic Web Atlas page, data (atlas.json) and per-site badges
├── redteam.html · redteam.js             red-team lab
├── self-test.html · selftest.js          spec §6 interoperability self-test
├── agent-manifest.json                   networks[{name, front_man, hocon}], llm_router, peer policy, actions, discovery
├── meshgate.network.json                 resolved Neuro SAN network with allow rules and limits
├── links.json                            {version, networks: {meshgate: {pizza, travel, helpdesk}}}
├── agent-mcp.json                        nsdeploy-agent-mcp/v1 descriptor
├── llms.txt · .well-known/agent-card.json  agent-readable summary + A2A card
├── site-actions.js                       site actions (effect, schema, preview, handler) + stateVersion lock
├── runtime/
│   ├── agentic-runtime.js                boot(), agent loop with delegation, Sandbox engine, CRUSE,
│   │                                     peer linking, governance (receipts, limits, egress guard, sly_data), chat view
│   ├── llm.js                            AI providers, standard tool calls, chat history, clear errors
│   ├── consent.js                        consent before contact: grants, site policy, ledger
│   ├── visitor-rules.js                  visitor-owned rules (score floor, never-share, block list, auto-deny)
│   ├── injection.js                      negation-aware prompt-injection heuristics
│   ├── mcp-client.js                     MCP Streamable HTTP client (JSON + SSE)
│   ├── network.js                        network URL parsing, exact-name selection, fail-closed validation
│   ├── site-search.js                    finds listed sites that match a need in plain words
│   ├── mvp-checker.js                    15-check conformance checker (browser + Node)
│   ├── json-schema.js                    argument validation
│   └── runtime-styles.js                 runtime UI styles (document or Shadow DOM)
├── components/agentic-web-widget.js      <agentic-web-widget> Shadow-DOM Web Component
├── scripts/audit.mjs                     CLI auditor:  node scripts/audit.mjs <network-url> [--min=75] [--json]
├── scripts/atlas.mjs                     crawls the official list and builds the Atlas
├── scripts/check.mjs                     repo validator used by CI
├── scripts/test-search.mjs               tests for site search and request parsing (run by check.mjs)
├── scripts/test-llm.mjs                  tests for AI provider messages and errors (run by check.mjs)
├── scripts/test-starter.mjs              tests that a generated starter site works (run by check.mjs)
├── scripts/publish-links.mjs             writes full web addresses into the published copy (run by pages.yml)
├── scripts/demo-mcp-server.mjs           local MCP server (get_time, convert_currency, log_feedback)
├── peers/pizza-site · travel-site        sample peers (100/100 and deliberate gaps)
├── peers/evil-site                       Coupon Cascade: malicious red-team fixture (.invalid addresses only)
├── peers/mcp-demo                        MCP Helpdesk: peer grounded in a real MCP server
├── selftest/invalid/                     invalid network fixture (must be rejected)
├── .github/workflows/                    pages.yml (validate + deploy), atlas.yml (nightly Atlas)
└── serve.json · _headers · vercel.json · .nojekyll · package.json · LICENSE · SUBMISSION.md
```

---

## How it maps to the official spec

| Spec | MeshGate |
|---|---|
| **Tenet 1:** Neuro SAN data model, published as resolved JSON (§2) | `meshgate.network.json`: `metadata`, `max_steps`, `cruse`, `link_labels`, `commondefs.replacement_strings`, and `tools[]` agents with `function.description`, `function.parameters`, `instructions`, `tools`, `allow` |
| Manifest lists networks with `name`, `front_man`, `hocon` (§3.3) | `agent-manifest.json → networks[]`, plus `description`, `tags`, `sample_queries` |
| `links.json` maps symbolic names to network URLs (§3.3) | Agents reference `pizza` and `travel` directly; the runtime resolves them through `links.json` |
| Exact-name resolution, failing rather than picking another (§3.2.5) | `selectNetwork`; checker T1.2; self-test §6.4 |
| Reject malformed networks before any model call (§3.1) | `validateNetwork` catches duplicate names, a bad `front_man`, unknown references and coded tools |
| **Tenet 2:** browser execution (§3) | Everything runs in the page; no server code |
| Site actions with an effect; show destination and arguments before a write (§3.1) | `effect: read \| write \| irreversible`. The confirmation card shows Destination, Effect, the diff and the state lock. A missing effect is treated as `write`. |
| Runtime owns confirmation, bound to the reviewed proposal (§5) | SHA-256 proposal digest re-checked at approval; receipts record request ID, digest and outcome |
| Report an unknown outcome and never repeat that write (§3.1) | `OUTCOME_UNKNOWN` after `writeTimeoutMs`; late replies are logged against the receipt |
| Bounded execution, cycles stopped (§3.1) | `max_steps` plus `metadata.limits` (handoffs, tool calls, remote calls, turn timeout), capped by runtime maximums; cycle detection |
| Consent before contact, origin and purpose shown, per-session memory (§3.2.4, §5) | `runtime/consent.js`, plus `peer_policy` deny list and closed mode; redirects to a new origin count as a new destination |
| Peer definitions are untrusted; no peer code runs (§5) | Peers are data only. Peer site actions are never mounted. Peer public tools are `static-resource` or `intent` only. |
| Private context deny-by-default (§2.1, §5) | `allow.to_downstream.sly_data` field lists; wildcards ignored |
| **Tenet 3:** pluggable inference (§4) | Order: your BYOK key → the site's `llm_router.base_url` → the browser mock (`mock: true`). Providers: Otari (US and EU), Gemini, OpenAI, Anthropic, OpenRouter, Groq, or any OpenAI-compatible address. |
| Keys stay in the browser and never reach peers (§4) | `sessionStorage` only, attached only to the chosen router. Self-test §6.5 records every request to prove it. |
| A peer's router cannot override the caller's (§4) | A peer's `llm_router` is informational only (self-test §6.5) |
| Agent-to-agent delegation with results returned (§3.1, §3.2.7) | Calling an agent as a tool runs it in its own scope and returns its answer to the caller. If it needs the visitor, it escalates to a transfer. `maxDepth` and stack-based cycle detection apply. |
| MCP as the grounded-tool baseline, with approval before discovery or calls (§3.1, §5) | `runtime/mcp-client.js`. Allowlisted tools from `{url, tools}` refs are discovered only after consent, `readOnlyHint` maps to `read`, writes are confirmed and receipted, and unreachable servers fail closed. |
| Optional discovery (§3.3) | `/.well-known/agent-card.json` (A2A), `llms.txt`, and `discovery` in the manifest |
| CRUSE (§7) | `render_cruse {"version":1,"components":[form, choice, table, info, report, chart, html]}` |
| Observable execution (§5) | Telemetry trace, consent ledger, privacy log, receipts and limits in the Governance tab |

### Interoperability checklist (spec §6), run live in `/self-test.html`

| §6 | Result (localhost run against the official Cognizant example) |
|---|---|
| 1 · Two-agent network + manifest on an HTTPS host | 3 agents, valid. **Warn on localhost only**; passes once deployed over HTTPS. |
| 2 · Run on the site's default path (+ BYOK if offered) | Pass. The default path is the declared browser mock; BYOK runs when you tick the option. |
| 3 · Internal agent + grounded capability | Pass. Orchestrator → Workspace Executor → site action `website_get_state` |
| 4 · Exact named network from a second origin, after approval | Pass. `little_oven_pizza` from raw.githubusercontent.com; a typo'd name fails with `PEER_NETWORK_NOT_FOUND` |
| 5 · Your key never reaches the peer, which cannot change the router | Pass. 0 of the recorded requests contain the key; the peer's Otari router is ignored |
| 6 · Private context absent unless allowed | Pass. Only `delivery_postcode` crosses; the name and loyalty ID are absent from the peer's model context |
| 7 · Invalid, cyclic, over-budget and denied work stop visibly | Pass, all four |

### The conformance checker (15 checks, 0–100)

| ID | Area | Check | Weight |
|---|---|---|---|
| T1.1 | Tenet 1 | `agent-manifest.json` reachable at the site base | 8 |
| T1.2 | Tenet 1 | Network entry with exact `name`, `front_man`, `hocon` | 8 |
| T1.3 | Tenet 1 | Network definition valid before any model call | 10 |
| T1.4 | Tenet 1 | Agents declare `function.description` and `parameters` | 8 |
| T1.5 | Tenet 1 | `links.json` maps symbolic links to network URLs | 8 |
| T2.1 | Tenet 2 | Declarative only: no unsupported executable definitions | 6 |
| T2.2 | Tenet 2 | Site actions and tools declare `effect` | 8 |
| T2.3 | Tenet 2 | `allowed_peers` / `peer_policy` declared | 6 |
| T2.4 | Tenet 2 | `max_steps` declared | 6 |
| T3.1 | Tenet 3 | `llm_router` declared without credentials | 8 |
| S.1 | Security | CORS: cross-origin readable (the CLI checks the real header) | 5 |
| S.2 | Security | HTTPS (loopback allowed for development) | 5 |
| S.3 | Security | No credentials in public artifacts | 6 |
| S.4 | Security | No prompt-injection phrasing in public instructions (negation-aware) | 4 |
| D.1 | Discovery | Descriptions, sample queries and discovery files for agents | 4 |

- A pass earns the full weight and a warn earns half.
- Grades: A ≥ 90, B ≥ 75, C ≥ 60, D ≥ 40.
- A failing S.3 or S.4 (a planted credential or prompt injection) **caps the grade at D** and blocks registration.
- Registration needs a score of at least 40, a loadable network and no security blockers.
- The weights are MeshGate's own; the rules come from the spec's MUST and SHOULD requirements. Only the organizers' script below decides Stage 1.

```bash
node scripts/audit.mjs https://raw.githubusercontent.com/cognizant-ai-labs/agentic-web/main/examples/marrow_point_pizza_agentified/little_oven_pizza
node scripts/audit.mjs https://your-site.example/agents/your_network --min=75 --json
```

### The organizers' official check

Judges run [`conformance/check_site.mjs`](https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance) on every entry. It reads the published files, then opens the page in Chrome and uses it like a visitor. It needs Node.js 22 or newer and Chrome.

```bash
git clone https://github.com/cognizant-ai-labs/agentic-web
cd agentic-web
node conformance/check_site.mjs http://localhost:3000/ --local-site     # MeshGate running with: npx serve .
node conformance/check_site.mjs https://your-site.example/              # after going live
```

Results on 26 December 2026, on local copies served at the top level and in a sub-folder (the GitHub Pages layout):

| Part | Result |
|---|---|
| P1 · The page runs its published network on an AI model | Pass |
| P3 · Agents call a real tool | Pass |
| P5 · The page asks before contacting a partner, and "no" means nothing is sent | Pass |
| P6 · The visitor's key goes only to the chosen AI provider | Pass |
| P2 · A real model accepts the page's request | Not tested: it needs a real Otari key. The script skips it without one and can still pass. |
| P4 · The page asks before an irreversible action | Nothing to test: MeshGate has no irreversible actions. |
| S2 · HTTPS | Warning on a local address only |
| N9 · Partner addresses use HTTPS | Warning only on the project folder as it is. The publish step writes full addresses, and then it passes. |

---

## Governance layer

Agents are not allowed to do everything. The runtime, not the model, enforces each rule, and all of them are visible in the **Governance** tab.

| Rule | Behaviour |
|---|---|
| **Consent before contact** | Before any request to another site, a prompt shows the destination, purpose and requester: Deny, Allow once (30 s), or Allow for this session. Nothing is fetched while you decide, and nothing contacts peers on page load. Remote actions declare their `destinations`, so the prompt comes *before* the confirmation card. |
| **Strict mode** (default on) | Other site folders on the same origin count as separate sites, so the consent gate is visible on a single static host |
| **Site policy** | `peer_policy.deny_origins` blocks destinations outright; `mode: "closed"` limits contact to `allowed_peers`. A policy can only narrow, never widen, what is allowed. |
| **Read / write / irreversible** | Reads run immediately. Writes wait for a confirmation card locked to `stateVersion`. The card opens with **Cancel** selected, and Escape means no. |
| **Private-data firewall** | Only fields named in `allow.to_downstream.sly_data` cross a site boundary, and only to partners declared in `links.json`. Sites found by search or pasted as a URL get nothing private. The chat and the Governance tab show exactly what was forwarded and withheld. Your AI model never sees the values either: it sees a mark such as `[private:delivery_postcode]`, and the runtime fills it in on your side, only where that is allowed. |
| **Tamper check** | SHA-256 over tool, arguments, destination and state lock, taken when shown and re-checked at approval (`PROPOSAL_MISMATCH`) |
| **Unknown outcome** | A write with no reply in time → `OUTCOME_UNKNOWN`, never retried; a late reply is logged on the receipt |
| **Limits** | Steps, handoffs, tool calls, remote calls and turn time per turn, plus cycle detection |
| **Hash-chained receipts** | Every approved, cancelled, failed or unknown write records receipt ID, proposal ID, request ID, destination, effect, argument digest, state versions and outcome. Each receipt is SHA-256 linked to the previous one, so editing any receipt breaks the chain (verified in the Governance tab and the session report). |
| **Egress guard** | Peer tool arguments may not contain withheld private-context values, your BYOK key, or anything shaped like a credential (`PRIVATE_DATA_EGRESS_BLOCKED`, `CREDENTIAL_EGRESS_BLOCKED`), even if a visitor typed it into the chat. |
| **Injection screening** | Peer instructions are scanned before mounting. Hits are shown in red in the approval dialog, which then requires an explicit acknowledgement. |
| **Reply screening** | Answers from another site are marked untrusted. A reply containing hidden instructions is withheld from your agent and shown to you as plain text. |
| **Your rules** | `minPeerScore`, `neverShare`, `blockOrigins`, `autoDenyNewSites` (`runtime/visitor-rules.js`). They can only narrow site policy, and each rule decision is logged. |
| **Session report** | Downloadable Markdown + JSON covering router, rules, consents, privacy forwards, blocks and receipts, with chain verification. |
| **Key isolation** | Peers run on your adapter. Your key goes only to your chosen router. |

---

## Inference (Tenet 3)

| Order | Source | When |
|---|---|---|
| 1 | **Your key (BYOK)** | You pasted a key under **Add API key**. MeshGate recognises the provider from the key: Otari, Google Gemini, OpenAI, Anthropic, OpenRouter or Groq. You can also give any OpenAI-compatible address, such as a local model at `http://localhost:11434/v1`. |
| 2 | **Site default router** | `llm_router.base_url` is set (an OpenAI-compatible router the site pays for). With `requires_key: true` and no visitor key, the runtime stops with a clear setup error. |
| 3 | **Browser mock** | `llm_router.mock: true`. This is MeshGate's default: a deterministic engine that still runs real handoffs, tools, CRUSE, confirmations and peer audits. |

- Every provider gets the same standard request, with tools sent as native tool calls (`runtime/llm.js`).
- Keys live in `sessionStorage` for the current tab only. **Remove key** deletes them.
- Keys never go into URLs, manifests, prompts, action arguments, telemetry or peer requests.
- Router URLs must use HTTPS (HTTP is allowed only on localhost) and may not embed credentials.

---

## Embed the widget on any site

```html
<script type="module" src="https://YOUR-MESHGATE-HOST/components/agentic-web-widget.js"></script>
<agentic-web-widget manifest="/agent-manifest.json"></agentic-web-widget>
```

| Attribute | Meaning |
|---|---|
| `manifest` | Manifest URL (first network) or network URL (`/agents/my_network`) |
| `mode` | `floating` (default) or `inline` (set `--agw-inline-height`) |
| `title` | Header label (defaults to the manifest `brand`) |
| `open` | Start expanded |
| `prompts` | JSON array of quick prompts (defaults to `widget.quickPrompts`, then `sample_queries`) |
| `webmcp` | `off` to skip `navigator.modelContext` registration |

- Events (they bubble and are composed): `agentic:ready`, `agentic:telemetry`, `agentic:error`, `agentic:open`, `agentic:close`.
- Method: `element.send(text)`.

**Site actions** (`site-actions.js`, same origin only; list each name in `actions.agentTools`, and the runtime exposes it as `website_<name>`):

```js
export const actions = [
  { name: 'add_note', description: 'Append a note', effect: 'write',
    inputSchema: { type: 'object', required: ['text'], properties: { text: { type: 'string' } } },
    destinations: args => [],
    preview: (args, state) => [{ op: '+', path: 'notes[]', value: args.text }],
    handler: async (args, { expectedStateVersion }) => { /* check the version, then mutate */ } }
];
```

Starter kit: ask MeshGate to *Export a starter bundle* and you get a zip of a small working agentic site. The organizers' official check passes on it (tested on 26 December 2026, on the same local server as MeshGate).

---

## Deploy

- **GitHub Pages:** deployment is manual. First enable *Settings → Pages → Source: GitHub Actions*, then run **Actions → Deploy MeshGate to GitHub Pages → Run workflow** (`gh workflow run pages.yml`). The workflow runs `node scripts/check.mjs`, then publishes. To redeploy automatically later, add a `push` trigger to `.github/workflows/pages.yml`. The workflow also writes full web addresses into `links.json`, the agent cards and `llms.txt`, so everything works in a sub-folder such as `/meshgate/`. Pages serves JSON with `Access-Control-Allow-Origin: *`.
- **Netlify:** drag the folder in. `_headers` sets CORS and content types.
- **Vercel:** `vercel.json` sets CORS and disables clean URLs.
- **Netlify or Vercel:** to get full addresses there too, run `node scripts/publish-links.mjs <copy of the site> <its address>` on a copy before you upload it.
- After deploying, run `/self-test.html` on the live site; §6.1 turns from warn to pass over HTTPS. Then run the organizers' check on the live address.

## Known limitations
- A peer's own peer links (nested hops) are not mounted. Each hop would need its own consent flow.
- MCP OAuth/SSO authentication is not implemented; only servers that need no credentials can be called.
- The Atlas reflects MeshGate's checker; scores are informational, and any site can be re-audited live.
- Actions that belong to another site run only on that site. MeshGate connects to its agents, lists those actions as unavailable, and does not run them.
- In Sandbox Mode there is no AI model, so most outside sites can only show what they publish about themselves. A real answer needs an AI key.
- Sandbox Mode is a deterministic imitation built for demos. Real-model behaviour depends on the provider you configure.
- No real AI provider has been tried yet. Requests were checked against a strict local stand-in and the organizers' scripted model.

## License

MIT. See `LICENSE`.
