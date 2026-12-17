/**
 * Yadoub design tokens — DESIGN.md (v1.0, 16 Dec 2026) 1:1.
 * `ds` holds the DESIGN.md values with their names; `colors` are the semantic aliases screens use.
 * Screens import from here — never hex literals.
 */
export const ds = {
  canvas: '#FFFFFF',
  ink: '#15191C',
  muted: '#5B6268',
  muted2: '#3E4449',
  disabled: '#B9BEC3',
  line: '#ECEEF0',
  lineSoft: '#F1F2F3',
  fill: '#F6F7F8',
  orange: '#F27522', // fills, icons, bars, dots, progress. Never small text.
  orangeText: '#B4500A', // orange text on white (5.6:1)
  orangeDeep: '#8A3C08', // text on orange-soft
  orangeIcon: '#D9620F', // stroke icons on orange-soft tiles
  orangeSoft: '#FFF1EA',
  orangeSoft2: '#FFE3D4',
  orangeMuted: '#F7C29C', // past days over allowance, secondary bars
  primaryGrad: ['#C2560C', '#9A4108'] as const, // solid primary button only
  positive: '#0E6B45', // income only
  positiveSoft: '#E8F3EE',
  danger: '#A01F1F', // overdue, over budget, destructive
  dangerSoft: '#FDECEC',
  dangerText: '#7A1616',
  stageDark: '#15191C',
  scrim: 'rgba(21,25,28,0.32)',
  glass: 'rgba(255,255,255,0.62)',
} as const;

/** Wallet cards: brand-near gradients or neutral (owner decision pending, Apple 5.2.1). Default neutral. */
export const walletMode: 'neutral' | 'brand' = 'neutral';
export const walletCards = {
  alrajhi: ['#3D4BFF', '#121A7A'],
  snb: ['#0E7C5A', '#064A36'],
  stcbank: ['#4F008C', '#1D0036'],
  riyad: ['#0B4EA2', '#062B5C'],
  alinma: ['#7A4A1E', '#3F2610'],
  generic: ['#30373C', '#15191C'],
} as const;
export function walletGradient(bank: string): readonly [string, string] {
  if (walletMode === 'neutral') return walletCards.generic;
  return (walletCards as Record<string, readonly [string, string]>)[bank] ?? walletCards.generic;
}

/** @deprecated palette kept for older imports; maps onto DESIGN.md values. */
export const palette = {
  white: ds.canvas,
  ink: ds.ink,
  ink2: ds.muted2,
  mute: ds.muted,
  line: ds.line,
  line2: '#E2E5E8',
  fill: ds.fill,
  track: ds.lineSoft,
} as const;

export const colors = {
  bg: ds.canvas,
  surface: ds.canvas,
  surfaceMuted: ds.fill,
  text: ds.ink,
  textSecondary: ds.muted,
  textTertiary: ds.muted2,
  textDisabled: ds.disabled,
  border: ds.line,
  borderStrong: '#E2E5E8',
  hairline: ds.lineSoft,
  /** Orange as text / primary action (≥4.5:1 on white). */
  accent: ds.orangeText,
  accentDeep: ds.orangeDeep,
  /** Orange as fill: bars, dots, progress, the add button. Never small text. */
  accentBright: ds.orange,
  accentIcon: ds.orangeIcon,
  accentSoft: ds.orangeSoft,
  accentSoft2: ds.orangeSoft2,
  accentMuted: ds.orangeMuted,
  onAccent: ds.canvas,
  /** "Look here" (unread, due soon, 80%). */
  alert: ds.orange,
  alertInk: ds.orangeDeep,
  alertSoft: ds.orangeSoft,
  alertBorder: ds.orangeSoft2,
  positive: ds.positive,
  positiveSoft: ds.positiveSoft,
  danger: ds.danger,
  dangerSoft: ds.dangerSoft,
  dangerText: ds.dangerText,
  track: ds.lineSoft,
  overlay: ds.scrim,
  glass: ds.glass,
  shadow: 'rgba(21,25,28,0.06)',
  /** Category dots/tiles. Muted, so orange stays the only loud color. */
  /**
   * Category tiles/dots: one neutral tone (principle 3: orange means "look here"; charts use
   * orange for the top / above-usual category and orange-muted for the rest). Income stays green.
   */
  cat: {
    groceries: ds.muted2, dining: ds.muted2, delivery: ds.muted2, transport: ds.muted2, fuel: ds.muted2,
    shopping: ds.muted2, electronics: ds.muted2, health: ds.muted2, bills: ds.muted2, subscriptions: ds.muted2,
    housing: ds.muted2, residency: ds.muted2, remittance: ds.muted2, installments: ds.muted2, education: ds.muted2,
    entertainment: ds.muted2, travel: ds.muted2, fees: ds.muted2, cash: ds.muted2, transfers: ds.muted2,
    income: ds.positive, other: ds.muted2,
  },

  /** DESIGN.md §7: initials tiles, neutral (no brand colors, no logos). */
  brand: {
    tabby: { bg: ds.lineSoft, fg: ds.muted2 },
    tamara: { bg: ds.lineSoft, fg: ds.muted2 },
  },
} as const;

