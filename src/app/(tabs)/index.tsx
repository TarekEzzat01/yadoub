import { ScrollView, View, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Money, Card, Row, Stack, ProgressBar, BankBadge, SectionHeader, Button } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, minTouch } from '../../design/tokens';
import { t, tr } from '../../i18n';
import { formatAmount } from '../../core/money';
import { BANKS } from '../../core/parser/banks';
import { useQuery } from '../../data/store';
import { homeModel } from '../../data/selectors';
import { TxRow, formatDay } from '../../components/TxRow';
import { ReviewCardView } from '../../components/ReviewCard';
import type { BankCode } from '../../core/types';

export default function Home() {
  const insets = useSafeAreaInsets();
  const m = useQuery((db) => homeModel(db));
  const s = m.summary;
  const next = m.upcoming[0];
  const hour = new Date().getHours();
  const accountsById = new Map(m.accounts.map((a) => [a.id, a]));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.xl, paddingBottom: space.xxxl, gap: space.lg }}>
      {/* Header */}
      <Row style={{ justifyContent: 'space-between' }}>
        <Stack gap={0}>
          <Text variant="footnote" tone="secondary">
            {s.daysLeft <= 1 ? t('home.salaryToday') : t('home.salaryIn', { n: s.daysLeft })}
          </Text>
          <Text variant="title2" accessibilityRole="header">
            {hour < 12 ? t('home.greetingMorning') : t('home.greetingEvening')}
          </Text>
        </Stack>
        <Pressable accessibilityRole="button" accessibilityLabel={tr({ ar: 'المدفوعات الجاية', en: 'Upcoming payments' })} onPress={() => router.push('/upcoming')} style={styles.iconBtn}>
          <Icon name="calendar" size={20} />
        </Pressable>
      </Row>

      {/* Hero */}
      <Card raised>
        {s.hasIncome ? (
          <Stack gap={space.md}>
            <Stack gap={0}>
              <Text variant="footnote" tone="secondary">
                {t('home.remaining')}
              </Text>
              <Money halalas={s.remaining} variant="display" unitVariant="headline" tone={s.remaining < 0 ? 'alert' : 'primary'} />
            </Stack>
            <ProgressBar value={s.used} color={s.used > 0.9 ? colors.alert : colors.accentBright} />
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="footnote" tone="secondary">
                {t('home.spentOf', { spent: formatAmount(s.spent + s.committed, { decimals: 0 }), income: formatAmount(s.income, { decimals: 0 }) })}
              </Text>
              <Text variant="footnote" tone="secondary">{`${Math.round(s.used * 100)}%`}</Text>
            </Row>
            <Row style={styles.allowance}>
              <Text variant="callout" style={{ flex: 1 }}>
                {t('home.todayAllowance')}
              </Text>
              <Money halalas={s.todayAllowance} variant="title3" tone="accent" />
            </Row>
          </Stack>
        ) : (
          <Stack gap={space.md}>
            <Text variant="callout">{t('home.noSalary')}</Text>
            <Button label={t('home.setSalary')} onPress={() => router.push('/settings/salary')} />
          </Stack>
        )}
      </Card>

      {/* Needs an answer */}
      {m.reviewCards.length > 0 && (
        <Stack gap={space.sm}>
          <Text variant="headline">{t('home.needsAnswer')}</Text>
          {m.reviewCards.map((c) => (
            <ReviewCardView key={c.id} card={c} />
          ))}
        </Stack>
      )}

      {/* Installments strip */}
      {m.installmentsThisMonthCount > 0 && (
        <Pressable accessibilityRole="button" onPress={() => router.push('/debts')} style={styles.bnpl}>
          <View style={{ flexDirection: 'row' }}>
            <BankBadge bank="tabby" size={32} />
            <View style={{ marginStart: -8, borderRadius: 11, borderWidth: 2, borderColor: colors.alertSoft }}>
              <BankBadge bank="tamara" size={30} />
            </View>
          </View>
          <Stack gap={0} style={{ flex: 1 }}>
            <Text variant="calloutStrong">{t('home.installmentsThisMonth', { amount: formatAmount(m.installmentsThisMonthH) })}</Text>
            {next ? (
              <Text variant="caption" tone="alertInk">
                {t('home.installmentsDetail', {
                  n: m.installmentsThisMonthCount,
                  when: formatDay(next.dueDate + 'T12:00:00'),
                  provider: tr({ ar: BANKS[next.plan.provider].nameAr, en: BANKS[next.plan.provider].nameEn }),
                  amount: formatAmount(next.amountH),
                })}
              </Text>
            ) : null}
          </Stack>
          <Icon name="chevron" size={18} color={colors.alertInk} />
        </Pressable>
      )}

      {/* Cards */}
      <Stack gap={space.md}>
        <SectionHeader title={t('home.cards')} action={t('home.addBank')} onAction={() => router.push('/settings/banks')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {m.accounts.map((a) => {
            const b = BANKS[a.bank as BankCode];
            const credit = a.kind === 'credit';
            return (
              <View key={a.id} style={[styles.bankCard, { backgroundColor: b.hue }]} accessible accessibilityLabel={`${b.nameAr} ${a.last4 ?? ''}`}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="micro" tone="onAccent">
                    {tr({ ar: b.nameAr, en: b.nameEn })}
                  </Text>
                  {a.network ? (
                    <View style={styles.network}>
                      <Text variant="micro" style={{ color: b.hue, fontSize: 9 }}>
                        {a.network}
                      </Text>
                    </View>
                  ) : null}
                </Row>
                <Stack gap={0}>
                  <Text variant="caption" tone="onAccent" style={{ opacity: 0.75, writingDirection: 'ltr' }}>{a.last4 ? `•••• ${a.last4}` : ' '}</Text>
                  {a.balanceH === null ? (
                    <Text variant="caption" tone="onAccent" style={{ opacity: 0.85 }}>
                      {tr({ ar: 'الرصيد؟', en: 'Balance?' })}
                    </Text>
                  ) : (
                    <Stack gap={0}>
                      {credit ? (
                        <Text variant="caption" tone="onAccent" style={{ opacity: 0.75, fontSize: 10 }}>
                          {tr({ ar: 'المتاح', en: 'Available' })}
                        </Text>
                      ) : null}
                      <Money halalas={a.balanceH} variant="calloutStrong" tone="onAccent" unit="none" />
                    </Stack>
                  )}
                </Stack>
              </View>
            );
          })}
        </ScrollView>
      </Stack>

      {/* Recent */}
      <Stack gap={space.xs}>
        <Row style={{ justifyContent: 'space-between', marginBottom: space.xs }}>
          <Text variant="headline">{t('home.recent')}</Text>
          <Pressable onPress={() => router.push('/transactions')} hitSlop={10} accessibilityRole="link">
            <Text variant="footnote" tone="accent">
              {t('common.seeAll')}
            </Text>
          </Pressable>
        </Row>
        <Text variant="caption" tone="secondary">
          {t('home.recentHint')}
        </Text>
        {m.recent.map((x, i) => (
          <TxRow key={x.id} tx={x} account={x.accountId ? accountsById.get(x.accountId) : null} showBorder={i < m.recent.length - 1} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: x.id } })} />
        ))}
      </Stack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  iconBtn: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  allowance: { backgroundColor: colors.accentSoft, borderRadius: radius.md, paddingVertical: space.sm + 2, paddingHorizontal: space.md },
  bnpl: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.alertSoft, borderWidth: 1, borderColor: colors.alertBorder, borderRadius: radius.lg, padding: space.md + 2 },
  bankCard: { width: 112, height: 100, borderRadius: radius.md + 2, padding: space.md - 2, justifyContent: 'space-between' },
  network: { backgroundColor: colors.surface, borderRadius: 4, paddingHorizontal: 4 },
});
