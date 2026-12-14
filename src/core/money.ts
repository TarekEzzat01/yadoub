/** All money is stored as integer halalas (1 SAR = 100 halalas). */
export type Halalas = number;

const ARABIC_INDIC = /[٠-٩]/g;
const EASTERN_ARABIC = /[۰-۹]/g;

/** Converts Arabic-Indic / Persian digits and Arabic separators to ASCII. */
export function normalizeDigits(s: string): string {
  return s
    .replace(ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EASTERN_ARABIC, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.') // Arabic decimal separator
    .replace(/٬/g, ','); // Arabic thousands separator
}

/** Parses "1,234.50" / "1234.5" / "١٬٢٣٤٫٥٠" to halalas. Returns null when not a number. */
export function parseAmount(raw: string): Halalas | null {
  const s = normalizeDigits(raw).replace(/[\s,]/g, '');
  if (!/^\d+(\.\d{1,3})?$/.test(s)) return null;
  const [int, frac = ''] = s.split('.');
  const h = Number(int) * 100 + Number((frac + '00').slice(0, 2));
  return Number.isSafeInteger(h) ? h : null;
}

export function toSar(h: Halalas): number {
  return h / 100;
}

export function fromSar(sar: number): Halalas {
  return Math.round(sar * 100);
}

/** "1,234.50" — always Latin digits (product rule: numbers in English). */
export function formatAmount(h: Halalas, opts: { decimals?: 'auto' | 0 | 2 } = {}): string {
  const sar = Math.abs(h) / 100;
  const mode = opts.decimals ?? 'auto';
  const decimals = mode === 'auto' ? (h % 100 === 0 ? 0 : 2) : mode;
  const s = sar.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return h < 0 ? `-${s}` : s;
}

export function withinTolerance(a: Halalas, b: Halalas, tol: Halalas = 100): boolean {
  return Math.abs(a - b) <= tol;
}

/** Splits a total into n parts; the remainder halalas go to the last part. */
export function splitEven(total: Halalas, n: number): Halalas[] {
  const base = Math.floor(total / n);
  const parts = Array.from({ length: n }, () => base);
  parts[n - 1] += total - base * n;
  return parts;
}
