import { LitElement, html, css, nothing, TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { fireEvent } from '../common/fire-event';
import { makeLocalize } from './localize';
import {
  DELETE_PATH,
  Localize,
  fieldStyles,
  isPlainObject,
  isTemplate,
  keepType,
  renderJsButton,
  renderText,
} from './fields';
import './simple-editor';
import './styles-editor';
import './yaml-field';

type Cfg = Record<string, any>;

interface FieldDef {
  kind: 'text' | 'number' | 'bool' | 'select' | 'entity' | 'icon';
  /** the card evaluates [[[ templates ]]] in this option */
  js?: boolean;
  /** what the card uses when the option is missing */
  default?: unknown;
  options?: string[];
  suggest?: string[];
  placeholder?: string;
}

// Every option listed here has a visual control, the rest is edited in the "Advanced" panel.
const FIELDS: Record<string, FieldDef> = {
  entity: { kind: 'entity', js: true },
  name: { kind: 'text', js: true },
  icon: { kind: 'icon', js: true },
  label: { kind: 'text', js: true },
  state_display: { kind: 'text', js: true },
  units: { kind: 'text' },
  tooltip: { kind: 'text', js: true },
  entity_picture: { kind: 'text', js: true, placeholder: '/local/…' },
  layout: {
    kind: 'select',
    default: 'vertical',
    options: [
      'vertical',
      'icon_name_state',
      'name_state',
      'icon_name',
      'icon_state',
      'icon_name_state2nd',
      'icon_state_name2nd',
      'icon_label',
    ],
  },
  color_type: { kind: 'select', default: 'icon', options: ['icon', 'card', 'label-card', 'blank-card'] },
  color: { kind: 'text', suggest: ['auto', 'auto-no-temperature', 'var(--primary-color)', 'red', 'rgb(28, 128, 199)'] },
  size: { kind: 'text', placeholder: '40%' },
  aspect_ratio: { kind: 'text', suggest: ['1/1', '2/1', '3/1', '4/1', '1/1.5'] },
  show_name: { kind: 'bool', default: true },
  show_state: { kind: 'bool', default: false },
  show_icon: { kind: 'bool', default: true },
  show_label: { kind: 'bool', default: false },
  show_units: { kind: 'bool', default: true },
  show_entity_picture: { kind: 'bool', default: false },
  show_last_changed: { kind: 'bool', default: false },
  show_ripple: { kind: 'bool', js: true, default: true },
  rotate: { kind: 'bool', js: true, default: false },
  spinner: { kind: 'bool', js: true, default: false },
  hidden: { kind: 'bool', js: true, default: false },
  numeric_precision: { kind: 'number' },
  section_mode: { kind: 'bool', default: false },
  group_expand: { kind: 'bool', default: false },
  disable_kbd: { kind: 'bool', default: false },
  update_timer: { kind: 'text', js: true, placeholder: '1s' },
  card_size: { kind: 'number', placeholder: '3' },
  show_live_stream: { kind: 'bool', default: false },
  live_stream_aspect_ratio: { kind: 'text', placeholder: '16x9' },
  live_stream_fit_mode: { kind: 'select', options: ['cover', 'contain', 'fill'] },
};

const BASIC = ['entity', 'name', 'icon', 'label', 'state_display', 'units', 'entity_picture', 'tooltip'];
const LOOK = ['layout', 'color_type', 'color', 'size', 'aspect_ratio'];
const SHOW = [
  'show_name',
  'show_state',
  'show_icon',
  'show_label',
  'show_units',
  'show_entity_picture',
  'show_last_changed',
  'show_ripple',
];
const OPTIONS = Object.keys(FIELDS).filter((k) => ![...BASIC, ...LOOK, ...SHOW].includes(k));

const CARD_ACTIONS = ['tap_action', 'hold_action', 'double_tap_action', 'press_action', 'release_action'];
const ICON_ACTIONS = CARD_ACTIONS.map((a) => `icon_${a}`);
const ACTIONS = [...CARD_ACTIONS, ...ICON_ACTIONS];
/** Actions that Home Assistant's own action selector understands. */
const HA_ACTIONS = ['none', 'toggle', 'more-info', 'navigate', 'url', 'perform-action', 'call-service', 'assist'];

const OPERATORS = ['==', '!=', '<', '<=', '>', '>=', 'regex', 'template', 'default'];
const NUMERIC_OPERATORS = ['<', '<=', '>', '>='];
const STATE_FIELDS = [
  'name',
  'icon',
  'color',
  'label',
  'state_display',
  'entity_picture',
  'tooltip',
  'rotate',
  'spinner',
];

const omit = (o: Cfg, keys: string[]): Cfg => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

/** Can the visual control show this value without changing it? */
function fits(key: string, value: unknown): boolean {
  if (value === undefined) return true;
  const def = FIELDS[key];
  if (def.js && isTemplate(value)) return true;
  switch (def.kind) {
    case 'text':
      return typeof value === 'string' || typeof value === 'number';
    case 'number':
      return typeof value === 'number';
    case 'bool':
      return typeof value === 'boolean';
    case 'select':
      return def.options!.includes(value as string);
    default:
      return typeof value === 'string';
  }
}

const MODE_KEY = 'zapny-button-card-editor-mode';
function storedMode(): boolean {
  try {
    return localStorage.getItem(MODE_KEY) === 'advanced';
  } catch {
    return false;
  }
}

/** Loads HA's lazily loaded selectors. */
let haLoaded: Promise<void> | undefined;
function loadHaComponents(): Promise<void> {
  if (!haLoaded) {
    haLoaded = (async () => {
      try {
        if (!customElements.get('ha-selector') || !customElements.get('ha-expansion-panel')) {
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

  @state() private _loaded = false;

  /** The simple mode is the default, the choice is remembered in the browser. */
  @state() private _advancedMode = storedMode();

  /** Actions switched to YAML by the user. */
  @state() private _yamlActions: string[] = [];

  private _l: Localize = makeLocalize('en');

  private _lang?: string;

  public setConfig(config: Cfg): void {
    this._config = config || {};
  }

  protected async firstUpdated(): Promise<void> {
    await loadHaComponents();
    this._loaded = true;
  }

  protected willUpdate(): void {
    const lang = this.hass?.locale?.language || this.hass?.language;
    if (lang !== this._lang) {
      this._lang = lang;
      this._l = makeLocalize(lang);
    }
  }

  private _setMode(advanced: boolean): void {
    this._advancedMode = advanced;
    try {
      localStorage.setItem(MODE_KEY, advanced ? 'advanced' : 'simple');
    } catch {
      /* not remembered */
    }
  }

  // ---------- config ----------

  private _commit(config: Cfg): void {
    this._config = config;
    fireEvent(this, 'config-changed', { config });
  }

  private _set(key: string, value: unknown): void {
    const config = { ...this._config };
    if (value === undefined || value === '') delete config[key];
    else config[key] = value;
    this._commit(config);
  }

  private get _advanced(): Cfg {
    return Object.fromEntries(
      Object.entries(this._config).filter(([k, v]) => {
        if (k === 'type' || ACTIONS.includes(k)) return false;
        if (k === 'styles') return !isPlainObject(v);
        if (k === 'state') return !this._statesOk(v);
        if (k === 'extra_styles') return typeof v !== 'string';
        return !FIELDS[k] || !fits(k, v);
      }),
    );
  }

  private _advancedChanged(value: unknown): void {
    const rest = omit(this._config, Object.keys(this._advanced));
    this._commit({ ...rest, ...((value as Cfg) || {}) });
  }

  // ---------- fields ----------

  private _selector(selector: Cfg, value: unknown, onChange: (v: any) => void, label: string): TemplateResult {
    return html`<ha-selector
      .hass=${this.hass}
      .selector=${selector}
      .value=${value}
      .label=${label}
      .required=${false}
      @value-changed=${(e: CustomEvent) => {
        e.stopPropagation();
        onChange(e.detail.value);
      }}
    ></ha-selector>`;
  }

  private _field(key: string, value: unknown, onChange: (v: unknown) => void): TemplateResult {
    const l = this._l;
    const def = FIELDS[key];
    const label = l(key);
    if (!fits(key, value)) {
      return html`<div class="field">
        <div class="field-head">${label}</div>
        <div class="note">${l('field.yaml')}</div>
      </div>`;
    }
    const template = isTemplate(value);
    const js = def.js ? renderJsButton(value ?? def.default, onChange, l) : nothing;
    if (def.kind === 'bool' && !template) {
      return html`<div class="switch">
        <label>
          <input
            type="checkbox"
            .checked=${(value ?? def.default) as boolean}
            @change=${(e: Event) => onChange((e.target as HTMLInputElement).checked)}
          />
          <span>${label}</span>
        </label>
        ${js}
      </div>`;
    }
    let control: TemplateResult;
    const text = (v: string): void => {
      const n = Number(v.replace(',', '.'));
      if (def.kind !== 'number') onChange(keepType(v, value));
      else if (!v.trim()) onChange(undefined);
      else if (isNaN(n)) this.requestUpdate();
      else onChange(n);
    };
    if (template || def.kind === 'text' || def.kind === 'number') {
      const list = def.suggest && !template ? `suggest-${key}` : undefined;
      control = html`${renderText(value, text, { label, list, placeholder: def.placeholder })}
      ${list
        ? html`<datalist id=${list}>${def.suggest!.map((s) => html`<option value=${s}></option>`)}</datalist>`
        : nothing}`;
    } else if (def.kind === 'select') {
      control = html`<select
        aria-label=${label}
        @change=${(e: Event) => onChange((e.target as HTMLSelectElement).value)}
      >
        ${def.default ? nothing : html`<option value="" ?selected=${value === undefined}></option>`}
        ${def.options!.map(
          (o) =>
            html`<option value=${o} ?selected=${o === (value ?? def.default)} .selected=${o === (value ?? def.default)}>
              ${l(`${key}.${o}`)}
            </option>`,
        )}
      </select>`;
    } else {
      control = this._selector(def.kind === 'entity' ? { entity: {} } : { icon: {} }, value, onChange, '');
    }
    return html`<div class="field">
      <div class="field-head"><span>${label}</span>${js}</div>
      ${control}
    </div>`;
  }

  private _fields(keys: string[]): TemplateResult {
    return html`${keys.map((k) => this._field(k, this._config[k], (v) => this._set(k, v)))}`;
  }

  // ---------- render ----------

  protected render(): TemplateResult {
    if (!this.hass || !this._loaded) return html``;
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
        <span class="title">Zapny Button Card</span>
        <div class="modes" role="group" aria-label=${l('mode')}>
          ${[false, true].map(
            (m) =>
              html`<button
                type="button"
                aria-pressed=${m === this._advancedMode ? 'true' : 'false'}
                @click=${() => this._setMode(m)}
              >
                ${l(m ? 'mode.advanced' : 'mode.simple')}
              </button>`,
          )}
        </div>
      </div>
      ${this._advancedMode
        ? this._renderAdvanced()
        : html`<zapny-simple-editor
            .hass=${this.hass}
            .config=${this._config}
            .localize=${l}
            @zapny-advanced=${() => this._setMode(true)}
            @value-changed=${(e: CustomEvent) => {
              e.stopPropagation();
              this._commit(e.detail.value);
            }}
          ></zapny-simple-editor>`}
    `;
  }

  private _renderAdvanced(): TemplateResult {
    const l = this._l;
    const states = this._statesOk(this._config.state) ? (this._config.state || []).length : 0;
    const advanced = this._advanced;
    const count = Object.keys(advanced).length;
    return html`
      <ha-expansion-panel outlined expanded .header=${l('tab.basic')}>
        ${this._fields(BASIC)}
        <div class="hint">${l('template_hint')}</div>
      </ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('tab.display')}>
        ${this._fields(LOOK)}
        <div class="switches">${this._fields(SHOW)}</div>
      </ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('tab.actions')}>
        ${CARD_ACTIONS.map((k) => this._renderAction(k))}
        <ha-expansion-panel outlined .header=${l('actions.icon')}>
          <div class="hint">${l('actions.icon_hint')}</div>
          ${ICON_ACTIONS.map((k) => this._renderAction(k))}
        </ha-expansion-panel>
      </ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('tab.styles')}>${this._renderStyles()}</ha-expansion-panel>
      <ha-expansion-panel outlined .header=${states ? `${l('tab.states')} (${states})` : l('tab.states')}>
        ${this._renderStates()}
      </ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('tab.options')}>${this._fields(OPTIONS)}</ha-expansion-panel>
      <ha-expansion-panel outlined .header=${count ? `${l('tab.advanced')} (${count})` : l('tab.advanced')}>
        <div class="hint">${l('advanced.hint')}</div>
        <zapny-yaml-field
          .localize=${l}
          .label=${l('tab.advanced')}
          .value=${advanced}
          @value-changed=${(e: CustomEvent) => {
            e.stopPropagation();
            this._advancedChanged(e.detail.value);
          }}
        ></zapny-yaml-field>
      </ha-expansion-panel>
    `;
  }

  // ---------- actions ----------

  private _renderAction(key: string): TemplateResult {
    const l = this._l;
    const value = this._config[key];
    const visual = value === undefined || (isPlainObject(value) && HA_ACTIONS.includes(value.action));
    const yaml = !visual || this._yamlActions.includes(key);
    return html`<div class="field">
      <div class="field-head">
        <span>${l(key)}</span>
        ${visual
          ? html`<button
              type="button"
              class="text-btn"
              aria-pressed=${yaml ? 'true' : 'false'}
              title=${l('actions.yaml')}
              @click=${() =>
                (this._yamlActions = yaml ? this._yamlActions.filter((k) => k !== key) : [...this._yamlActions, key])}
            >
              ${yaml ? l('actions.visual') : 'YAML'}
            </button>`
          : nothing}
      </div>
      ${yaml
        ? html`<zapny-yaml-field
              .localize=${l}
              .label=${l(key)}
              .value=${value}
              @value-changed=${(e: CustomEvent) => {
                e.stopPropagation();
                this._set(key, e.detail.value);
              }}
            ></zapny-yaml-field>
            <div class="hint">${l('actions.yaml_hint')}</div>`
        : this._selector({ ui_action: {} }, value, (v) => this._set(key, v?.action ? v : undefined), '')}
    </div>`;
  }

  // ---------- styles ----------

  private _customFieldNames(...sources: unknown[]): string[] {
    return Array.from(new Set(sources.flatMap((s) => (isPlainObject(s) ? Object.keys(s) : []))));
  }

  private _renderStyles(): TemplateResult {
    const l = this._l;
    const { styles, extra_styles: extra, custom_fields: custom } = this._config;
    return html`
      <div class="hint">${l('styles.hint')}</div>
      ${styles === undefined || isPlainObject(styles)
        ? html`<zapny-styles-editor
            .localize=${l}
            .styles=${styles}
            .customFields=${this._customFieldNames(custom)}
            @value-changed=${(e: CustomEvent) => {
              e.stopPropagation();
              this._set('styles', e.detail.value);
            }}
          ></zapny-styles-editor>`
        : html`<div class="note">${l('field.yaml')}</div>`}
      <ha-expansion-panel outlined .header=${l('extra_styles')}>
        <div class="hint">${l('extra_styles.hint')}</div>
        ${extra === undefined || typeof extra === 'string'
          ? renderText(extra, (v) => this._set('extra_styles', v.trim() ? v : undefined), {
              multiline: true,
              label: l('extra_styles'),
              placeholder: '@keyframes pulse {\n  50% { transform: scale(1.1); }\n}',
            })
          : html`<div class="note">${l('field.yaml')}</div>`}
      </ha-expansion-panel>
    `;
  }

  // ---------- states ----------

  private _statesOk(v: unknown): boolean {
    return v === undefined || (Array.isArray(v) && v.every(isPlainObject));
  }

  private _setStates(states: Cfg[]): void {
    this._set('state', states.length ? states : undefined);
  }

  private _patchState(idx: number, patch: Cfg): void {
    const states = [...(this._config.state as Cfg[])];
    states[idx] = Object.fromEntries(
      Object.entries({ ...states[idx], ...patch }).filter(([k, v]) => v !== undefined && (v !== '' || k === 'value')),
    );
    this._setStates(states);
  }

  private _moveState(idx: number, dir: number): void {
    const states = [...(this._config.state as Cfg[])];
    const [s] = states.splice(idx, 1);
    states.splice(idx + dir, 0, s);
    this._setStates(states);
  }

  /** "15" and 15 differ for the card: strings are compared alphabetically, numbers by value. */
  private _stateValue(text: string, orig: unknown, operator?: string): unknown {
    if (typeof orig === 'boolean' && (text === 'true' || text === 'false')) return text === 'true';
    return keepType(text, NUMERIC_OPERATORS.includes(operator || '==') ? 0 : orig);
  }

  private _setOperator(idx: number, s: Cfg, op: string): void {
    const patch: Cfg = { operator: op === '==' ? undefined : op };
    if (op === 'default') patch.value = undefined;
    else if (s.value === undefined) patch.value = '';
    else if (typeof s.value === 'string') patch.value = this._stateValue(s.value, s.value, op);
    this._patchState(idx, patch);
  }

  private _renderStates(): TemplateResult {
    const l = this._l;
    if (!this._statesOk(this._config.state)) return html`<div class="note">${l('field.yaml')}</div>`;
    const states = (this._config.state || []) as Cfg[];
    return html`
      <div class="hint">${l('states.hint')}</div>
      ${states.map((s, idx) => this._renderState(s, idx, states))}
      <button type="button" class="add-btn" @click=${() => this._setStates([...states, { value: '' }])}>
        ${l('states.add')}
      </button>
    `;
  }

  private _stateTitle(s: Cfg, idx: number): string {
    const op = s.operator || '==';
    const value = isTemplate(s.value) ? 'JS' : String(s.value ?? '');
    const text = op === 'default' ? this._l('operator.default') : op === '==' ? value : `${op} ${value}`;
    return `${idx + 1}. ${text || '…'}`;
  }

  private _renderState(s: Cfg, idx: number, states: Cfg[]): TemplateResult {
    const l = this._l;
    const op = s.operator || '==';
    const set = (key: string) => (v: unknown) => this._patchState(idx, { [key]: v });
    const visual = ['operator', 'value', ...STATE_FIELDS.filter((k) => fits(k, s[k]))];
    if (s.styles === undefined || isPlainObject(s.styles)) visual.push('styles');
    const other = omit(s, visual);
    const button = (label: string, path: string, disabled: boolean, click: () => void): TemplateResult =>
      html`<ha-icon-button .label=${l(label)} .path=${path} .disabled=${disabled} @click=${click}></ha-icon-button>`;
    return html`
      <ha-expansion-panel outlined .header=${this._stateTitle(s, idx)}>
        <div class="state-actions">
          ${button('states.up', 'M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z', idx === 0, () =>
            this._moveState(idx, -1),
          )}
          ${button(
            'states.down',
            'M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z',
            idx === states.length - 1,
            () => this._moveState(idx, 1),
          )}
          ${button('states.remove', DELETE_PATH, false, () => this._setStates(states.filter((_, i) => i !== idx)))}
        </div>
        <div class="field">
          <div class="field-head"><span>${l('states.operator')}</span></div>
          <select
            aria-label=${l('states.operator')}
            @change=${(e: Event) => this._setOperator(idx, s, (e.target as HTMLSelectElement).value)}
          >
            ${OPERATORS.map((o) => html`<option value=${o} .selected=${o === op}>${l(`operator.${o}`)}</option>`)}
          </select>
        </div>
        ${op === 'default'
          ? nothing
          : html`<div class="field">
              <div class="field-head">
                <span>${l('states.value')}</span>
                ${op === 'regex' ? nothing : renderJsButton(s.value, set('value'), l)}
              </div>
              ${renderText(s.value, (v) => this._patchState(idx, { value: this._stateValue(v, s.value, op) }), {
                label: l('states.value'),
                multiline: op === 'template',
              })}
            </div>`}
        <div class="sub">${l('states.overrides')}</div>
        ${STATE_FIELDS.map((k) => this._field(k, s[k], set(k)))}
        <div class="sub">${l('tab.styles')}</div>
        ${visual.includes('styles')
          ? html`<zapny-styles-editor
              .localize=${l}
              .styles=${s.styles}
              .customFields=${this._customFieldNames(this._config.custom_fields, s.custom_fields)}
              @value-changed=${(e: CustomEvent) => {
                e.stopPropagation();
                this._patchState(idx, { styles: e.detail.value });
              }}
            ></zapny-styles-editor>`
          : html`<div class="note">${l('field.yaml')}</div>`}
        <div class="sub">${l('states.other')}</div>
        <zapny-yaml-field
          .localize=${l}
          .label=${l('states.other')}
          .value=${other}
          @value-changed=${(e: CustomEvent) => {
            e.stopPropagation();
            const next = [...states];
            next[idx] = { ...omit(s, Object.keys(other)), ...(e.detail.value || {}) };
            this._setStates(next);
          }}
        ></zapny-yaml-field>
      </ha-expansion-panel>
    `;
  }

  static styles = [
    fieldStyles,
    css`
      :host {
        display: block;
      }
      .sub {
        margin: 16px 0 4px;
        font-weight: 500;
      }
      .state-actions {
        display: flex;
        justify-content: flex-end;
      }
      .switch {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 36px;
      }
      .switch label {
        display: flex;
        align-items: center;
        gap: 10px;
        cursor: pointer;
      }
      .switch input {
        width: 18px;
        height: 18px;
        margin: 0;
        accent-color: var(--primary-color);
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
      .title {
        flex: 1;
      }
      .modes {
        display: flex;
        padding: 2px;
        border-radius: 8px;
        background: var(--secondary-background-color);
      }
      .modes button {
        padding: 5px 12px;
        font: inherit;
        font-size: 13px;
        color: var(--secondary-text-color);
        background: none;
        border: none;
        border-radius: 6px;
        cursor: pointer;
      }
      .modes button[aria-pressed='true'] {
        color: #0f1b2d;
        background: #ffb400;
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
