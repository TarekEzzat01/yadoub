import { useRef } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Text, Row, Stack, BankBadge, Money } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, hero, font, minTouch, walletGradient } from '../../design/tokens';
import { duration, stagger } from '../../design/motion';
import { t, tr, dateLocale, daysAr, getLang } from '../../i18n';
import { formatAmount } from '../../core/money';
import { BANKS } from '../../core/parser/banks';
import { useData, useQuery } from '../../data/store';
import { homeModel, runwayModel } from '../../data/selectors';
import { TxRow, formatDay, merchantLabel } from '../../components/TxRow';
import { ReviewDeck } from '../../components/ReviewDeck';
import { SubscriptionNotices } from '../../components/SubscriptionNotices';
import { CaptureBanner } from '../../components/CaptureBanner';
import { ExternalTransfers } from '../../components/ExternalTransfers';
import { Runway } from '../../components/Runway';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { PressableScale } from '../../components/PressableScale';
import { showToast } from '../../components/CaptureToast';
import { ingestMessage } from '../../data/ingest';
import * as R from '../../data/repo';
import { DEMO_INCOMING } from '../../data/demoIncoming';
import type { BankCode } from '../../core/types';

const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
const enter = (i: number) => FadeInDown.delay(Math.min(i, stagger.max) * stagger.step).duration(duration.slow);

