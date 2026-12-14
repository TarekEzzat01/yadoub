/**
 * Yadoub design tokens. Screens import from here — never hex literals.
 * White is the primary surface; one deep-green accent; orange only for alerts.
 */
export const palette = {
  white: '#FFFFFF',
  green900: '#0E3B2E',
  green700: '#0B6B4E',
  green500: '#12B886',
  green100: '#EAF7F0',
  green50: '#F3FAF6',
  orange700: '#B4461A',
  orange600: '#7A4A0B',
  orange100: '#FFF4E5',
  orange200: '#F4D9B0',
  ink: '#15191C',
  ink2: '#3F464B',
  mute: '#5B6268',
  line: '#E4E6E1',
  line2: '#DDE0DA',
  fill: '#F4F5F2',
  track: '#EEF0EC',
  red600: '#C2362B',
} as const;

export const colors = {
  bg: palette.white,
  surface: palette.white,
  surfaceMuted: palette.fill,
  text: palette.ink,
  textSecondary: palette.mute,
  textTertiary: palette.ink2,
  border: palette.line,
  borderStrong: palette.line2,
  accent: palette.green700,
  accentDeep: palette.green900,
  accentBright: palette.green500,
  accentSoft: palette.green100,
  onAccent: palette.white,
  alert: palette.orange700,
  alertInk: palette.orange600,
  alertSoft: palette.orange100,
  alertBorder: palette.orange200,
  track: palette.track,
  danger: palette.red600,
  overlay: 'rgba(21,25,28,0.45)',
  shadow: 'rgba(21,25,28,0.06)',
  cat: {
    groceries: '#12B886',
    dining: '#E8590C',
    delivery: '#D9480F',
    transport: '#1098AD',
    fuel: '#5C7CFA',
    shopping: '#7048E8',
    electronics: '#4263EB',
    health: '#0CA678',
    bills: '#1F3C88',
    subscriptions: '#AE3EC9',
    housing: '#495057',
    residency: '#9C6B30',
    remittance: '#0B6B4E',
    installments: '#0B2B22',
    education: '#3B5BDB',
    entertainment: '#F76707',
    travel: '#1C7ED6',
    fees: '#868E96',
    cash: '#5F3DC4',
    transfers: '#ADB5BD',
    income: '#2B8A3E',
    other: '#868E96',
  },
  /** Approximate brand hues for letter badges (no real logos). */
  brand: {
    tabby: { bg: '#3BFFC1', fg: '#0B2B22' },
    tamara: { bg: '#FFB3C1', fg: '#3A0E19' },
  },
} as const;

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, pill: 999 } as const;

export const font = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semibold: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
} as const;

export const type = {
  display: { fontFamily: font.bold, fontSize: 36, lineHeight: 46 },
  title1: { fontFamily: font.bold, fontSize: 26, lineHeight: 36 },
  title2: { fontFamily: font.bold, fontSize: 22, lineHeight: 30 },
  title3: { fontFamily: font.bold, fontSize: 18, lineHeight: 26 },
  headline: { fontFamily: font.bold, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 23 },
  bodyStrong: { fontFamily: font.semibold, fontSize: 15, lineHeight: 23 },
  callout: { fontFamily: font.regular, fontSize: 14, lineHeight: 21 },
  calloutStrong: { fontFamily: font.semibold, fontSize: 14, lineHeight: 21 },
  footnote: { fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
  caption: { fontFamily: font.regular, fontSize: 12, lineHeight: 17 },
  micro: { fontFamily: font.bold, fontSize: 11, lineHeight: 14 },
} as const;

export const elevation = {
  card: { shadowColor: '#15191C', shadowOpacity: 0.06, shadowRadius: 20, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
} as const;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;
export const minTouch = 44;

export type TypeVariant = keyof typeof type;

export const shadow = {
  card: '0 1px 2px rgba(21,25,28,0.05)',
  raised: '0 6px 20px rgba(21,25,28,0.08)',
  overlay: '0 12px 32px rgba(21,25,28,0.18)',
} as const;

/** Hero surface (the only dark area). */
export const hero = {
  bg: palette.green900,
  text: palette.white,
  textMuted: 'rgba(255,255,255,0.68)',
  track: 'rgba(255,255,255,0.14)',
  bar: 'rgba(255,255,255,0.88)',
  barOver: '#F08A5D',
  future: 'rgba(255,255,255,0.22)',
  pill: 'rgba(255,255,255,0.10)',
  accent: palette.green500,
} as const;
