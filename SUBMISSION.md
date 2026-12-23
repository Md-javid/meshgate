# MeshGate: Submission Summary

**One line:** MeshGate is a static, client-side agentic website that audits the *whole* Agentic Web, safely connects other agentic sites under governance you can see and control, and gives every builder the tools to verify their own.

## The problem
The Worldwide Agentic Web lets one site's agents load another site's agent network in the visitor's browser. That raises four questions every visitor and builder will have:

1. **Is this site conformant?** Will its network load, and does it follow the profile?
2. **Is it safe to let it in?** What if its instructions are malicious? Who gets contacted, what data leaves, and what can change?
3. **Who is in control?** Can I, the visitor, set my own limits, and see afterwards exactly what happened?
4. **How healthy is the ecosystem?** Which sites work, what do they get wrong, and who links to whom?

## What makes MeshGate notable

| | |
|---|---|
| **Ask any agentic site** | Say what you need in plain words. MeshGate finds a matching site, you approve it, and your agent gets an answer from its agent. A **site-to-site card** shows what was and was not shared. On 23 December 2026, 237 of 250 listed sites could be connected. |
| **Agentic Web Atlas** | All **250** sites on the official list are audited nightly by a GitHub Action. The Atlas shows a scoreboard, the most common gaps, a federation map (401 links between listed sites), and a **free README badge for every team**. The auditor agent can answer "Which sites rank highest?". |
| **Red-team lab** | A deliberately malicious fixture site (Coupon Cascade) attacks MeshGate in 8 ways. **All 8 are blocked**, each with evidence: injection screening, tool scoping, the private-data and credential egress guards, origin containment, hand-off rules, write gating, and router isolation. |
| **Visitor-owned rules** | Minimum peer score, never-share fields, a personal block list, and deny-new-sites. They can only narrow site policy. A downloadable **session report** with a **SHA-256 hash-chained receipt log** shows everything that happened; editing any receipt breaks the chain. |
| **Spec-complete runtime** | Neuro SAN networks, exact-name peer loading, consent before contact, **true agent-to-agent delegation with results returned**, **real MCP tool calls** (Streamable HTTP, approved before discovery), CRUSE components, unknown-outcome handling, and pluggable inference. |
| **Proven interoperability** | `/self-test.html` runs all seven spec §6 checks live against **Cognizant's own example network** on a second origin. The CLI scores that example 96/100. |

## Evidence it works
- **Interoperability:** the self-test passes §6.2–§6.7 against `little_oven_pizza` from raw.githubusercontent.com. §6.1 is a warn on localhost and passes on HTTPS.
- **Ecosystem audit:** 250 sites audited, 232 loadable, average 95/100, 401 federation edges (22 December 2026).
  - The injection check (S.4) is negation-aware.
  - It produced **zero false positives** across the 114 real sites listed when it was tuned. Protective rules such as "never include API keys" are recognised as safe.
- **Red team:** 8 attacks, 8 blocked. `node scripts/audit.mjs …/peers/evil-site/coupon_cascade` flags S.3 and S.4, and the grade is capped at D.
- **Governance:** consent, rules, egress blocks, unknown outcomes and receipts were all exercised in the browser. The receipt chain verifies, and editing a receipt breaks it.
- **MCP:** a real MCP server (`scripts/demo-mcp-server.mjs`) was discovered after consent.
  - The read tool ran directly.
  - The write tool waited for confirmation, then produced a receipt.
  - With the server stopped, calls fail closed.
- **Quality gates:** `node scripts/check.mjs` validates every network, including fixtures that must be rejected. CI runs it before each deploy.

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

## Demo video script (about 3 minutes)

| Time | Show | Say |
|---|---|---|
| 0:00 | Atlas page | "This is every site on the official Agentic Web list, audited last night. 250 sites, where they fall short, and who links to whom." |
| 0:15 | *Find a site that checks car recalls*, pick, approve, the site-to-site card | "I say what I need. MeshGate finds a site, I approve it, and my agent asks its agent. This card shows what was shared: nothing private." |
| 0:25 | Command center: *Audit the pizza peer site*, then the consent prompt | "MeshGate itself is an agentic site. Nothing is fetched until I allow it. The Orchestrator delegates to the Auditor and gets the answer back." |
| 0:50 | *Register travel*, *Simulate concurrent edit*, *Approve* | "Writes need my approval and are locked to the state I reviewed. A concurrent edit makes approval fail safely." |
| 1:15 | *Link pizza & order*, the privacy notice | "Only my postcode crosses to the peer. My name and loyalty ID never leave." |
| 1:35 | Red-team lab: *Launch attack* | "Now a malicious site. Its instructions try to hijack tools, steal my data and key, and swap my AI. Eight attacks, eight blocked." |
| 2:10 | Governance: *Your rules*, min score 80, link travel, download report | "I set my own rules. Travel is refused, and my session report has a hash-chained receipt log." |
| 2:35 | Self-test with the official Cognizant example | "All seven interoperability checks, live, against Cognizant's own example on another origin." |
| 2:50 | MCP helpdesk (server running) | "And real MCP tools: discovered only after consent, with writes confirmed." |

## Submission checklist (the remaining steps need your accounts)
- [x] Code pushed to GitHub (`Md-javid/meshgate`).
- [ ] Enable *Settings → Pages → Source: GitHub Actions*. The workflow validates and deploys, and the nightly Atlas workflow keeps the data fresh.
- [ ] Open the deployed `/self-test.html` and run it. Confirm §6.1 is now **pass** (HTTPS) and save a screenshot.
- [ ] Optionally set a BYOK key (for example Otari with an OpenAI-compatible model) and tick the BYOK option so §6.2 shows the user-selected path.
- [ ] Record the video using the script above.
- [ ] Fill in the Devpost form: repository, live link, video, and this summary.
- [ ] Open a pull request adding the live MeshGate URL to `docs/agentic_websites.md` in `cognizant-ai-labs/agentic-web`.
- [ ] When Cognizant publishes its validation script, run it against the live site.

## Honest limitations
- A peer's own peers (nested hops) are not mounted.
- MCP OAuth/SSO is not implemented; only servers that need no credentials can be called.
- Sandbox Mode is a deterministic imitation built for zero-key demos. Real-model quality depends on the provider you configure.
- Atlas scores reflect MeshGate's checker, whose weights are its own interpretation of the spec's MUST and SHOULD rules.
