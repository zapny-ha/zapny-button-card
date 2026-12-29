import { LitElement, html, css, nothing, TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { fireEvent } from '../common/fire-event';
import { toHex } from './css-data';
import { DELETE_PATH, Localize, fieldStyles, isPlainObject, isTemplate, keepType, renderText } from './fields';
import {
  Animation,
  EntityValue,
  StylesObj,
  formatAnimation,
  formatEntityValue,
  getStyle,
  parseAnimation,
  parseEntityValue,
  setStyle,
} from './style-model';

type Cfg = Record<string, any>;
type Styles = StylesObj | undefined;

const TEXTS = ['name', 'state', 'label'];
const SHOWN: Record<string, boolean> = { name: true, state: false, label: false, icon: true };
const LAYOUTS = ['vertical', 'icon_name_state2nd', 'icon_state_name2nd', 'icon_name_state', 'icon_label'];
const SIMPLE_ACTIONS = ['none', 'toggle', 'more-info', 'navigate', 'url', 'perform-action', 'call-service', 'assist'];
const NUMERIC = ['<', '<=', '>', '>='];

/** Settings the simple mode shows; the rest is only counted and stays in the advanced mode. */
const KNOWN_KEYS = [
  'type',
  'entity',
  'name',
  'icon',
  'label',
  'show_name',
  'show_state',
  'show_label',
  'show_icon',
  'layout',
  'aspect_ratio',
  'size',
  'color',
  'tap_action',
  'hold_action',
  'styles',
  'state',
  'section_mode',
  'grid_options',
  'visibility',
];
const KNOWN_STATE_KEYS = ['operator', 'value', 'icon', 'color', 'styles'];
const KNOWN_STYLES: Record<string, string[]> = {
  card: ['background-color', 'background', 'opacity', 'border-radius', 'padding'],
  icon: ['color', 'width'],
  name: ['color', 'font-size'],
  state: ['color', 'font-size'],
  label: ['color', 'font-size'],
};

function countOther(obj: Cfg, keys: string[], styles: Record<string, string[]>): number {
  const own = Object.keys(obj).filter((k) => !keys.includes(k)).length;
  const inStyles = Object.entries((isPlainObject(obj.styles) && obj.styles) || {}).flatMap(([target, list]) =>
    Array.isArray(list)
      ? list.flatMap((e) => Object.keys(e || {})).filter((p) => !styles[target]?.includes(p))
      : [target],
  ).length;
  return own + inStyles;
}

interface SliderDef {
  /** unit -> [min, max, step]; the first unit is used for a new value */
  units: Record<string, [number, number, number]>;
  initial: number;
}
const SLIDERS: Record<string, SliderDef> = {
  icon_size: { units: { '%': [10, 100, 5], px: [10, 200, 2] }, initial: 40 },
  text_size: { units: { px: [8, 60, 1], em: [0.5, 4, 0.1], rem: [0.5, 4, 0.1] }, initial: 14 },
  opacity: { units: { '%': [10, 100, 5] }, initial: 100 },
  radius: { units: { px: [0, 50, 1], '%': [0, 50, 1] }, initial: 12 },
  padding: { units: { '%': [0, 30, 1], px: [0, 60, 1] }, initial: 4 },
};

/** The default mode of the editor: everyday settings in plain words, no CSS and no code. */
@customElement('zapny-simple-editor')
export class ZapnySimpleEditor extends LitElement {
  @property({ attribute: false }) public hass?: any;

  @property({ attribute: false }) public config: Cfg = {};

  @property({ attribute: false }) public localize: Localize = (k) => k;

  // ---------- config ----------

  private _emit(patch: Cfg): void {
    const config = Object.fromEntries(
      Object.entries({ ...this.config, ...patch }).filter(([, v]) => v !== undefined && v !== ''),
    );
    fireEvent(this, 'value-changed', { value: config });
  }

  private _shown(part: string): boolean {
    return this.config[`show_${part}`] ?? SHOWN[part];
  }

  private get _states(): Cfg[] | undefined {
    const s = this.config.state;
    if (s === undefined) return [];
    return Array.isArray(s) && s.every(isPlainObject) ? s : undefined;
  }

  private _patchState(idx: number, patch: Cfg): void {
    const states = [...this._states!];
    states[idx] = Object.fromEntries(
      Object.entries({ ...states[idx], ...patch }).filter(([k, v]) => v !== undefined && (v !== '' || k === 'value')),
    );
    this._emit({ state: states });
  }

  // ---------- controls ----------

  private _selector(selector: Cfg, value: unknown, onChange: (v: any) => void): TemplateResult {
    return html`<ha-selector
      .hass=${this.hass}
      .selector=${selector}
      .value=${value}
      .label=${''}
      .required=${false}
      @value-changed=${(e: CustomEvent) => {
        e.stopPropagation();
        onChange(e.detail.value);
      }}
    ></ha-selector>`;
  }

  private _field(label: string, control: TemplateResult): TemplateResult {
    return html`<div class="field">
      <div class="field-head"><span>${this.localize(label)}</span></div>
      ${control}
    </div>`;
  }

  private _advancedLink(): TemplateResult {
    return html`<button type="button" class="link" @click=${() => fireEvent(this, 'zapny-advanced', undefined)}>
      ${this.localize('simple.in_advanced')}
    </button>`;
  }

  private _select(
    label: string,
    value: string,
    options: [string, string][],
    onChange: (v: string) => void,
  ): TemplateResult {
    return html`<select
      aria-label=${this.localize(label)}
      @change=${(e: Event) => onChange((e.target as HTMLSelectElement).value)}
    >
      ${options.map(([v, text]) => html`<option value=${v} .selected=${v === value}>${text}</option>`)}
    </select>`;
  }

  private _toggle(label: string, on: boolean, onChange: (v: boolean) => void): TemplateResult {
    return html`<label class="toggle">
      <input
        type="checkbox"
        role="switch"
        .checked=${live(on)}
        @change=${(e: Event) => onChange((e.target as HTMLInputElement).checked)}
      />
      <span>${this.localize(label)}</span>
    </label>`;
  }

  private _reset(label: string, onReset: () => void): TemplateResult {
    return html`<ha-icon-button
      class="reset"
      .label=${`${this.localize('simple.reset')}: ${this.localize(label)}`}
      .path=${'M12.5,8C9.85,8 7.45,9 5.6,10.6L2,7V16H11L7.38,12.38C8.77,11.22 10.54,10.5 12.5,10.5C16.04,10.5 19.05,12.81 20.1,16L22.47,15.22C21.08,11.03 17.15,8 12.5,8Z'}
      @click=${onReset}
    ></ha-icon-button>`;
  }

  private _color(label: string, value: unknown, onChange: (v: string | undefined) => void): TemplateResult {
    const l = this.localize;
    const text = value === undefined || value === null ? '' : String(value);
    const template = isTemplate(text);
    return html`<div class="prop">
      <span class="prop-label">${l(label)}</span>
      ${template
        ? this._advancedLink()
        : html`<span class="value">${text || l('simple.auto')}</span>
            <label class="swatch ${text ? '' : 'none'}">
              <span style="background:${text || 'transparent'}"></span>
              <input
                type="color"
                aria-label=${l(label)}
                .value=${live(toHex(text) ?? '#888888')}
                @change=${(e: Event) => onChange((e.target as HTMLInputElement).value)}
              />
            </label>`}
      ${text ? this._reset(label, () => onChange(undefined)) : html`<span class="reset"></span>`}
    </div>`;
  }

  private _slider(id: string, value: unknown, onChange: (v: unknown) => void, label = `simple.${id}`): TemplateResult {
    const l = this.localize;
    const def = SLIDERS[id];
    const set = value !== undefined && value !== null && value !== '';
    // opacity can also be written as 0.7
    const fraction = id === 'opacity' && set && !isNaN(Number(value));
    const m = /^\s*(\d*\.?\d+)\s*(px|%|em|rem)\s*$/.exec(fraction ? `${Number(value) * 100}%` : String(value ?? ''));
    const unit = m ? m[2] : Object.keys(def.units)[0];
    const range = def.units[unit];
    const editable = !set || (m && range);
    const number = m ? Number(m[1]) : def.initial;
    const [min, max, step] = range || [0, 0, 1];
    return html`<div class="prop">
      <span class="prop-label">${l(label)}</span>
      ${isTemplate(value)
        ? this._advancedLink()
        : !editable
          ? html`<span class="value">${String(value)}</span>`
          : html`<input
                type="range"
                aria-label=${l(label)}
                min=${Math.min(min, number)}
                max=${Math.max(max, number)}
                step=${number % step ? 'any' : step}
                .value=${live(String(number))}
                @input=${(e: Event) => {
                  const input = e.target as HTMLInputElement;
                  const n = Math.round(Number(input.value) * 10) / 10;
                  input.nextElementSibling!.textContent = `${n} ${unit}`;
                }}
                @change=${(e: Event) => {
                  const n = Math.round(Number((e.target as HTMLInputElement).value) * 10) / 10;
                  onChange(fraction ? n / 100 : `${n}${unit}`);
                }}
              />
              <output .textContent=${live(set ? `${number} ${unit}` : l('simple.auto'))}></output>`}
      ${set ? this._reset(label, () => onChange(undefined)) : html`<span class="reset"></span>`}
    </div>`;
  }

  // ---------- content ----------

  private _renderContent(): TemplateResult {
    const l = this.localize;
    const c = this.config;
    const text = (key: string): TemplateResult =>
      typeof c[key] === 'object' || isTemplate(c[key])
        ? this._advancedLink()
        : renderText(c[key], (v) => this._emit({ [key]: keepType(v, c[key]) }), {
            label: l(key),
            placeholder: key === 'name' ? l('simple.name_default') : undefined,
          });
    return html`
      ${this._field(
        'entity',
        isTemplate(c.entity)
          ? this._advancedLink()
          : this._selector({ entity: {} }, c.entity, (v) => this._emit({ entity: v })),
      )}
      <div class="part">
        ${this._toggle('icon', this._shown('icon'), (v) => this._emit({ show_icon: v }))}
        ${this._shown('icon')
          ? isTemplate(c.icon)
            ? this._advancedLink()
            : this._selector({ icon: { placeholder: l('simple.icon_default') } }, c.icon, (v) =>
                this._emit({ icon: v }),
              )
          : nothing}
      </div>
      <div class="part">
        ${this._toggle('name', this._shown('name'), (v) => this._emit({ show_name: v }))}
        ${this._shown('name') ? text('name') : nothing}
      </div>
      <div class="part">
        ${this._toggle('simple.state', this._shown('state'), (v) => this._emit({ show_state: v }))}
      </div>
      <div class="part">
        ${this._toggle('simple.label', this._shown('label'), (v) => this._emit({ show_label: v }))}
        ${this._shown('label') ? this._renderLabel(text) : nothing}
      </div>
    `;
  }

  private _unitOf(entity: string, attribute?: string): string {
    const s = this.hass?.states?.[entity];
    if (!attribute) return s?.attributes?.unit_of_measurement ?? '';
    return /temperature/.test(attribute) ? (this.hass?.config?.unit_system?.temperature ?? '') : '';
  }

  private _renderLabel(text: (key: string) => TemplateResult): TemplateResult {
    const l = this.localize;
    const label = this.config.label;
    const parsed = parseEntityValue(label);
    if (isTemplate(label) && !parsed) return this._advancedLink();
    const set = (v: EntityValue): void => this._emit({ label: formatEntityValue(v) });
    const first = this.config.entity && !isTemplate(this.config.entity) ? this.config.entity : 'sun.sun';
    const attributes = Object.entries(this.hass?.states?.[parsed?.entity ?? '']?.attributes ?? {})
      .filter(([k, v]) => ['string', 'number'].includes(typeof v) && /^[A-Za-z_]\w*$/.test(k))
      .map(([k]) => k);
    if (parsed?.attribute && !attributes.includes(parsed.attribute)) attributes.unshift(parsed.attribute);
    return html`
      ${this._select(
        'simple.label_source',
        parsed ? 'entity' : 'text',
        [
          ['text', l('simple.label_text')],
          ['entity', l('simple.label_entity')],
        ],
        (v) =>
          v === 'entity' ? set({ entity: first, suffix: this._unitOf(first) }) : this._emit({ label: undefined }),
      )}
      ${!parsed
        ? text('label')
        : html`
            ${this._selector({ entity: {} }, parsed.entity, (entity) =>
              entity ? set({ entity, suffix: this._unitOf(entity) }) : this._emit({ label: undefined }),
            )}
            <div class="two">
              ${this._field(
                'simple.label_value',
                this._select(
                  'simple.label_value',
                  parsed.attribute ?? '',
                  [
                    ['', l('simple.label_state')],
                    ...attributes.map((a): [string, string] => [a, this._attrName(parsed.entity, a)]),
                  ],
                  (a) =>
                    set({ entity: parsed.entity, attribute: a || undefined, suffix: this._unitOf(parsed.entity, a) }),
                ),
              )}
              ${this._field(
                'simple.label_unit',
                renderText(parsed.suffix, (suffix) => suffix !== parsed.suffix && set({ ...parsed, suffix }), {
                  label: l('simple.label_unit'),
                }),
              )}
            </div>
          `}
    `;
  }

  private _attrName(entity: string, attribute: string): string {
    const s = this.hass?.states?.[entity];
    return (s && this.hass?.formatEntityAttributeName?.(s, attribute)) || attribute;
  }

  // ---------- look ----------

  /** Background and icon colour of the card or of one state, wherever the config keeps it. */
  private _part(obj: Cfg, part: 'background' | 'icon', patch: (p: Cfg) => void): TemplateResult {
    const byCard = ['card', 'label-card'].includes(this.config.color_type);
    const target = part === 'icon' ? 'icon' : 'card';
    const prop =
      part === 'icon'
        ? 'color'
        : getStyle(obj.styles, 'card', 'background-color') === undefined &&
            getStyle(obj.styles, 'card', 'background') !== undefined
          ? 'background'
          : 'background-color';
    const plain = byCard === (part === 'background') && !/^auto/.test(obj.color ?? '') ? obj.color : undefined;
    return this._color(`simple.${part}`, getStyle(obj.styles, target, prop) ?? plain, (v) => {
      const p: Cfg = { styles: setStyle(obj.styles, target, prop, v) };
      if (v === undefined && plain !== undefined) p.color = undefined;
      patch(p);
    });
  }

  private _renderLook(): TemplateResult {
    const l = this.localize;
    const c = this.config;
    const styles: Styles = c.styles;
    if (styles !== undefined && !isPlainObject(styles)) return this._advancedLink();
    const texts = TEXTS.filter((t) => this._shown(t));
    const setText = (t: string, prop: string, v: unknown): void => this._emit({ styles: setStyle(styles, t, prop, v) });
    const card = (prop: string) => (v: unknown) => this._emit({ styles: setStyle(styles, 'card', prop, v) });
    const width = getStyle(styles, 'icon', 'width');
    const ratios: [string, string][] = ['', '1/1', '2/1'].map((r) => [r, l(`simple.shape.${r || 'auto'}`)]);
    const ratio = String(c.aspect_ratio ?? '');
    if (!ratios.some(([r]) => r === ratio)) ratios.push([ratio, ratio]);
    const layout = c.layout ?? 'vertical';
    const layouts = LAYOUTS.includes(layout) ? LAYOUTS : [...LAYOUTS, layout];
    return html`
      <div class="two">
        ${this._field(
          'layout',
          this._select(
            'layout',
            layout,
            layouts.map((v) => [v, l(`layout.${v}`)]),
            (v) => this._emit({ layout: v }),
          ),
        )}
        ${c.section_mode
          ? nothing
          : this._field(
              'simple.shape',
              this._select('simple.shape', ratio, ratios, (v) => this._emit({ aspect_ratio: v })),
            )}
      </div>
      ${this._part(c, 'background', (p) => this._emit(p))}
      ${this._shown('icon') ? this._part(c, 'icon', (p) => this._emit(p)) : nothing}
      ${this._shown('icon')
        ? this._slider('icon_size', width ?? c.size, (v) =>
            this._emit(
              v === undefined
                ? { size: undefined, styles: setStyle(styles, 'icon', 'width', undefined) }
                : width !== undefined
                  ? { styles: setStyle(styles, 'icon', 'width', v) }
                  : { size: v },
            ),
          )
        : nothing}
      ${this._slider('radius', getStyle(styles, 'card', 'border-radius'), card('border-radius'))}
      ${this._slider('padding', getStyle(styles, 'card', 'padding'), card('padding'))}
      ${this._slider('opacity', getStyle(styles, 'card', 'opacity'), card('opacity'))}
      ${texts.map(
        (t) => html`
          ${this._color(`simple.color.${t}`, getStyle(styles, t, 'color'), (v) => setText(t, 'color', v))}
          ${this._slider(
            'text_size',
            getStyle(styles, t, 'font-size'),
            (v) => setText(t, 'font-size', v),
            `simple.size.${t}`,
          )}
        `,
      )}
    `;
  }

  // ---------- actions ----------

  private _renderAction(key: string): TemplateResult {
    const v = this.config[key];
    const simple = v === undefined || (isPlainObject(v) && SIMPLE_ACTIONS.includes(v.action));
    return this._field(
      key,
      simple
        ? this._selector({ ui_action: {} }, v, (a) => this._emit({ [key]: a?.action ? a : undefined }))
        : this._advancedLink(),
    );
  }

  // ---------- states ----------

  private _renderStates(): TemplateResult {
    const l = this.localize;
    const states = this._states;
    if (!states) return this._advancedLink();
    const current = this.hass?.states?.[this.config.entity]?.state;
    return html`
      <div class="hint">${l(this.config.entity ? 'simple.states_hint' : 'simple.states_no_entity')}</div>
      ${states.map((s, i) => this._renderState(s, i))}
      ${this.config.entity
        ? html`<button
            type="button"
            class="add-btn"
            @click=${() => this._emit({ state: [...states, { value: states.length ? '' : (current ?? '') }] })}
          >
            ${l('simple.add_state')}
          </button>`
        : nothing}
    `;
  }

  private _renderState(s: Cfg, idx: number): TemplateResult {
    const l = this.localize;
    const op = s.operator || '==';
    const operators = ['==', '!=', '>', '<', 'default'];
    if (!operators.includes(op)) operators.push(op);
    const patch = (p: Cfg): void => this._patchState(idx, p);
    const value = (v: unknown): void => patch({ value: v ?? '' });
    return html`<div class="state">
      <div class="when">
        ${this._select(
          'states.operator',
          op,
          operators.map((o) => [o, l(['<=', '>='].includes(o) ? `operator.${o}` : `simple.when.${o}`)]),
          (o) =>
            patch({
              operator: o === '==' ? undefined : o,
              value: o === 'default' ? undefined : keepType(String(s.value ?? ''), NUMERIC.includes(o) ? 0 : ''),
            }),
        )}
        <ha-icon-button
          .label=${l('states.remove')}
          .path=${DELETE_PATH}
          @click=${() => this._emit({ state: this._undefinedIfEmpty(this._states!.filter((_, i) => i !== idx)) })}
        ></ha-icon-button>
      </div>
      ${op === 'default'
        ? nothing
        : isTemplate(s.value) || op === 'template'
          ? this._advancedLink()
          : ['==', '!='].includes(op) && typeof s.value !== 'number' && !isTemplate(this.config.entity)
            ? this._selector({ state: { entity_id: this.config.entity } }, String(s.value ?? ''), value)
            : renderText(s.value, (v) => value(keepType(v, NUMERIC.includes(op) ? 0 : s.value)), {
                label: l('states.value'),
              })}
      ${s.styles !== undefined && !isPlainObject(s.styles)
        ? this._advancedLink()
        : html`
            ${this._part(s, 'icon', patch)} ${this._part(s, 'background', patch)} ${this._renderAnimation(s, patch)}
            ${this._field(
              'simple.other_icon',
              isTemplate(s.icon)
                ? this._advancedLink()
                : this._selector({ icon: { placeholder: l('simple.icon_same') } }, s.icon, (v) => patch({ icon: v })),
            )}
          `}
    </div>`;
  }

  private _undefinedIfEmpty(states: Cfg[]): Cfg[] | undefined {
    return states.length ? states : undefined;
  }

  private _renderAnimation(s: Cfg, patch: (p: Cfg) => void): TemplateResult {
    const l = this.localize;
    const raw = { icon: getStyle(s.styles, 'icon', 'animation'), card: getStyle(s.styles, 'card', 'animation') };
    const set = raw.icon ?? raw.card;
    const current = parseAnimation('icon', raw.icon) ?? parseAnimation('card', raw.card);
    if (set !== undefined && set !== '' && set !== 'none' && !current) {
      return this._field('simple.animation', this._advancedLink());
    }
    const write = (a: Animation | undefined): void => {
      let styles: Styles = s.styles;
      for (const t of ['icon', 'card'] as const) {
        if (a?.target === t) styles = setStyle(styles, t, 'animation', formatAnimation(a));
        else if (parseAnimation(t, raw[t])) styles = setStyle(styles, t, 'animation', undefined);
      }
      patch({ styles });
    };
    const kinds: Record<string, Animation | undefined> = {
      none: undefined,
      'icon-blink': { target: 'icon', name: 'blink', seconds: 2, rest: 'ease infinite' },
      'card-blink': { target: 'card', name: 'blink', seconds: 2, rest: 'ease infinite' },
      'icon-rotating': { target: 'icon', name: 'rotating', seconds: 2, rest: 'linear infinite' },
    };
    const kind = current ? `${current.target}-${current.name}` : 'none';
    if (!(kind in kinds)) kinds[kind] = current;
    return html`
      ${this._field(
        'simple.animation',
        this._select(
          'simple.animation',
          kind,
          Object.keys(kinds).map((k) => [k, l(`simple.animation.${k}`)]),
          (k) => {
            const next = kinds[k];
            write(next && { ...next, seconds: current?.seconds ?? next.seconds });
          },
        ),
      )}
      ${current
        ? html`<div class="prop">
            <span class="prop-label">${l('simple.speed')}</span>
            <input
              type="range"
              aria-label=${l('simple.speed')}
              min="0.5"
              max=${Math.max(10, current.seconds)}
              step="0.5"
              .value=${live(String(current.seconds))}
              @input=${(e: Event) => {
                const input = e.target as HTMLInputElement;
                input.nextElementSibling!.textContent = `${input.value} s`;
              }}
              @change=${(e: Event) => write({ ...current, seconds: Number((e.target as HTMLInputElement).value) })}
            />
            <output .textContent=${live(`${current.seconds} s`)}></output><span class="reset"></span>
          </div>`
        : nothing}
    `;
  }

  // ---------- render ----------

  protected render(): TemplateResult {
    const l = this.localize;
    const states = this._states || [];
    const other =
      countOther(this.config, KNOWN_KEYS, KNOWN_STYLES) +
      states.reduce(
        (n, s) =>
          n +
          countOther(s, KNOWN_STATE_KEYS, {
            card: ['background-color', 'background', 'animation'],
            icon: ['color', 'animation'],
          }),
        0,
      );
    return html`
      <ha-expansion-panel outlined expanded .header=${l('simple.content')}>${this._renderContent()}</ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('simple.look')}>${this._renderLook()}</ha-expansion-panel>
      <ha-expansion-panel outlined .header=${l('simple.actions')}>
        ${this._renderAction('tap_action')} ${this._renderAction('hold_action')}
      </ha-expansion-panel>
      <ha-expansion-panel
        outlined
        .header=${states.length ? `${l('simple.states')} (${states.length})` : l('simple.states')}
      >
        ${this._renderStates()}
      </ha-expansion-panel>
      ${other ? html`<div class="hint">${l('simple.more').replace('{n}', String(other))}</div>` : nothing}
    `;
  }

  static styles = [
    fieldStyles,
    css`
      :host {
        display: block;
      }
      .part {
        margin: 14px 0;
      }
      .part > * + *,
      .state > * + * {
        margin-top: 8px;
      }
      ha-selector {
        display: block;
      }
      .toggle {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 28px;
        cursor: pointer;
      }
      .toggle input {
        appearance: none;
        flex: none;
        position: relative;
        width: 38px;
        height: 22px;
        margin: 0;
        border-radius: 11px;
        background: var(--disabled-color, #888);
        cursor: pointer;
        transition: background 0.15s;
      }
      .toggle input::after {
        content: '';
        position: absolute;
        top: 3px;
        left: 3px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #fff;
        transition: transform 0.15s;
      }
      .toggle input:checked {
        background: var(--primary-color);
      }
      .toggle input:checked::after {
        transform: translateX(16px);
      }
      .toggle input:focus-visible,
      input[type='range']:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 2px;
      }
      .two {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
        gap: 0 12px;
      }
      .prop {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 44px;
      }
      .prop-label {
        flex: 0 0 38%;
      }
      .prop input[type='range'] {
        flex: 1;
        min-width: 0;
        accent-color: var(--primary-color);
      }
      output {
        flex: 0 0 74px;
        text-align: right;
        font-size: 13px;
        font-variant-numeric: tabular-nums;
        color: var(--secondary-text-color);
      }
      .value {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-align: right;
        font-size: 13px;
        color: var(--secondary-text-color);
      }
      .swatch {
        flex: none;
        position: relative;
        width: 44px;
        height: 28px;
        border-radius: 8px;
        border: 1px solid var(--divider-color);
        overflow: hidden;
        cursor: pointer;
      }
      .swatch span {
        position: absolute;
        inset: 0;
      }
      .swatch.none {
        background: linear-gradient(
          to top right,
          transparent 47%,
          var(--secondary-text-color) 48%,
          var(--secondary-text-color) 52%,
          transparent 53%
        );
      }
      .swatch input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        opacity: 0;
        cursor: pointer;
      }
      .swatch:focus-within {
        outline: 2px solid var(--primary-color);
        outline-offset: 2px;
      }
      .reset {
        flex: none;
        width: 32px;
        --mdc-icon-button-size: 32px;
        --ha-icon-button-size: 32px;
        --mdc-icon-size: 18px;
        color: var(--secondary-text-color);
      }
      .link {
        display: block;
        padding: 4px 0;
        font: inherit;
        font-size: 13px;
        text-align: left;
        color: var(--primary-color);
        background: none;
        border: none;
        cursor: pointer;
      }
      .prop .link {
        flex: 1;
        text-align: right;
      }
      .state {
        margin: 12px 0;
        padding: 12px;
        border: 1px solid var(--divider-color);
        border-radius: 12px;
      }
      .when {
        display: flex;
        align-items: center;
        gap: 4px;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    'zapny-simple-editor': ZapnySimpleEditor;
  }
  interface HASSDomEvents {
    'zapny-advanced': undefined;
  }
}
