import { isPlainObject } from './fields';

export type StylesObj = Record<string, any>;

const lists = (styles: StylesObj | undefined, target: string): unknown[] | undefined => {
  const v = styles?.[target];
  return v === undefined || v === null ? [] : Array.isArray(v) ? v : undefined;
};

/** The value the card would use: the last one wins. `[ "blink 2s" ]` is read as `blink 2s`. */
export function getStyle(styles: StylesObj | undefined, target: string, prop: string): unknown {
  let found: unknown;
  for (const entry of lists(styles, target) || []) {
    if (isPlainObject(entry) && prop in entry) found = entry[prop];
  }
  return Array.isArray(found) && found.length === 1 ? found[0] : found;
}

/** Sets or removes (undefined) one property and leaves all others and their order untouched. */
export function setStyle(
  styles: StylesObj | undefined,
  target: string,
  prop: string,
  value: unknown,
): StylesObj | undefined {
  const list = lists(styles, target);
  if (!list) return styles;
  let last = -1;
  list.forEach((e, i) => {
    if (isPlainObject(e) && prop in e) last = i;
  });
  let next: unknown[];
  if (value === undefined) {
    next = list.flatMap((e) => {
      if (!isPlainObject(e) || !(prop in e)) return [e];
      const rest = Object.fromEntries(Object.entries(e).filter(([k]) => k !== prop));
      return Object.keys(rest).length ? [rest] : [];
    });
  } else if (last < 0) {
    next = [...list, { [prop]: value }];
  } else {
    next = list.map((e, i) => {
      if (i !== last) return e;
      const old = (e as StylesObj)[prop];
      return { ...(e as StylesObj), [prop]: Array.isArray(old) ? [value] : value };
    });
  }
  const out: StylesObj = { ...(styles || {}) };
  if (next.length) out[target] = next;
  else delete out[target];
  return Object.keys(out).length ? out : undefined;
}

export interface Animation {
  target: 'icon' | 'card';
  name: 'blink' | 'rotating';
  seconds: number;
  rest: string;
}

/** Understands `blink 3s linear infinite`; anything else is left to the advanced mode. */
export function parseAnimation(target: 'icon' | 'card', value: unknown): Animation | undefined {
  const m = /^\s*(blink|rotating)\s+(\d*\.?\d+)s\s+((?:[a-z-]+\s+)?infinite)\s*$/.exec(String(value ?? ''));
  return m ? { target, name: m[1] as Animation['name'], seconds: Number(m[2]), rest: m[3] } : undefined;
}

export const formatAnimation = (a: Animation): string => `${a.name} ${a.seconds}s ${a.rest}`;

export interface EntityValue {
  entity: string;
  attribute?: string;
  suffix: string;
}

const ENTITY_VALUE =
  /^\s*\[\[\[\s*return\s+states\[(['"])([a-z0-9_]+\.[a-z0-9_]+)\1\]\??\.(?:state|attributes\??\.([A-Za-z_]\w*))(?:\s*\+\s*(?:'([^'\\]*)'|"([^"\\]*)"))?\s*;?\s*\]\]\]\s*$/;

/** Reads `[[[ return states['sensor.x'].state + '°C'; ]]]`, the usual way to show another entity. */
export function parseEntityValue(v: unknown): EntityValue | undefined {
  const m = typeof v === 'string' ? ENTITY_VALUE.exec(v) : null;
  return m ? { entity: m[2], attribute: m[3], suffix: m[4] ?? m[5] ?? '' } : undefined;
}

export function formatEntityValue(v: EntityValue): string {
  const path = v.attribute ? `attributes.${v.attribute}` : 'state';
  const suffix = v.suffix ? ` + '${v.suffix.replace(/['\\]/g, '')}'` : '';
  return `[[[ return states['${v.entity}']?.${path}${suffix}; ]]]`;
}
