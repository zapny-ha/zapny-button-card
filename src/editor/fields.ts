import { css, html, noChange, nothing, TemplateResult } from 'lit';
import { setCommittedValue } from 'lit/directive-helpers.js';
import { AsyncDirective, directive } from 'lit/async-directive.js';
import { PropertyPart } from 'lit/directive.js';

export type Localize = (key: string) => string;

export const DELETE_PATH = 'M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z';

/** Same rule as the card itself: a template is a string wrapped in [[[ ]]]. */
export const isTemplate = (v: unknown): boolean => typeof v === 'string' && /^\s*\[\[\[/.test(v);

export const isPlainObject = (v: unknown): v is Record<string, any> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** `red` -> `[[[ return "red"; ]]]` */
export const toTemplate = (v: unknown): string => `[[[ return ${JSON.stringify(v ?? '')}; ]]]`;

/** Reverse of toTemplate(). Returns undefined when the template contains real logic. */
export function fromTemplate(v: string): { value: unknown } | undefined {
  const m = /^\s*\[\[\[\s*return\s+([\s\S]+?);?\s*\]\]\]\s*$/.exec(v);
  if (!m) return undefined;
  try {
    const value = JSON.parse(m[1]);
    return typeof value === 'object' ? undefined : { value };
  } catch {
    return undefined;
  }
}

/** Keeps numbers as numbers, so that an edited `opacity: 0.5` doesn't silently change its type. */
export function keepType(text: string, orig: unknown): unknown {
  return typeof orig === 'number' && text.trim() !== '' && !isNaN(Number(text)) ? Number(text) : text;
}

/**
 * Like live(), but leaves the control alone while the user is changing it. HA re-renders the editor with
 * every state update, which would otherwise reset an open color picker, a dragged slider or a half-typed text.
 */
class DraftDirective extends AsyncDirective {
  private _element?: HTMLInputElement;

  private _editing = false;

  private _track = (e: Event): void => {
    this._editing = e.type === 'input';
  };

  render(value: string): unknown {
    return value;
  }

  update(part: PropertyPart, [value]: [string]): unknown {
    if (!this._element) {
      this._element = part.element as HTMLInputElement;
      this._listen(true);
    }
    if (this._editing || this._element.value === value) return noChange;
    setCommittedValue(part);
    return value;
  }

  private _listen(on: boolean): void {
    for (const type of ['input', 'change', 'blur']) {
      if (on) this._element!.addEventListener(type, this._track, true);
      else this._element!.removeEventListener(type, this._track, true);
    }
  }

  protected disconnected(): void {
    this._editing = false;
    this._listen(false);
  }

  protected reconnected(): void {
    this._listen(true);
  }
}
export const draft = directive(DraftDirective);

const frames = new WeakMap<EventTarget, number>();

/**
 * For both @input and @change of color pickers and sliders: the choice is applied while it is being made,
 * at most once per frame, so nothing has to be confirmed.
 */
export function commitLive(e: Event, commit: (value: string) => void): void {
  const input = e.target as HTMLInputElement;
  cancelAnimationFrame(frames.get(input) ?? 0);
  if (e.type === 'change') commit(input.value);
  else
    frames.set(
      input,
      requestAnimationFrame(() => commit(input.value)),
    );
}

/** Shown by an empty color picker. An unusual gray, because the browser does not report picking the same color. */
export const NO_COLOR = '#818283';

const eventValue = (e: Event): string => (e.target as HTMLInputElement | HTMLTextAreaElement).value;

const isCode = (text: string): boolean => isTemplate(text) || text.includes('\n');

/** Handlers from the moment the typing started: they know the original value and its type. */
const typing = new WeakMap<EventTarget, (text: string) => void>();

function commitText(e: Event, onChange: (text: string) => void, shown: string): void {
  const el = e.target!;
  const text = eventValue(e);
  const commit = typing.get(el) ?? onChange;
  if (e.type === 'change') {
    typing.delete(el);
    commit(text);
    return;
  }
  typing.set(el, commit);
  // switching between one line and code replaces the control, that has to wait until the user leaves it
  if (isCode(text) === isCode(shown)) commit(text);
}

export interface TextOptions {
  list?: string;
  placeholder?: string;
  disabled?: boolean;
  multiline?: boolean;
  label?: string;
}

/**
 * Text control made of native elements only. HA renames and removes its own text components between
 * releases (ha-textfield is gone in 2026.x) and an unregistered element renders as nothing at all.
 */
export function renderText(value: unknown, onChange: (text: string) => void, o: TextOptions = {}): TemplateResult {
  const text = value === undefined || value === null ? '' : String(value);
  const commit = (e: Event): void => commitText(e, onChange, text);
  if (o.multiline || isCode(text)) {
    return html`<textarea
      class="code"
      spellcheck="false"
      aria-label=${o.label ?? nothing}
      placeholder=${o.placeholder ?? nothing}
      rows=${Math.min(16, Math.max(3, text.split('\n').length + 1))}
      .value=${draft(text)}
      @input=${commit}
      @change=${commit}
    ></textarea>`;
  }
  return html`<input
    type="text"
    autocomplete="off"
    spellcheck="false"
    aria-label=${o.label ?? nothing}
    list=${o.list ?? nothing}
    placeholder=${o.placeholder ?? nothing}
    ?disabled=${o.disabled}
    .value=${draft(text)}
    @input=${commit}
    @change=${commit}
  />`;
}

/** Small "JS" switch: turns a plain value into an equivalent template and back. */
export function renderJsButton(value: unknown, onChange: (v: unknown) => void, l: Localize): TemplateResult {
  const active = isTemplate(value);
  const plain = active ? fromTemplate(value as string) : undefined;
  const locked = active && !plain;
  return html`<button
    type="button"
    class="js ${active ? 'on' : ''}"
    title=${l(locked ? 'js.locked' : active ? 'js.off' : 'js.on')}
    aria-pressed=${active ? 'true' : 'false'}
    ?disabled=${locked}
    @click=${() => onChange(plain ? plain.value : toTemplate(value))}
  >
    JS
  </button>`;
}

export const fieldStyles = css`
  .field {
    display: block;
    margin: 12px 0;
    min-width: 0;
  }
  .field-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 24px;
    margin-bottom: 4px;
    font-size: 13px;
    color: var(--secondary-text-color);
  }
  input[type='text'],
  textarea,
  select {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    padding: 9px 10px;
    font-family: inherit;
    font-size: 14px;
    color: var(--primary-text-color);
    background-color: var(--secondary-background-color);
    border: 1px solid var(--divider-color);
    border-radius: 6px;
  }
  select option,
  select optgroup {
    color: var(--primary-text-color);
    background-color: var(--card-background-color);
  }
  textarea {
    display: block;
    resize: vertical;
  }
  textarea.code {
    font-family: var(--ha-font-family-code, monospace);
    font-size: 13px;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    overflow: auto;
  }
  input[type='text']:focus-visible,
  textarea:focus-visible,
  select:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -1px;
  }
  input:disabled {
    opacity: 0.5;
  }
  button.js,
  button.text-btn {
    flex: none;
    padding: 2px 8px;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    color: var(--secondary-text-color);
    background: none;
    border: 1px solid var(--divider-color);
    border-radius: 6px;
  }
  button.js.on {
    color: #0f1b2d;
    background: #ffb400;
    border-color: #ffb400;
  }
  button.js:disabled {
    cursor: default;
  }
  button.add-btn {
    margin: 8px 0;
    padding: 8px 16px;
    font: inherit;
    font-weight: 500;
    cursor: pointer;
    color: var(--primary-color);
    background: none;
    border: 1px solid var(--primary-color);
    border-radius: 18px;
  }
  button:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
  .hint,
  .note {
    margin: 6px 0;
    font-size: 12px;
    line-height: 1.4;
    color: var(--secondary-text-color);
  }
  .warn {
    margin: 4px 0;
    font-size: 12px;
    color: var(--warning-color, #ffa600);
  }
  .error {
    margin: 4px 0;
    font-size: 12px;
    color: var(--error-color, #db4437);
  }
  ha-expansion-panel {
    display: block;
    margin-bottom: 8px;
  }
`;
