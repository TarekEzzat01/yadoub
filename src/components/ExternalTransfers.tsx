import { StyleSheet, View } from 'react-native';
import { Text, Row, Stack } from '../design/ui';
import { colors, space, radius } from '../design/tokens';
import { tr, dateLocale } from '../i18n';
import { formatAmount } from '../core/money';
import { COUNTRY_BY_CODE, currencyLabel } from '../core/remittance';
import { useQuery } from '../data/store';
import { externalTransfersModel } from '../data/selectors';

/** Journey 8: «حوالات خارجية». Shown only after the first transfer. Not spending; reduces "left". */
export function ExternalTransfers() {
  const m = useQuery((db) => externalTransfersModel(db));
  if (!m.visible) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="footnote" tone="secondary" accessibilityRole="header">{tr({ ar: 'حوالات خارجية', en: 'External transfers' })}</Text>
      <Row gap={space.md}>
        <Stack gap={0} style={styles.stat}>
          <Text variant="caption" tone="secondary">{tr({ ar: 'هذا الشهر', en: 'This month' })}</Text>
          <Text variant="headline" style={{ writingDirection: 'ltr' }}>{formatAmount(m.monthH, { decimals: 0 })} {tr({ ar: 'ر.س', en: 'SAR' })}</Text>
        </Stack>
        <Stack gap={0} style={styles.stat}>
          <Text variant="caption" tone="secondary">{tr({ ar: 'هذه السنة', en: 'This year' })}</Text>
          <Text variant="headline" style={{ writingDirection: 'ltr' }}>{formatAmount(m.yearH, { decimals: 0 })} {tr({ ar: 'ر.س', en: 'SAR' })}</Text>
        </Stack>
      </Row>
      {m.recent.map((i) => {
        const c = i.country ? COUNTRY_BY_CODE[i.country] : null;
        return (
          <View key={i.tx.id} style={styles.row}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="bodyStrong">{c ? tr({ ar: c.ar, en: c.en }) : tr({ ar: 'بلد غير معروف', en: 'Unknown country' })}</Text>
              <Text variant="bodyStrong" style={{ writingDirection: 'ltr' }}>{formatAmount(i.tx.amountSarH)} {tr({ ar: 'ر.س', en: 'SAR' })}</Text>
            </Row>
            <Text variant="footnote" tone="secondary">
              {i.foreignMinor !== null && i.currency
                ? tr({
                    ar: `يصل ${formatAmount(i.foreignMinor, { decimals: 0 })} ${currencyLabel(i.currency, 'ar')} · سعر تقريبي · ${new Date(i.rateDate ?? i.tx.occurredAt).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })}`,
                    en: `Arrives ${formatAmount(i.foreignMinor, { decimals: 0 })} ${i.currency} · approx. rate · ${new Date(i.rateDate ?? i.tx.occurredAt).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })}`,
                  })
                : tr({ ar: 'المبلغ بعملة البلد: —', en: 'Amount in local currency: —' })}
            </Text>
            {i.feeH ? <Text variant="footnote" tone="secondary">{tr({ ar: `الرسوم: ${formatAmount(i.feeH)} ر.س`, en: `Fees: SAR ${formatAmount(i.feeH)}` })}</Text> : null}
          </View>
        );
      })}
      <Text variant="caption" tone="secondary">{tr({ ar: 'تُخصم الحوالات من «باقي لك» ولا تدخل في تحليل الصرف.', en: 'Transfers reduce "left" but are not counted as spending.' })}</Text>
      {/* Source attribution (ExchangeRate-API terms). */}
      <Text variant="caption" tone="secondary">{tr({ ar: 'أسعار الصرف من ExchangeRate-API · سعر تقريبي', en: 'Rates by ExchangeRate-API · approximate' })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { flex: 1, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surfaceMuted },
  row: { gap: 2, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
