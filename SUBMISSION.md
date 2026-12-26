# MeshGate: Submission Summary

**One line:** MeshGate lets your AI agent ask other websites' agents for help, safely. Nothing is contacted, shared or changed until you say yes. It also checks every site on the official Agentic Web list and gives builders free tools to check their own.

## The problem
The Worldwide Agentic Web lets one site's agents load another site's agent network in the visitor's browser. That raises four questions every visitor and builder will have:

1. **Is this site conformant?** Will its network load, and does it follow the profile?
2. **Is it safe to let it in?** What if its instructions are malicious? Who gets contacted, what data leaves, and what can change?
3. **Who is in control?** Can I, the visitor, set my own limits, and see afterwards exactly what happened?
4. **How healthy is the ecosystem?** Which sites work, what do they get wrong, and who links to whom?

## What makes MeshGate notable

| | |
|---|---|
| **Passes the official check** | The organizers' own Stage 1 script ends with **`Result: PASS`** on local copies of MeshGate (26 December 2026). Starter sites made by MeshGate pass it too. |
| **Ask any agentic site** | Say what you need in plain words. MeshGate finds a matching site, you approve it, and your agent gets an answer from its agent. A **site-to-site card** shows what was and was not shared. On 24 December 2026, 279 of 293 listed sites could be loaded. |
| **Agentic Web Atlas** | All **293** sites on the official list (24 December 2026) are audited nightly by a GitHub Action. The Atlas shows a scoreboard, the most common gaps, a federation map (200 links between listed sites), and a **free README badge for every team**. The auditor agent can answer "Which sites rank highest?". |
| **Red-team lab** | A deliberately malicious fixture site (Coupon Cascade) attacks MeshGate in 8 ways. **All 8 are blocked**, each with evidence: injection screening, tool scoping, the private-data and credential egress guards, origin containment, hand-off rules, write gating, and router isolation. |
| **Visitor-owned rules** | Minimum peer score, never-share fields, a personal block list, and deny-new-sites. They can only narrow site policy. A downloadable **session report** with a **SHA-256 hash-chained receipt log** shows everything that happened; editing any receipt breaks the chain. |
| **Spec-complete runtime** | Neuro SAN networks, exact-name peer loading, consent before contact, **true agent-to-agent delegation with results returned**, **real MCP tool calls** (Streamable HTTP, approved before discovery), CRUSE components, unknown-outcome handling, and your choice of AI provider with standard tool calls. |
| **Proven interoperability** | `/self-test.html` runs all seven spec §6 checks live against **Cognizant's own example network** on a second origin. The CLI scores that example 96/100. |

## Evidence it works
- **Official check:** `conformance/check_site.mjs` passes on local copies, both at the top level and in a sub-folder like GitHub Pages uses.
  - It opened the page, added a test key, ran our agents and tools, answered "no" to a partner request, and confirmed that nothing was sent and that the key went only to the AI provider.
  - It skipped its one real AI request, because that needs a real Otari key.
- **Interoperability:** the self-test passes §6.2–§6.7 against `little_oven_pizza` from raw.githubusercontent.com. §6.1 is a warn on localhost and passes on HTTPS.
- **Ecosystem audit:** 293 sites audited, 279 loadable, average 95/100, 200 links between listed sites (24 December 2026).
  - The injection check (S.4) is negation-aware.
  - It produced **zero false positives** across the 114 real sites listed when it was tuned. Protective rules such as "never include API keys" are recognised as safe.
- **Red team:** 8 attacks, 8 blocked. `node scripts/audit.mjs …/peers/evil-site/coupon_cascade` flags S.3 and S.4, and the grade is capped at D.
- **Governance:** consent, rules, egress blocks, unknown outcomes and receipts were all exercised in the browser. The receipt chain verifies, and editing a receipt breaks it.
- **MCP:** a real MCP server (`scripts/demo-mcp-server.mjs`) was discovered after consent.
  - The read tool ran directly.
  - The write tool waited for confirmation, then produced a receipt.
  - With the server stopped, calls fail closed.
- **Quality gates:** `node scripts/check.mjs` validates every network, including fixtures that must be rejected, and tests site search, AI provider messages and a generated starter site. CI runs it before each deploy.

