import { boot, injectStyles, h, modeLabel, modelLabel, onInferenceConfigChange, createInferenceSettingsForm } from '../runtime/agentic-runtime.js';

const COMPONENT_URL = import.meta.url;

const WIDGET_CSS = `
:host {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2147483000;
  font-family: var(--agw-sans);
  color: var(--agw-text);
}
:host([mode="inline"]) {
  position: relative;
  right: auto;
  bottom: auto;
  z-index: auto;
  display: block;
  height: var(--agw-inline-height, 620px);
}
:host([hidden]) { display: none; }
.wrap { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; height: 100%; }
.launcher {
  font: 500 13px/1 var(--agw-sans);
  color: #0A0A0B;
  background: var(--agw-accent);
  border: 1px solid var(--agw-accent);
  border-radius: 999px;
  height: 44px;
  padding: 0 16px 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  box-shadow: 0 10px 30px rgba(0, 0, 0, .45);
}
.launcher:focus-visible { outline: 2px solid var(--agw-accent); outline-offset: 3px; }
.launcher svg { width: 20px; height: 20px; }
.panel {
  width: min(410px, calc(100vw - 32px));
  height: min(660px, calc(100vh - 110px));
  display: flex;
  flex-direction: column;
  background: var(--agw-bg);
  border: 1px solid var(--agw-border-strong);
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(0, 0, 0, .55);
}
.panel[hidden] { display: none; }
:host([mode="inline"]) .wrap { align-items: stretch; }
:host([mode="inline"]) .launcher { display: none; }
:host([mode="inline"]) .panel { width: 100%; height: 100%; box-shadow: none; border-color: var(--agw-border); }
:host([mode="inline"]) .close { display: none; }
.head { display: flex; align-items: center; gap: 8px; padding: 10px 10px 10px 14px; border-bottom: 1px solid var(--agw-border); background: var(--agw-panel); }
.title { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
.title .dot { width: 8px; height: 8px; border-radius: 2px; background: var(--agw-ok); flex: 0 0 auto; }
.title .dot.boot { background: var(--agw-warn); }
.title .dot.err { background: var(--agw-fail); }
.title strong { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.title small { font-family: var(--agw-mono); font-size: 10px; color: var(--agw-dim); white-space: nowrap; }
.mode { font: 500 10.5px/1 var(--agw-mono); text-transform: uppercase; letter-spacing: .05em; color: var(--agw-muted); background: transparent; border: 1px solid var(--agw-border-strong); border-radius: 999px; padding: 5px 9px; cursor: pointer; white-space: nowrap; }
.mode:hover, .mode[aria-expanded="true"] { color: var(--agw-text); }
.mode.byok { color: var(--agw-ok); border-color: color-mix(in srgb, var(--agw-ok) 45%, transparent); }
.tool { font: 500 11px/1 var(--agw-sans); color: var(--agw-muted); background: transparent; border: 1px solid var(--agw-border); border-radius: 4px; padding: 6px 8px; cursor: pointer; white-space: nowrap; }
.tool:hover { color: var(--agw-text); border-color: var(--agw-border-strong); }
.settings { padding: 12px 14px; border-bottom: 1px solid var(--agw-border); background: var(--agw-panel); }
.settings[hidden] { display: none; }
.body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.body > .agw-chat { flex: 1; }
.loading { padding: 18px; font-family: var(--agw-mono); font-size: 12px; color: var(--agw-dim); }
.foot { display: flex; justify-content: space-between; gap: 8px; padding: 6px 12px; border-top: 1px solid var(--agw-border); font-family: var(--agw-mono); font-size: 10px; color: var(--agw-dim); background: var(--agw-panel); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 520px) {
  :host(:not([mode="inline"])) { right: 12px; bottom: 12px; left: 12px; }
  .panel { width: 100%; height: calc(100vh - 90px); }
}
`;

