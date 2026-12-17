import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, Money, Stack, BankBadge, Logo } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, radius, space } from '../design/tokens';
import { CATEGORY_BY_KEY, MERCHANTS } from '../core/categorize';
import { BANKS } from '../core/parser/banks';
import { tr, t, getLang, dateLocale } from '../i18n';
import type { Transaction, Account } from '../data/schema';
import type { BankCode } from '../core/types';

const MERCHANT_BY_KEY = new Map(MERCHANTS.map((m) => [m.key, m]));

/** Initials for the logo tile: first letter of the first two words (Arabic or Latin). */
export function initialsOf(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '·';
  const first = words[0].replace(/^ال(?=\p{L}{2,})/u, '');
  return (words.length > 1 && /^[A-Za-z]/.test(first) ? first[0] + words[1][0] : first.slice(0, /^[A-Za-z]/.test(first) ? 2 : 1)).toUpperCase();
}

export function categoryColor(key: string): string {
  const cat = CATEGORY_BY_KEY[key] ?? CATEGORY_BY_KEY.other;
  return (colors.cat as Record<string, string>)[cat.color.split('.')[1]] ?? colors.cat.other;
}

export function merchantLabel(tx: Pick<Transaction, 'merchantName' | 'merchantKey' | 'merchantRaw' | 'category' | 'kind'>): string {
  if (tx.merchantName) return tx.merchantName;
  if (tx.kind === 'bnpl') return /TAMARA/i.test(tx.merchantRaw ?? '') ? tr({ ar: 'تمارا', en: 'Tamara' }) : tr({ ar: 'تابي', en: 'Tabby' });
  const m = tx.merchantKey ? MERCHANT_BY_KEY.get(tx.merchantKey) : undefined;
  if (m) return tr({ ar: m.ar, en: m.en });
  if (tx.merchantRaw) return titleCase(tx.merchantRaw);
  const c = CATEGORY_BY_KEY[tx.category] ?? CATEGORY_BY_KEY.other;
  return tr({ ar: c.ar, en: c.en });
}

function titleCase(s: string) {
  if (/[؀-ۿ]/.test(s)) return s;
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(getLang() === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US', { hour: 'numeric', minute: '2-digit' });
}

export function formatDay(iso: string, today = new Date()) {
  const d = new Date(iso);
  const diff = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400_000);
  if (diff === 0) return t('common.today');
  if (diff === 1) return t('common.yesterday');
  return d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' });
}

export const TxRow = memo(function TxRow({
  tx,
  account,
  installmentLabel,
  onPress,
  showBorder = true,
  showTime = true,
}: {
  tx: Transaction;
  account?: Account | null;
  installmentLabel?: string | null;
  onPress?: () => void;
  showBorder?: boolean;
  showTime?: boolean;
}) {
  const cat = CATEGORY_BY_KEY[tx.category] ?? CATEGORY_BY_KEY.other;
  const color = categoryColor(tx.category);
  const isBnpl = tx.kind === 'bnpl';
  const provider: BankCode | null = isBnpl ? (/TAMARA/i.test(tx.merchantRaw ?? '') ? 'tamara' : 'tabby') : null;
  const bankName = account ? tr({ ar: BANKS[account.bank as BankCode].nameAr, en: BANKS[account.bank as BankCode].nameEn }) : null;
  const title = installmentLabel ?? merchantLabel(tx);
  const meta = [tr({ ar: cat.ar, en: cat.en }), bankName, showTime ? formatTime(tx.occurredAt) : null].filter(Boolean).join(' · ');

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}، ${meta}`} style={({ pressed }) => [styles.row, showBorder && styles.border, pressed && { opacity: 0.7 }]}>
      {provider ? <BankBadge bank={provider} size={40} /> : <Logo label={title} initials={initialsOf(title)} size={40} />}
      <Stack gap={0} style={{ flex: 1 }}>
        <Text variant="calloutStrong" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" tone={tx.needsReview ? 'alert' : 'secondary'} numberOfLines={1}>
          {tx.needsReview ? `${t('home.needsAnswer')} · ${meta}` : meta}
        </Text>
      </Stack>
      {/* DESIGN.md: amount ltr, weight 300; green only for money in. */}
      <Money halalas={tx.amountSarH} signed={tx.direction} variant="numeralRow" unit="none" tone={tx.direction === 'in' ? 'positive' : 'primary'} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2, minHeight: 60 },
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
