import { useMemo, useState } from 'react';
import { ScrollView, View, StyleSheet, TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Text, Row, Stack, BankBadge, Button } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, radius, font } from '../design/tokens';
import { duration, spring } from '../design/motion';
import { haptic } from '../design/haptics';
import { tr, isRTL, getLang, dateLocale } from '../i18n';
import { formatAmount } from '../core/money';
import { createPlan, nextDue, applyMatch, type Plan, type PlanType } from '../core/bnpl/engine';
import { CATEGORY_BY_KEY } from '../core/categorize';
import { BANKS } from '../core/parser/banks';
import { useData, useQuery } from '../data/store';
import * as R from '../data/repo';
import { PressableScale } from '../components/PressableScale';
import { showToast } from '../components/CaptureToast';
import type { BnplProvider } from '../core/types';
import { track } from '../services/analytics';

type Kind = 'new' | 'old' | 'pay_later' | 'pay_in_full';
const CATS = ['electronics', 'shopping', 'housing', 'groceries', 'travel', 'other'];

export default function BnplQuestion() {
  const { tx: txId, card } = useLocalSearchParams<{ tx: string; card?: string }>();
  const insets = useSafeAreaInsets();
  const { mutate } = useData();
  const tx = useQuery((db) => R.getTransaction(db, txId), [txId]);
  const raw = useQuery((db) => (tx?.rawMessageId ? R.getRawMessage(db, tx.rawMessageId) : null), [tx?.rawMessageId]);
  const provider: BnplProvider = /TAMARA/i.test(tx?.merchantRaw ?? '') ? 'tamara' : 'tabby';
  const openPlans = useQuery((db) => R.loadPlans(db, { openOnly: true }).filter((p) => p.provider === provider), [provider]);

  const [kind, setKind] = useState<Kind>('new');
  const [count, setCount] = useState(4);
  const [what, setWhat] = useState('');
  const [cat, setCat] = useState('electronics');
  const [planId, setPlanId] = useState<string | null>(null);
  const [paidSoFar, setPaidSoFar] = useState(2); // for an old plan that isn't tracked yet
  const [oldCount, setOldCount] = useState(4);

  const paidOn = tx ? new Date(tx.occurredAt) : new Date();
  const amount = tx?.amountSarH ?? 0;

  const preview = useMemo(() => {
    if (kind === 'new') return createPlan({ id: 'preview', instIds: (s) => `pv-${s}`, provider, planType: 'installments', paymentH: amount, count, paidOn, now: new Date() });
    if (kind === 'pay_later') return createPlan({ id: 'preview', instIds: (s) => `pv-${s}`, provider, planType: 'pay_later', paymentH: amount, count: 1, paidOn, now: new Date() });
    return null;
  }, [kind, count, amount, provider, tx?.occurredAt]);

  if (!tx) return null;
  const pName = tr({ ar: BANKS[provider].nameAr, en: BANKS[provider].nameEn });

  const kinds: { id: Kind; ar: string; en: string; hint: { ar: string; en: string } }[] = [
    { id: 'new', ar: 'شراء جديد', en: 'New purchase', hint: { ar: 'أول قسط من خطة جديدة', en: 'First payment of a new plan' } },
    { id: 'old', ar: 'قسط من خطة قديمة', en: 'From an older plan', hint: { ar: 'خطة قائمة من قبل', en: 'A plan you already had' } },
    ...(provider === 'tamara'
      ? ([
          { id: 'pay_later', ar: 'ادفع بعد 30 يومًا', en: 'Pay in 30 days', hint: { ar: 'مبلغ واحد بعد شهر', en: 'One payment next month' } },
          { id: 'pay_in_full', ar: 'دفعته كاملًا', en: 'Paid in full', hint: { ar: 'بدون أقساط', en: 'No installments' } },
        ] as const)
      : []),
  ];

  const save = () => {
    const now = new Date();
    const merchantName = what.trim() || null;
    mutate((db) => {
      if (kind === 'new' || kind === 'pay_later' || kind === 'pay_in_full') {
        const id = R.newId('p_');
        const planType: PlanType = kind === 'new' ? 'installments' : kind;
        const plan = createPlan({ id, instIds: (s) => `${id}-${s}`, provider, planType, paymentH: amount, count: kind === 'new' ? count : 1, paidOn, transactionId: kind === 'pay_later' ? null : tx.id, merchantName, category: cat, now });
        R.savePlan(db, plan);
        track('bnpl_plan_created', { provider, count: plan.count });
      } else if (planId) {
        const plan = openPlans.find((p) => p.id === planId)!;
        const n = nextDue(plan);
        if (n) R.savePlan(db, applyMatch(plan, { type: 'installment', planId: plan.id, installmentId: n.id }, tx.id, paidOn));
      } else {
        // An older plan we never saw: rebuild it so that installment `paidSoFar` is this payment.
        const id = R.newId('p_');
        const start = new Date(paidOn.getFullYear(), paidOn.getMonth(), paidOn.getDate() - (paidSoFar - 1) * 30);
        let plan: Plan = createPlan({ id, instIds: (s) => `${id}-${s}`, provider, planType: 'installments', paymentH: amount, count: oldCount, paidOn: start, merchantName, category: cat, now });
        plan = { ...plan, installments: plan.installments.map((i) => (i.seq <= paidSoFar ? { ...i, status: 'paid' as const, paidAt: i.seq === paidSoFar ? paidOn.toISOString() : i.paidAt ?? start.toISOString(), transactionId: i.seq === paidSoFar ? tx.id : i.transactionId } : i)) };
        if (plan.installments.every((i) => i.status !== 'scheduled')) plan = { ...plan, status: 'closed', closedReason: 'completed' };
        R.savePlan(db, plan);
      }
      R.updateTransaction(db, tx.id, { needsReview: false, merchantName: merchantName ? `${merchantName}` : tx.merchantName });
      if (card) R.closeReviewCard(db, card);
    });
    haptic.success();
    showToast({
      title:
        kind === 'new'
          ? tr({ ar: `أُنشئ جدول ${count} أقساط`, en: `${count}-payment schedule created` })
          : kind === 'pay_later'
            ? tr({ ar: 'سنذكّرك قبل موعد الدفع', en: "We'll remind you before it's due" })
            : tr({ ar: 'سُجّل', en: 'Saved' }),
      subtitle: kind === 'new' || kind === 'pay_later' ? tr({ ar: 'ستُطابَق الأقساط القادمة تلقائيًا', en: 'Future payments will match automatically' }) : undefined,
      bank: provider,
    });
    router.back();
  };

  const canSave = kind !== 'old' || planId !== null || (paidSoFar >= 1 && paidSoFar <= oldCount);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={{ padding: space.xl, paddingBottom: insets.bottom + space.xxl, gap: space.xl }} keyboardShouldPersistTaps="handled">
        <View style={styles.grabber} />

        {/* What triggered the question */}
        {raw ? (
          <Row align="flex-start" style={styles.msg}>
            <Icon name="lock" size={14} color={colors.textSecondary} />
            <Text variant="caption" tone="secondary" style={{ flex: 1, writingDirection: 'auto' }} numberOfLines={3}>
              {raw.body.replace(/\n/g, ' · ')}
            </Text>
          </Row>
        ) : null}

        <Row gap={space.md}>
          <BankBadge bank={provider} size={52} />
          <Stack gap={0} style={{ flex: 1 }}>
            <Text variant="title2">{tr({ ar: `${formatAmount(amount)} ر.س ل${pName}`, en: `SAR ${formatAmount(amount)} to ${pName}` })}</Text>
            <Text variant="footnote" tone="secondary">
              {tr({ ar: 'لم نجد خطة مفتوحة بهذا المبلغ', en: "We couldn't find an open plan for this amount" })}
            </Text>
          </Stack>
        </Row>

        {/* Q1 */}
        <Stack gap={space.sm}>
          <Text variant="headline">{tr({ ar: 'ما هذه؟', en: 'What is it?' })}</Text>
          <View style={styles.kindGrid}>
            {kinds.map((k) => {
              const on = kind === k.id;
              return (
                <PressableScale key={k.id} onPress={() => { setKind(k.id); haptic.select(); }} accessibilityState={{ selected: on }} style={[styles.kind, on && styles.kindOn]}>
                  <Text variant="calloutStrong" style={{ color: on ? colors.onAccent : colors.text }}>
                    {tr(k)}
                  </Text>
                  <Text variant="caption" style={{ color: on ? 'rgba(255,255,255,0.75)' : colors.textSecondary }}>
                    {tr(k.hint)}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </Stack>

        {kind === 'new' ? (
          <Animated.View entering={FadeInDown.duration(duration.base)} style={{ gap: space.xl }}>
            <Stack gap={space.sm}>
              <Text variant="headline">{tr({ ar: 'كم قسطًا؟', en: 'How many payments?' })}</Text>
              <Row gap={space.sm}>
                {[3, 4, 6].map((n) => (
                  <PressableScale key={n} onPress={() => { setCount(n); haptic.select(); }} accessibilityState={{ selected: count === n }} style={[styles.count, count === n && styles.kindOn]}>
                    <Text variant="title3" style={{ color: count === n ? colors.onAccent : colors.text }}>
                      {n}
                    </Text>
                    <Text variant="caption" style={{ color: count === n ? 'rgba(255,255,255,0.75)' : colors.textSecondary }}>
                      {tr({ ar: 'أقساط', en: 'payments' })}
                    </Text>
                  </PressableScale>
                ))}
              </Row>
            </Stack>
            <WhatInput what={what} setWhat={setWhat} cat={cat} setCat={setCat} />
          </Animated.View>
        ) : null}

        {kind === 'old' ? (
          <Animated.View entering={FadeInDown.duration(duration.base)} style={{ gap: space.md }}>
            {openPlans.length > 0 ? (
              <>
                <Text variant="headline">{tr({ ar: 'تابع لأي خطة؟', en: 'Which plan?' })}</Text>
                {openPlans.map((p) => {
                  const n = nextDue(p);
                  const on = planId === p.id;
                  return (
                    <PressableScale key={p.id} onPress={() => setPlanId(on ? null : p.id)} accessibilityState={{ selected: on }} style={[styles.planRow, on && { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}>
                      <Stack gap={2} style={{ flex: 1 }}>
                        <Text variant="calloutStrong">{p.merchantName ?? pName}</Text>
                        <Text variant="caption" tone="secondary">
                          {tr({ ar: `القسط القادم ${n?.seq} من ${p.count} · ${formatAmount(n?.amountH ?? 0)}`, en: `Next: ${n?.seq} of ${p.count} · ${formatAmount(n?.amountH ?? 0)}` })}
                        </Text>
                      </Stack>
                      <View style={[styles.radio, on && styles.radioOn]}>{on ? <Icon name="check" size={14} color={colors.onAccent} strokeWidth={2.6} /> : null}</View>
                    </PressableScale>
                  );
                })}
              </>
            ) : null}
            {planId === null ? (
              <View style={{ gap: space.md }}>
                <Text variant="headline">{openPlans.length ? tr({ ar: 'أو خطة غير مسجّلة لدينا', en: 'Or a plan we have not seen' }) : tr({ ar: 'هذه الخطة', en: 'This plan' })}</Text>
                <Row>
                  <Text variant="callout" style={{ flex: 1 }}>
                    {tr({ ar: 'هذا القسط رقم', en: 'This is payment' })}
                  </Text>
                  <Stepper value={paidSoFar} min={1} max={oldCount} onChange={setPaidSoFar} />
                </Row>
                <Row>
                  <Text variant="callout" style={{ flex: 1 }}>
                    {tr({ ar: 'من كم قسط؟', en: 'Out of' })}
                  </Text>
                  <Stepper value={oldCount} min={2} max={12} onChange={(v) => { setOldCount(v); if (paidSoFar > v) setPaidSoFar(v); }} />
                </Row>
                <WhatInput what={what} setWhat={setWhat} cat={cat} setCat={setCat} />
              </View>
            ) : null}
          </Animated.View>
        ) : null}

        {kind === 'pay_later' || kind === 'pay_in_full' ? (
          <Animated.View entering={FadeInDown.duration(duration.base)}>
            <WhatInput what={what} setWhat={setWhat} cat={cat} setCat={setCat} />
          </Animated.View>
        ) : null}

        {/* Live schedule */}
        {preview ? <SchedulePreview plan={preview} /> : null}

        <Button label={tr({ ar: 'احفظ', en: 'Save' })} onPress={save} disabled={!canSave} style={{ opacity: canSave ? 1 : 0.4 }} />
      </ScrollView>
    </View>
  );
}

function WhatInput({ what, setWhat, cat, setCat }: { what: string; setWhat: (s: string) => void; cat: string; setCat: (s: string) => void }) {
  return (
    <Stack gap={space.sm}>
      <Text variant="headline">{tr({ ar: 'ماذا اشتريت؟', en: 'What did you buy?' })}</Text>
      <TextInput
        value={what}
        onChangeText={setWhat}
        placeholder={tr({ ar: 'مثلًا: سماعات من نون', en: 'e.g. headphones from noon' })}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
        accessibilityLabel={tr({ ar: 'ماذا اشتريت', en: 'What did you buy' })}
      />
      <Row gap={space.xs} style={{ flexWrap: 'wrap' }}>
        {CATS.map((c) => (
          <PressableScale key={c} onPress={() => setCat(c)} accessibilityState={{ selected: cat === c }} style={[styles.chip, cat === c && styles.kindOn]}>
            <Text variant="footnote" style={{ color: cat === c ? colors.onAccent : colors.text }}>
              {tr(CATEGORY_BY_KEY[c])}
            </Text>
          </PressableScale>
        ))}
      </Row>
    </Stack>
  );
}

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <Row gap={space.sm} style={styles.stepper}>
      <PressableScale onPress={() => value > min && onChange(value - 1)} style={styles.stepBtn} accessibilityLabel="-">
        <Text variant="title3">−</Text>
      </PressableScale>
      <Text variant="title3" style={{ minWidth: 28, textAlign: 'center' }} accessibilityLiveRegion="polite">
        {value}
      </Text>
      <PressableScale onPress={() => value < max && onChange(value + 1)} style={styles.stepBtn} accessibilityLabel="+">
        <Text variant="title3">+</Text>
      </PressableScale>
    </Row>
  );
}

function SchedulePreview({ plan }: { plan: Plan }) {
  const fmt = (s: string) => new Date(s + 'T12:00:00').toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' });
  return (
    <Animated.View layout={LinearTransition.springify().damping(spring.card.damping)} style={styles.schedule}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="footnote" tone="secondary">
          {tr({ ar: 'الإجمالي', en: 'Total' })}
        </Text>
        <Text variant="calloutStrong" style={{ writingDirection: 'ltr' }}>{`${formatAmount(plan.totalH)} ${tr({ ar: 'ر.س', en: 'SAR' })}`}</Text>
      </Row>
      <View style={styles.track}>
        {plan.installments.map((i, idx) => {
          const paid = i.status === 'paid';
          return (
            <Animated.View key={`${plan.count}-${i.seq}`} entering={FadeIn.delay(idx * 50).duration(duration.base)} style={styles.stop}>
              <View style={[styles.node, paid ? styles.nodePaid : null]}>{paid ? <Icon name="check" size={12} color={colors.onAccent} strokeWidth={3} /> : null}</View>
              <Text variant="caption" tone={paid ? 'accent' : 'secondary'} style={{ fontSize: 11 }}>
                {paid ? tr({ ar: 'اليوم', en: 'Today' }) : fmt(i.dueDate)}
              </Text>
              <Text variant="caption" style={{ fontFamily: font.semibold, writingDirection: 'ltr' }}>
                {formatAmount(i.amountH)}
              </Text>
            </Animated.View>
          );
        })}
        <View style={styles.line} />
      </View>
      <Row gap={space.xs}>
        <Icon name="bell" size={14} color={colors.accent} />
        <Text variant="caption" tone="secondary">
          {tr({ ar: 'سنطابق الأقساط القادمة تلقائيًا، وسننبهك قبل كل قسط بيوم.', en: "We'll match future payments and remind you a day before each." })}
        </Text>
      </Row>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong, marginTop: -space.sm },
  msg: { gap: space.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: space.md },
  kindGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  kind: { width: '48%', flexGrow: 1, minHeight: 64, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.borderStrong, padding: space.md, gap: 2 },
  kindOn: { backgroundColor: colors.accentDeep, borderColor: colors.accentDeep },
  count: { flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.borderStrong },
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: space.md, fontFamily: font.regular, fontSize: 16, color: colors.text },
  chip: { minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'center' },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderStrong },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  stepper: { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, padding: 4 },
  stepBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  schedule: { gap: space.md, backgroundColor: colors.surfaceMuted, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.lg },
  track: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 2 },
  line: { position: 'absolute', top: 12, left: 16, right: 16, height: 2, backgroundColor: colors.borderStrong, zIndex: -1 },
  stop: { alignItems: 'center', gap: 4, flex: 1 },
  node: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  nodePaid: { backgroundColor: colors.accent, borderColor: colors.accent },
});
