import { useState } from 'react';
import { ScrollView, View, StyleSheet, TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Host, Switch } from '@expo/ui';
import { Text, Row, Stack, BankBadge, Button } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, font, minTouch } from '../../design/tokens';
import { duration } from '../../design/motion';
import { haptic } from '../../design/haptics';
import { tr, isRTL, getLang } from '../../i18n';
import { formatAmount, parseAmount } from '../../core/money';
import { PICKABLE, CATEGORY_BY_KEY } from '../../core/categorize';
import { BANKS } from '../../core/parser/banks';
import { useData, useQuery } from '../../data/store';
import * as R from '../../data/repo';
import { merchantLabel, categoryColor } from '../../components/TxRow';
import { PressableScale } from '../../components/PressableScale';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { showToast } from '../../components/CaptureToast';
import type { BankCode } from '../../core/types';

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { mutate } = useData();
  const tx = useQuery((db) => R.getTransaction(db, id), [id]);
  const account = useQuery((db) => (tx?.accountId ? R.listAccounts(db).find((a) => a.id === tx.accountId) : null), [tx?.accountId]);
  const raw = useQuery((db) => (tx?.rawMessageId ? R.getRawMessage(db, tx.rawMessageId) : null), [tx?.rawMessageId]);
  const inst = useQuery((db) => (tx?.installmentId ? R.getInstallmentWithPlan(db, tx.installmentId) : null), [tx?.installmentId]);
  const [remember, setRemember] = useState(true);
  const [note, setNote] = useState(tx?.note ?? '');
  const [splitOpen, setSplitOpen] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  if (!tx) return null;
  const merchant = merchantLabel(tx);
  const cat = CATEGORY_BY_KEY[tx.category] ?? CATEGORY_BY_KEY.other;
  const color = categoryColor(tx.category);
  const bank = account ? BANKS[account.bank as BankCode] : null;
  const when = new Date(tx.occurredAt).toLocaleString(getLang() === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  const canRemember = !!tx.merchantKey && (tx.kind === 'purchase' || tx.kind === 'refund');

  const pickCategory = (key: string) => {
    if (key === tx.category) return;
    mutate((db) => {
      if (canRemember && remember) R.rememberCategory(db, tx.merchantKey!, key, true, new Date());
      else R.updateTransaction(db, tx.id, { category: key });
      if (tx.needsReview) R.updateTransaction(db, tx.id, { needsReview: false });
    });
    haptic.success();
    const c = CATEGORY_BY_KEY[key];
    showToast({
      title: tr({ ar: `بقت ${c.ar}`, en: `Now ${c.en}` }),
      subtitle: canRemember && remember ? tr({ ar: `وهنفتكر ده لكل عمليات ${merchant}`, en: `and we'll remember it for ${merchant}` }) : undefined,
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.xxxl }}>
        <Row style={{ paddingHorizontal: space.lg, justifyContent: 'space-between' }}>
          <PressableScale onPress={() => router.back()} style={styles.back} accessibilityLabel={tr({ ar: 'رجوع', en: 'Back' })}>
            <Icon name="back" size={20} />
          </PressableScale>
          {tx.source !== 'manual' ? (
            <Row gap={6} style={styles.autoPill}>
              <Icon name="sparkle" size={14} color={colors.accent} />
              <Text variant="caption" tone="accent" style={{ fontFamily: font.semibold }}>
                {tr({ ar: 'اتسجلت لوحدها', en: 'Logged automatically' })}
              </Text>
            </Row>
          ) : null}
        </Row>

        {/* Header */}
        <Animated.View entering={FadeIn.duration(duration.base)} style={styles.header}>
          <View style={[styles.bigIcon, { backgroundColor: color + '1A' }]}>
            <Icon name={cat.icon} size={30} color={color} />
          </View>
          <Text variant="title3" style={{ textAlign: 'center' }}>
            {merchant}
          </Text>
          <Row gap={4} align="flex-end">
            <AnimatedNumber value={tx.amountSarH} prefix={tx.direction === 'in' ? '+' : '-'} style={[styles.amount, { color: tx.direction === 'in' ? colors.accent : colors.text }]} />
            <Text variant="headline" tone="secondary" style={{ marginBottom: 8 }}>
              {tr({ ar: 'ر.س', en: 'SAR' })}
            </Text>
          </Row>
          {tx.currency !== 'SAR' ? (
            <Text variant="footnote" tone="secondary">{`${formatAmount(tx.amountH)} ${tx.currency}`}</Text>
          ) : null}
          <Text variant="footnote" tone="secondary">
            {when}
          </Text>
          {bank ? (
            <Row gap={space.sm} style={styles.bankPill}>
              <BankBadge bank={account!.bank as BankCode} size={22} />
              <Text variant="footnote">{`${tr({ ar: bank.nameAr, en: bank.nameEn })}${account?.last4 ? ` •••• ${account.last4}` : ''}`}</Text>
            </Row>
          ) : null}
        </Animated.View>

        <View style={{ paddingHorizontal: space.xl, gap: space.xxl }}>
          {/* Installment */}
          {inst ? (
            <PressableScale onPress={() => router.push('/debts')} style={styles.instCard}>
              <BankBadge bank={inst.plan.provider} size={36} />
              <Stack gap={4} style={{ flex: 1 }}>
                <Text variant="calloutStrong">{tr({ ar: `قسط ${inst.inst.seq} من ${inst.plan.count} · ${inst.plan.merchantName ?? ''}`, en: `Payment ${inst.inst.seq} of ${inst.plan.count} · ${inst.plan.merchantName ?? ''}` })}</Text>
                <Row gap={3}>
                  {inst.plan.installments.map((i) => (
                    <View key={i.id} style={[styles.seg, { backgroundColor: i.status === 'scheduled' ? colors.track : colors.accentBright }]} />
                  ))}
                </Row>
              </Stack>
              <Icon name="chevron" size={18} color={colors.textSecondary} />
            </PressableScale>
          ) : null}

          {/* Category */}
          <Animated.View entering={FadeInDown.delay(60).duration(duration.slow)}>
            <Text variant="headline" style={{ marginBottom: space.md }}>
              {tr({ ar: 'التصنيف', en: 'Category' })}
            </Text>
            <View style={styles.catGrid}>
              {PICKABLE.filter((c) => c.kind === 'spend' || c.key === tx.category).map((c) => {
                const on = c.key === tx.category;
                const cc = categoryColor(c.key);
                return (
                  <PressableScale key={c.key} onPress={() => pickCategory(c.key)} accessibilityState={{ selected: on }} accessibilityLabel={tr({ ar: c.ar, en: c.en })} style={[styles.catCell, on && { backgroundColor: cc + '1F', borderColor: cc }]}>
                    <Icon name={c.icon} size={20} color={on ? cc : colors.textTertiary} />
                    <Text variant="caption" numberOfLines={1} style={{ color: on ? colors.text : colors.textTertiary, fontFamily: on ? font.semibold : font.regular }}>
                      {tr({ ar: c.ar, en: c.en })}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
            {canRemember ? (
              <Row style={styles.rememberRow}>
                <Stack gap={0} style={{ flex: 1 }}>
                  <Text variant="callout">{tr({ ar: `افتكر ده لكل عمليات ${merchant}`, en: `Remember for every ${merchant} purchase` })}</Text>
                  <Text variant="caption" tone="secondary">
                    {tr({ ar: 'والقديمة كمان هتتصلّح', en: 'Past ones get fixed too' })}
                  </Text>
                </Stack>
                <Host matchContents>
                  <Switch value={remember} onValueChange={setRemember} />
                </Host>
              </Row>
            ) : null}
          </Animated.View>

          {/* Note */}
          <View>
            <Text variant="headline" style={{ marginBottom: space.sm }}>
              {tr({ ar: 'ملاحظة', en: 'Note' })}
            </Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              onBlur={() => note !== (tx.note ?? '') && mutate((db) => R.updateTransaction(db, tx.id, { note: note.trim() || null }))}
              placeholder={tr({ ar: 'مثلًا: عشا مع الشباب', en: 'e.g. dinner with friends' })}
              placeholderTextColor={colors.textSecondary}
              multiline
              style={[styles.note, { textAlign: isRTL() ? 'right' : 'left' }]}
              accessibilityLabel={tr({ ar: 'ملاحظة', en: 'Note' })}
            />
          </View>

          {/* Split */}
          {tx.direction === 'out' && !inst ? (
            splitOpen ? (
              <SplitEditor totalH={tx.amountSarH} baseCategory={tx.category} onCancel={() => setSplitOpen(false)} onSave={(parts) => {
                mutate((db) => R.splitTransaction(db, tx.id, parts));
                haptic.success();
                showToast({ title: tr({ ar: 'اتقسمت على تصنيفين', en: 'Split into two' }) });
                router.back();
              }} />
            ) : (
              <PressableScale onPress={() => setSplitOpen(true)} style={styles.action}>
                <Icon name="arrows" size={20} color={colors.accent} />
                <Stack gap={0} style={{ flex: 1 }}>
                  <Text variant="calloutStrong">{tr({ ar: 'قسّم المبلغ', en: 'Split amount' })}</Text>
                  <Text variant="caption" tone="secondary">
                    {tr({ ar: 'مثلًا جزء بقالة وجزء صيدلية', en: 'e.g. part groceries, part pharmacy' })}
                  </Text>
                </Stack>
                <Icon name="chevron" size={18} color={colors.textSecondary} />
              </PressableScale>
            )
          ) : null}

          {/* Original message — stays on the phone */}
          {raw ? (
            <View>
              <PressableScale onPress={() => setShowRaw((v) => !v)} style={styles.rawToggle} accessibilityState={{ expanded: showRaw }}>
                <Icon name="lock" size={16} color={colors.textSecondary} />
                <Text variant="footnote" tone="secondary" style={{ flex: 1 }}>
                  {tr({ ar: 'الرسالة الأصلية · محفوظة على موبايلك بس', en: 'Original message · stays on your phone' })}
                </Text>
                <Icon name={showRaw ? 'close' : 'plus'} size={16} color={colors.textSecondary} />
              </PressableScale>
              {showRaw ? (
                <Animated.View entering={FadeIn.duration(duration.base)} style={styles.raw}>
                  <Text variant="footnote" tone="tertiary" style={{ writingDirection: 'auto' }}>
                    {raw.body}
                  </Text>
                </Animated.View>
              ) : null}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function SplitEditor({ totalH, baseCategory, onSave, onCancel }: { totalH: number; baseCategory: string; onSave: (p: { amountH: number; category: string }[]) => void; onCancel: () => void }) {
  const [first, setFirst] = useState(formatAmount(Math.round(totalH / 2), { decimals: 2 }).replace(/,/g, ''));
  const [cat2, setCat2] = useState(baseCategory === 'health' ? 'groceries' : 'health');
  const a = parseAmount(first) ?? 0;
  const rest = totalH - a;
  const valid = a > 0 && rest > 0;
  const options = ['groceries', 'health', 'dining', 'shopping', 'bills', 'other'].filter((c) => c !== baseCategory);
  return (
    <Animated.View entering={FadeInDown.duration(duration.base)} style={styles.split}>
      <Text variant="headline">{tr({ ar: 'قسّم المبلغ', en: 'Split amount' })}</Text>
      <Row>
        <Text variant="callout" style={{ flex: 1 }}>
          {tr(CATEGORY_BY_KEY[baseCategory])}
        </Text>
        <TextInput value={first} onChangeText={setFirst} keyboardType="decimal-pad" style={styles.splitInput} accessibilityLabel={tr({ ar: 'المبلغ الأول', en: 'First amount' })} />
      </Row>
      <Row>
        <Text variant="callout" style={{ flex: 1 }}>
          {tr(CATEGORY_BY_KEY[cat2])}
        </Text>
        <Text variant="bodyStrong" style={{ writingDirection: 'ltr', minWidth: 110, textAlign: 'center', color: valid ? colors.text : colors.danger }}>
          {formatAmount(Math.max(0, rest), { decimals: 2 })}
        </Text>
      </Row>
      <Row gap={space.xs} style={{ flexWrap: 'wrap' }}>
        {options.map((c) => (
          <PressableScale key={c} onPress={() => setCat2(c)} style={[styles.miniChip, cat2 === c && { backgroundColor: colors.accentDeep, borderColor: colors.accentDeep }]}>
            <Text variant="caption" style={{ color: cat2 === c ? colors.onAccent : colors.text }}>
              {tr(CATEGORY_BY_KEY[c])}
            </Text>
          </PressableScale>
        ))}
      </Row>
      <Row gap={space.sm}>
        <Button label={tr({ ar: 'احفظ', en: 'Save' })} disabled={!valid} onPress={() => onSave([{ amountH: a, category: baseCategory }, { amountH: rest, category: cat2 }])} style={{ flex: 1, opacity: valid ? 1 : 0.4 }} />
        <Button label={tr({ ar: 'إلغاء', en: 'Cancel' })} kind="secondary" onPress={onCancel} style={{ flex: 1 }} />
      </Row>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  back: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  autoPill: { backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6 },
  header: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxl },
  bigIcon: { width: 64, height: 64, borderRadius: 20, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  amount: { fontFamily: font.bold, fontSize: 44, lineHeight: 56, letterSpacing: -0.5 },
  bankPill: { marginTop: space.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: space.md },
  instCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border },
  seg: { flex: 1, height: 5, borderRadius: 3 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  catCell: { width: '23%', flexGrow: 1, minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 4 },
  rememberRow: { marginTop: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surfaceMuted, gap: space.md },
  note: { minHeight: 80, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.borderStrong, padding: space.md, fontFamily: font.regular, fontSize: 16, color: colors.text, textAlignVertical: 'top' },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border },
  rawToggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: minTouch },
  raw: { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: space.md },
  split: { gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.surface },
  splitInput: { minWidth: 110, minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, fontFamily: font.semibold, fontSize: 16, textAlign: 'center', color: colors.text },
  miniChip: { paddingHorizontal: space.md, minHeight: 32, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'center' },
});
