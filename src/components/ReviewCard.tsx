import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Text, Card, Row, Stack, Chip, BankBadge } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, radius, space, font } from '../design/tokens';
import { t, tr } from '../i18n';
import { formatAmount, parseAmount } from '../core/money';
import { BANKS } from '../core/parser/banks';
import { markStillUnpaid, markReturned } from '../core/bnpl/engine';
import { useData } from '../data/store';
import * as R from '../data/repo';
import { haptic } from '../design/haptics';
import type { ReviewCard as Card_ } from '../data/schema';
import type { BankCode } from '../core/types';
import { track } from '../services/analytics';

const QUICK_CATS = ['dining', 'groceries', 'shopping', 'delivery', 'other'];
const CAT_LABEL: Record<string, { ar: string; en: string }> = {
  dining: { ar: 'مطاعم', en: 'Dining' },
  groceries: { ar: 'بقالة', en: 'Groceries' },
  shopping: { ar: 'تسوق', en: 'Shopping' },
  delivery: { ar: 'توصيل', en: 'Delivery' },
  other: { ar: 'أخرى', en: 'Other' },
};

/** Long store names (up to 40 chars from bank SMS) would push the answers off the card. */
/** FSI…PDI isolates keep a Latin store name from scrambling the Arabic sentence around it. */
const clip = (s: string, n = 26) => `\u2068${s.length > n ? `${s.slice(0, n).trim()}…` : s}\u2069`;

export function ReviewCardView({ card }: { card: Card_ }) {
  const { mutate: rawMutate } = useData();
  const mutate = (fn: Parameters<typeof rawMutate>[0]) => {
    rawMutate(fn);
    track('needs_answer_answered', { type: card.type });
    haptic.success();
  };
  const p = (card.payload ?? {}) as Record<string, any>;
  const providerName = (pv: string) => tr({ ar: BANKS[pv as BankCode].nameAr, en: BANKS[pv as BankCode].nameEn });
  useEffect(() => track('needs_answer_shown', { type: card.type }), [card.id, card.type]);
  const close = (status: 'answered' | 'dismissed' = 'answered') => mutate((db) => R.closeReviewCard(db, card.id, status));

  let badge: React.ReactNode = (
    <View style={styles.qIcon}>
      <Icon name="question" size={20} color={colors.accent} />
    </View>
  );
  let body: React.ReactNode = null;

  switch (card.type) {
    case 'bnpl_unknown':
      badge = <BankBadge bank={p.provider} size={36} />;
      body = (
        <>
          <Text variant="calloutStrong">{t('review.bnplTitle', { amount: formatAmount(p.amountH), provider: providerName(p.provider) })}</Text>
          <Text variant="footnote" tone="secondary">
            {t('review.bnplBody')}
          </Text>
          <Row gap={space.sm}>
            <Chip label={t('review.answer')} selected onPress={() => router.push({ pathname: '/bnpl-question', params: { tx: card.refId!, card: card.id } })} />
          </Row>
        </>
      );
      break;
    case 'bnpl_late_fee':
      badge = <BankBadge bank={p.provider} size={36} />;
      body = (
        <>
          <Text variant="calloutStrong">{t('review.lateFee', { provider: providerName(p.provider), amount: formatAmount(p.amountH) })}</Text>
          <Row gap={space.sm}>
            <Chip
              label={t('review.yes')}
              selected
              onPress={() =>
                mutate((db) => {
                  R.updateTransaction(db, card.refId!, { category: 'bank_fees', kind: 'fee', needsReview: false, note: tr({ ar: 'غرامة تأخير', en: 'Late fee' }) });
                  R.closeReviewCard(db, card.id);
                })
              }
            />
            <Chip label={t('review.no')} onPress={() => router.push({ pathname: '/bnpl-question', params: { tx: card.refId!, card: card.id } })} />
          </Row>
        </>
      );
      break;
    case 'bnpl_paid_elsewhere':
      // Journey 4 / R4: due + 2 days, no debit → ask before anything is called late.
      badge = <BankBadge bank={p.provider} size={36} />;
      body = (
        <>
          <Text variant="calloutStrong">
            {tr({
              ar: `هل دُفع قسط ${providerName(p.provider)} ${formatAmount(p.amountH)}${p.merchant ? ` (${clip(p.merchant)})` : ''}؟`,
              en: `${providerName(p.provider)} installment ${formatAmount(p.amountH)}${p.merchant ? ` (${clip(p.merchant)})` : ''} — paid?`,
            })}
          </Text>
          <Text variant="footnote" tone="secondary">
            {tr({ ar: `كان موعده ${p.dueDate} ولم نجد خصمًا له.`, en: `It was due ${p.dueDate} and we found no debit for it.` })}
          </Text>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            <Chip
              label={tr({ ar: 'دُفع من بطاقة أخرى', en: 'Paid from another card' })}
              selected
              onPress={() =>
                mutate((db) => {
                  const plan = R.loadPlans(db).find((x) => x.id === p.planId);
                  if (plan) R.payInstallmentElsewhere(db, plan, card.refId!, new Date());
                  R.closeReviewCard(db, card.id);
                })
              }
            />
            <Chip
              label={tr({ ar: 'لم يُدفع بعد', en: 'Not yet' })}
              onPress={() =>
                mutate((db) => {
                  const plan = R.loadPlans(db).find((x) => x.id === p.planId);
                  if (plan) R.savePlan(db, markStillUnpaid(plan, card.refId!, new Date()));
                  R.closeReviewCard(db, card.id);
                })
              }
            />
            <Chip
              label={tr({ ar: 'أرجعت المنتج', en: 'I returned it' })}
              onPress={() =>
                mutate((db) => {
                  const plan = R.loadPlans(db).find((x) => x.id === p.planId);
                  if (plan) R.savePlan(db, markReturned(plan));
                  R.closeReviewCard(db, card.id);
                })
              }
            />
          </Row>
        </>
      );
      break;
    case 'remittance_track':
      body = (
        <>
          <Text variant="calloutStrong">{tr({ ar: 'يبدو أنك ترسل حوالات للخارج. نتابعها؟', en: 'Looks like you send money abroad. Track it?' })}</Text>
          <Text variant="footnote" tone="secondary">
            {tr({ ar: 'سنعرض لك مجموع الشهر والسنة، والمبلغ بعملة البلد بسعر يومه. تُخصم الحوالات من «باقي لك» ولا تدخل في تحليل الصرف.', en: 'We show monthly and yearly totals and the amount in the destination currency at that day’s rate.' })}
          </Text>
          <Row gap={space.sm}>
            <Chip label={tr({ ar: 'نعم', en: 'Yes' })} selected onPress={() => mutate((db) => { R.setRemittanceTracking(db, true); R.closeReviewCard(db, card.id); })} />
            <Chip label={tr({ ar: 'لا', en: 'No' })} onPress={() => mutate((db) => { R.setRemittanceTracking(db, false); R.closeReviewCard(db, card.id); })} />
          </Row>
        </>
      );
      break;
    case 'salary_check':
      body = (
        <>
          <Text variant="calloutStrong">{tr({ ar: `إيداع ${formatAmount(p.amountH)}: هل هو راتب أم دخل إضافي؟`, en: `Deposit of ${formatAmount(p.amountH)}: salary or extra income?` })}</Text>
          <Row gap={space.sm}>
            <Chip
              label={tr({ ar: 'راتب', en: 'Salary' })}
              selected
              onPress={() =>
                mutate((db) => {
                  R.confirmSalary(db, card.refId!);
                  R.closeReviewCard(db, card.id);
                })
              }
            />
            <Chip
              label={tr({ ar: 'دخل إضافي', en: 'Extra income' })}
              onPress={() =>
                mutate((db) => {
                  R.updateTransaction(db, card.refId!, { category: 'income' });
                  R.closeReviewCard(db, card.id);
                })
              }
            />
          </Row>
        </>
      );
      break;
    case 'category':
      body = (
        <>
          <Text variant="calloutStrong">{t('review.category', { merchant: clip(p.merchant ?? '') })}</Text>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {QUICK_CATS.map((c) => (
              <Chip
                key={c}
                label={tr(CAT_LABEL[c])}
                onPress={() =>
                  mutate((db) => {
                    R.rememberCategory(db, card.refId!, c, true, new Date());
                    R.closeReviewCard(db, card.id);
                  })
                }
              />
            ))}
          </Row>
          <Text variant="caption" tone="secondary">
            {tr({ ar: 'سنتذكر اختيارك لكل العمليات القادمة من التاجر نفسه.', en: "We'll remember this for every future purchase there." })}
          </Text>
        </>
      );
      break;
    case 'opening_balance':
      body = <OpeningBalance card={card} bank={p.bank} last4={p.last4} />;
      break;
    case 'unknown_tx':
      body = (
        <>
          <Text variant="calloutStrong">{t('review.unknown', { amount: p.amountH ? formatAmount(p.amountH) : '?' })}</Text>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            <Chip label={tr({ ar: 'أضفها', en: 'Add it' })} selected onPress={() => router.push({ pathname: '/add', params: { amount: p.amountH ?? '', card: card.id } })} />
            <Chip label={tr({ ar: 'ليست عملية', en: 'Not a transaction' })} onPress={() => close('dismissed')} />
          </Row>
        </>
      );
      break;
  }

  return (
    <Card style={styles.card}>
      <Row align="flex-start">
        {badge}
        <Stack gap={space.sm} style={{ flex: 1 }}>
          {body}
        </Stack>
      </Row>
    </Card>
  );
}

