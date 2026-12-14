import { useMemo } from 'react';
import { ScrollView, View, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Money, Card, Row, Stack, ProgressBar, BankBadge, SectionHeader, Chip } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, font, minTouch } from '../../design/tokens';
import { t, tr } from '../../i18n';
import { summarize } from '../../core/budget';
import { formatAmount } from '../../core/money';
import { CATEGORY_BY_KEY } from '../../core/categorize';
import { BANKS } from '../../core/parser/banks';
import { DEMO_ACCOUNTS, DEMO_TXS, DEMO_SALARY, DEMO_SALARY_DAY, DEMO_UPCOMING } from '../../demo/data';

function timeLabel(d: Date) {
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const today = new Date();
  const summary = useMemo(
    () =>
      summarize({
        today,
        salaryDay: DEMO_SALARY_DAY,
        salaryAmount: DEMO_SALARY,
        txs: DEMO_TXS.map((x) => ({ amount: x.amount, kind: x.kind, direction: x.direction, occurredAt: x.occurredAt })),
        commitments: DEMO_UPCOMING.map((u) => ({ amount: u.amount, dueDate: u.dueDate, paid: u.paid })),
      }),
    []
  );
  const upcoming = [...DEMO_UPCOMING].sort((a, b) => +a.dueDate - +b.dueDate);
  const monthTotal = upcoming.reduce((s, u) => s + u.amount, 0);
  const next = upcoming[0];
  const hour = today.getHours();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.xl, paddingBottom: space.xxxl, gap: space.lg }}>
      {/* Header */}
      <Row style={{ justifyContent: 'space-between' }}>
        <Stack gap={0}>
          <Text variant="footnote" tone="secondary">
            {t('home.salaryIn', { n: summary.daysLeft })}
          </Text>
          <Text variant="title2" accessibilityRole="header">
            {hour < 12 ? t('home.greetingMorning') : t('home.greetingEvening')}
          </Text>
        </Stack>
        <Pressable accessibilityRole="button" accessibilityLabel="الإشعارات" style={styles.iconBtn}>
          <Icon name="bell" size={20} />
        </Pressable>
      </Row>

      {/* Hero: what's left */}
      <Card raised>
        <Stack gap={space.md}>
          <Stack gap={0}>
            <Text variant="footnote" tone="secondary">
              {t('home.remaining')}
            </Text>
            <Money halalas={summary.remaining} variant="display" unitVariant="headline" />
          </Stack>
          <ProgressBar value={summary.used} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="footnote" tone="secondary">
              {t('home.spentOf', { spent: formatAmount(summary.spent + summary.committed, { decimals: 0 }), income: formatAmount(summary.income, { decimals: 0 }) })}
            </Text>
            <Text variant="footnote" tone="secondary">{`${Math.round(summary.used * 100)}%`}</Text>
          </Row>
          <Row style={styles.allowance}>
            <Text variant="callout" style={{ flex: 1 }}>
              {t('home.todayAllowance')}
            </Text>
            <Money halalas={summary.todayAllowance} variant="title3" tone="accent" />
          </Row>
        </Stack>
      </Card>

      {/* Needs an answer */}
      <Stack gap={space.sm}>
        <Text variant="headline">{t('home.needsAnswer')}</Text>
        <Card style={styles.review}>
          <Row align="flex-start">
            <BankBadge bank="tamara" size={36} />
            <Stack gap={space.sm} style={{ flex: 1 }}>
              <Text variant="calloutStrong">{t('review.lateFee', { provider: 'تمارا', amount: '25' })}</Text>
              <Row gap={space.sm}>
                <Chip label={t('review.yes')} selected />
                <Chip label={t('review.no')} />
              </Row>
            </Stack>
          </Row>
        </Card>
      </Stack>

      {/* Installments strip */}
      <Pressable accessibilityRole="button" style={styles.bnpl}>
        <View style={{ flexDirection: 'row' }}>
          <BankBadge bank="tabby" size={32} />
          <View style={{ marginStart: -8, borderRadius: 11, borderWidth: 2, borderColor: colors.alertSoft }}>
            <BankBadge bank="tamara" size={30} />
          </View>
        </View>
        <Stack gap={0} style={{ flex: 1 }}>
          <Text variant="calloutStrong">{t('home.installmentsThisMonth', { amount: formatAmount(monthTotal) })}</Text>
          <Text variant="caption" tone="alertInk">
            {t('home.installmentsDetail', { n: upcoming.length, when: t('common.tomorrow'), provider: tr({ ar: 'تابي', en: 'tabby' }), amount: formatAmount(next.amount) })}
          </Text>
        </Stack>
        <Icon name="chevron" size={18} color={colors.alertInk} />
      </Pressable>

      {/* Cards */}
      <Stack gap={space.md}>
        <SectionHeader title={t('home.cards')} action={t('home.addBank')} />
        <Row gap={space.sm}>
          {DEMO_ACCOUNTS.map((a) => {
            const b = BANKS[a.bank];
            return (
              <View key={a.id} style={[styles.bankCard, { backgroundColor: b.hue }]} accessible accessibilityLabel={`${b.nameAr} ${a.last4} ${formatAmount(a.balance)}`}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="micro" tone="onAccent">
                    {tr({ ar: b.nameAr, en: b.nameEn })}
                  </Text>
                  <View style={styles.network}>
                    <Text variant="micro" style={{ color: b.hue, fontSize: 9 }}>
                      {a.network}
                    </Text>
                  </View>
                </Row>
                <Stack gap={0}>
                  <Text variant="caption" tone="onAccent" style={{ opacity: 0.75, writingDirection: 'ltr' }}>{`•••• ${a.last4}`}</Text>
                  <Money halalas={a.balance} variant="calloutStrong" tone="onAccent" unit="none" />
                </Stack>
              </View>
            );
          })}
        </Row>
      </Stack>

      {/* Recent */}
      <Stack gap={space.xs}>
        <Row style={{ justifyContent: 'space-between', marginBottom: space.xs }}>
          <Text variant="headline">{t('home.recent')}</Text>
          <Text variant="caption" tone="secondary">
            {t('home.recentHint')}
          </Text>
        </Row>
        {DEMO_TXS.slice(0, 5).map((x, i) => {
          const cat = CATEGORY_BY_KEY[x.category];
          const acc = DEMO_ACCOUNTS.find((a) => a.id === x.accountId)!;
          const color = (colors.cat as Record<string, string>)[cat.color.split('.')[1]] ?? colors.cat.other;
          return (
            <Pressable key={x.id} accessibilityRole="button" style={[styles.txRow, i < 4 && styles.txBorder]}>
              {x.bnpl ? (
                <BankBadge bank={x.bnpl.provider} size={40} />
              ) : (
                <View style={[styles.txIcon, { backgroundColor: color + '1A' }]}>
                  <Icon name={cat.icon} size={20} color={color} />
                </View>
              )}
              <Stack gap={0} style={{ flex: 1 }}>
                <Text variant="calloutStrong" numberOfLines={1}>
                  {x.bnpl ? `${tr({ ar: 'قسط', en: 'Payment' })} ${x.bnpl.seq} ${t('common.of')} ${x.bnpl.count} · ${tr(x.merchant)}` : tr(x.merchant)}
                </Text>
                <Text variant="caption" tone="secondary" numberOfLines={1}>
                  {`${tr({ ar: cat.ar, en: cat.en })} · ${tr({ ar: BANKS[acc.bank].nameAr, en: BANKS[acc.bank].nameEn })} · ${timeLabel(x.occurredAt)}`}
                </Text>
              </Stack>
              <Money halalas={x.amount} signed={x.direction} variant="calloutStrong" unit="none" />
            </Pressable>
          );
        })}
      </Stack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  iconBtn: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  allowance: { backgroundColor: colors.accentSoft, borderRadius: radius.md, paddingVertical: space.sm + 2, paddingHorizontal: space.md },
  review: { backgroundColor: colors.surfaceMuted, borderColor: colors.surfaceMuted, borderRadius: radius.lg, padding: space.md + 2 },
  bnpl: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.alertSoft, borderWidth: 1, borderColor: colors.alertBorder, borderRadius: radius.lg, padding: space.md + 2 },
  bankCard: { flex: 1, height: 96, borderRadius: radius.md + 2, padding: space.md - 2, justifyContent: 'space-between' },
  network: { backgroundColor: colors.surface, borderRadius: 4, paddingHorizontal: 4 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2, minHeight: 56 },
  txBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  txIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
