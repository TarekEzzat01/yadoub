import { useMemo, useState } from 'react';
import { View, TextInput, StyleSheet, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Row, Money } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, font } from '../../design/tokens';
import { tr, isRTL } from '../../i18n';
import { useQuery } from '../../data/store';
import * as R from '../../data/repo';
import { TxRow, formatDay, categoryColor } from '../../components/TxRow';
import { CATEGORY_BY_KEY } from '../../core/categorize';
import { SPEND_KINDS } from '../../core/budget';
import type { Transaction } from '../../data/schema';
import type { TxKind } from '../../core/types';

type Filter = 'all' | 'out' | 'in' | 'review';
type Item = { type: 'header'; key: string; label: string; totalOut: number } | { type: 'tx'; key: string; tx: Transaction; last: boolean };

const FILTERS: { id: Filter; ar: string; en: string }[] = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'out', ar: 'مصروف', en: 'Spending' },
  { id: 'in', ar: 'دخل', en: 'Income' },
  { id: 'review', ar: 'تحتاج إلى رد', en: 'Needs answer' },
];

export default function Transactions() {
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [cat, setCat] = useState<string | null>(null);

  const txs = useQuery((db) => R.listTransactions(db, { search: q.trim() || undefined, category: cat ?? undefined, direction: filter === 'out' || filter === 'in' ? filter : undefined, limit: 1000 }), [q, filter, cat]);
  const accounts = useQuery((db) => new Map(R.listAccounts(db).map((a) => [a.id, a])));
  const shown = filter === 'review' ? txs.filter((t) => t.needsReview) : txs;
  const unfiltered = !q.trim() && filter === 'all' && !cat;

  // Categories present in the current results, biggest first (chips row).
  const cats = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of txs) if (t.direction === 'out') m.set(t.category, (m.get(t.category) ?? 0) + t.amountSarH);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  }, [txs]);

  const items = useMemo(() => {
    const out: Item[] = [];
    let day = '';
    let header: Extract<Item, { type: 'header' }> | null = null;
    shown.forEach((t, i) => {
      const d = new Date(t.occurredAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (key !== day) {
        day = key;
        header = { type: 'header', key: 'h' + key, label: formatDay(t.occurredAt), totalOut: 0 };
        out.push(header);
      }
      if (t.direction === 'out' && SPEND_KINDS.has(t.kind as TxKind)) header!.totalOut += t.amountSarH;
      const next = shown[i + 1];
      const nd = next ? new Date(next.occurredAt) : null;
      out.push({ type: 'tx', key: t.id, tx: t, last: !nd || `${nd.getFullYear()}-${nd.getMonth()}-${nd.getDate()}` !== key });
    });
    return out;
  }, [shown]);

  const totalOut = shown.filter((t) => t.direction === 'out' && SPEND_KINDS.has(t.kind as TxKind)).reduce((s, t) => s + t.amountSarH, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + space.md }}>
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        <Row style={{ justifyContent: 'space-between' }} align="flex-end">
          <Text variant="title1" accessibilityRole="header">
            {tr({ ar: 'العمليات', en: 'Activity' })}
          </Text>
          <Text variant="footnote" tone="secondary" style={{ marginBottom: 6 }}>
            {tr({ ar: `${shown.length} عملية`, en: `${shown.length} transactions` })}
          </Text>
        </Row>
        <View style={styles.search}>
          <Icon name="search" size={18} color={colors.textSecondary} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={tr({ ar: 'ابحث بالتاجر أو الملاحظة', en: 'Search merchant or note' })}
            placeholderTextColor={colors.textSecondary}
            style={[styles.searchInput, { textAlign: isRTL() ? 'right' : 'left' }]}
            returnKeyType="search"
            accessibilityLabel={tr({ ar: 'بحث', en: 'Search' })}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr({ ar: 'امسح', en: 'Clear' })}>
              <Icon name="close" size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: space.md }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.xl }}>
        {FILTERS.map((f) => (
          <FilterChip key={f.id} label={tr(f)} selected={filter === f.id && !cat} onPress={() => { setFilter(f.id); setCat(null); }} />
        ))}
        <View style={{ width: 1, backgroundColor: colors.border, marginVertical: 6 }} />
        {cats.map((c) => {
          const meta = CATEGORY_BY_KEY[c] ?? CATEGORY_BY_KEY.other;
          return <FilterChip key={c} label={tr({ ar: meta.ar, en: meta.en })} dot={categoryColor(c)} selected={cat === c} onPress={() => setCat(cat === c ? null : c)} />;
        })}
      </ScrollView>

      {cat || filter !== 'all' || q ? (
        <Row style={styles.summary}>
          <Text variant="footnote" tone="secondary">
            {tr({ ar: 'المصروف في النتائج', en: 'Spending in results' })}
          </Text>
          <Money halalas={totalOut} variant="calloutStrong" />
        </Row>
      ) : null}

      <FlashList
        data={items}
        keyExtractor={(i) => i.key}
        getItemType={(i) => i.type}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: 120, paddingTop: space.sm }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name={unfiltered ? 'sparkle' : 'search'} size={28} color={colors.textSecondary} />
            <Text variant="bodyStrong">{unfiltered ? tr({ ar: 'لا توجد عمليات بعد', en: 'No transactions yet' }) : tr({ ar: 'لا توجد عمليات مطابقة', en: 'No transactions match' })}</Text>
            <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
              {unfiltered ? tr({ ar: 'عندما تدفع ببطاقتك ستظهر العملية هنا تلقائيًا.', en: 'Pay with your card and it shows up here by itself.' }) : tr({ ar: 'جرّب كلمة أخرى أو أزل الفلتر.', en: 'Try another word or clear the filter.' })}
            </Text>
          </View>
        }
        renderItem={({ item }) =>
          item.type === 'header' ? (
            <Row style={styles.dayHeader}>
              <Text variant="calloutStrong">{item.label}</Text>
              {item.totalOut > 0 ? <Money halalas={item.totalOut} variant="footnote" tone="secondary" signed="out" unit="none" /> : null}
            </Row>
          ) : (
            <TxRow tx={item.tx} account={item.tx.accountId ? accounts.get(item.tx.accountId) : null} showBorder={!item.last} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: item.tx.id } })} />
          )
        }
      />
    </View>
  );
}

function FilterChip({ label, selected, onPress, dot }: { label: string; selected: boolean; onPress: () => void; dot?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} style={[styles.chip, selected ? styles.chipOn : styles.chipOff]}>
      {dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}
      <Text variant="footnote" style={{ color: selected ? colors.onAccent : colors.text, fontFamily: selected ? font.semibold : font.regular }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: space.md, minHeight: 46 },
  searchInput: { flex: 1, fontFamily: font.regular, fontSize: 16, color: colors.text, paddingVertical: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.pill },
  chipOn: { backgroundColor: colors.accentDeep },
  chipOff: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  summary: { justifyContent: 'space-between', marginHorizontal: space.xl, marginTop: space.md, paddingVertical: space.sm, paddingHorizontal: space.md, backgroundColor: colors.accentSoft, borderRadius: radius.md },
  dayHeader: { justifyContent: 'space-between', paddingTop: space.lg, paddingBottom: space.xs },
  empty: { alignItems: 'center', gap: space.sm, paddingTop: 80, paddingHorizontal: space.xl },
});
