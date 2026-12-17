import { Image, Pressable, Text as RNText, View, StyleSheet, type ImageSourcePropType, type TextProps, type ViewProps, type PressableProps, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, ds, radius, space, layout, type as typeScale, minTouch, font, type TypeVariant } from './tokens';
import { formatAmount } from '../core/money';
import { BANKS } from '../core/parser/banks';
import type { BankCode } from '../core/types';
import { t, getLang } from '../i18n';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'alert' | 'alertInk' | 'onAccent' | 'positive' | 'danger';
const toneColor: Record<Tone, string> = {
  primary: colors.text,
  secondary: colors.textSecondary,
  tertiary: colors.textTertiary,
  accent: colors.accent,
  alert: colors.alert,
  alertInk: colors.alertInk,
  onAccent: colors.onAccent,
  positive: colors.positive,
  danger: colors.danger,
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
        <Text variant={unitVariant ?? 'footnote'} tone={tone === 'primary' ? 'secondary' : tone}>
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
  const disabled = !!rest.disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      {...rest}
      style={({ pressed }) => [styles.btn, kind === 'secondary' ? styles.btnSecondary : kind === 'ghost' ? styles.btnGhost : null, pressed && { opacity: 0.88 }, style]}
    >
      {kind === 'primary' ? (
        // DESIGN.md: primary-grad, solid primary button only.
        <LinearGradient colors={disabled ? [ds.disabled, ds.disabled] : [...ds.primaryGrad]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : null}
      <Text variant="button" tone={kind === 'primary' ? 'onAccent' : kind === 'ghost' ? 'accent' : 'primary'}>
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
      <Text variant={selected ? 'calloutStrong' : 'callout'} tone={selected ? 'alertInk' : 'primary'}>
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

/**
 * DESIGN.md §7: initials tile (circle, line-soft fill, muted-2 letter). Accepts an image source so
 * licensed icons can replace the initials later. No real logos at launch (Apple 5.2.1).
 */
export function Logo({ label, initials, size = 40, source }: { label: string; initials: string; size?: number; source?: ImageSourcePropType }) {
  return (
    <View accessibilityLabel={label} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: ds.lineSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {source ? (
        <Image source={source} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
      ) : (
        <RNText style={{ color: ds.muted2, fontFamily: font.medium, fontSize: size * (initials.length > 2 ? 0.26 : 0.34), writingDirection: 'ltr' }}>{initials}</RNText>
      )}
    </View>
  );
}

/** A bank / Tabby / Tamara as an initials logo. */
export function BankBadge({ bank, size = 40 }: { bank: BankCode; size?: number }) {
  const b = BANKS[bank];
  return <Logo label={b.nameAr} initials={getLang() === 'ar' ? b.markAr : b.mark} size={size} />;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      {/* DESIGN.md §2: section label 13px muted; action in orange-text. */}
      <Text variant="footnote" tone="secondary" accessibilityRole="header">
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
  // Principle 1: depth from fill tiles, not shadows.
  card: { backgroundColor: colors.surfaceMuted, borderRadius: radius.card, paddingVertical: layout.cardPadV, paddingHorizontal: layout.cardPadH },
  raised: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xxl, padding: space.xl },
  btn: { minHeight: 54, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl, overflow: 'hidden' },
  btnSecondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, minHeight: 50 },
  btnGhost: { backgroundColor: 'transparent', minHeight: minTouch },
  chip: { minHeight: 40, borderRadius: radius.chip, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accentBright },
  chipOff: { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.surfaceMuted },
});
