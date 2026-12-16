import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Text, Row, Stack, Button } from '../design/ui';
import { colors, space, radius, font } from '../design/tokens';
import { haptic } from '../design/haptics';
import { tr } from '../i18n';
import { parseAmount, formatAmount } from '../core/money';
import { useData, useQuery } from '../data/store';
import * as R from '../data/repo';
import { PressableScale } from './PressableScale';

/** Salary amount + payday (month starts on payday) + EGP rate. All optional. */
export function SalaryForm({ onDone, cta }: { onDone: () => void; cta: string }) {
  const { mutate } = useData();
  const cur = useQuery((db) => ({ day: R.getNumber(db, R.SettingKeys.salaryDay), h: R.getNumber(db, R.SettingKeys.salaryH) }));
  const [day, setDay] = useState<number>(cur.day ?? 27);
  const [amount, setAmount] = useState(cur.h ? String(cur.h / 100) : '');
  const save = () => {
    mutate((db) => {
      R.setSetting(db, R.SettingKeys.salaryDay, String(day));
      const h = parseAmount(amount);
      if (h) R.setSetting(db, R.SettingKeys.salaryH, String(h));
    });
    haptic.success();
    onDone();
  };
  return (
    <View style={{ gap: space.xl }}>
      <Stack gap={space.sm}>
        <Text variant="headline">{tr({ ar: 'الراتب بينزل يوم كام؟', en: 'Payday' })}</Text>
        <Text variant="footnote" tone="secondary">
          {tr({ ar: 'الشهر عندنا بيبدأ من اليوم ده، مش من أول الشهر.', en: 'Your month starts on this day, not the 1st.' })}
        </Text>
        <View style={styles.days}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <PressableScale key={d} onPress={() => setDay(d)} accessibilityState={{ selected: d === day }} style={[styles.day, d === day && styles.dayOn]}>
              <Text variant="callout" style={{ color: d === day ? colors.onAccent : colors.text }}>
                {d}
              </Text>
            </PressableScale>
          ))}
        </View>
      </Stack>
      <Stack gap={space.sm}>
        <Text variant="headline">{tr({ ar: 'الراتب كام؟ (اختياري)', en: 'Salary (optional)' })}</Text>
        <Row style={styles.inputRow}>
          <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="10,000" placeholderTextColor={colors.textSecondary} style={styles.input} accessibilityLabel={tr({ ar: 'الراتب', en: 'Salary' })} />
          <Text variant="callout" tone="secondary">
            {tr({ ar: 'ر.س', en: 'SAR' })}
          </Text>
        </Row>
        <Text variant="caption" tone="secondary">
          {tr({ ar: 'بيفضل على موبايلك. بنستخدمه بس عشان نحسبلك "باقي لك كام".', en: 'Stays on your phone. Only used to compute what is left.' })}
        </Text>
      </Stack>
      <Button label={cta} onPress={save} />
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  dayOn: { backgroundColor: colors.accentDeep },
  inputRow: { gap: space.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 52 },
  input: { flex: 1, fontFamily: font.semibold, fontSize: 18, color: colors.text, textAlign: 'center', writingDirection: 'ltr' },
});
