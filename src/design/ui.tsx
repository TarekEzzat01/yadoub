import { Pressable, Text as RNText, View, StyleSheet, type TextProps, type ViewProps, type PressableProps, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { colors, radius, space, type as typeScale, elevation, minTouch, font, type TypeVariant } from './tokens';
import { formatAmount } from '../core/money';
import { BANKS } from '../core/parser/banks';
import type { BankCode } from '../core/types';
import { t } from '../i18n';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'alert' | 'alertInk' | 'onAccent';
const toneColor: Record<Tone, string> = {
  primary: colors.text,
  secondary: colors.textSecondary,
  tertiary: colors.textTertiary,
  accent: colors.accent,
  alert: colors.alert,
  alertInk: colors.alertInk,
  onAccent: colors.onAccent,
};

export function Text({ variant = 'body', tone = 'primary', style, ...rest }: TextProps & { variant?: TypeVariant; tone?: Tone }) {
  return <RNText {...rest} style={[typeScale[variant], { color: toneColor[tone], textAlign: 'auto' }, style]} />;
}

/** Amount in SAR with Latin digits. `signed` shows a minus for outflows. */
export function Money({
  halalas,
  variant = 'bodyStrong',
  tone = 'primary',
  unit = 'sar',
  unitVariant,
  signed,
  style,
}: {
  halalas: number;
  variant?: TypeVariant;
  tone?: Tone;
  unit?: 'sar' | 'egp' | 'none';
  unitVariant?: TypeVariant;
  signed?: 'out' | 'in';
  style?: StyleProp<TextStyle>;
}) {
  const sign = signed === 'out' ? '-' : signed === 'in' ? '+' : '';
  const label = `${sign}${formatAmount(halalas)} ${unit === 'none' ? '' : t(unit === 'egp' ? 'common.egp' : 'common.sar')}`.trim();
  return (
    <Text variant={variant} tone={tone} style={style} accessibilityLabel={label}>
      <RNText style={{ writingDirection: 'ltr' }}>{`${sign}${formatAmount(halalas)}`}</RNText>
      {unit !== 'none' ? (
        <Text variant={unitVariant ?? 'footnote'} tone={tone} style={{ fontFamily: font.medium }}>
          {' '}
          {t(unit === 'egp' ? 'common.egp' : 'common.sar')}
        </Text>
      ) : null}
    </Text>
  );
}

export function Card({ style, raised, ...rest }: ViewProps & { raised?: boolean }) {
  return <View {...rest} style={[styles.card, raised && styles.raised, style]} />;
}

export function Row({ style, gap = space.md, align = 'center', ...rest }: ViewProps & { gap?: number; align?: ViewStyle['alignItems'] }) {
  return <View {...rest} style={[{ flexDirection: 'row', alignItems: align, gap }, style]} />;
}

export function Stack({ style, gap = space.sm, ...rest }: ViewProps & { gap?: number }) {
  return <View {...rest} style={[{ gap }, style]} />;
}

export function Button({
  label,
  kind = 'primary',
  style,
  ...rest
}: PressableProps & { label: string; kind?: 'primary' | 'secondary' | 'ghost'; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      {...rest}
      style={({ pressed }) => [styles.btn, kind === 'primary' ? styles.btnPrimary : kind === 'secondary' ? styles.btnSecondary : styles.btnGhost, pressed && { opacity: 0.85 }, style]}
    >
      <Text variant="headline" tone={kind === 'primary' ? 'onAccent' : kind === 'ghost' ? 'accent' : 'primary'}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, style }: { label: string; selected?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipOn : styles.chipOff, style]}
    >
      <Text variant={selected ? 'calloutStrong' : 'callout'} tone={selected ? 'onAccent' : 'primary'}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ProgressBar({ value, color = colors.accentBright, height = 8 }: { value: number; color?: string; height?: number }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: colors.track, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}>
      <View style={{ width: `${pct * 100}%`, height, backgroundColor: color, borderRadius: height / 2 }} />
    </View>
  );
}

/** Letter badge in place of a real logo. */
export function BankBadge({ bank, size = 40 }: { bank: BankCode; size?: number }) {
  const b = BANKS[bank];
  const brand = bank === 'tabby' || bank === 'tamara' ? colors.brand[bank] : { bg: b.hue, fg: colors.onAccent };
  return (
    <View
      accessibilityLabel={b.nameAr}
      style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: brand.bg, alignItems: 'center', justifyContent: 'center' }}
    >
      <RNText style={{ color: brand.fg, fontFamily: font.bold, fontSize: size * (b.mark.length > 3 ? 0.26 : 0.3), writingDirection: 'ltr' }}>{b.mark}</RNText>
    </View>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Text variant="headline" accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="link">
          <Text variant="footnote" tone="accent" style={{ fontFamily: font.semibold }}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </Row>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  raised: { ...elevation.card, borderRadius: radius.xxl, padding: space.xl },
  btn: { minHeight: 54, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  btnPrimary: { backgroundColor: colors.accent },
  btnSecondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, minHeight: 48 },
  btnGhost: { backgroundColor: 'transparent', minHeight: minTouch },
  chip: { minHeight: 38, borderRadius: radius.pill, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.accentDeep },
  chipOff: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
});
