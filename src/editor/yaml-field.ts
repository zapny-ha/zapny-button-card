import { LitElement, html, css, nothing, TemplateResult, PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { parse, stringify } from 'yaml';
import { fireEvent } from '../common/fire-event';
import { fieldStyles, isPlainObject, isTemplate, Localize } from './fields';

/** YAML text area for one object. Invalid input is reported and never overwrites the config. */
@customElement('zapny-yaml-field')
export class ZapnyYamlField extends LitElement {
  @property({ attribute: false }) public value?: unknown;

  @property({ attribute: false }) public localize: Localize = (k) => k;

  @property() public label = 'YAML';

  @state() private _text = '';

  @state() private _error?: string;

  private _shown?: string;

  protected willUpdate(changed: PropertyValues): void {
    if (!changed.has('value')) return;
    const json = JSON.stringify(this.value);
    if (this.hasUpdated && json === this._shown) return;
    this._shown = json;
    this._text = this._stringify(this.value);
    this._error = undefined;
  }

  private _stringify(v: unknown): string {
    if (v === undefined || (isPlainObject(v) && Object.keys(v).length === 0)) return '';
    return typeof v === 'string' ? v : stringify(v, { lineWidth: 0 });
  }

  private _changed(text: string): void {
    let value: unknown;
    try {
      // `[[[ ... ]]]` alone would be read as nested YAML lists
      value = isTemplate(text) ? text : parse(text);
      if (value === null) value = undefined;
      if (value !== undefined && !isPlainObject(value) && !isTemplate(value)) {
        throw new Error(this.localize('yaml.mapping'));
      }
    } catch (e: any) {
      this._error = String(e?.message || e);
      return;
    }
    this._error = undefined;
    this._shown = JSON.stringify(value);
    fireEvent(this, 'value-changed', { value });
  }

  protected render(): TemplateResult {
    return html`
      <textarea
        class="code"
        spellcheck="false"
        aria-label=${this.label}
        rows=${Math.min(24, Math.max(4, this._text.split('\n').length + 1))}
        .value=${live(this._text)}
        @input=${(e: Event) => (this._text = (e.target as HTMLTextAreaElement).value)}
        @change=${(e: Event) => this._changed((e.target as HTMLTextAreaElement).value)}
      ></textarea>
      ${this._error
        ? html`<div class="error" role="alert">${this.localize('yaml.invalid')}: ${this._error}</div>`
        : nothing}
    `;
  }

  static styles = [
    fieldStyles,
    css`
      :host {
        display: block;
      }
    `,
  ];
}
