import { LitElement, html, css, nothing, TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { fireEvent } from '../common/fire-event';
import { STYLE_TARGETS, allCssProps, checkCss, groupsFor, isColorProp, toHex, valuesFor } from './css-data';
import {
  DELETE_PATH,
  Localize,
  fieldStyles,
  isPlainObject,
  isTemplate,
  keepType,
  renderJsButton,
  renderText,
  NO_COLOR,
  commitLive,
  draft,
} from './fields';

type StylesObj = Record<string, any>;
interface Row {
  /** index of the list item and key inside it: `- {color: red, width: 80%}` is one item, two rows */
  item: number;
  key: string;
  value: unknown;
}

const CUSTOM = 'custom_fields.';
const isScalar = (v: unknown): boolean => ['string', 'number', 'boolean'].includes(typeof v);

/**
 * Editor for a `styles:` object, in the format of the original button-card:
 *   styles: { icon: [ { color: red }, { width: 80% } ], custom_fields: { temp: [ ... ] } }
 * Anything it can't show is kept as it is.
 */
@customElement('zapny-styles-editor')
export class ZapnyStylesEditor extends LitElement {
  @property({ attribute: false }) public styles?: StylesObj;

  @property({ attribute: false }) public localize: Localize = (k) => k;

  /** Names of the card's custom fields, each of them can be styled. */
  @property({ attribute: false }) public customFields: string[] = [];

  /** Target that waits for the name of a new custom property. */
  @state() private _naming?: string;

  // ---------- model ----------

  private _raw(target: string): unknown {
    return target.startsWith(CUSTOM)
      ? this.styles?.custom_fields?.[target.slice(CUSTOM.length)]
      : this.styles?.[target];
  }

  private _rows(target: string): Row[] {
    const list = this._raw(target);
    if (!Array.isArray(list)) return [];
    return list.flatMap((entry, item) =>
      isPlainObject(entry) ? Object.entries(entry).map(([key, value]) => ({ item, key, value })) : [],
    );
  }

  private _emit(styles: StylesObj): void {
    fireEvent(this, 'value-changed', { value: Object.keys(styles).length ? styles : undefined });
  }

  private _setTarget(target: string, list: unknown[]): void {
    const styles: StylesObj = { ...(this.styles || {}) };
    const assign = (obj: StylesObj, key: string): void => {
      if (list.length) obj[key] = list;
      else delete obj[key];
    };
    if (target.startsWith(CUSTOM)) {
      const fields = { ...(styles.custom_fields || {}) };
      assign(fields, target.slice(CUSTOM.length));
      if (Object.keys(fields).length) styles.custom_fields = fields;
      else delete styles.custom_fields;
    } else {
      assign(styles, target);
    }
    this._emit(styles);
  }

  /** Replaces one property; `next` undefined removes it. Neighbours and their order stay untouched. */
  private _update(target: string, row: Row, next?: [string, unknown]): void {
    const list = [...(this._raw(target) as unknown[])];
    const entries = Object.entries(list[row.item] as StylesObj).flatMap(([k, v]): [string, unknown][] =>
      k !== row.key ? [[k, v]] : next ? [next] : [],
    );
    if (entries.length) list[row.item] = Object.fromEntries(entries);
    else list.splice(row.item, 1);
    this._setTarget(target, list);
  }

  private _add(target: string, prop: string): void {
    this._setTarget(target, [...((this._raw(target) as unknown[]) || []), { [prop]: '' }]);
  }

  // ---------- rows ----------

  /** `[ "blink 3s linear infinite" ]` is shown as plain text and written back as a one-item list. */
  private _toText(v: unknown): string {
    if (v === undefined || v === null) return '';
    if (Array.isArray(v) && v.length === 1 && isScalar(v[0])) return String(v[0]);
    return isScalar(v) ? String(v) : JSON.stringify(v);
  }

  private _fromText(text: string, orig: unknown): unknown {
    if (Array.isArray(orig) && orig.length === 1 && isScalar(orig[0])) return [keepType(text, orig[0])];
    if (typeof orig === 'object' && orig !== null) {
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    }
    return keepType(text, orig);
  }

  private _renderRow(target: string, row: Row): TemplateResult {
    const l = this.localize;
    const text = this._toText(row.value);
    const template = isTemplate(text);
    const set = (v: unknown): void => this._update(target, row, [row.key, v]);
    const pick = (e: Event): void => commitLive(e, (v) => set(this._fromText(v, row.value)));
    const problem = template ? undefined : checkCss(row.key, text);
    const color = isColorProp(row.key) && !template;
    const values = valuesFor(row.key);
    const listId = values.length ? `values-${row.key}` : undefined;
    return html`
      <div class="row">
        <div class="line">
          <input
            type="text"
            class="prop"
            list="props"
            autocomplete="off"
            spellcheck="false"
            aria-label=${l('styles.property')}
            title=${row.key}
            .value=${draft(row.key)}
            @change=${(e: Event) => {
              const key = (e.target as HTMLInputElement).value.trim();
              if (key) this._update(target, row, [key, row.value]);
              else this.requestUpdate();
            }}
          />
          ${template
            ? html`<span class="grow"></span>`
            : html`
                ${color
                  ? html`<label class="swatch" style="--swatch:${text || 'transparent'}">
                      <input
                        type="color"
                        aria-label=${l('styles.pick_color')}
                        .value=${draft(toHex(text) ?? NO_COLOR)}
                        @input=${pick}
                        @change=${pick}
                      />
                    </label>`
                  : nothing}
                <div class="grow">
                  ${renderText(text, (v) => set(this._fromText(v, row.value)), {
                    list: listId,
                    label: `${row.key}: ${l('styles.value')}`,
                    placeholder: l('styles.value'),
                  })}
                </div>
              `}
          ${renderJsButton(text, (v) => set(v === '' ? '' : v), l)}
          <ha-icon-button
            class="del"
            .label=${l('styles.remove')}
            .path=${DELETE_PATH}
            @click=${() => this._update(target, row)}
          ></ha-icon-button>
        </div>
        ${template ? renderText(text, (v) => set(this._fromText(v, row.value)), { label: row.key }) : nothing}
        ${problem ? html`<div class="warn">${l(`styles.bad_${problem}`)}</div>` : nothing}
      </div>
    `;
  }

  // ---------- targets ----------

  private _renderAdd(target: string): TemplateResult {
    const l = this.localize;
    if (this._naming === target) {
      return html`<div class="line">
        <input
          type="text"
          class="naming"
          list="props"
          autocomplete="off"
          placeholder=${l('styles.custom_placeholder')}
          aria-label=${l('styles.custom_placeholder')}
          @change=${(e: Event) => {
            const prop = (e.target as HTMLInputElement).value.trim();
            this._naming = undefined;
            if (prop) this._add(target, prop);
          }}
        />
      </div>`;
    }
    return html`<select
      class="add"
      aria-label=${l('styles.add_property')}
      @change=${async (e: Event) => {
        const sel = e.target as HTMLSelectElement;
        const prop = sel.value;
        sel.value = '';
        if (prop !== '__custom') {
          this._add(target, prop);
          return;
        }
        this._naming = target;
        await this.updateComplete;
        this.shadowRoot?.querySelector<HTMLInputElement>('.naming')?.focus();
      }}
    >
      <option value="">${l('styles.add_property')}</option>
      <option value="__custom">${l('styles.custom_property')}</option>
      ${groupsFor(target).map(
        (g) =>
          html`<optgroup label=${l(`styles.group.${g.id}`)}>
            ${g.props.map((p) => html`<option value=${p}>${p}</option>`)}
          </optgroup>`,
      )}
    </select>`;
  }

  private _renderTarget(target: string): TemplateResult {
    const l = this.localize;
    const raw = this._raw(target);
    const editable = raw === undefined || raw === null || Array.isArray(raw);
    const rows = this._rows(target);
    const name = target.startsWith(CUSTOM) ? target.slice(CUSTOM.length) : l(`styles.target.${target}`);
    const hint = l(`styles.hint.${target}`);
    return html`
      <ha-expansion-panel outlined .header=${rows.length ? `${name} (${rows.length})` : name}>
        ${hint.startsWith('styles.') ? nothing : html`<div class="hint">${hint}</div>`}
        ${rows.map((row) => this._renderRow(target, row))}
        ${editable ? this._renderAdd(target) : html`<div class="warn">${l('styles.kept')}</div>`}
      </ha-expansion-panel>
    `;
  }

  private _renderCustomFields(): TemplateResult | typeof nothing {
    const l = this.localize;
    const raw = this.styles?.custom_fields;
    if (typeof raw === 'string') {
      return html`<div class="sub">${l('styles.custom_fields')}</div>
        ${renderText(raw, (v) => {
          const styles: StylesObj = { ...this.styles, custom_fields: v };
          if (!v.trim()) delete styles.custom_fields;
          this._emit(styles);
        })}`;
    }
    const names = Array.from(new Set([...this.customFields, ...Object.keys(raw || {})]));
    if (!names.length) return nothing;
    return html`<div class="sub">${l('styles.custom_fields')}</div>
      ${names.map((n) => this._renderTarget(CUSTOM + n))}`;
  }

  protected render(): TemplateResult {
    const used = new Set(
      [...STYLE_TARGETS, ...Object.keys(this.styles?.custom_fields || {}).map((n) => CUSTOM + n)].flatMap((t) =>
        this._rows(t).map((r) => r.key),
      ),
    );
    return html`
      ${STYLE_TARGETS.map((t) => this._renderTarget(t))} ${this._renderCustomFields()}
      <datalist id="props">${allCssProps().map((p) => html`<option value=${p}></option>`)}</datalist>
      ${Array.from(used)
        .filter((p) => valuesFor(p).length)
        .map(
          (p) =>
            html`<datalist id="values-${p}">${valuesFor(p).map((v) => html`<option value=${v}></option>`)}</datalist>`,
        )}
    `;
  }

  static styles = [
    fieldStyles,
    css`
      :host {
        display: block;
      }
      .row {
        margin: 8px 0;
      }
      .line {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .line input.prop {
        flex: 0 1 38%;
        width: 38%;
      }
      .grow {
        flex: 1 1 0;
        min-width: 0;
      }
      .row > textarea {
        margin-top: 6px;
      }
      .del {
        flex: none;
        --mdc-icon-button-size: 36px;
        --ha-icon-button-size: 36px;
        --mdc-icon-size: 20px;
        color: var(--secondary-text-color);
      }
      .swatch {
        flex: none;
        position: relative;
        width: 28px;
        height: 28px;
        border-radius: 6px;
        border: 1px solid var(--divider-color);
        background: var(--swatch);
        overflow: hidden;
        cursor: pointer;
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
      }
      select.add {
        margin: 8px 0;
      }
      .sub {
        margin: 12px 0 6px;
        font-weight: 500;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    'zapny-styles-editor': ZapnyStylesEditor;
  }
}
