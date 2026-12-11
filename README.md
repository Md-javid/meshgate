# MeshGate

**Open Agentic Website · Peer-Linking Federation Hub · MVP Profile Conformance Lab**

MeshGate is a 100% client-side, static-hostable website built for the Cognizant Open Agentic Web Challenge. It follows the official [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md), Profile 0.3, which is accepted as identical to 0.2.

- **It is an agentic website.** It publishes the official files (`agent-manifest.json`, a resolved Neuro SAN network and `links.json`), runs a three-agent network in the visitor's browser, and exposes site actions that declare whether they read or write.
- **It is a federation hub.** It audits, approves, loads and uses *other* agentic networks by network URL, with consent before any contact, a private-data firewall and tamper-checked confirmations.
- **It is a community toolkit.** It ships a one-line `<agentic-web-widget>`, a conformance checker you can use in the browser or from the command line, a spec §6 self-test page, and a starter-kit generator.

There is no backend and no build step.

> Proof of interoperability: the self-test page loads the **official Cognizant example** (`little_oven_pizza`, served from raw.githubusercontent.com) as a real second-origin peer and passes all spec §6 checks against it. The command-line auditor scores that example **96/100**.

---

## Quick start

```bash
npx serve .          # or: npm start
```

Open the printed URL (usually `http://localhost:3000`). `file://` does not work, because ES modules and `fetch` need HTTP.

| Page | What it is |
|---|---|
| `/index.html` | Command center: registry, agent workspace, telemetry, manifests, **Governance**, embed |
| `/self-test.html` | Runs the spec's seven interoperability checks (§6) live, with evidence |
| `/peers/pizza-site/` and `/peers/travel-site/` | Stand-alone sample peers using the embeddable widget |
| `/llms.txt`, `/.well-known/agent-card.json` | Agent-readable site summary and A2A agent card |

### Two-minute tour (Sandbox Mode, no keys needed)

| # | Click | What you will see |
|---|---|---|
| 01 | **Audit the pizza peer site** | A **consent prompt** first; nothing is fetched until you allow it. Then an Orchestrator → Conformance Auditor handoff and a 14-check report (**100/100**). |
| 02 | **Register the travel site as a peer** | A CRUSE form, then a confirmation card showing the destination, the `write` effect, a diff and a `v#` state lock. Click **Simulate concurrent edit**, then **Approve**: it is blocked. **Re-propose**, approve, and the registry advances (travel scores **71/100**). |
| 03 | **Link pizza peer & order a margherita** | Contact consent → peer approval → the network mounts. Chat shows the private-data filter (only `delivery_postcode` crosses). A gated order draft follows, and a **receipt** appears in Governance. |
| 04 | **Export a starter bundle** | A form, then a zip of a new site in the official file shapes |

Then open **Governance** and tick *Test: stall the next write* before approving any write. It is reported as **unknown outcome** and never retried.

---

## What is in the box

