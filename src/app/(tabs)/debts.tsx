import { useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Text, Row, Stack, BankBadge, Money } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, font } from '../../design/tokens';
import { duration, stagger } from '../../design/motion';
import { tr, getLang } from '../../i18n';
import { formatAmount } from '../../core/money';
import { isLate } from '../../core/bnpl/engine';
import { BANKS } from '../../core/parser/banks';
import { useQuery } from '../../data/store';
import { debtsModel, type PlanView } from '../../data/selectors';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { PressableScale } from '../../components/PressableScale';
import type { BankCode } from '../../core/types';

const enter = (i: number) => FadeInDown.delay(Math.min(i, stagger.max) * stagger.step).duration(duration.slow);
const SEG = { tabby: '#12B886', tamara: '#E8768C', cards: colors.accentDeep };

const fmtDate = (ymd: string) =>
  new Date(ymd + 'T12:00:00').toLocaleDateString(getLang() === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US', { day: 'numeric', month: 'long' });

function relDays(ymd: string) {
  const d = new Date(ymd + 'T12:00:00');
  const t = new Date();
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 86400_000);
}

export default function Debts() {
  const insets = useSafeAreaInsets();
  const m = useQuery((db) => debtsModel(db));
  const [showClosed, setShowClosed] = useState(false);
  const t = m.totals;
  const parts = [
    { key: 'tabby', label: tr({ ar: 'تابي', en: 'Tabby' }), v: t.tabbyH, c: SEG.tabby },
    { key: 'tamara', label: tr({ ar: 'تمارا', en: 'Tamara' }), v: t.tamaraH, c: SEG.tamara },
    { key: 'cards', label: tr({ ar: 'البطاقات', en: 'Cards' }), v: t.cardsH, c: SEG.cards },
  ].filter((p) => p.v > 0);
  const share = m.shareOfSalary;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.md, paddingHorizontal: space.xl, paddingBottom: 120, gap: space.xxl }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="title1" accessibilityRole="header">
          {tr({ ar: 'ديوني', en: 'My debts' })}
        </Text>
        <View style={styles.pro}>
          <Text variant="micro" tone="onAccent">
            PRO
          </Text>
        </View>
      </Row>

      {/* Total + composition */}
      <Animated.View entering={enter(0)}>
        <Text variant="footnote" tone="secondary">
          {tr({ ar: 'عليك في المجموع', en: 'You owe in total' })}
        </Text>
        <Row gap={space.sm} align="flex-end">
          <AnimatedNumber value={t.totalH} style={styles.total} />
          <Text variant="headline" tone="secondary" style={{ marginBottom: 8 }}>
            {tr({ ar: 'ر.س', en: 'SAR' })}
          </Text>
        </Row>
        <View style={styles.stackBar} accessibilityLabel={parts.map((p) => `${p.label} ${formatAmount(p.v)}`).join('، ')}>
          {parts.map((p, i) => (
            <Animated.View key={p.key} entering={FadeIn.delay(150 + i * 80).duration(duration.slow)} style={{ flex: p.v, backgroundColor: p.c, borderRadius: 6 }} />
          ))}
        </View>
        <Row gap={space.lg} style={{ marginTop: space.md, flexWrap: 'wrap' }}>
          {parts.map((p) => (
            <Row key={p.key} gap={6}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: p.c }} />
              <Text variant="footnote" tone="tertiary">
                {p.label}
              </Text>
              <Text variant="footnote" style={{ fontFamily: font.semibold, writingDirection: 'ltr' }}>
                {formatAmount(p.v)}
              </Text>
            </Row>
          ))}
        </Row>
      </Animated.View>

      {/* Share of salary */}
      {share !== null ? (
        <Animated.View entering={enter(1)} style={[styles.shareCard, share > 0.3 && { backgroundColor: colors.alertSoft }]}>
          <Row style={{ justifyContent: 'space-between' }} align="flex-end">
            <Stack gap={2} style={{ flex: 1 }}>
              <Text variant="calloutStrong">{tr({ ar: 'الأقساط من راتبك الشهر ده', en: 'Installments vs. your salary' })}</Text>
              <Text variant="caption" tone="secondary">
                {share <= 0.15
                  ? tr({ ar: 'في الأمان. الأحسن تفضل تحت 15%', en: 'Healthy. Try to stay under 15%' })
                  : share <= 0.3
                    ? tr({ ar: 'خد بالك قبل ما تقسّط حاجة جديدة', en: 'Careful before adding a new plan' })
                    : tr({ ar: 'عالية. فكّر تقفل خطة بدري', en: 'High. Consider paying a plan off early' })}
              </Text>
            </Stack>
            <Text style={[styles.pct, { color: share > 0.3 ? colors.alert : colors.accent }]}>{`${(share * 100).toFixed(1)}%`}</Text>
          </Row>
          <View style={styles.gauge}>
            <View style={[styles.gaugeFill, { width: `${Math.min(100, (share / 0.4) * 100)}%`, backgroundColor: share > 0.3 ? colors.alert : colors.accentBright }]} />
            <View style={[styles.gaugeMark, { left: `${(0.15 / 0.4) * 100}%` }]} />
          </View>
        </Animated.View>
      ) : null}

      {/* Open plans */}
      <Animated.View entering={enter(2)} style={{ gap: space.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="headline">{tr({ ar: 'الخطط المفتوحة', en: 'Open plans' })}</Text>
          <Text variant="footnote" tone="secondary">
            {m.plans.length}
          </Text>
        </Row>
        {m.plans.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="check" size={24} color={colors.accent} />
            <Text variant="callout">{tr({ ar: 'مفيش أقساط مفتوحة. عاش.', en: 'No open installments. Nice.' })}</Text>
          </View>
        ) : (
          m.plans.map((p) => <PlanCard key={p.plan.id} v={p} />)
        )}
      </Animated.View>

      {/* Credit cards */}
      {m.cards.length > 0 ? (
        <Animated.View entering={enter(3)} style={{ gap: space.md }}>
          <Text variant="headline">{tr({ ar: 'البطاقات الائتمانية', en: 'Credit cards' })}</Text>
          {m.cards.map(({ account: a, owedH }) => {
            const b = BANKS[a.bank as BankCode];
            const used = a.creditLimitH ? owedH / a.creditLimitH : 0;
            const due = a.dueDay ? nextDueDate(a.dueDay) : null;
            return (
              <View key={a.id} style={styles.plan}>
                <Row>
                  <BankBadge bank={a.bank as BankCode} size={40} />
                  <Stack gap={0} style={{ flex: 1 }}>
                    <Text variant="calloutStrong">{tr({ ar: `بطاقة ${b.nameAr}`, en: `${b.nameEn} card` })}{a.last4 ? ` •••• ${a.last4}` : ''}</Text>
                    <Text variant="caption" tone="secondary">
                      {tr({ ar: `مستخدم ${Math.round(used * 100)}% من الحد`, en: `${Math.round(used * 100)}% of limit used` })}
                    </Text>
                  </Stack>
                  <Money halalas={owedH} variant="calloutStrong" unit="none" />
                </Row>
                <View style={styles.thin}>
                  <View style={{ width: `${Math.min(100, used * 100)}%`, height: 6, borderRadius: 3, backgroundColor: used > 0.7 ? colors.alert : colors.accentDeep }} />
                </View>
                {a.minDueH || due ? (
                  <Row style={styles.dueRow}>
                    <Text variant="footnote" tone="tertiary" style={{ flex: 1 }}>
                      {tr({ ar: 'الحد الأدنى', en: 'Minimum due' })} <Text variant="footnote" style={{ fontFamily: font.semibold }}>{formatAmount(a.minDueH ?? 0)}</Text>
                    </Text>
                    {due ? (
                      <Text variant="footnote" tone={relDays(due) <= 3 ? 'alert' : 'tertiary'}>
                        {tr({ ar: `آخر ميعاد ${fmtDate(due)}`, en: `Due ${fmtDate(due)}` })}
                      </Text>
                    ) : null}
                  </Row>
                ) : null}
              </View>
            );
          })}
        </Animated.View>
      ) : null}

      {/* Closed */}
      {m.closedPlans.length > 0 ? (
        <View>
          <PressableScale onPress={() => setShowClosed((v) => !v)} style={styles.closedToggle} accessibilityState={{ expanded: showClosed }}>
            <Text variant="callout" tone="secondary" style={{ flex: 1 }}>
              {tr({ ar: `خطط خلصت (${m.closedPlans.length})`, en: `Finished plans (${m.closedPlans.length})` })}
            </Text>
            <Icon name={showClosed ? 'close' : 'plus'} size={16} color={colors.textSecondary} />
          </PressableScale>
          {showClosed
            ? m.closedPlans.map((p) => (
                <Row key={p.id} style={{ paddingVertical: space.sm }}>
                  <BankBadge bank={p.provider} size={28} />
                  <Text variant="callout" style={{ flex: 1 }}>
                    {p.merchantName ?? BANKS[p.provider].nameAr}
                  </Text>
                  <Text variant="caption" tone="accent">
                    {p.status === 'refunded' ? tr({ ar: 'اترجعت', en: 'Refunded' }) : p.closedReason === 'early_payoff' ? tr({ ar: 'اتقفلت بدري', en: 'Paid off early' }) : tr({ ar: 'خلصت', en: 'Done' })}
                  </Text>
                </Row>
              ))
            : null}
        </View>
      ) : null}

      <PressableScale onPress={() => router.push('/upcoming')} style={styles.calLink}>
        <Icon name="calendar" size={20} color={colors.accent} />
        <Text variant="calloutStrong" style={{ flex: 1 }}>
          {tr({ ar: 'تقويم المدفوعات', en: 'Payments calendar' })}
        </Text>
        <Icon name="chevron" size={18} color={colors.textSecondary} />
      </PressableScale>
    </ScrollView>
  );
}

