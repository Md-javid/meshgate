# MeshGate: Submission Summary

**One line:** MeshGate is a static, client-side agentic website that audits, approves and safely connects other agentic websites, and gives the community the tools to build and verify their own.

## The problem
The Worldwide Agentic Web lets one site's agents load another site's agent network in the visitor's browser. That raises three questions every visitor and builder will have:

1. **Is this site conformant?** Will its network load, and does it follow the profile?
2. **Is it safe to let it in?** Who gets contacted, what data leaves, which actions can change things?
3. **How do I build one?** How do I publish the right files and prove they work?

## What MeshGate does

| Question | MeshGate's answer |
|---|---|
| Is it conformant? | A **14-check conformance checker** (browser and CLI), plus a **self-test page** that runs the spec's seven §6 interoperability checks live with evidence |
| Is it safe? | A **governance layer** enforced by the runtime, not the model. It covers consent before any contact, a private-data firewall, read/write/irreversible effects, tamper-checked confirmations locked to `stateVersion`, the unknown-outcome rule, execution limits, loop detection and receipts. |
| How do I build one? | A one-line **`<agentic-web-widget>`**, a **starter-bundle generator** in the official file shapes, `llms.txt` and an A2A agent card as examples, and a CI-ready repository validator |

It is also an agentic website itself:
- It publishes the official files: manifest `networks[]`, a resolved Neuro SAN network, `links.json`.
- Three agents (Orchestrator, Conformance Auditor, Workspace Executor) cooperate in the browser.
- Inference is pluggable: your key, the site's default router, or a built-in mock that needs no key.

## Evidence it works
- **Interoperates with the official example.** `/self-test.html` loads Cognizant's own `little_oven_pizza` network from raw.githubusercontent.com as a real second-origin peer. It passes §6.2 to §6.7; §6.1 is a warn on localhost and passes on HTTPS.
- **The CLI scores the official example 96/100.** Its only gap is that its JSON is served as `text/plain`.
  `node scripts/audit.mjs https://raw.githubusercontent.com/cognizant-ai-labs/agentic-web/main/examples/marrow_point_pizza_agentified/little_oven_pizza`
- MeshGate scores **100/100** on its own checker. The sample peers score 100 (pizza) and 71 (travel, which ships deliberate gaps so the auditor has findings to show).
- `node scripts/check.mjs` validates every network in the repository, including a deliberately broken fixture that must be rejected. CI runs it before every deploy.

## Why it matters (impact)
- **For visitors:** an agent can never quietly contact a site, leak private fields, or change state without a visible, reviewable, logged decision.
- **For builders:**
  - Audit any site in one command or one click.
  - Get a starter site that already has the right shape.
  - Add an agent to an existing static site with two lines of HTML.
- **For the ecosystem:** every artifact is reusable, MIT-licensed, has zero dependencies and needs no build step. That covers the checker, the consent manager, the network validator, the widget and the self-test.

## Try it in 2 minutes
1. Run `npx serve .` and open the printed URL (or the deployed link).
2. Click the four quick prompts above the chat box, approving the prompts as they appear.
3. Open the **Governance** tab to see consents, private-data forwards, limits and receipts.
4. Open **Self-test ↗** and click **Run all checks**, approving the two dialogs during check 4.

## Demo video script (about 3 minutes)

| Time | Show | Say |
|---|---|---|
| 0:00 | Command center | "MeshGate is an agentic website that also audits and safely connects other agentic websites, entirely in the browser." |
| 0:20 | Click *Audit the pizza peer site*, then the consent prompt | "Nothing is fetched until I allow it. The spec calls this consent before contact." |
| 0:40 | The 100/100 report | "Fourteen checks from the official spec, with evidence for each." |
| 1:00 | *Register the travel site*, *Simulate concurrent edit*, *Approve* | "Writes need my approval, and they are locked to the state version I reviewed. A concurrent edit makes approval fail safely." |
| 1:25 | *Link pizza & order*, the privacy notice, the order card | "The peer only gets the postcode. My name and loyalty ID never leave. The order is a draft I confirm." |
| 1:50 | Governance tab, the stall toggle, a write showing unknown outcome | "If a write times out, MeshGate says the outcome is unknown and never retries on its own. Every action gets a receipt." |
| 2:15 | Self-test with the official Cognizant example | "All seven interoperability checks, live, against Cognizant's own example network on another origin." |
| 2:40 | Embed tab and the CLI audit | "Any site can add this with two lines, and any team can audit itself from the command line." |

## Submission checklist (the remaining steps need your accounts)
- [ ] Create a GitHub repository, push this folder, then set *Settings → Pages → Source: GitHub Actions*. The included workflow validates and deploys.
- [ ] Open the deployed `/self-test.html` and run it. Confirm §6.1 is now **pass** (HTTPS) and save a screenshot.
- [ ] Optionally set a BYOK key (for example an Otari key with an OpenAI-compatible model) and tick the BYOK option so §6.2 also shows the user-selected path.
- [ ] Record the 3-minute video using the script above.
- [ ] Fill in the Devpost submission form: repository link, live link, video, and this summary.
- [ ] Open a pull request adding the live MeshGate URL to `docs/agentic_websites.md` in `cognizant-ai-labs/agentic-web`.
- [ ] When Cognizant publishes its validation script, run it against the live site and fix anything it reports.

## Honest limitations
- Handoffs transfer the turn rather than returning a delegated result to the caller.
- MCP servers are validated but not executed.
- A peer's own peers are not mounted.
- Sandbox Mode is a deterministic imitation built for zero-key demos. Real-model quality depends on the provider you configure.
- MeshGate's checker weights are its own interpretation of the spec's MUST and SHOULD rules.