export default function Home() {
  const insets = useSafeAreaInsets();
  const m = useQuery((db) => homeModel(db));
  const rw = useQuery((db) => runwayModel(db));
  const reviewMode = useQuery((db) => R.getSetting(db, R.SettingKeys.reviewMode) === '1');
  const allCards = useQuery((db) => R.listOpenCards(db)); // UX 1.3: no cap, oldest first
  const s = m.summary;
  const hour = new Date().getHours();
  const accountsById = new Map(m.accounts.map((a) => [a.id, a]));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {/* ── Hero: the month ── */}
        <View style={[styles.hero, { paddingTop: insets.top + space.md }]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={styles.logo} accessibilityLabel="يادوب">
              <Text style={styles.logoY}>Y</Text>
            </View>
            <Row gap={space.sm}>
              <HeroIcon name="calendar" label={tr({ ar: 'المدفوعات القادمة', en: 'Upcoming' })} onPress={() => router.push('/upcoming')} />
              <HeroIcon name="settings" label={t('tabs.settings')} onPress={() => router.push('/settings')} />
            </Row>
          </Row>

          <Animated.View entering={enter(0)} style={{ marginTop: space.lg }}>
            <Text variant="footnote" style={{ color: hero.textMuted }}>
              {hour < 12 ? t('home.greetingMorning') : t('home.greetingEvening')} · {s.daysLeft <= 1 ? t('home.salaryToday') : t('home.salaryIn', { n: getLang() === 'ar' ? daysAr(s.daysLeft) : s.daysLeft })}
            </Text>
            <Row gap={space.sm} style={{ marginTop: space.xs }}>
              <Text variant="callout" style={{ color: hero.text }}>
                {s.over > 0 ? tr({ ar: 'تجاوزت الراتب بـ', en: 'Over your salary by' }) : t('home.remaining')}
              </Text>
              {s.estimated ? (
                <View style={styles.estimate} accessibilityLabel={tr({ ar: 'رقم تقديري حتى ينزل الراتب', en: 'Estimate until your salary arrives' })}>
                  <Text variant="micro" style={{ color: hero.text }}>
                    {tr({ ar: 'تقديري', en: 'Estimate' })}
                  </Text>
                </View>
              ) : null}
            </Row>
            {s.salaryLateDays > 0 ? (
              <Text variant="footnote" style={{ color: hero.textMuted }}>
                {tr({ ar: `الراتب متأخر ${daysAr(s.salaryLateDays)}`, en: `Salary is ${s.salaryLateDays} days late` })}
              </Text>
            ) : null}
            <Row gap={space.sm} align="flex-end" style={{ marginTop: -2 }}>
              {s.hasIncome ? (
                <AnimatedNumber value={s.over > 0 ? s.over : s.remaining} style={styles.bigNumber} decimals={0} />
              ) : (
                <PressableScale onPress={() => router.push('/settings/salary')} accessibilityRole="link" style={{ paddingVertical: space.sm }}>
                  <Text variant="title3" style={{ color: hero.text, textDecorationLine: 'underline' }}>
                    {tr({ ar: 'حدّد راتبك لنحسب', en: 'Set your salary to calculate' })}
                  </Text>
                </PressableScale>
              )}
              {s.hasIncome ? (
                <Text variant="headline" style={{ color: hero.textMuted, marginBottom: 10 }}>
                  {t('common.sar')}
                </Text>
              ) : null}
            </Row>
          </Animated.View>

          <Animated.View entering={enter(1)} style={{ marginTop: space.lg }}>
            <Runway days={rw.days} dailyBudgetH={rw.dailyBudgetH} />
          </Animated.View>

          <Animated.View entering={enter(2)}>
            <Row style={styles.allowance}>
              <View style={styles.allowanceDot} />
              <Text variant="callout" style={{ color: hero.text, flex: 1 }}>
                {t('home.todayAllowance')}
              </Text>
              <AnimatedNumber value={s.todayAllowance} style={styles.allowanceNum} decimals={0} />
              <Text variant="footnote" style={{ color: hero.textMuted }}>
                {t('common.sar')}
              </Text>
            </Row>
            {/* DESIGN.md TodayAllowance: «X ر.س من Y · يتجدد 12 بالليل», never negative. */}
            <Text variant="caption" tone="secondary" style={{ marginTop: space.xs, paddingHorizontal: space.sm }}>
              {!s.hasIncome
                ? ''
                : s.remaining <= 0
                  ? tr({ ar: 'لا يبقى شيء حتى الراتب', en: 'Nothing left until payday' })
                  : s.todayAllowance === 0
                    ? tr({ ar: 'صرفت حد اليوم كله · يتجدد 12 ليلًا', en: "You've used today's limit · resets at midnight" })
                    : tr({ ar: `من ${formatAmount(s.todayLimit, { decimals: 0 })} ر.س · يتجدد 12 ليلًا`, en: `of SAR ${formatAmount(s.todayLimit, { decimals: 0 })} · resets at midnight` })}
            </Text>
          </Animated.View>
        </View>

        <View style={styles.body}>
          <CaptureBanner />
          <SubscriptionNotices />
          {DEMO || reviewMode ? <DemoTrigger /> : null}

          {/* ── Needs an answer (deck) ── */}
          {allCards.length > 0 && (
            <Animated.View entering={enter(3)}>
              <ReviewDeck cards={allCards} total={allCards.length} />
            </Animated.View>
          )}

          {/* ── Upcoming payments (timeline) ── */}
          {m.upcoming.length > 0 && (
            <Animated.View entering={enter(4)}>
              <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
                <Text variant="footnote" tone="secondary" accessibilityRole="header">{tr({ ar: 'الأقساط القادمة', en: 'Upcoming installments' })}</Text>
                <PressableScale onPress={() => router.push('/debts')} hitSlop={10} accessibilityRole="link">
                  <Text variant="footnote" tone="accent" style={{ fontFamily: font.semibold }}>
                    {tr({ ar: `${formatAmount(m.installmentsThisMonthH)} ر.س هذا الشهر`, en: `SAR ${formatAmount(m.installmentsThisMonthH)} this month` })}
                  </Text>
                </PressableScale>
              </Row>
              <View style={styles.group}>
                {m.upcoming.slice(0, 3).map((u, i) => {
                  const d = new Date(u.dueDate + 'T12:00:00');
                  const soon = (d.getTime() - Date.now()) / 86400_000 < 2;
                  return (
                    <PressableScale key={u.id} onPress={() => router.push('/debts')} style={[styles.upRow, i > 0 && styles.hair]} accessibilityLabel={`${u.plan.merchantName} ${formatAmount(u.amountH)} ${formatDay(u.dueDate + 'T12:00:00')}`}>
                      <View style={[styles.dateChip, soon && { backgroundColor: colors.alertSoft }]}>
                        <Text variant="title3" tone={soon ? 'alert' : 'primary'} style={{ lineHeight: 24 }}>
                          {d.getDate()}
                        </Text>
                        <Text variant="micro" tone={soon ? 'alert' : 'secondary'} style={{ fontSize: 10 }}>
                          {d.toLocaleDateString(dateLocale(), { month: 'short' })}
                        </Text>
                      </View>
                      <Stack gap={0} style={{ flex: 1 }}>
                        <Text variant="calloutStrong" numberOfLines={1}>
                          {u.plan.merchantName ?? BANKS[u.plan.provider].nameAr}
                        </Text>
                        <Row gap={space.xs}>
                          <BankBadge bank={u.plan.provider} size={16} />
                          <Text variant="caption" tone="secondary">
                            {tr({ ar: `قسط ${u.seq} من ${u.plan.count}`, en: `Payment ${u.seq} of ${u.plan.count}` })}
                          </Text>
                        </Row>
                      </Stack>
                      <Money halalas={u.amountH} variant="calloutStrong" unit="none" />
                    </PressableScale>
                  );
                })}
              </View>
            </Animated.View>
          )}

          {/* ── Wallet ── */}
          <Animated.View entering={enter(5)}>
            <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
              <Text variant="footnote" tone="secondary" accessibilityRole="header">{t('home.cards')}</Text>
              <PressableScale onPress={() => router.push('/settings/banks')} hitSlop={10} accessibilityRole="link">
                <Text variant="footnote" tone="accent" style={{ fontFamily: font.semibold }}>
                  {t('home.addBank')}
                </Text>
              </PressableScale>
            </Row>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingEnd: space.xl }} style={{ marginHorizontal: -space.xl, paddingHorizontal: space.xl }}>
              {m.accounts.map((a) => {
                const b = BANKS[a.bank as BankCode];
                return (
                  <PressableScale key={a.id} style={[styles.bankCard, { backgroundColor: walletGradient(a.bank)[0] }]} accessibilityLabel={`${b.nameAr} ${a.last4 ?? ''}`}>
                    <View style={styles.bankGloss} />
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Text variant="calloutStrong" tone="onAccent">
                        {tr({ ar: b.nameAr, en: b.nameEn })}
                      </Text>
                      {a.network ? (
                        <Text variant="micro" tone="onAccent" style={{ opacity: 0.9, fontStyle: a.network === 'VISA' ? 'italic' : 'normal' }}>
                          {a.network}
                        </Text>
                      ) : null}
                    </Row>
                    <View>
                      <Text variant="caption" tone="onAccent" style={{ opacity: 0.7 }}>
                        {a.kind === 'credit' ? tr({ ar: 'المتاح', en: 'Available' }) : tr({ ar: 'الرصيد', en: 'Balance' })}
                      </Text>
                      {a.balanceH === null ? (
                        <Text variant="calloutStrong" tone="onAccent">
                          {tr({ ar: 'حدّد الرصيد', en: 'Set balance' })}
                        </Text>
                      ) : (
                        <Money halalas={a.balanceH} variant="title3" tone="onAccent" unitVariant="caption" />
                      )}
                      <Text variant="caption" tone="onAccent" style={{ opacity: 0.7, writingDirection: 'ltr', textAlign: 'right' }}>
                        {a.last4 ? `•••• ${a.last4}` : ' '}
                      </Text>
                    </View>
                  </PressableScale>
                );
              })}
            </ScrollView>
          </Animated.View>

          <ExternalTransfers />

          {/* ── Recent ── */}
          <Animated.View entering={enter(6)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="footnote" tone="secondary" accessibilityRole="header">{t('home.recent')}</Text>
              <PressableScale onPress={() => router.push('/transactions')} hitSlop={10} accessibilityRole="link">
                <Text variant="footnote" tone="accent" style={{ fontFamily: font.semibold }}>
                  {t('common.seeAll')}
                </Text>
              </PressableScale>
            </Row>
            <Row gap={space.xs} style={{ marginTop: 2, marginBottom: space.xs }}>
              <Icon name="sparkle" size={14} color={colors.accent} />
              <Text variant="caption" tone="secondary">
                {t('home.recentHint')}
              </Text>
            </Row>
            {m.recent.length === 0 ? (
              <View style={styles.empty}>
                <Text variant="calloutStrong">{tr({ ar: 'بانتظار أول رسالة من بنكك', en: 'Waiting for the first message from your bank' })}</Text>
                <Text variant="footnote" tone="secondary">
                  {tr({ ar: 'عندما تدفع ببطاقتك، ستظهر العملية هنا تلقائيًا. دفعت نقدًا؟ اضغط +.', en: 'Pay with your card and it shows up here by itself. Paid cash? Tap +.' })}
                </Text>
              </View>
            ) : null}
            {m.recent.map((x, i) => (
              <TxRow key={x.id} tx={x} account={x.accountId ? accountsById.get(x.accountId) : null} showBorder={i < m.recent.length - 1} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: x.id } })} />
            ))}
          </Animated.View>
        </View>
      </ScrollView>
    </View>
  );
}

