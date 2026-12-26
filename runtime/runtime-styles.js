export const RUNTIME_CSS = `
:root, :host {
  --agw-bg: #0A0A0B;
  --agw-panel: #141416;
  --agw-panel-2: #1A1A1D;
  --agw-panel-3: #202024;
  --agw-border: #27272A;
  --agw-border-strong: #3F3F46;
  --agw-text: #EDEDEF;
  --agw-muted: #A1A1AA;
  --agw-dim: #71717A;
  --agw-accent: #FAFAFA;
  --agw-ok: #5BB98B;
  --agw-warn: #E0B341;
  --agw-fail: #E5484D;
  --agw-info: #8AA4C8;
  --agw-radius: 6px;
  --agw-sans: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --agw-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.agw-chat, .agw-modal-layer, .agw-report, .agw-settings, .agw-boot-error {
  font-family: var(--agw-sans);
  color: var(--agw-text);
  font-size: 13.5px;
  line-height: 1.55;
  box-sizing: border-box;
}
.agw-chat *, .agw-modal-layer *, .agw-report *, .agw-settings * { box-sizing: border-box; }
.agw-chat { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--agw-bg); }
.agw-log { flex: 1; min-height: 0; overflow-y: auto; padding: 18px 18px 8px; display: flex; flex-direction: column; gap: 12px; scroll-behavior: smooth; }
.agw-log > * { flex-shrink: 0; }
.agw-log::-webkit-scrollbar,.agw-modal-body::-webkit-scrollbar { width: 8px; }
.agw-log::-webkit-scrollbar-thumb, .agw-modal-body::-webkit-scrollbar-thumb { background: var(--agw-border); border-radius: 8px; }
.agw-msg { display: flex; flex-direction: column; gap: 4px; max-width: 100%; }
.agw-user { align-items: flex-end; }
.agw-user .agw-bubble { background: var(--agw-panel-3); border: 1px solid var(--agw-border-strong); max-width: 82%; white-space: pre-wrap; word-break: break-word; }
.agw-bubble { background: var(--agw-panel); border: 1px solid var(--agw-border); border-radius: var(--agw-radius); padding: 9px 12px; max-width: 100%; overflow-wrap: anywhere; }
.agw-msg-head { display: flex; align-items: center; gap: 8px; font-size: 11px; }
.agw-agent-tag { font-family: var(--agw-mono); font-size: 10.5px; letter-spacing: .04em; text-transform: uppercase; color: var(--agw-muted); display: inline-flex; align-items: center; gap: 6px; }
.agw-agent-tag::before { content: ""; width: 6px; height: 6px; border-radius: 1px; background: var(--agw-kind, var(--agw-muted)); }
.agw-origin { font-family: var(--agw-mono); font-size: 10.5px; color: var(--agw-dim); }
.agw-kind-orchestrator { --agw-kind: #EDEDEF; }
.agw-kind-auditor { --agw-kind: #8AA4C8; }
.agw-kind-executor { --agw-kind: #C8A98A; }
.agw-kind-peer { --agw-kind: #5BB98B; }
.agw-kind-agent { --agw-kind: #A1A1AA; }
.agw-md p { margin: 0 0 6px; }
.agw-md p:last-child { margin-bottom: 0; }
.agw-md ul, .agw-md ol { margin: 4px 0 6px; padding-left: 18px; }
.agw-md li { margin: 2px 0; }
.agw-md h4 { margin: 8px 0 4px; font-size: 13px; }
.agw-md code, .agw-mono { font-family: var(--agw-mono); font-size: 12px; }
.agw-md code { background: var(--agw-panel-3); border: 1px solid var(--agw-border); border-radius: 3px; padding: 0 4px; }
.agw-md a { color: var(--agw-text); text-decoration: underline; text-underline-offset: 2px; text-decoration-color: var(--agw-border-strong); }
.agw-md strong { color: var(--agw-accent); font-weight: 600; }
.agw-dim { color: var(--agw-dim); }
.agw-handoff { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 11.5px; color: var(--agw-dim); padding: 2px 0; }
.agw-pill { display: inline-flex; align-items: center; gap: 6px; font-family: var(--agw-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: .04em; color: var(--agw-text); border: 1px solid var(--agw-border-strong); border-radius: 999px; padding: 2px 9px; background: var(--agw-panel); }
.agw-pill::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--agw-kind, var(--agw-muted)); }
.agw-arrow { font-family: var(--agw-mono); color: var(--agw-muted); }
.agw-handoff-reason { flex-basis: 100%; padding-left: 2px; font-size: 11.5px; }
.agw-delegate .agw-arrow, .agw-return .agw-arrow { color: var(--agw-info); }
.agw-return .agw-tool-k { color: var(--agw-ok); }
.agw-return-bad .agw-tool-k, .agw-return-bad .agw-arrow { color: var(--agw-fail); }
.agw-tool { border: 1px solid var(--agw-border); border-radius: var(--agw-radius); background: var(--agw-panel); font-size: 12px; }
.agw-exchange { border-color: color-mix(in srgb, var(--agw-ok) 40%, var(--agw-border)); }
.agw-exchange-bad { border-color: var(--agw-fail); }
.agw-exchange strong { color: var(--agw-text); font-weight: 600; }
.agw-tool > summary { list-style: none; display: flex; align-items: center; gap: 8px; padding: 6px 10px; cursor: pointer; flex-wrap: wrap; }
.agw-tool > summary::-webkit-details-marker { display: none; }
.agw-tool > summary::after { content: "+"; margin-left: auto; font-family: var(--agw-mono); color: var(--agw-dim); }
.agw-tool[open] > summary::after { content: "−"; }
.agw-tool-k { font-family: var(--agw-mono); font-size: 10.5px; color: var(--agw-dim); text-transform: uppercase; letter-spacing: .05em; }
.agw-tool-name { font-family: var(--agw-mono); font-size: 12px; color: var(--agw-text); }
.agw-badge { font-family: var(--agw-mono); font-size: 9.5px; letter-spacing: .06em; text-transform: uppercase; border: 1px solid var(--agw-border-strong); border-radius: 3px; padding: 0 5px; color: var(--agw-muted); line-height: 16px; }
.agw-badge-gated { color: var(--agw-warn); border-color: color-mix(in srgb, var(--agw-warn) 45%, transparent); }
.agw-badge-ro { color: var(--agw-ok); border-color: color-mix(in srgb, var(--agw-ok) 45%, transparent); }
.agw-badge-peer { color: var(--agw-info); border-color: color-mix(in srgb, var(--agw-info) 45%, transparent); }
.agw-tool-status { font-family: var(--agw-mono); font-size: 10.5px; color: var(--agw-muted); }
.agw-tool-status.agw-ok { color: var(--agw-ok); }
.agw-tool-status.agw-err { color: var(--agw-fail); }
.agw-tool-body { border-top: 1px solid var(--agw-border); padding: 8px 10px; display: grid; gap: 6px; }
.agw-sub { font-family: var(--agw-mono); font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: var(--agw-dim); }
.agw-json { margin: 0; font-family: var(--agw-mono); font-size: 11.5px; line-height: 1.5; color: var(--agw-muted); background: var(--agw-bg); border: 1px solid var(--agw-border); border-radius: 4px; padding: 8px 10px; overflow: auto; max-height: 260px; white-space: pre; }
.j-k { color: #D4D4D8; }
.j-s { color: #9BC2A8; }
.j-n { color: #C8A98A; }
.j-b { color: #8AA4C8; }
.j-z { color: #71717A; }
.agw-typing { display: flex; align-items: center; gap: 8px; padding: 4px 18px 6px; font-family: var(--agw-mono); font-size: 11px; color: var(--agw-dim); }
.agw-typing[hidden] { display: none; }
.agw-dots { display: inline-flex; gap: 3px; }
.agw-dots i { width: 4px; height: 4px; background: var(--agw-muted); border-radius: 1px; animation: agw-blink 1s infinite ease-in-out; }
.agw-dots i:nth-child(2) { animation-delay: .15s; }
.agw-dots i:nth-child(3) { animation-delay: .3s; }
@keyframes agw-blink { 0%, 100% { opacity: .2; } 50% { opacity: 1; } }
.agw-quick { display: flex; gap: 6px; padding: 8px 18px 0; overflow-x: auto; scrollbar-width: none; }
.agw-quick::-webkit-scrollbar { display: none; }
.agw-quick-btn { flex: 0 0 auto; font: inherit; font-size: 12px; color: var(--agw-muted); background: var(--agw-panel); border: 1px solid var(--agw-border); border-radius: 4px; padding: 5px 10px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
.agw-quick-btn:hover { color: var(--agw-text); border-color: var(--agw-border-strong); }
.agw-quick-k { font-family: var(--agw-mono); font-size: 10.5px; color: var(--agw-dim); }
.agw-composer { display: flex; gap: 8px; padding: 10px 18px 16px; align-items: flex-end; }
.agw-input { flex: 1; resize: none; font: inherit; color: var(--agw-text); background: var(--agw-panel); border: 1px solid var(--agw-border); border-radius: var(--agw-radius); padding: 9px 12px; min-height: 40px; max-height: 160px; outline: none; }
.agw-input:focus { border-color: var(--agw-border-strong); }
.agw-btn { font: inherit; font-size: 12.5px; font-weight: 500; color: var(--agw-text); background: var(--agw-panel-2); border: 1px solid var(--agw-border-strong); border-radius: 4px; padding: 7px 12px; cursor: pointer; white-space: nowrap; }
.agw-btn:hover:not(:disabled) { background: var(--agw-panel-3); }
.agw-btn:disabled { opacity: .45; cursor: not-allowed; }
.agw-btn:focus-visible, .agw-quick-btn:focus-visible, .agw-icon-btn:focus-visible { outline: 1px solid var(--agw-accent); outline-offset: 2px; }
.agw-btn-primary { background: var(--agw-accent); color: #0A0A0B; border-color: var(--agw-accent); }
.agw-btn-primary:hover:not(:disabled) { background: #D4D4D8; }
.agw-btn-ghost { background: transparent; border-color: transparent; color: var(--agw-muted); }
.agw-btn-ghost:hover:not(:disabled) { color: var(--agw-text); background: var(--agw-panel-2); }
.agw-btn-danger { color: var(--agw-fail); border-color: color-mix(in srgb, var(--agw-fail) 45%, transparent); background: transparent; }
.agw-send { height: 40px; }
.agw-icon-btn { font: inherit; font-size: 16px; line-height: 1; width: 28px; height: 28px; display: grid; place-items: center; color: var(--agw-muted); background: transparent; border: 1px solid transparent; border-radius: 4px; cursor: pointer; }
.agw-icon-btn:hover { color: var(--agw-text); border-color: var(--agw-border); }
.agw-cruse, .agw-confirm { border: 1px solid var(--agw-border-strong); border-radius: var(--agw-radius); background: var(--agw-panel); padding: 12px; display: grid; gap: 10px; }
.agw-confirm-ask { display: grid; gap: 10px; min-width: 0; }
.agw-cruse-head, .agw-confirm-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.agw-cruse-k, .agw-confirm-k { font-family: var(--agw-mono); font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: var(--agw-dim); border: 1px solid var(--agw-border); border-radius: 3px; padding: 1px 6px; }
.agw-confirm-k { color: var(--agw-warn); border-color: color-mix(in srgb, var(--agw-warn) 40%, transparent); }
.agw-confirm-head code { font-family: var(--agw-mono); font-size: 12.5px; }
.agw-cruse-desc { margin: 0; color: var(--agw-muted); font-size: 12.5px; }
.agw-field { display: grid; gap: 4px; }
.agw-field label, .agw-field-label { font-size: 11.5px; color: var(--agw-muted); }
.agw-field label .req { color: var(--agw-warn); margin-left: 3px; }
.agw-field small { color: var(--agw-dim); font-size: 11px; }
.agw-field-input, .agw-cruse input:not([type=checkbox]), .agw-cruse select, .agw-cruse textarea { font: inherit; font-size: 13px; color: var(--agw-text); background: var(--agw-bg); border: 1px solid var(--agw-border); border-radius: 4px; padding: 7px 9px; outline: none; width: 100%; }
.agw-field-input:focus, .agw-cruse input:focus, .agw-cruse select:focus, .agw-cruse textarea:focus { border-color: var(--agw-border-strong); }
.agw-cruse input:disabled, .agw-cruse select:disabled, .agw-cruse textarea:disabled { opacity: .6; }
.agw-check-row { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--agw-muted); cursor: pointer; }
.agw-check-row input { accent-color: #EDEDEF; }
.agw-cruse-actions, .agw-confirm-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.agw-spacer { flex: 1; }
.agw-cruse-note { font-size: 11px; color: var(--agw-dim); flex: 1; min-width: 160px; }
.agw-cruse.is-locked { border-color: var(--agw-border); }
.agw-comp { display: grid; gap: 8px; min-width: 0; }
.agw-comp-form { display: grid; gap: 10px; }
.agw-comp-title { font-family: var(--agw-mono); font-size: 10.5px; letter-spacing: .06em; text-transform: uppercase; color: var(--agw-muted); }
.agw-choices { display: grid; gap: 6px; }
.agw-choice { font: inherit; text-align: left; color: var(--agw-text); background: var(--agw-bg); border: 1px solid var(--agw-border); border-radius: 4px; padding: 8px 10px; cursor: pointer; display: grid; gap: 1px; }
.agw-choice:hover:not(:disabled) { border-color: var(--agw-border-strong); background: var(--agw-panel-2); }
.agw-choice:disabled { cursor: default; opacity: .55; }
.agw-choice.is-picked { opacity: 1; border-color: var(--agw-ok); }
.agw-choice-t { font-weight: 500; font-size: 12.5px; }
.agw-choice-s, .agw-choice-m { font-size: 11px; color: var(--agw-dim); }
.agw-table-wrap { overflow-x: auto; }
.agw-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.agw-table th, .agw-table td { border: 1px solid var(--agw-border); padding: 5px 8px; text-align: left; vertical-align: top; }
.agw-table th { font-family: var(--agw-mono); font-size: 10.5px; color: var(--agw-dim); font-weight: 500; text-transform: uppercase; letter-spacing: .05em; }
.agw-info { display: grid; grid-template-columns: max-content 1fr; gap: 4px 12px; margin: 0; font-size: 12.5px; }
.agw-info dt { color: var(--agw-dim); }
.agw-info dd { margin: 0; overflow-wrap: anywhere; }
.agw-bars { display: grid; gap: 4px; }
.agw-bar-row { display: grid; grid-template-columns: minmax(60px, max-content) 1fr auto; gap: 8px; align-items: center; font-size: 12px; }
.agw-bar { height: 8px; background: var(--agw-border); border-radius: 2px; overflow: hidden; }
.agw-bar > span { display: block; height: 100%; background: var(--agw-muted); }
.agw-bar-v { font-family: var(--agw-mono); font-size: 11px; color: var(--agw-muted); }
.agw-submitted { font-family: var(--agw-mono); font-size: 11px; color: var(--agw-ok); }
.agw-confirm { border-color: color-mix(in srgb, var(--agw-warn) 40%, var(--agw-border)); }
.agw-confirm.is-ok { border-color: color-mix(in srgb, var(--agw-ok) 45%, var(--agw-border)); }
.agw-confirm.is-error { border-color: color-mix(in srgb, var(--agw-fail) 50%, var(--agw-border)); }
.agw-confirm.is-cancelled { border-color: var(--agw-border); opacity: .85; }
.agw-confirm.is-unknown { border-color: color-mix(in srgb, var(--agw-warn) 60%, var(--agw-border)); }
.agw-confirm.is-unknown .agw-confirm-outcome { color: var(--agw-warn); }
.agw-confirm-meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }
.agw-meta { border: 1px solid var(--agw-border); border-radius: 4px; padding: 6px 8px; background: var(--agw-bg); min-width: 0; }
.agw-meta-k { display: block; font-family: var(--agw-mono); font-size: 9.5px; text-transform: uppercase; letter-spacing: .07em; color: var(--agw-dim); }
.agw-meta-v { display: block; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.agw-lock { font-family: var(--agw-mono); }
.agw-lock.is-stale { color: var(--agw-warn); }
.agw-diff { border: 1px solid var(--agw-border); border-radius: 4px; background: var(--agw-bg); font-family: var(--agw-mono); font-size: 11.5px; overflow-x: auto; }
.agw-diff-line { display: grid; grid-template-columns: 18px minmax(90px, auto) 1fr; gap: 8px; padding: 4px 8px; border-bottom: 1px solid var(--agw-border); white-space: nowrap; }
.agw-diff-line:last-child { border-bottom: 0; }
.agw-op { font-weight: 700; }
.agw-op-add .agw-op { color: var(--agw-ok); }
.agw-op-del .agw-op { color: var(--agw-fail); }
.agw-op-mod .agw-op, .agw-op-out .agw-op { color: var(--agw-warn); }
.agw-op-err .agw-op { color: var(--agw-fail); }
.agw-path { color: var(--agw-text); }
.agw-val { color: var(--agw-muted); overflow: hidden; text-overflow: ellipsis; }
.agw-payload > summary { cursor: pointer; font-family: var(--agw-mono); font-size: 10.5px; color: var(--agw-dim); text-transform: uppercase; letter-spacing: .06em; }
.agw-payload[open] > summary { margin-bottom: 6px; }
.agw-confirm-outcome { font-family: var(--agw-mono); font-size: 11.5px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.agw-confirm-outcome[hidden] { display: none; }
.agw-confirm.is-ok .agw-confirm-outcome { color: var(--agw-ok); }
.agw-confirm.is-error .agw-confirm-outcome { color: var(--agw-fail); }
.agw-confirm.is-cancelled .agw-confirm-outcome { color: var(--agw-muted); }
.agw-notice { border: 1px dashed var(--agw-border-strong); border-radius: var(--agw-radius); padding: 8px 12px; font-size: 12.5px; color: var(--agw-muted); display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.agw-notice > span { flex: 1; min-width: 180px; }
.agw-notice p { margin: 0; }
.agw-notice.agw-error { border-color: color-mix(in srgb, var(--agw-fail) 55%, transparent); color: #F1A9AB; }
.agw-notice.agw-warn { border-color: color-mix(in srgb, var(--agw-warn) 55%, transparent); }
.agw-notice.agw-ok { border-color: color-mix(in srgb, var(--agw-ok) 55%, transparent); }
.agw-report { border: 1px solid var(--agw-border); border-radius: var(--agw-radius); background: var(--agw-panel); overflow: hidden; }
.agw-report-head { display: flex; gap: 12px; padding: 12px; align-items: center; }
.agw-score { flex: 0 0 auto; display: grid; grid-template-columns: auto auto; grid-template-rows: auto auto; column-gap: 2px; align-items: end; border: 1px solid var(--agw-border-strong); border-radius: 4px; padding: 6px 10px; min-width: 82px; background: var(--agw-bg); }
.agw-score-n { font-family: var(--agw-mono); font-size: 26px; font-weight: 600; line-height: 1; color: var(--agw-tone); }
.agw-score-d { font-family: var(--agw-mono); font-size: 11px; color: var(--agw-dim); }
.agw-score-g { grid-column: 1 / -1; font-family: var(--agw-mono); font-size: 10px; letter-spacing: .08em; color: var(--agw-muted); text-transform: uppercase; }
.agw-tone-ok { --agw-tone: var(--agw-ok); }
.agw-tone-warn { --agw-tone: var(--agw-warn); }
.agw-tone-fail { --agw-tone: var(--agw-fail); }
.agw-report-meta { min-width: 0; display: grid; gap: 2px; }
.agw-report-name { font-weight: 600; }
.agw-report-meta .agw-mono { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
.agw-report-sum { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
.agw-chip { font-family: var(--agw-mono); font-size: 10px; border: 1px solid var(--agw-border); border-radius: 3px; padding: 0 6px; line-height: 17px; color: var(--agw-muted); }
.agw-chip-pass { color: var(--agw-ok); }
.agw-chip-warn { color: var(--agw-warn); }
.agw-chip-fail { color: var(--agw-fail); }
.agw-meter { height: 2px; background: var(--agw-border); }
.agw-meter > span { display: block; height: 100%; background: var(--agw-tone); }
.agw-checks { display: grid; }
.agw-check { display: grid; grid-template-columns: 44px 40px 1fr auto; gap: 8px; padding: 6px 12px; border-top: 1px solid var(--agw-border); align-items: start; font-size: 12px; }
.agw-check-st { font-family: var(--agw-mono); font-size: 10px; font-weight: 600; letter-spacing: .05em; padding-top: 1px; }
.agw-st-pass .agw-check-st { color: var(--agw-ok); }
.agw-st-warn .agw-check-st { color: var(--agw-warn); }
.agw-st-fail .agw-check-st { color: var(--agw-fail); }
.agw-check-id { font-family: var(--agw-mono); font-size: 11px; color: var(--agw-dim); padding-top: 1px; }
.agw-check-title { display: grid; gap: 1px; min-width: 0; }
.agw-check-title small { color: var(--agw-dim); font-size: 11px; overflow-wrap: anywhere; }
.agw-check-w { font-family: var(--agw-mono); font-size: 10.5px; color: var(--agw-dim); padding-top: 1px; }
.agw-modal-layer { position: fixed; inset: 0; z-index: 2147483600; display: grid; place-items: center; padding: 16px; background: rgba(5, 5, 6, .62); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: agw-fade .14s ease-out; }
.agw-modal-layer.agw-leaving { opacity: 0; transition: opacity .12s; }
@keyframes agw-fade { from { opacity: 0; } to { opacity: 1; } }
.agw-modal { width: min(560px, 100%); max-height: min(86vh, 860px); display: flex; flex-direction: column; background: rgba(20, 20, 22, .92); border: 1px solid var(--agw-border-strong); border-radius: 8px; box-shadow: 0 24px 64px rgba(0, 0, 0, .55); }
.agw-modal-wide { width: min(760px, 100%); }
.agw-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 14px 16px 10px; border-bottom: 1px solid var(--agw-border); }
.agw-modal-kicker { font-family: var(--agw-mono); font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: var(--agw-dim); margin-bottom: 2px; }
.agw-modal-title { font-size: 15px; font-weight: 600; }
.agw-modal-body { padding: 14px 16px; overflow-y: auto; display: grid; gap: 12px; }
.agw-modal-foot { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--agw-border); flex-wrap: wrap; }
.agw-section-label { font-family: var(--agw-mono); font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: var(--agw-dim); margin-bottom: -6px; }
.agw-list { display: grid; border: 1px solid var(--agw-border); border-radius: 4px; }
.agw-list-row { display: grid; grid-template-columns: 1fr auto; gap: 8px; padding: 7px 10px; border-top: 1px solid var(--agw-border); font-size: 12.5px; align-items: center; }
.agw-list-row:first-child { border-top: 0; }
.agw-list-row small { display: block; color: var(--agw-dim); font-size: 11px; }
.agw-list-row .agw-mono { font-size: 11px; color: var(--agw-muted); }
.agw-row-badges { display: flex; gap: 4px; flex-wrap: wrap; justify-content: flex-end; }
.agw-danger-label { color: var(--agw-fail); }
.agw-danger-list { border-color: color-mix(in srgb, var(--agw-fail) 50%, var(--agw-border)); }
.agw-danger-list .agw-list-row small { color: #F1A9AB; }
.agw-policy { font-size: 12px; color: var(--agw-muted); border-left: 2px solid var(--agw-border-strong); padding: 2px 0 2px 10px; }
.agw-ack { display: flex; gap: 8px; align-items: flex-start; font-size: 12.5px; color: var(--agw-warn); }
.agw-details > summary { cursor: pointer; font-size: 12px; color: var(--agw-muted); margin-bottom: 8px; }
.agw-settings { display: grid; gap: 12px; }
.agw-settings-row[hidden] { display: none; }
.agw-settings-note { font-size: 12px; color: var(--agw-muted); border: 1px solid var(--agw-border); border-radius: 4px; padding: 8px 10px; background: var(--agw-bg); }
.agw-settings-note p { margin: 0; }
.agw-settings-note code { font-family: var(--agw-mono); font-size: 11px; }
.agw-settings-actions { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
.agw-settings-status { font-size: 12px; min-height: 18px; color: var(--agw-muted); }
.agw-settings-status.is-error { color: var(--agw-fail); }
.agw-boot-error { display: grid; gap: 6px; padding: 18px; border: 1px solid color-mix(in srgb, var(--agw-fail) 50%, transparent); border-radius: var(--agw-radius); margin: 16px; color: var(--agw-text); background: var(--agw-panel); }
.agw-boot-error code { font-family: var(--agw-mono); font-size: 12px; color: #F1A9AB; overflow-wrap: anywhere; }
.agw-compact .agw-log { padding: 12px 12px 6px; }
.agw-compact .agw-composer { padding: 8px 12px 12px; }
.agw-compact .agw-quick { padding: 6px 12px 0; }
.agw-compact .agw-typing { padding: 2px 12px 4px; }
@media (max-width: 560px) {
  .agw-check { grid-template-columns: 40px 1fr auto; }
  .agw-check-id { display: none; }
  .agw-user .agw-bubble { max-width: 92%; }
}
@media (prefers-reduced-motion: reduce) {
  .agw-dots i, .agw-modal-layer { animation: none; }
  .agw-log { scroll-behavior: auto; }
}
`;