function OpeningBalance({ card, bank, last4 }: { card: Card_; bank: BankCode; last4: string | null }) {
  const { mutate } = useData();
  const [value, setValue] = useState('');
  const b = BANKS[bank];
  const save = () => {
    const h = parseAmount(value);
    if (h === null) return;
    mutate((db) => {
      R.setOpeningBalance(db, card.refId!, h, new Date());
      R.closeReviewCard(db, card.id);
    });
  };
  return (
    <>
      <Text variant="calloutStrong">{t('review.openingBalance', { bank: tr({ ar: b.nameAr, en: b.nameEn }), last4: last4 ?? '' })}</Text>
      <Row gap={space.sm}>
        <TextInput
          value={value}
          onChangeText={setValue}
          keyboardType="decimal-pad"
          placeholder="0.00"
          placeholderTextColor={colors.textSecondary}
          style={styles.input}
          accessibilityLabel={tr({ ar: 'الرصيد', en: 'Balance' })}
          onSubmitEditing={save}
        />
        <Chip label={t('common.save')} selected onPress={save} />
      </Row>
      <Text variant="caption" tone="secondary">
        {tr({ ar: 'مرة واحدة فقط. بعدها يتحدّث الرصيد من رسائل البنك.', en: 'Just once. After this, bank messages keep it updated.' })}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  // DESIGN.md: read = white + line border (unread styling comes from the list); no shadows.
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, borderCurve: 'continuous', padding: space.lg },
  qIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 40, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: space.md, fontFamily: font.semibold, fontSize: 16, color: colors.text, textAlign: 'left', writingDirection: 'ltr' },
});
