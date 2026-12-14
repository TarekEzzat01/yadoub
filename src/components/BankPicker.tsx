import { View, StyleSheet } from 'react-native';
import { Text, BankBadge } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, radius } from '../design/tokens';
import { haptic } from '../design/haptics';
import { tr } from '../i18n';
import { BANKS, BANK_LIST } from '../core/parser/banks';
import { useData, useQuery } from '../data/store';
import * as R from '../data/repo';
import { PressableScale } from './PressableScale';
import type { BankCode } from '../core/types';

export function BankPicker() {
  const { mutate } = useData();
  const picked = useQuery((db) => new Set(JSON.parse(R.getSetting(db, R.SettingKeys.banks) ?? '[]') as BankCode[]));
  const toggle = (b: BankCode) => {
    const next = new Set(picked);
    if (next.has(b)) next.delete(b);
    else next.add(b);
    haptic.select();
    mutate((db) => R.setSetting(db, R.SettingKeys.banks, JSON.stringify([...next])));
  };
  return (
    <View style={styles.grid}>
      {[...BANK_LIST, 'tabby' as BankCode, 'tamara' as BankCode].map((b) => {
        const on = picked.has(b);
        return (
          <PressableScale key={b} onPress={() => toggle(b)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={BANKS[b].nameAr} style={[styles.cell, on && styles.cellOn]}>
            <BankBadge bank={b} size={40} />
            <Text variant="footnote" style={{ fontFamily: on ? 'IBMPlexSansArabic_600SemiBold' : undefined }} numberOfLines={1}>
              {tr({ ar: BANKS[b].nameAr, en: BANKS[b].nameEn })}
            </Text>
            {on ? (
              <View style={styles.check}>
                <Icon name="check" size={12} color={colors.onAccent} strokeWidth={3} />
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cell: { width: '31%', flexGrow: 1, alignItems: 'center', gap: space.xs, paddingVertical: space.md, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  cellOn: { borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft },
  check: { position: 'absolute', top: 6, end: 6, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