const GLYPH = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="3" width="7" height="7" stroke="currentColor" stroke-width="1.6"/><rect x="14" y="3" width="7" height="7" stroke="currentColor" stroke-width="1.6"/><rect x="8.5" y="14" width="7" height="7" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 10v2.5H12V14M17.5 10v2.5H12" stroke="currentColor" stroke-width="1.6"/></svg>';

export function embedSnippet(manifest, { mode } = {}) {
  const src = new URL('./agentic-web-widget.js', COMPONENT_URL).href;
  const abs = new URL(manifest || '/agent-manifest.json', document.baseURI).href;
  return `<script type="module" src="${src}"></script>\n<agentic-web-widget manifest="${abs}"${mode && mode !== 'floating' ? ` mode="${mode}"` : ''}></agentic-web-widget>`;
}

async function copyText(text, root) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    (root || document.body).append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

export class AgenticWebWidget extends HTMLElement {
  static get observedAttributes() {
    return ['manifest', 'title', 'open'];
  }

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: 'open' });
    this.runtime = null;
    this.bootToken = 0;
    this.offConfig = null;
  }

  connectedCallback() {
    if (!this.built) this.build();
    if (!this.runtime) this.start();
    this.offConfig = onInferenceConfigChange(() => this.syncMode());
  }

  disconnectedCallback() {
    if (this.offConfig) this.offConfig();
    this.offConfig = null;
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (!this.built || oldValue === newValue) return;
    if (name === 'manifest') this.start();
    else if (name === 'title') this.titleEl.textContent = newValue || this.runtime?.siteName || 'Agentic Web';
    else if (name === 'open') this.setOpen(newValue !== null);
  }

  get manifest() {
    return this.getAttribute('manifest') || '/agent-manifest.json';
  }

  set manifest(v) {
    this.setAttribute('manifest', v);
  }

  build() {
    this.built = true;
    injectStyles(this.shadow);
    this.shadow.append(h('style', {}, WIDGET_CSS));
    this.launcher = h('button', { class: 'launcher', type: 'button', part: 'launcher', 'aria-expanded': 'false', html: `${GLYPH}<span>Ask the agents</span>` });
    this.launcher.addEventListener('click', () => this.setOpen(this.panel.hidden));
    this.dot = h('span', { class: 'dot boot' });
    this.titleEl = h('strong', {}, this.getAttribute('title') || 'Agentic Web');
    this.subEl = h('small', {}, 'MVP 0.3');
    this.modeBtn = h('button', { class: 'mode', type: 'button', 'aria-expanded': 'false', title: 'AI model settings' }, 'Add API key');
    this.modeBtn.addEventListener('click', () => this.toggleSettings());
    this.copyBtn = h('button', { class: 'tool', type: 'button', title: 'Copy a one-line embed snippet for this widget' }, 'Copy embed');
    this.copyBtn.addEventListener('click', () => this.copyEmbed());
    const close = h('button', { class: 'agw-icon-btn close', type: 'button', 'aria-label': 'Close agent panel' }, '×');
    close.addEventListener('click', () => this.setOpen(false));
    this.settings = h('div', { class: 'settings', hidden: true });
    this.body = h('div', { class: 'body' }, h('div', { class: 'loading' }, 'Loading manifest…'));
    this.status = h('span', { class: 'sr', role: 'status', 'aria-live': 'polite' });
    this.footLeft = h('span', {}, 'Open Agentic Web · MVP 0.3');
    this.footRight = h('span', {}, '');
    this.panel = h(
      'section',
      { class: 'panel', part: 'panel', role: 'dialog', 'aria-label': 'Agent chat', hidden: this.getAttribute('mode') !== 'inline' && !this.hasAttribute('open') },
      h('header', { class: 'head', part: 'header' }, h('div', { class: 'title' }, this.dot, this.titleEl, this.subEl), this.modeBtn, this.copyBtn, close),
      this.settings,
      this.body,
      h('footer', { class: 'foot' }, this.footLeft, this.footRight),
      this.status
    );
    this.shadow.append(h('div', { class: 'wrap' }, this.panel, this.launcher));
    this.syncMode();
  }

  setOpen(open) {
    if (this.getAttribute('mode') === 'inline') return;
    this.panel.hidden = !open;
    this.launcher.setAttribute('aria-expanded', String(open));
    if (open) requestAnimationFrame(() => this.shadow.querySelector('.agw-input')?.focus());
    this.dispatchEvent(new CustomEvent(open ? 'agentic:open' : 'agentic:close', { bubbles: true, composed: true }));
  }

  syncMode() {
    if (!this.modeBtn) return;
    const info = this.runtime ? this.runtime.inferenceLabel() : { mode: modeLabel(), model: modelLabel(), source: 'mock' };
    this.modeBtn.textContent = info.source === 'mock' ? 'Add API key' : `AI model: ${info.mode.replace('BYOK: ', '')}`;
    this.modeBtn.classList.toggle('byok', info.source !== 'mock');
    this.footRight.textContent = info.model;
  }

  toggleSettings() {
    const open = this.settings.hidden;
    this.settings.hidden = !open;
    this.modeBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      const form = createInferenceSettingsForm({
        onDone: () => {
          this.syncMode();
          setTimeout(() => {
            this.settings.hidden = true;
            this.modeBtn.setAttribute('aria-expanded', 'false');
          }, 600);
        }
      });
      this.settings.replaceChildren(form.element);
    }
  }

  async copyEmbed() {
    const ok = await copyText(embedSnippet(this.manifest, { mode: this.getAttribute('mode') }), this.shadow);
    this.copyBtn.textContent = ok ? 'Copied' : 'Copy failed';
    this.status.textContent = ok ? 'Embed snippet copied to clipboard' : 'Could not copy the embed snippet';
    setTimeout(() => {
      this.copyBtn.textContent = 'Copy embed';
    }, 1600);
  }

  async start() {
    const token = ++this.bootToken;
    if (this.runtime) {
      this.runtime.destroy();
      this.runtime = null;
    }
    this.dot.className = 'dot boot';
    this.body.replaceChildren(h('div', { class: 'loading' }, 'Loading manifest…'));
    const mount = h('div', { style: 'flex:1;min-height:0;display:flex;flex-direction:column' });
    let prompts;
    try {
      prompts = this.hasAttribute('prompts') ? JSON.parse(this.getAttribute('prompts')) : undefined;
    } catch {
      prompts = undefined;
    }
    try {
      const manifestUrl = new URL(this.manifest, document.baseURI).href;
      this.body.replaceChildren(mount);
      const runtime = await boot({
        mount,
        manifestUrl,
        modalRoot: this.shadow,
        quickPrompts: prompts,
        compact: true,
        webmcp: this.getAttribute('webmcp') !== 'off',
        placeholder: this.getAttribute('placeholder') || undefined
      });
      if (token !== this.bootToken) {
        runtime.destroy();
        return;
      }
      this.runtime = runtime;
      this.syncMode();
      this.dot.className = 'dot';
      this.titleEl.textContent = this.getAttribute('title') || runtime.siteName || 'Agentic Web';
      this.subEl.textContent = `${runtime.agents.size} agent${runtime.agents.size === 1 ? '' : 's'}`;
      this.footLeft.textContent = `${new URL(runtime.manifestUrl).host} · MVP 0.3`;
      runtime.addEventListener('telemetry', e => this.dispatchEvent(new CustomEvent('agentic:telemetry', { detail: e.detail, bubbles: true, composed: true })));
      this.dispatchEvent(new CustomEvent('agentic:ready', { detail: { manifest: manifestUrl, agents: [...runtime.agents.keys()] }, bubbles: true, composed: true }));
    } catch (e) {
      if (token !== this.bootToken) return;
      this.dot.className = 'dot err';
      this.dispatchEvent(new CustomEvent('agentic:error', { detail: { message: e.message }, bubbles: true, composed: true }));
    }
  }

  send(text) {
    return this.runtime ? this.runtime.send(text) : Promise.resolve();
  }
}

if (!customElements.get('agentic-web-widget')) customElements.define('agentic-web-widget', AgenticWebWidget);