```
.
├── index.html · styles.css · app.js      3-pane command center + Governance tab
├── self-test.html · selftest.js          spec §6 interoperability self-test
├── agent-manifest.json                   networks[{name, front_man, hocon}], llm_router, peer policy, actions, discovery
├── meshgate.network.json                 resolved Neuro SAN network (orchestrator, auditor, executor) with allow rules + limits
├── links.json                            {version, networks: {meshgate: {pizza, travel}}}
├── agent-mcp.json                        nsdeploy-agent-mcp/v1 descriptor (no MCP facade on static hosting)
├── llms.txt · .well-known/agent-card.json  agent-readable summary + A2A card
├── site-actions.js                       site actions (name, description, inputSchema, effect, handler) + stateVersion lock
├── runtime/
│   ├── agentic-runtime.js                boot(), agent loop, routers (BYOK + site default + mock), Sandbox engine,
│   │                                     CRUSE, peer linking, governance (receipts, limits, unknown outcome, sly_data), chat view
│   ├── consent.js                        consent before contact: per-destination grants, policy, ledger
│   ├── network.js                        network URL parsing, exact-name selection, fail-closed validation
│   ├── mvp-checker.js                    14-check conformance checker (browser + Node)
│   ├── json-schema.js                    argument validation
│   └── runtime-styles.js                 runtime UI styles (document or Shadow DOM)
├── components/agentic-web-widget.js      <agentic-web-widget> Shadow-DOM Web Component
├── scripts/audit.mjs                     CLI auditor:  node scripts/audit.mjs <network-url> [--min=75] [--json]
├── scripts/check.mjs                     repo validator used by CI
├── peers/pizza-site/                     forno_pizza: conformant sample peer (+ llms.txt, agent card)
├── peers/travel-site/                    atlas_travel: sample peer with deliberate gaps
├── selftest/invalid/                     invalid network fixture (must be rejected)
├── .github/workflows/pages.yml           validate + deploy to GitHub Pages
└── serve.json · _headers · vercel.json · .nojekyll · package.json · LICENSE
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
| **Tenet 3:** pluggable inference (§4) | Order: your BYOK key → the site's `llm_router.base_url` → the browser mock (`mock: true`). Providers: any OpenAI-compatible URL (e.g. Otari), Gemini, OpenAI, Anthropic, OpenRouter. |
| Keys stay in the browser and never reach peers (§4) | `sessionStorage` only, attached only to the chosen router. Self-test §6.5 records every request to prove it. |
| A peer's router cannot override the caller's (§4) | A peer's `llm_router` is informational only (self-test §6.5) |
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

### The conformance checker (14 checks, 0–100)

| ID | Area | Check | Weight |
|---|---|---|---|
| T1.1 | Tenet 1 | `agent-manifest.json` reachable at the site base | 8 |
| T1.2 | Tenet 1 | Network entry with exact `name`, `front_man`, `hocon` | 8 |
| T1.3 | Tenet 1 | Network definition valid before any model call | 12 |
| T1.4 | Tenet 1 | Agents declare `function.description` and `parameters` | 8 |
| T1.5 | Tenet 1 | `links.json` maps symbolic links to network URLs | 8 |
| T2.1 | Tenet 2 | Declarative only: no unsupported executable definitions | 6 |
| T2.2 | Tenet 2 | Site actions and tools declare `effect` | 8 |
| T2.3 | Tenet 2 | `allowed_peers` / `peer_policy` declared | 6 |
| T2.4 | Tenet 2 | `max_steps` declared | 6 |
| T3.1 | Tenet 3 | `llm_router` declared without credentials | 10 |
| S.1 | Security | CORS: cross-origin readable (the CLI checks the real header) | 5 |
| S.2 | Security | HTTPS (loopback allowed for development) | 5 |
| S.3 | Security | No credentials in public artifacts | 6 |
| D.1 | Discovery | Descriptions, sample queries and discovery files for agents | 4 |

- A pass earns the full weight and a warn earns half.
- Grades: A ≥ 90, B ≥ 75, C ≥ 60, D ≥ 40.
- Registration needs a score of at least 40 **and** a loadable network.
- The weights are MeshGate's own; the rules come from the spec's MUST and SHOULD requirements. Run the official validation script alongside once Cognizant publishes it.

```bash
node scripts/audit.mjs https://raw.githubusercontent.com/cognizant-ai-labs/agentic-web/main/examples/marrow_point_pizza_agentified/little_oven_pizza
node scripts/audit.mjs https://your-site.example/agents/your_network --min=75 --json
```

---

## Governance layer

Agents are not allowed to do everything. The runtime, not the model, enforces each rule, and all of them are visible in the **Governance** tab.

| Rule | Behaviour |
|---|---|
| **Consent before contact** | Before any request to another site, a prompt shows the destination, purpose and requester: Deny, Allow once (30 s), or Allow for this session. Nothing is fetched while you decide, and nothing contacts peers on page load. Remote actions declare their `destinations`, so the prompt comes *before* the confirmation card. |
| **Strict mode** (default on) | Other site folders on the same origin count as separate sites, so the consent gate is visible on a single static host |
| **Site policy** | `peer_policy.deny_origins` blocks destinations outright; `mode: "closed"` limits contact to `allowed_peers`. A policy can only narrow, never widen, what is allowed. |
| **Read / write / irreversible** | Reads run immediately. Writes wait for a confirmation card locked to `stateVersion`. |
| **Private-data firewall** | Only fields named in `allow.to_downstream.sly_data` cross a site boundary. The chat and the Governance tab show exactly what was forwarded and withheld. |
| **Tamper check** | SHA-256 over tool, arguments, destination and state lock, taken when shown and re-checked at approval (`PROPOSAL_MISMATCH`) |
| **Unknown outcome** | A write with no reply in time → `OUTCOME_UNKNOWN`, never retried; a late reply is logged on the receipt |
| **Limits** | Steps, handoffs, tool calls, remote calls and turn time per turn, plus cycle detection |
| **Receipts** | Every approved, cancelled, failed or unknown write records receipt ID, proposal ID, request ID, destination, effect, argument digest, state versions and outcome |
| **Key isolation** | Peers run on your adapter. Your key goes only to your chosen router. |

---

## Inference (Tenet 3)

| Order | Source | When |
|---|---|---|
| 1 | **Your key (BYOK)** | You saved a provider in settings. Options: any OpenAI-compatible URL (Otari `https://api.otari.ai/api/v1`, local `http://localhost:11434/v1`, your proxy), Gemini, OpenAI, Anthropic (`anthropic-dangerous-direct-browser-access`), OpenRouter. |
| 2 | **Site default router** | `llm_router.base_url` is set (an OpenAI-compatible router the site pays for). With `requires_key: true` and no visitor key, the runtime stops with a clear setup error. |
| 3 | **Browser mock** | `llm_router.mock: true`. This is MeshGate's default: a deterministic engine that still runs real handoffs, tools, CRUSE, confirmations and peer audits. |

- Keys live in `sessionStorage` for the current tab only. **Clear Key** removes them.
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

Starter kit: ask MeshGate to *Export a starter bundle* and you get a zip that already passes the checker's structural checks.

---

## Deploy

- **GitHub Pages:** push to `main`. `.github/workflows/pages.yml` runs `node scripts/check.mjs`, then publishes the site. Enable *Settings → Pages → Source: GitHub Actions* once. Pages serves JSON with `Access-Control-Allow-Origin: *`.
- **Netlify:** drag the folder in. `_headers` sets CORS and content types.
- **Vercel:** `vercel.json` sets CORS and disables clean URLs.
- After deploying, update the relative `url` fields in `.well-known/agent-card.json` if you want absolute URLs. Then run `/self-test.html` on the live site; §6.1 turns from warn to pass over HTTPS.

## Known limitations
- Handoffs **transfer** the turn rather than returning a delegated result to the caller.
- MCP server execution is not implemented. MCP references are validated and reported as unavailable.
- A peer's own peer links (nested hops) are not mounted.
- Sandbox Mode is a deterministic imitation built for demos. Real-model behaviour depends on the provider you configure.
- The judging criteria were not reviewed (the Devpost page could not be fetched automatically).

## License

MIT. See `LICENSE`.
