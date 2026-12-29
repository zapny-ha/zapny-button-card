import { LitElement, html, css, nothing, TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { fireEvent } from '../common/fire-event';

export const STYLE_TARGETS = [
  'card',
  'icon',
  'name',
  'state',
  'label',
  'entity_picture',
  'img_cell',
  'grid',
  'lock',
  'tooltip',
];

const COMMON_PROPS = [
  'color',
  'background-color',
  'opacity',
  'border-radius',
  'border',
  'padding',
  'margin',
  'width',
  'height',
  'font-size',
  'font-weight',
  'text-align',
  'animation',
  'box-shadow',
  'transform',
  'filter',
  'letter-spacing',
  'text-transform',
  'justify-self',
  'align-self',
];

type StyleList = Record<string, unknown>[];
type StylesObj = Record<string, any>;

const isScalar = (v: unknown): boolean => ['string', 'number', 'boolean'].includes(typeof v);

/**
 * Editor for a `styles:` object (card / icon / name / state / label ...).
 * Every target is a list of single-key objects, exactly as in the original button-card:
 *   styles: { icon: [ { color: red }, { width: 80% } ] }
 * Unknown targets (custom_fields, ...) and complex values are preserved untouched.
 */
@customElement('zapny-styles-editor')
export class ZapnyStylesEditor extends LitElement {
  @property({ attribute: false }) public hass?: any;

  @property({ attribute: false }) public styles?: StylesObj;

  @property({ attribute: false }) public localize: (k: string) => string = (k) => k;

  /** Target that should be hidden (e.g. none). */
  @property({ type: Array }) public targets: string[] = STYLE_TARGETS;

  private _emit(styles: StylesObj): void {
    const out: StylesObj = {};
    for (const [k, v] of Object.entries(styles)) {
      if (Array.isArray(v) && v.length === 0) continue;
      out[k] = v;
    }
    fireEvent(this, 'value-changed' as any, { value: Object.keys(out).length ? out : undefined });
  }

  private _list(target: string): StyleList {
    const v = this.styles?.[target];
    return Array.isArray(v) ? (v as StyleList) : [];
  }

  private _setList(target: string, list: StyleList): void {
    this._emit({ ...(this.styles || {}), [target]: list });
  }

  private _updateRow(target: string, idx: number, key: string, value: unknown): void {
    const list = [...this._list(target)];
    list[idx] = { [key]: value };
    this._setList(target, list);
  }

  private _removeRow(target: string, idx: number): void {
    const list = [...this._list(target)];
    list.splice(idx, 1);
    this._setList(target, list);
  }

  private _addRow(target: string, prop: string): void {
    this._setList(target, [...this._list(target), { [prop]: '' }]);
  }

  private _valueToText(v: unknown): string {
    if (v === undefined || v === null) return '';
    return isScalar(v) ? String(v) : JSON.stringify(v);
  }

  private _textToValue(text: string, orig: unknown): unknown {
    if (!isScalar(orig) && orig !== undefined && orig !== '') {
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    }
    return text;
  }

  private _renderRow(target: string, row: Record<string, unknown>, idx: number): TemplateResult {
    const key = Object.keys(row)[0] ?? '';
    const value = row[key];
    const complex = !isScalar(value) && value !== undefined;
    const isTemplate = typeof value === 'string' && (value.includes('[[[') || value.includes('\n'));
    return html`
      <div class="row">
        <ha-textfield
          class="prop"
          .label=${this.localize('styles.property')}
          .value=${key}
          @change=${(e: Event) => this._updateRow(target, idx, (e.target as HTMLInputElement).value.trim(), value)}
        ></ha-textfield>
        ${isTemplate
          ? html`<ha-textarea
              class="val"
              .label=${this.localize('styles.value')}
              .value=${this._valueToText(value)}
              autogrow
              @change=${(e: Event) => this._updateRow(target, idx, key, (e.target as HTMLInputElement).value)}
            ></ha-textarea>`
          : html`<ha-textfield
              class="val"
              .label=${this.localize('styles.value')}
              .value=${this._valueToText(value)}
              .helper=${complex ? this.localize('styles.complex') : ''}
              .helperPersistent=${complex}
              @change=${(e: Event) =>
                this._updateRow(target, idx, key, this._textToValue((e.target as HTMLInputElement).value, value))}
            ></ha-textfield>`}
        <ha-icon-button
          class="del"
          .path=${'M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z'}
          @click=${() => this._removeRow(target, idx)}
        ></ha-icon-button>
      </div>
    `;
  }

  private _renderTarget(target: string): TemplateResult {
    const list = this._list(target);
    return html`
      <ha-expansion-panel
        outlined
        .header=${this.localize(`styles.target.${target}`)}
        .expanded=${list.length > 0 && target === 'card'}
      >
        ${list.length === 0 ? html`<div class="empty">${this.localize('styles.empty')}</div>` : nothing}
        ${list.map((row, i) => this._renderRow(target, row, i))}
        <select
          class="add"
          @change=${(e: Event) => {
            const sel = e.target as HTMLSelectElement;
            let prop = sel.value;
            sel.value = '';
            if (!prop) return;
            if (prop === '__custom') prop = 'property';
            this._addRow(target, prop);
          }}
        >
          <option value="">${this.localize('styles.add_property')}</option>
          ${COMMON_PROPS.map((p) => html`<option value=${p}>${p}</option>`)}
          <option value="__custom">${this.localize('styles.custom_property')}</option>
        </select>
      </ha-expansion-panel>
    `;
  }

  protected render(): TemplateResult {
    const extra = Object.keys(this.styles || {}).filter((k) => !STYLE_TARGETS.includes(k));
    return html`
      <div class="hint">${this.localize('styles.hint')}</div>
      ${this.targets.map((t) => this._renderTarget(t))}
      ${extra.length
        ? html`<div class="hint">${this.localize('styles.other_preserved')} (${extra.join(', ')})</div>`
        : nothing}
    `;
  }

  static styles = css`
    :host {
      display: block;
    }
    ha-expansion-panel {
      margin-bottom: 8px;
      display: block;
    }
    .row {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      margin: 8px 0;
    }
    .prop {
      flex: 0 0 38%;
    }
    .val {
      flex: 1;
      min-width: 0;
    }
    .del {
      flex: 0 0 auto;
      color: var(--secondary-text-color);
    }
    .hint,
    .empty {
      color: var(--secondary-text-color);
      font-size: 12px;
      margin: 4px 0 8px;
    }
    select.add {
      margin: 8px 0;
      padding: 8px;
      border-radius: 4px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      border: 1px solid var(--divider-color);
      max-width: 100%;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'zapny-styles-editor': ZapnyStylesEditor;
  }
}
