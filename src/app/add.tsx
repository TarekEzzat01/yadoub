import { useState } from 'react';
import { View, StyleSheet, TextInput, ScrollView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Row, Stack, Button } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, radius, font } from '../design/tokens';
import { haptic } from '../design/haptics';
import { tr, isRTL } from '../i18n';
import { parseAmount, formatAmount } from '../core/money';
import { PICKABLE, merchantKey, categorize } from '../core/categorize';
import { useData, useQuery } from '../data/store';
import * as R from '../data/repo';
import { PressableScale } from '../components/PressableScale';
import { showToast } from '../components/CaptureToast';
import { categoryColor } from '../components/TxRow';
import type { TxKind } from '../core/types';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];

/** Quick manual add (also the target of the iPhone Back Tap shortcut). Number pad first, details after. */
export default function Add() {
  const { amount: pre, card } = useLocalSearchParams<{ amount?: string; card?: string }>();
  const insets = useSafeAreaInsets();
  const { mutate } = useData();
  const accounts = useQuery((db) => R.listAccounts(db));
  const [raw, setRaw] = useState(pre ? formatAmount(Number(pre), { decimals: 2 }).replace(/,/g, '') : '');
  const [dir, setDir] = useState<'out' | 'in'>('out');
  const [merchant, setMerchant] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [acct, setAcct] = useState<string | null>(accounts[0]?.id ?? null);

  const h = parseAmount(raw || '0') ?? 0;
  const suggested = merchant.trim() ? categorize({ kind: 'purchase', merchantRaw: merchant }).category : null;
  const category = cat ?? (dir === 'in' ? 'income' : suggested && suggested !== 'other' ? suggested : 'other');

  const press = (k: string) => {
    haptic.select();
    setRaw((r) => {
      if (k === '⌫') return r.slice(0, -1);
      if (k === '.' && r.includes('.')) return r;
      if (r.includes('.') && r.split('.')[1].length >= 2) return r;
      if (r.replace('.', '').length >= 9) return r;
      return (r === '0' && k !== '.' ? '' : r) + k;
    });
  };

  const save = () => {
    if (h <= 0) return;
    const now = new Date();
    const kind: TxKind = dir === 'in' ? 'transfer_in' : 'purchase';
    mutate((db) => {
      R.insertTransaction(db, {
        id: R.newId('t_'),
        accountId: acct,
        amountH: h,
        currency: 'SAR',
        amountSarH: h,
        direction: dir,
        kind,
        merchantKey: merchantKey(merchant),
        merchantRaw: merchant.trim() || null,
        merchantName: null,
        category,
        occurredAt: now.toISOString(),
        note: null,
        source: 'manual',
        rawMessageId: null,
        installmentId: null,
        balanceAfterH: null,
        splitParentId: null,
        needsReview: false,
        createdAt: now.toISOString(),
      });
      if (cat && merchant.trim()) R.rememberCategory(db, merchantKey(merchant)!, cat, false, now);
      if (card) R.closeReviewCard(db, card);
    });
    haptic.success();
    showToast({ title: tr({ ar: 'أُضيفت', en: 'Added' }), subtitle: `${dir === 'out' ? '-' : '+'}${formatAmount(h)} ${tr({ ar: 'ر.س', en: 'SAR' })}${merchant ? ` · ${merchant}` : ''}` });
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, paddingBottom: insets.bottom + space.md }}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }} keyboardShouldPersistTaps="handled">
        <View style={styles.grabber} />
        <Row style={styles.seg}>
          {(['out', 'in'] as const).map((d) => (
            <PressableScale key={d} onPress={() => setDir(d)} accessibilityState={{ selected: dir === d }} style={[styles.segItem, dir === d && styles.segOn]}>
              <Text variant="calloutStrong" style={{ color: dir === d ? colors.text : colors.textSecondary }}>
                {d === 'out' ? tr({ ar: 'مصروف', en: 'Expense' }) : tr({ ar: 'دخل', en: 'Income' })}
              </Text>
            </PressableScale>
          ))}
        </Row>

        <View style={styles.display} accessibilityLabel={`${formatAmount(h)} ${tr({ ar: 'ريال', en: 'SAR' })}`}>
          <Text style={[styles.amount, { color: h ? colors.text : colors.textSecondary }]}>{raw ? formatAmount(h, { decimals: raw.includes('.') ? 2 : 0 }) : '0'}</Text>
          <Text variant="headline" tone="secondary">
            {tr({ ar: 'ر.س', en: 'SAR' })}
          </Text>
        </View>

        <TextInput
          value={merchant}
          onChangeText={setMerchant}
          placeholder={tr({ ar: 'على ماذا؟ (مثلًا: بقالة الحي)', en: 'What for? (e.g. corner shop)' })}
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
          accessibilityLabel={tr({ ar: 'على ماذا', en: 'What for' })}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs }}>
          {PICKABLE.filter((c) => (dir === 'in' ? c.kind !== 'spend' || c.key === 'other' : c.kind === 'spend')).map((c) => {
            const on = category === c.key;
            const cc = categoryColor(c.key);
            return (
              <PressableScale key={c.key} onPress={() => setCat(c.key)} accessibilityState={{ selected: on }} style={[styles.catChip, on && { backgroundColor: cc + '1F', borderColor: cc }]}>
                <Icon name={c.icon} size={16} color={on ? cc : colors.textTertiary} />
                <Text variant="footnote" style={{ color: on ? colors.text : colors.textTertiary }}>
                  {tr({ ar: c.ar, en: c.en })}
                </Text>
              </PressableScale>
            );
          })}
        </ScrollView>

        <View style={styles.pad}>
          {KEYS.map((k) => (
            <PressableScale key={k} onPress={() => press(k)} style={styles.key} scaleTo={0.92} accessibilityLabel={k === '⌫' ? tr({ ar: 'امسح', en: 'Delete' }) : k}>
              {k === '⌫' ? <Icon name="backspace" size={24} /> : <Text style={styles.keyText}>{k}</Text>}
            </PressableScale>
          ))}
        </View>

        <Button label={tr({ ar: 'احفظ', en: 'Save' })} onPress={save} disabled={h <= 0} style={{ opacity: h > 0 ? 1 : 0.4 }} />
        <Row gap={space.xs} style={{ justifyContent: 'center' }}>
          <Icon name="sparkle" size={14} color={colors.textSecondary} />
          <Text variant="caption" tone="secondary">
            {tr({ ar: 'على الآيفون: انقر مرتين على ظهر الجوال لفتح هذه الشاشة', en: 'On iPhone: double-tap the back of your phone to open this' })}
          </Text>
        </Row>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong, marginTop: -space.sm },
  seg: { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, padding: 4, alignSelf: 'center' },
  segItem: { paddingHorizontal: space.xl, minHeight: 38, borderRadius: radius.pill, justifyContent: 'center' },
  segOn: { backgroundColor: colors.surface, boxShadow: '0 1px 3px rgba(21,25,28,0.12)' },
  display: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: space.sm },
  amount: { fontFamily: font.light, fontSize: 60, lineHeight: 64, writingDirection: 'ltr', letterSpacing: -2 },
  input: { minHeight: 48, borderRadius: radius.md, backgroundColor: colors.surfaceMuted, paddingHorizontal: space.md, fontFamily: font.regular, fontSize: 16, color: colors.text },
  catChip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  // Keypad digits read 1-2-3 left to right in both languages. Native: Yoga `direction`; web: no such style key.
  pad: { flexWrap: 'wrap', gap: space.sm, ...(Platform.OS === 'web' ? { flexDirection: isRTL() ? 'row-reverse' : 'row' } : { flexDirection: 'row', direction: 'ltr' }) },
  key: { width: '31%', flexGrow: 1, height: 56, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontFamily: font.semibold, fontSize: 24, color: colors.text },
});
