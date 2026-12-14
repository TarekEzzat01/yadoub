import { View, StyleSheet } from 'react-native';
import { Text, Row, Stack } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, radius } from '../design/tokens';
import { PressableScale } from './PressableScale';

/** Grouped settings section: background + hairlines, not a card per row. */
export function Section({ title, footer, children }: { title?: string; footer?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      {title ? (
        <Text variant="footnote" tone="secondary" style={{ paddingHorizontal: space.xs }}>
          {title}
        </Text>
      ) : null}
      <View style={styles.group}>{children}</View>
      {footer ? (
        <Text variant="caption" tone="secondary" style={{ paddingHorizontal: space.xs }}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

export function SettingRow({
  icon,
  label,
  value,
  onPress,
  trailing,
  danger,
  last,
  sub,
}: {
  icon?: string;
  label: string;
  value?: string;
  sub?: string;
  onPress?: () => void;
  trailing?: React.ReactNode;
  danger?: boolean;
  last?: boolean;
}) {
  const body = (
    <Row style={[styles.row, !last && styles.hair]}>
      {icon ? (
        <View style={[styles.icon, danger && { backgroundColor: colors.danger + '14' }]}>
          <Icon name={icon} size={18} color={danger ? colors.danger : colors.accent} />
        </View>
      ) : null}
      <Stack gap={0} style={{ flex: 1 }}>
        <Text variant="callout" style={danger ? { color: colors.danger } : undefined}>
          {label}
        </Text>
        {sub ? (
          <Text variant="caption" tone="secondary">
            {sub}
          </Text>
        ) : null}
      </Stack>
      {value ? (
        <Text variant="callout" tone="secondary">
          {value}
        </Text>
      ) : null}
      {trailing}
      {onPress && !trailing ? <Icon name="chevron" size={16} color={colors.textSecondary} /> : null}
    </Row>
  );
  return onPress ? (
    <PressableScale onPress={onPress} scaleTo={0.99} accessibilityLabel={value ? `${label}: ${value}` : label}>
      {body}
    </PressableScale>
  ) : (
    body
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.surfaceMuted, borderRadius: radius.xl, borderCurve: 'continuous', paddingHorizontal: space.md },
  row: { minHeight: 56, gap: space.md, paddingVertical: space.sm },
  hair: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  icon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