/** spacing: base 4, gutter 24, section-gap 26, card-pad 14×16, row 58. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 26, xxxl: 32 } as const;
export const layout = { gutter: 24, sectionGap: 26, cardPadV: 14, cardPadH: 16, rowHeight: 58, dockOffset: 16 } as const;
/** radius: chip 20, input 24, button 27, card 22, hero-card 24, sheet 30, dock pill. */
export const radius = { sm: 10, md: 14, lg: 18, xl: 22, xxl: 24, chip: 20, input: 24, button: 27, card: 22, sheet: 30, dialog: 32, pill: 999 } as const;

export const font = {
  extraLight: 'Alexandria_200ExtraLight',
  light: 'Alexandria_300Light',
  regular: 'Alexandria_400Regular',
  medium: 'Alexandria_500Medium',
  semibold: 'Alexandria_600SemiBold',
  /** Principle 2: size carries emphasis, never bold. "bold" = 600 at most. */
  bold: 'Alexandria_600SemiBold',
} as const;

export const type = {
  /** numeral-hero 60/300 */
  hero: { fontFamily: font.light, fontSize: 60, lineHeight: 64, letterSpacing: -2 },
  /** numeral-lg 44/200 */
  display: { fontFamily: font.extraLight, fontSize: 44, lineHeight: 52, letterSpacing: -1 },
  /** numeral-md 22/300 */
  numeral: { fontFamily: font.light, fontSize: 22, lineHeight: 28 },
  /** numeral-row 15/300 */
  numeralRow: { fontFamily: font.light, fontSize: 15, lineHeight: 22 },
  /** title 24/500 */
  title1: { fontFamily: font.medium, fontSize: 24, lineHeight: 32 },
  title2: { fontFamily: font.medium, fontSize: 20, lineHeight: 28 },
  /** title-sheet 18/500 */
  title3: { fontFamily: font.medium, fontSize: 18, lineHeight: 26 },
  headline: { fontFamily: font.medium, fontSize: 16, lineHeight: 24 },
  /** body 15/400 */
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 24 },
  bodyStrong: { fontFamily: font.medium, fontSize: 15, lineHeight: 24 },
  /** body-sm 14/400 */
  callout: { fontFamily: font.regular, fontSize: 14, lineHeight: 22 },
  calloutStrong: { fontFamily: font.medium, fontSize: 14, lineHeight: 22 },
  /** label 13/400 */
  footnote: { fontFamily: font.regular, fontSize: 13, lineHeight: 20 },
  /** caption 12/400 */
  caption: { fontFamily: font.regular, fontSize: 12, lineHeight: 18 },
  /** micro 11/500 */
  micro: { fontFamily: font.medium, fontSize: 11, lineHeight: 14 },
  /** button 16/500 */
  button: { fontFamily: font.medium, fontSize: 16, lineHeight: 22 },
  /** nav 11.5/500 (active 600) */
  nav: { fontFamily: font.medium, fontSize: 11.5, lineHeight: 14 },
} as const;

/** Principle 1: depth from fill tiles and hairlines, not shadows. Only the dock / sheets float. */
export const elevation = {
  card: { shadowColor: '#15191C', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 }, elevation: 0 },
} as const;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;
export const minTouch = 44;

export type TypeVariant = keyof typeof type;

export const shadow = {
  card: 'none',
  raised: '0 6px 20px rgba(21,25,28,0.08)',
  overlay: '0 12px 32px rgba(21,25,28,0.18)',
  dock: '0 8px 28px rgba(21,25,28,0.12)',
} as const;

/** The top of Home is white too (principle 1). "hero" keeps its name for existing screens. */
export const hero = {
  bg: ds.canvas,
  text: ds.ink,
  textMuted: ds.muted,
  track: ds.lineSoft,
  /** DayBars: past ink 12%, future ink 16%, over allowance orange-muted, today orange. */
  bar: 'rgba(21,25,28,0.12)',
  barOver: ds.orangeMuted,
  future: 'rgba(21,25,28,0.16)',
  pill: ds.orangeSoft,
  accent: ds.orange,
} as const;
