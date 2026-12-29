/** CSS knowledge for the styles editor, taken from the button-card documentation. */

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
  'spinner',
];

const TEXT = [
  'color',
  'font-size',
  'font-weight',
  'font-family',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-align',
  'text-transform',
  'text-shadow',
  'text-decoration',
  'white-space',
  'writing-mode',
];
const BOX = [
  'width',
  'height',
  'min-height',
  'max-width',
  'padding',
  'margin',
  'overflow',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'z-index',
];
const LOOK = [
  'background-color',
  'background',
  'background-image',
  'background-size',
  'border',
  'border-radius',
  'box-shadow',
  'opacity',
];
const EFFECT = ['animation', 'transition', 'transform', 'filter', 'backdrop-filter', 'pointer-events', 'cursor'];
const ALIGN = ['justify-self', 'align-self', 'justify-content', 'align-items', 'grid-area'];
const GRID = [
  'grid-template-areas',
  'grid-template-columns',
  'grid-template-rows',
  'gap',
  'justify-items',
  'align-items',
  'position',
];

const RIPPLE_VARS = [
  '--button-card-ripple-color',
  '--button-card-ripple-hover-color',
  '--button-card-ripple-pressed-color',
  '--button-card-ripple-hover-opacity',
  '--button-card-ripple-pressed-opacity',
  '--button-card-ripple-icon-color',
  '--button-card-ripple-icon-hover-opacity',
  '--button-card-ripple-icon-pressed-opacity',
  '--button-card-ripple-icon-inset',
  '--button-card-ripple-icon-inset-padding',
  '--button-card-ripple-icon-border-radius',
];
const SPINNER_VARS = [
  '--button-card-spinner-color',
  '--button-card-spinner-size',
  '--button-card-spinner-background-color',
  '--button-card-spinner-background-opacity',
];
const TOOLTIP_VARS = [
  'content-color',
  'background-color',
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'text-align',
  'text-transform',
  'text-decoration',
  'overflow-wrap',
  'padding',
  'border-radius',
  'border-width',
  'border-color',
  'border-style',
  'box-shadow',
  'arrow-size',
  'max-width',
  'opacity',
  'show-duration',
  'hide-duration',
].map((n) => `--button-card-tooltip-${n}`);

export interface PropGroup {
  /** localize key: styles.group.<id> */
  id: string;
  props: string[];
}

const TEXT_GROUPS: PropGroup[] = [
  { id: 'text', props: TEXT },
  { id: 'align', props: ALIGN },
  { id: 'look', props: LOOK },
  { id: 'box', props: BOX },
  { id: 'effect', props: EFFECT },
];
const ICON_GROUPS: PropGroup[] = [
  { id: 'look', props: ['color', '--mdc-icon-size', ...LOOK] },
  { id: 'box', props: BOX },
  { id: 'align', props: ALIGN },
  { id: 'effect', props: EFFECT },
];

const GROUPS: Record<string, PropGroup[]> = {
  card: [
    { id: 'look', props: LOOK },
    { id: 'box', props: BOX },
    { id: 'text', props: TEXT },
    { id: 'effect', props: EFFECT },
    { id: 'ripple', props: RIPPLE_VARS },
  ],
  icon: ICON_GROUPS,
  entity_picture: ICON_GROUPS,
  img_cell: [
    { id: 'align', props: [...ALIGN, 'text-align'] },
    { id: 'box', props: BOX },
    { id: 'look', props: LOOK },
    { id: 'effect', props: EFFECT },
  ],
  grid: [
    { id: 'grid', props: GRID },
    { id: 'box', props: BOX.filter((p) => p !== 'position') },
  ],
  lock: [
    { id: 'align', props: ['justify-content', 'align-items'] },
    { id: 'look', props: ['color', '--mdc-icon-size', ...LOOK] },
    { id: 'box', props: BOX },
    { id: 'effect', props: EFFECT },
  ],
  tooltip: [{ id: 'tooltip', props: [...TOOLTIP_VARS, 'pointer-events'] }],
  spinner: [{ id: 'spinner', props: [...SPINNER_VARS, 'pointer-events'] }],
};

export const groupsFor = (target: string): PropGroup[] => GROUPS[target] ?? TEXT_GROUPS;