function nextDueDate(day: number) {
  const t = new Date();
  let d = new Date(t.getFullYear(), t.getMonth(), Math.min(day, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
  if (d < new Date(t.getFullYear(), t.getMonth(), t.getDate())) d = new Date(t.getFullYear(), t.getMonth() + 1, day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function PlanCard({ v }: { v: PlanView }) {
  const p = v.plan;
  const today = new Date();
  const next = v.next;
  const days = next ? relDays(next.dueDate) : null;
  const lastDue = p.installments[p.installments.length - 1]?.dueDate;
  return (
    <View style={[styles.plan, v.late && { borderColor: colors.alert }]}>
      <Row>
        <BankBadge bank={p.provider} size={40} />
        <Stack gap={0} style={{ flex: 1 }}>
          <Text variant="calloutStrong" numberOfLines={1}>
            {p.merchantName ?? BANKS[p.provider].nameAr}
          </Text>
          <Text variant="caption" tone="secondary">
            {p.planType === 'pay_later'
              ? tr({ ar: 'ادفع بعد 30 يوم', en: 'Pay in 30 days' })
              : tr({ ar: `${formatAmount(p.installmentH)} كل شهر · تخلص ${fmtDate(lastDue)}`, en: `${formatAmount(p.installmentH)} monthly · ends ${fmtDate(lastDue)}` })}
          </Text>
        </Stack>
        <Stack gap={0} style={{ alignItems: 'flex-end' }}>
          <Text variant="calloutStrong">{tr({ ar: `${v.paid} من ${p.count}`, en: `${v.paid} of ${p.count}` })}</Text>
          <Text variant="caption" tone="secondary" style={{ writingDirection: 'ltr' }}>
            {formatAmount(v.remainingH)}
          </Text>
        </Stack>
      </Row>
      <Row gap={4} accessibilityLabel={tr({ ar: `اتدفع ${v.paid} من ${p.count}`, en: `${v.paid} of ${p.count} paid` })}>
        {p.installments.map((i) => {
          const late = isLate(i, today);
          const done = i.status !== 'scheduled';
          return <View key={i.id} style={[styles.seg, { backgroundColor: late ? colors.alert : done ? (p.provider === 'tabby' ? SEG.tabby : SEG.tamara) : colors.track }]} />;
        })}
      </Row>
      {next ? (
        <Row style={[styles.nextRow, v.late ? { backgroundColor: colors.alertSoft } : days !== null && days <= 1 ? { backgroundColor: colors.alertSoft } : null]}>
          <Icon name={v.late ? 'bell' : 'calendar'} size={16} color={v.late || (days !== null && days <= 1) ? colors.alert : colors.textSecondary} />
          <Text variant="footnote" tone={v.late || (days !== null && days <= 1) ? 'alert' : 'tertiary'} style={{ flex: 1 }}>
            {v.late
              ? tr({ ar: `قسط متأخر من ${fmtDate(next.dueDate)}`, en: `Late since ${fmtDate(next.dueDate)}` })
              : days === 0
                ? tr({ ar: 'القسط الجاي النهارده', en: 'Next payment today' })
                : days === 1
                  ? tr({ ar: 'القسط الجاي بكرة', en: 'Next payment tomorrow' })
                  : tr({ ar: `القسط الجاي ${fmtDate(next.dueDate)}`, en: `Next payment ${fmtDate(next.dueDate)}` })}
          </Text>
          <Text variant="footnote" style={{ fontFamily: font.semibold, writingDirection: 'ltr' }}>
            {formatAmount(next.amountH)}
          </Text>
        </Row>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pro: { backgroundColor: colors.text, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 3 },
  total: { fontFamily: font.bold, fontSize: 48, lineHeight: 60, color: colors.text, letterSpacing: -0.5 },
  stackBar: { flexDirection: 'row', height: 14, gap: 3, marginTop: space.md },
  shareCard: { backgroundColor: colors.accentSoft, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.lg, gap: space.md },
  pct: { fontFamily: font.bold, fontSize: 28, lineHeight: 34, writingDirection: 'ltr' },
  gauge: { height: 8, borderRadius: 4, backgroundColor: 'rgba(21,25,28,0.08)', overflow: 'hidden' },
  gaugeFill: { height: 8, borderRadius: 4 },
  gaugeMark: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: colors.surface },
  plan: { gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  seg: { flex: 1, height: 6, borderRadius: 3 },
  nextRow: { gap: space.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, paddingVertical: space.sm, paddingHorizontal: space.md },
  thin: { height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' },
  dueRow: { gap: space.sm },
  empty: { alignItems: 'center', gap: space.sm, padding: space.xl, borderRadius: radius.xl, backgroundColor: colors.accentSoft },
  closedToggle: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  calLink: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted },
});