function HeroIcon({ name, label, onPress }: { name: string; label: string; onPress: () => void }) {
  return (
    <PressableScale accessibilityLabel={label} onPress={onPress} style={styles.heroIcon}>
      <Icon name={name} size={20} color={hero.text} />
    </PressableScale>
  );
}

/** Preview only: pushes a fictional bank message through the real pipeline. */
function DemoTrigger() {
  const { db, mutate } = useData();
  const i = useRef(0);
  const send = async () => {
    const msg = DEMO_INCOMING[i.current % DEMO_INCOMING.length];
    i.current++;
    const r = await ingestMessage(db, { source: 'manual_test', sender: msg.sender, body: msg.body, receivedAt: new Date() }, { llmAllowed: true, now: new Date() });
    mutate(() => null);
    if (r.status === 'recorded') {
      const tx = R.getTransaction(db, r.transactionId)!;
      const acc = tx.accountId ? R.listAccounts(db).find((a) => a.id === tx.accountId) : null;
      showToast({
        title: tr({ ar: `سُجّلت تلقائيًا · ${merchantLabel(tx)}`, en: `Logged automatically · ${merchantLabel(tx)}` }),
        subtitle: `${tx.direction === 'out' ? '-' : '+'}${formatAmount(tx.amountSarH)} ${t('common.sar')}${r.bnpl === 'matched' ? tr({ ar: ' · مطابقة لقسط', en: ' · matched an installment' }) : r.bnpl === 'question' ? tr({ ar: ' · تحتاج إلى رد', en: ' · needs an answer' }) : ''}`,
        bank: (acc?.bank as BankCode) ?? null,
      });
    } else if (r.status === 'needs_review') {
      showToast({ title: tr({ ar: 'رسالة غير واضحة', en: 'Unclear message' }), subtitle: tr({ ar: 'أضفناها إلى "تحتاج إلى رد"', en: 'Added to "Needs an answer"' }) });
    }
  };
  return (
    <PressableScale onPress={send} style={styles.demo} accessibilityLabel={tr({ ar: 'جرّب: أرسل رسالة بنك تجريبية', en: 'Try: send a sample bank message' })}>
      <View style={styles.demoIcon}>
        <Icon name="send" size={16} color={colors.accent} />
      </View>
      <Stack gap={0} style={{ flex: 1 }}>
        <Text variant="calloutStrong">{tr({ ar: 'جرّب: أرسل رسالة بنك تجريبية', en: 'Try it: send a sample bank SMS' })}</Text>
        <Text variant="caption" tone="secondary">
          {tr({ ar: 'شاهد العملية تُسجَّل وتُصنَّف تلقائيًا', en: 'Watch it get logged and categorized' })}
        </Text>
      </Stack>
      <Icon name="chevron" size={18} color={colors.textSecondary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  empty: { gap: space.xs, padding: space.lg, marginTop: space.sm, borderRadius: radius.xl, backgroundColor: colors.surfaceMuted },
  estimate: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: hero.textMuted },
  hero: { backgroundColor: hero.bg, paddingHorizontal: space.xl, paddingBottom: space.xl, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, borderCurve: 'continuous' },
  logo: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  logoY: { fontFamily: font.medium, fontSize: 20, color: colors.accent, lineHeight: 24 },
  heroIcon: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, backgroundColor: hero.pill, alignItems: 'center', justifyContent: 'center' },
  bigNumber: { fontFamily: font.light, fontSize: 60, lineHeight: 64, color: hero.text, letterSpacing: -2 },
  allowance: { marginTop: space.lg, backgroundColor: hero.pill, borderRadius: radius.lg, borderCurve: 'continuous', paddingVertical: space.md, paddingHorizontal: space.lg, gap: space.sm },
  allowanceDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: hero.accent },
  allowanceNum: { fontFamily: font.light, fontSize: 22, lineHeight: 28, color: hero.text },
  body: { paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.xxl },
  group: { backgroundColor: colors.surface, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong, paddingHorizontal: space.md },
  upRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 64 },
  hair: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  dateChip: { width: 46, height: 48, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  bankCard: { width: 168, height: 112, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.md, justifyContent: 'space-between', overflow: 'hidden' },
  bankGloss: { position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.08)', top: -70, left: -50 },
  demo: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.accent, backgroundColor: colors.accentSoft, borderRadius: radius.lg, borderCurve: 'continuous', padding: space.md },
  demoIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