const ALIGNMENT = ['start', 'center', 'end', 'stretch'];
const COLORS = [
  'var(--button-card-light-color)',
  'var(--button-card-light-color-no-temperature)',
  'var(--primary-color)',
  'var(--accent-color)',
  'var(--primary-text-color)',
  'var(--secondary-text-color)',
  'var(--disabled-text-color)',
  'var(--state-active-color)',
  'var(--state-inactive-color)',
  'var(--card-background-color)',
  'var(--error-color)',
  'var(--warning-color)',
  'var(--success-color)',
  'transparent',
];

/** Suggestions only, any other value can be typed. */
const VALUES: Record<string, string[]> = {
  // `blink` and `rotating` are keyframes shipped with the card
  animation: ['blink 2s ease infinite', 'blink 3s linear infinite', 'rotating 2s linear infinite', 'none'],
  'grid-template-areas': [
    '"i" "n" "s" "l"',
    '"l" "i" "n" "s"',
    '"i n" "i s" "i l"',
    '"n i" "s i" "l i"',
    '"i n s" "i n s" "i n l"',
  ],
  'grid-template-columns': ['1fr', '1fr 1fr', '40% 1fr', '1fr 40%', 'min-content 1fr'],
  'grid-template-rows': ['1fr min-content min-content', '1fr min-content min-content min-content', '1fr 1fr'],
  'text-transform': ['uppercase', 'lowercase', 'capitalize', 'none'],
  'text-align': ['start', 'center', 'end', 'justify'],
  'font-weight': ['normal', 'bold', '300', '500', '700'],
  'font-style': ['normal', 'italic'],
  'justify-self': ALIGNMENT,
  'align-self': ALIGNMENT,
  'justify-items': ALIGNMENT,
  'align-items': [...ALIGNMENT, 'flex-start', 'flex-end'],
  'justify-content': ['start', 'center', 'end', 'flex-start', 'flex-end', 'space-between', 'space-around'],
  position: ['static', 'relative', 'absolute'],
  overflow: ['visible', 'hidden', 'unset'],
  'pointer-events': ['none', 'auto', 'none !important'],
  filter: ['grayscale(100%)', 'opacity(50%)', 'brightness(40%)', 'blur(2px)', 'none'],
  'white-space': ['normal', 'nowrap', 'pre-line'],
  'writing-mode': ['horizontal-tb', 'vertical-rl', 'vertical-lr'],
  'background-size': ['cover', 'contain', 'auto'],
  'box-shadow': ['none', '0px 0px 9px 3px var(--button-card-light-color)'],
  opacity: ['100%', '70%', '50%', '30%'],
  'border-radius': ['5px', '12px', '50%', 'var(--ha-card-border-radius)'],
};

export const isColorProp = (prop: string): boolean => /(^|-)color$/.test(prop) || prop === 'fill' || prop === 'stroke';

export const valuesFor = (prop: string): string[] => VALUES[prop] ?? (isColorProp(prop) ? COLORS : []);

let allProps: string[] | undefined;
/** Every CSS property the browser knows, plus shorthands and the card's own variables. */
export function allCssProps(): string[] {
  if (!allProps) {
    const known = Object.values(GROUPS)
      .concat([TEXT_GROUPS])
      .flatMap((groups) => groups.flatMap((g) => g.props));
    let native: string[] = [];
    try {
      native = Array.from(getComputedStyle(document.documentElement)).filter((p) => !p.startsWith('-'));
    } catch {
      /* suggestions only */
    }
    allProps = Array.from(new Set([...known, ...native])).sort();
  }
  return allProps;
}

export type CssProblem = 'property' | 'value' | undefined;

/** Finds typos such as `font-familly` or `align-self: middle`, which the browser would silently ignore. */
export function checkCss(prop: string, value: string): CssProblem {
  if (!prop || prop.startsWith('--') || typeof CSS === 'undefined' || !CSS.supports) return undefined;
  if (!CSS.supports(prop, 'inherit')) return prop.startsWith('-') ? undefined : 'property';
  const v = value.replace(/\s*!important\s*$/, '').trim();
  return !v || CSS.supports(prop, v) ? undefined : 'value';
}

/** #rrggbb for the colour picker, or undefined when the value can't be resolved (var(), gradients ...). */
export function toHex(value: string): string | undefined {
  if (!value || typeof CSS === 'undefined' || !CSS.supports('color', value) || /var\(|currentcolor/i.test(value)) {
    return undefined;
  }
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return undefined;
  ctx.fillStyle = value;
  return /^#[0-9a-f]{6}$/i.test(ctx.fillStyle) ? ctx.fillStyle : undefined;
}
