import { LitElement, html, css, nothing, TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { parse as yamlParse, stringify as yamlStringify } from 'yaml';
import { fireEvent } from '../common/fire-event';
import { makeLocalize } from './localize';
import { fieldStyles } from './fields';
import './styles-editor';

// Keys that have a dedicated visual control. Everything else lands in the "Advanced (YAML)" panel.
const STRING_KEYS = [
  'entity',
  'name',
  'icon',
  'label',
  'layout',
  'color_type',
  'color',
  'size',
  'aspect_ratio',
  'entity_picture',
  'state_display',
];
const BOOL_KEYS = [
  'show_name',
  'show_state',
  'show_icon',
  'show_label',
  'show_units',
  'show_entity_picture',
  'show_last_changed',
  'show_ripple',
];
const BOOL_DEFAULTS: Record<string, boolean> = {
  show_name: true,
  show_state: false,
  show_icon: true,
  show_label: false,
  show_units: true,
  show_entity_picture: false,
  show_last_changed: false,
  show_ripple: true,
};
const ACTION_KEYS = [
  'tap_action',
  'hold_action',
  'double_tap_action',
  'icon_tap_action',
  'icon_hold_action',
  'icon_double_tap_action',
];
const KNOWN_ACTIONS = [
  'none',
  'toggle',
  'more-info',
  'navigate',
  'url',
  'perform-action',
  'call-service',
  'assist',
  'fire-dom-event',
];
const LAYOUTS = [
  'vertical',
  'icon_name_state',
  'name_state',
  'icon_name',
  'icon_state',
  'icon_name_state2nd',
  'icon_state_name2nd',
  'icon_label',
];
const COLOR_TYPES = ['icon', 'card', 'label-card', 'blank-card'];
const OPERATORS = ['==', '!=', '<', '<=', '>', '>=', 'regex', 'template', 'default'];
const STATE_STRING_KEYS = ['name', 'icon', 'color', 'label', 'entity_picture', 'state_display'];

type Cfg = Record<string, any>;

const isEmpty = (v: unknown): boolean =>
  v === undefined || v === null || v === '' || (typeof v === 'object' && v !== null && Object.keys(v).length === 0);

/** Does the value fit the visual control for this key? Otherwise it's routed to the YAML panel. */
function fitsVisual(key: string, value: unknown): boolean {
  if (value === undefined) return true;
  if (STRING_KEYS.includes(key)) return typeof value === 'string';
  if (BOOL_KEYS.includes(key)) return typeof value === 'boolean';
  if (ACTION_KEYS.includes(key)) return typeof value === 'object' && value !== null && !Array.isArray(value);
  if (key === 'styles') return typeof value === 'object' && value !== null && !Array.isArray(value);
  if (key === 'state') return Array.isArray(value) && value.every((s) => typeof s === 'object' && s !== null);
  return false;
}

function isSpecialAction(a: any): boolean {
  return !!a && typeof a === 'object' && a.action !== undefined && !KNOWN_ACTIONS.includes(a.action);
}

/** Loads HA's lazily loaded form components (ha-form, selectors, entity picker...). */
let haLoaded: Promise<void> | undefined;
function loadHaComponents(): Promise<void> {
  if (!haLoaded) {
    haLoaded = (async () => {
      try {
        if (!customElements.get('ha-form') || !customElements.get('ha-entity-picker')) {
          const helpers = await (window as any).loadCardHelpers?.();
          const c = await helpers?.createCardElement({ type: 'entities', entities: [] });
          await c?.constructor?.getConfigElement?.();
        }
      } catch {
        /* best effort */
      }
    })();
  }
  return haLoaded;
}

@customElement('zapny-button-card-editor')
export class ZapnyButtonCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: any;

  @state() private _config: Cfg = {};

  @state() private _yamlText?: string;

  @state() private _yamlError?: string;

  @state() private _loaded = false;

  private _l = makeLocalize('en');

  public setConfig(config: Cfg): void {
    this._config = config || {};
    this._yamlText = undefined;
  }

  protected async firstUpdated(): Promise<void> {
    await loadHaComponents();
    this._loaded = true;
  }

  protected willUpdate(): void {
    this._l = makeLocalize(this.hass?.locale?.language || this.hass?.language);
  }

  // ---------- config helpers ----------

  private _commit(config: Cfg): void {
    const clean: Cfg = {};
    for (const [k, v] of Object.entries(config)) {
      if (v === undefined) continue;
      clean[k] = v;
    }
    this._config = clean;
    fireEvent(this, 'config-changed', { config: clean });
  }

  private _setKey(key: string, value: unknown): void {
    const cfg = { ...this._config };
    if (isEmpty(value) && value !== false) delete cfg[key];
    else cfg[key] = value;
    this._yamlText = undefined;
    this._commit(cfg);
  }

  /** Apply ha-form data: only keys that really changed are written. */
  private _formChanged(keys: string[], shown: Cfg, ev: CustomEvent): void {
    ev.stopPropagation();
    const next = ev.detail.value as Cfg;
    const cfg = { ...this._config };
    for (const k of keys) {
      if (next[k] === shown[k]) continue;
      if (isEmpty(next[k]) && next[k] !== false) delete cfg[k];
      else cfg[k] = next[k];
    }
    this._yamlText = undefined;
    this._commit(cfg);
  }

  private get _advancedKeys(): string[] {
    const handled = [...STRING_KEYS, ...BOOL_KEYS, ...ACTION_KEYS, 'styles', 'state', 'type'];
    return Object.keys(this._config).filter((k) => {
      if (k === 'type') return false;
      if (!handled.includes(k)) return true;
      return !fitsVisual(k, this._config[k]) || (ACTION_KEYS.includes(k) && isSpecialAction(this._config[k]));
    });
  }

  // ---------- render ----------

  protected render(): TemplateResult {
    if (!this.hass) return html``;
    if (!this._loaded) return html`<div class="loading">…</div>`;
    const l = this._l;
    return html`
      <div class="brand">
        <svg viewBox="0 0 256 256" width="28" height="28" aria-hidden="true">
          <rect x="44" y="24" width="168" height="112" rx="36" fill="#FFB400" />
          <path
            d="M145.5 59.1 A27.3 27.3 0 1 1 110.5 59.1"
            fill="none"
            stroke="#0F1B2D"
            stroke-width="11.55"
            stroke-linecap="round"
          />
          <path d="M128 48.5 V75.8" stroke="#0F1B2D" stroke-width="11.55" stroke-linecap="round" />
          <path d="M54 176H202" stroke="#14B8A6" stroke-width="12" stroke-linecap="round" />
          <circle cx="156" cy="176" r="15" fill="#F8FAFC" stroke="#0F1B2D" stroke-width="7" />
          <path d="M54 214H202" stroke="#14B8A6" stroke-width="12" stroke-linecap="round" />
          <circle cx="98" cy="214" r="15" fill="#F8FAFC" stroke="#0F1B2D" stroke-width="7" />
        </svg>
        <span>Zapny Button Card</span>
      </div>
      <ha-expansion-panel outlined expanded .header=${l('tab.basic')}>${this._renderBasic()}</ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('tab.display')}>${this._renderDisplay()}</ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('tab.actions')}>${this._renderActions()}</ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('tab.styles')}>${this._renderStyles()}</ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('tab.states')}>${this._renderStates()}</ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('tab.advanced')}>${this._renderAdvanced()}</ha-expansion-panel>
      <div class="hint">${l('yaml.hint')}</div>
    `;
  }

  private _schemaFor(keys: string[]): any[] {
    const l = this._l;
    const defs: Record<string, any> = {
      entity: { selector: { entity: {} } },
      name: { selector: { text: {} } },
      icon: { selector: { icon: {} }, context: { icon_entity: 'entity' } },
      label: { selector: { text: { multiline: true } } },
      layout: {
        selector: {
          select: { mode: 'dropdown', options: LAYOUTS.map((v) => ({ value: v, label: l(`layout.${v}`) })) },
        },
      },
      color_type: {
        selector: {
          select: { mode: 'dropdown', options: COLOR_TYPES.map((v) => ({ value: v, label: l(`color_type.${v}`) })) },
        },
      },
      color: { selector: { text: {} } },
      size: { selector: { text: {} } },
      aspect_ratio: { selector: { text: {} } },
      entity_picture: { selector: { text: {} } },
      state_display: { selector: { text: { multiline: true } } },
    };
    for (const b of BOOL_KEYS) defs[b] = { selector: { boolean: {} } };
    return keys.map((k) => ({ name: k, ...defs[k] }));
  }

  private _formData(keys: string[]): Cfg {
    const data: Cfg = {};
    for (const k of keys) {
      const v = this._config[k];
      if (BOOL_KEYS.includes(k)) data[k] = typeof v === 'boolean' ? v : BOOL_DEFAULTS[k];
      else data[k] = typeof v === 'string' ? v : undefined;
    }
    return data;
  }

  private _form(keys: string[]): TemplateResult {
    const shown = this._formData(keys);
    return html`<ha-form
      .hass=${this.hass}
      .data=${shown}
      .schema=${this._schemaFor(keys)}
      .computeLabel=${(s: any) => this._l(s.name)}
      @value-changed=${(e: CustomEvent) => this._formChanged(keys, shown, e)}
    ></ha-form>`;
  }

  private _renderBasic(): TemplateResult {
    return html`
      ${this._form(['entity', 'name', 'icon', 'label'])}
      <div class="hint">${this._l('template_hint')}</div>
    `;
  }

  private _renderDisplay(): TemplateResult {
    return this._form([
      'layout',
      'color_type',
      'color',
      'size',
      'aspect_ratio',
      'show_name',
      'show_state',
      'show_icon',
      'show_label',
      'show_units',
      'show_entity_picture',
      'show_last_changed',
      'show_ripple',
    ]);
  }

  // ---------- actions ----------

  private _renderActions(): TemplateResult {
    return html`${ACTION_KEYS.map((k) => {
      const v = this._config[k];
      if (isSpecialAction(v)) {
        return html`<div class="special">
          <b>${this._l(k)}:</b> <code>${v.action}</code><br />${this._l('action.special')}
        </div>`;
      }
      if (v !== undefined && !fitsVisual(k, v)) return nothing;
      return html`<ha-selector
        .hass=${this.hass}
        .label=${this._l(k)}
        .selector=${{ ui_action: { default_action: 'none' } }}
        .value=${v}
        @value-changed=${(e: CustomEvent) => {
          e.stopPropagation();
          const val = e.detail.value;
          this._setKey(k, val && val.action ? val : undefined);
        }}
      ></ha-selector>`;
    })}`;
  }

  // ---------- styles ----------

  private _renderStyles(): TemplateResult {
    if (this._config.styles !== undefined && !fitsVisual('styles', this._config.styles)) {
      return html`<div class="special">${this._l('complex.field')}</div>`;
    }
    return html`<zapny-styles-editor
      .hass=${this.hass}
      .localize=${this._l}
      .styles=${this._config.styles}
      @value-changed=${(e: CustomEvent) => {
        e.stopPropagation();
        this._setKey('styles', e.detail.value);
      }}
    ></zapny-styles-editor>`;
  }

  // ---------- states ----------

  private _states(): Cfg[] {
    return Array.isArray(this._config.state) ? (this._config.state as Cfg[]) : [];
  }

  private _setStates(states: Cfg[]): void {
    this._setKey('state', states.length ? states : undefined);
  }

  private _updateState(idx: number, patch: Cfg): void {
    const states = [...this._states()];
    const s = { ...states[idx], ...patch };
    for (const k of Object.keys(s)) if (s[k] === undefined || (s[k] === '' && k !== 'value')) delete s[k];
    states[idx] = s;
    this._setStates(states);
  }

  private _valueFromText(text: string, orig: unknown): unknown {
    if (typeof orig === 'number' && text.trim() !== '' && !isNaN(Number(text))) return Number(text);
    return text;
  }

  private _renderStates(): TemplateResult {
    if (this._config.state !== undefined && !fitsVisual('state', this._config.state)) {
      return html`<div class="special">${this._l('complex.field')}</div>`;
    }
    const states = this._states();
    const l = this._l;
    return html`
      ${states.length === 0 ? html`<div class="hint">${l('states.empty')}</div>` : nothing}
      ${states.map((s, idx) => {
        const title = `${s.operator && s.operator !== '==' ? s.operator + ' ' : ''}${
          s.operator === 'default' ? 'default' : String(s.value ?? '')
        }`;
        const otherKeys = Object.keys(s).filter(
          (k) =>
            !['operator', 'value', 'styles', ...STATE_STRING_KEYS].includes(k) ||
            (STATE_STRING_KEYS.includes(k) && typeof s[k] !== 'string'),
        );
        const other: Cfg = {};
        otherKeys.forEach((k) => (other[k] = s[k]));
        return html`
          <ha-expansion-panel outlined .header=${`${idx + 1}. ${title || '…'}`}>
            <div class="state-actions">
              <ha-icon-button
                .label=${l('states.up')}
                .path=${'M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z'}
                ?disabled=${idx === 0}
                @click=${() => this._moveState(idx, -1)}
              ></ha-icon-button>
              <ha-icon-button
                .label=${l('states.down')}
                .path=${'M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z'}
                ?disabled=${idx === states.length - 1}
                @click=${() => this._moveState(idx, 1)}
              ></ha-icon-button>
              <ha-icon-button
                .label=${l('states.remove')}
                .path=${'M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z'}
                @click=${() => this._setStates(states.filter((_, i) => i !== idx))}
              ></ha-icon-button>
            </div>
            <div class="grid2">
              <ha-selector
                .hass=${this.hass}
                .label=${l('states.operator')}
                .selector=${{ select: { mode: 'dropdown', options: OPERATORS } }}
                .value=${s.operator || '=='}
                @value-changed=${(e: CustomEvent) => {
                  e.stopPropagation();
                  this._updateState(idx, { operator: e.detail.value === '==' ? undefined : e.detail.value });
                }}
              ></ha-selector>
              <label class="field">
                <span>${l('states.value')}</span>
                <input
                  type="text"
                  .value=${s.value === undefined ? '' : String(s.value)}
                  ?disabled=${s.operator === 'default'}
                  @change=${(e: Event) =>
                    this._updateState(idx, {
                      value: this._valueFromText((e.target as HTMLInputElement).value, s.value),
                    })}
                />
              </label>
            </div>
            <div class="sub">${l('states.overrides')}</div>
            <ha-form
              .hass=${this.hass}
              .data=${Object.fromEntries(
                STATE_STRING_KEYS.map((k) => [k, typeof s[k] === 'string' ? s[k] : undefined]),
              )}
              .schema=${this._schemaFor(STATE_STRING_KEYS)}
              .computeLabel=${(sc: any) => l(sc.name)}
              @value-changed=${(e: CustomEvent) => {
                e.stopPropagation();
                const patch: Cfg = {};
                for (const k of STATE_STRING_KEYS)
                  if (typeof s[k] !== 'string' ? e.detail.value[k] !== undefined : e.detail.value[k] !== s[k])
                    patch[k] = e.detail.value[k];
                this._updateState(idx, patch);
              }}
            ></ha-form>
            <div class="sub">${l('tab.styles')}</div>
            <zapny-styles-editor
              .hass=${this.hass}
              .localize=${l}
              .styles=${s.styles}
              @value-changed=${(e: CustomEvent) => {
                e.stopPropagation();
                this._updateState(idx, { styles: e.detail.value });
              }}
            ></zapny-styles-editor>
            ${Object.keys(other).length
              ? html`<div class="sub">${l('states.other')}</div>
                  <textarea
                    class="yaml"
                    .value=${yamlStringify(other)}
                    @change=${(e: Event) =>
                      this._stateOtherChanged(idx, otherKeys, (e.target as HTMLTextAreaElement).value)}
                  ></textarea>`
              : nothing}
          </ha-expansion-panel>
        `;
      })}
      <button class="add-btn" @click=${() => this._setStates([...states, { value: '' }])}>+ ${l('states.add')}</button>
    `;
  }

  private _moveState(idx: number, dir: number): void {
    const states = [...this._states()];
    const j = idx + dir;
    if (j < 0 || j >= states.length) return;
    [states[idx], states[j]] = [states[j], states[idx]];
    this._setStates(states);
  }

  private _stateOtherChanged(idx: number, oldKeys: string[], text: string): void {
    try {
      const parsed = (yamlParse(text) || {}) as Cfg;
      const states = [...this._states()];
      const s = { ...states[idx] };
      oldKeys.forEach((k) => delete s[k]);
      states[idx] = { ...s, ...parsed };
      this._setStates(states);
    } catch {
      /* ignore invalid YAML while typing */
    }
  }

  // ---------- advanced ----------

  private _renderAdvanced(): TemplateResult {
    const other: Cfg = {};
    this._advancedKeys.forEach((k) => (other[k] = this._config[k]));
    const text = this._yamlText ?? (Object.keys(other).length ? yamlStringify(other) : '');
    return html`
      <div class="hint">${this._l('advanced.hint')}</div>
      <textarea
        class="yaml"
        spellcheck="false"
        .value=${text}
        @input=${(e: Event) => {
          this._yamlText = (e.target as HTMLTextAreaElement).value;
        }}
        @change=${(e: Event) => this._advancedChanged((e.target as HTMLTextAreaElement).value)}
      ></textarea>
      ${this._yamlError ? html`<div class="error">${this._l('advanced.invalid')}: ${this._yamlError}</div>` : nothing}
    `;
  }

  private _advancedChanged(text: string): void {
    try {
      const parsed = yamlParse(text);
      if (parsed !== null && parsed !== undefined && (typeof parsed !== 'object' || Array.isArray(parsed))) {
        throw new Error('expected a mapping');
      }
      this._yamlError = undefined;
      const cfg = { ...this._config };
      this._advancedKeys.forEach((k) => delete cfg[k]);
      Object.assign(cfg, parsed || {});
      this._yamlText = undefined;
      this._commit(cfg);
    } catch (e: any) {
      this._yamlError = String(e?.message || e);
    }
  }

  static styles = [
    fieldStyles,
    css`
      :host {
        display: block;
      }
      ha-expansion-panel {
        display: block;
        margin-bottom: 8px;
      }
      ha-expansion-panel > * {
        margin-top: 8px;
      }
      .hint {
        color: var(--secondary-text-color);
        font-size: 12px;
        margin: 8px 0;
      }
      .special {
        border-left: 3px solid var(--warning-color, orange);
        padding: 4px 8px;
        margin: 8px 0;
        font-size: 13px;
        color: var(--secondary-text-color);
      }
      .error {
        color: var(--error-color, red);
        font-size: 13px;
      }
      .sub {
        font-weight: 500;
        margin: 12px 0 4px;
      }
      .grid2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        align-items: center;
      }
      .state-actions {
        display: flex;
        justify-content: flex-end;
      }
      textarea.yaml {
        width: 100%;
        box-sizing: border-box;
        min-height: 140px;
        font-family: var(--code-font-family, monospace);
        font-size: 13px;
        background: var(--code-editor-background-color, var(--card-background-color));
        color: var(--primary-text-color);
        border: 1px solid var(--divider-color);
        border-radius: 4px;
        padding: 8px;
        resize: vertical;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 500;
        margin: 0 0 12px;
        padding-bottom: 8px;
        border-bottom: 2px solid #ffb400;
      }
      .loading {
        display: flex;
        justify-content: center;
        padding: 24px;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    'zapny-button-card-editor': ZapnyButtonCardEditor;
  }
  interface HASSDomEvents {
    'config-changed': { config: unknown };
    'value-changed': { value: unknown };
  }
}