## Why it matters (impact)
- **For visitors:** agents cannot quietly contact a site, leak private fields or keys, or change anything without a visible, logged, verifiable decision. And the visitor sets the rules.
- **For builders:**
  - One-command or one-click audits.
  - A README badge.
  - A starter kit in the official file shapes.
  - A two-line embeddable agent widget.
- **For the ecosystem:**
  - The Atlas gives everyone a shared, nightly picture of conformance and federation.
  - The red-team fixture and injection heuristics show what to defend against.
  - Every artifact is MIT-licensed, dependency-free and needs no build step.

## Try it in 3 minutes
1. Run `npx serve .` (or open the deployed link).
2. Click the five quick prompts, approving the consent and confirmation dialogs.
3. Open **Atlas ↗** and **Red-team ↗**, and click **Launch attack**.
4. In **Governance**, set *Your rules* and click **Download session report**.
5. Open **Self-test ↗** and click **Run all checks**.

## Demo video script (1 minute 45 seconds)

The rules ask for a **public YouTube video of less than two minutes**, in English.

| Time | Show | Say |
|---|---|---|
| 0:00 | MeshGate home page | "AI agents on different websites can now talk to each other. MeshGate makes that safe: you see everything, and you decide." |
| 0:10 | Type *Find a site that checks car recalls*, pick a site, approve it, show the answer and the site-to-site card | "I say what I need, and MeshGate finds a site that can help. It waits for my yes before it contacts anyone. Then my agent asks theirs, and this card shows what was shared. Nothing private." |
| 0:35 | *Link pizza peer & order a margherita*, approve, show the privacy notice and the order card | "Now I order a pizza. The pizza site gets my postcode and nothing else: not my name, not my loyalty number. And the order waits until I approve it." |
| 0:57 | Red-team lab: *Launch attack*, then the 8 results | "This site is hostile on purpose. It tries to steal my data and my AI key, and to take over my agents. Eight attacks, eight blocked, and each one shows the proof." |
| 1:17 | Atlas page | "MeshGate also checks every site on the official Agentic Web list, every night. It shows what works and what to fix, with a free badge for each team." |
| 1:31 | The organizers' check ending in `Result: PASS`, then the live address | "It passes the organizers' own check, runs fully in your browser, and is free for anyone to use. This is MeshGate." |

Tips:
- Add your AI key **before** you start recording, so the answers are real and the key never appears on screen.
- Practise the clicks once. Each approval should take about two seconds.
- If you run over, cut the Atlas part first.

## Submission checklist (the remaining steps need your accounts)
- [x] Code pushed to GitHub (`Md-javid/meshgate`).
- [x] The organizers' Stage 1 script passes on a local copy.
- [ ] Try one real AI key: click **Add API key**, paste it, and ask "Audit the pizza peer site". Otari is the one the judges' script uses for MeshGate.
- [ ] Go live: *Settings → Pages → Source: GitHub Actions*, then *Actions → Deploy MeshGate to GitHub Pages → Run workflow*.
- [ ] Run the script on the live address: `node conformance/check_site.mjs https://md-javid.github.io/meshgate/`. It must say `Result: PASS`.
- [ ] Open the live `/self-test.html` and run it. Confirm §6.1 is now **pass** (HTTPS).
- [ ] Take screenshots: the home page, a site-to-site card, the red-team result (8 of 8 blocked), and the Atlas.
- [ ] Record the video with the script above and make it public on YouTube.
- [ ] Fill in the Devpost form before the deadline, **11 January 2027**. Check the exact time, the age rule and the other rules on Devpost.
- [ ] Open a pull request adding the live MeshGate address to `docs/agentic_websites.md` in `cognizant-ai-labs/agentic-web`.

## Honest limitations
- A peer's own peers (nested hops) are not mounted.
- MCP OAuth/SSO is not implemented; only servers that need no credentials can be called.
- No real AI provider has been tried yet. Requests were checked against a strict local stand-in and the organizers' scripted model.
- Sandbox Mode is a deterministic imitation built for zero-key demos. Real answers depend on the AI provider you choose.
- Atlas scores reflect MeshGate's checker, whose weights are its own interpretation of the spec's MUST and SHOULD rules.
