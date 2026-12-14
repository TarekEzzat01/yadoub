import { useMemo, useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Text, Row, Stack, BankBadge, Money } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, radius, font, minTouch } from '../design/tokens';
import { duration } from '../design/motion';
import { tr, getLang } from '../i18n';
import { formatAmount } from '../core/money';
import { BANKS } from '../core/parser/banks';
import { MERCHANTS } from '../core/categorize';
import { useQuery } from '../data/store';
import { upcomingModel, type UpcomingItem } from '../data/selectors';
import { PressableScale } from '../components/PressableScale';
import type { BankCode } from '../core/types';

type F = 'all' | 'installment' | 'subscription' | 'card';
const DOT: Record<UpcomingItem['type'], string> = { installment: colors.alert, subscription: colors.cat.subscriptions, card: colors.accentDeep };
const MERCHANT = new Map(MERCHANTS.map((m) => [m.key, m]));
const loc = () => (getLang() === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US');
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function Upcoming() {
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [filter, setFilter] = useState<F>('all');
  const [day, setDay] = useState<string | null>(null);
  const m = useQuery((db) => upcomingModel(db, month), [month.getTime()]);
  const items = m.items.filter((i) => filter === 'all' || i.type === filter);
  const todayKey = ymd(new Date());
  const left = items.filter((i) => !i.paid && i.date >= todayKey).reduce((s, i) => s + i.amountH, 0);
  const byDay = useMemo(() => {
    const map = new Map<string, UpcomingItem[]>();
    for (const i of items) map.set(i.date, [...(map.get(i.date) ?? []), i]);
    return map;
  }, [items]);

  // Calendar grid (week starts Saturday, as in KSA)
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 1) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  while (cells.length % 7) cells.push(null);
  const weekNames = getLang() === 'ar' ? ['سبت', 'أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة'] : ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const list = day ? byDay.get(day) ?? [] : items;

  const FILTERS: { id: F; ar: string; en: string }[] = [
    { id: 'all', ar: 'الكل', en: 'All' },
    { id: 'installment', ar: 'أقساط', en: 'Installments' },
    { id: 'subscription', ar: 'اشتراكات', en: 'Subscriptions' },
    { id: 'card', ar: 'بطاقات', en: 'Cards' },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.lg }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <PressableScale onPress={() => router.back()} style={styles.round} accessibilityLabel={tr({ ar: 'رجوع', en: 'Back' })}>
          <Icon name="back" size={20} />
        </PressableScale>
        <PressableScale onPress={() => router.push('/subscriptions')} style={styles.subsLink}>
          <Icon name="repeat" size={16} color={colors.accent} />
          <Text variant="footnote" tone="accent" style={{ fontFamily: font.semibold }}>
            {tr({ ar: 'الاشتراكات', en: 'Subscriptions' })}
          </Text>
        </PressableScale>
      </Row>

      <Stack gap={2}>
        <Text variant="footnote" tone="secondary">
          {tr({ ar: 'باقي تدفع الشهر ده', en: 'Still to pay this month' })}
        </Text>
        <Money halalas={left} variant="display" unitVariant="headline" />
      </Stack>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {FILTERS.map((f) => (
          <PressableScale key={f.id} onPress={() => setFilter(f.id)} accessibilityState={{ selected: filter === f.id }} style={[styles.chip, filter === f.id ? styles.chipOn : null]}>
            {f.id !== 'all' ? <View style={[styles.dot, { backgroundColor: DOT[f.id] }]} /> : null}
            <Text variant="footnote" style={{ color: filter === f.id ? colors.onAccent : colors.text }}>
              {tr(f)}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>

      <View style={styles.cal}>
        <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
          <PressableScale onPress={() => { setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1)); setDay(null); }} style={styles.navBtn} accessibilityLabel={tr({ ar: 'الشهر اللي فات', en: 'Previous month' })}>
            <Icon name="back" size={18} />
          </PressableScale>
          <Text variant="headline">{month.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</Text>
          <PressableScale onPress={() => { setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1)); setDay(null); }} style={styles.navBtn} accessibilityLabel={tr({ ar: 'الشهر الجاي', en: 'Next month' })}>
            <Icon name="chevron" size={18} />
          </PressableScale>
        </Row>
        <Row gap={0}>
          {weekNames.map((w) => (
            <Text key={w} variant="caption" tone="secondary" style={{ flex: 1, textAlign: 'center' }}>
              {w}
            </Text>
          ))}
        </Row>
        <View style={styles.grid}>
          {cells.map((d, i) => {
            if (!d) return <View key={'e' + i} style={styles.cell} />;
            const k = ymd(d);
            const its = byDay.get(k) ?? [];
            const sel = day === k;
            const isToday = k === todayKey;
            return (
              <PressableScale key={k} onPress={() => setDay(sel ? null : k)} style={[styles.cell, sel && styles.cellSel]} accessibilityLabel={`${d.getDate()} ${its.length ? tr({ ar: `${its.length} مدفوعات`, en: `${its.length} payments` }) : ''}`} accessibilityState={{ selected: sel }}>
                <Text variant={isToday ? 'calloutStrong' : 'callout'} style={{ color: sel ? colors.onAccent : isToday ? colors.accent : colors.text }}>
                  {d.getDate()}
                </Text>
                <Row gap={2} style={{ height: 6 }}>
                  {its.slice(0, 3).map((it) => (
                    <View key={it.key} style={[styles.dot, { backgroundColor: sel ? colors.onAccent : it.paid ? colors.accentBright : DOT[it.type] }]} />
                  ))}
                </Row>
              </PressableScale>
            );
          })}
        </View>
      </View>

      <Stack gap={0}>
        <Text variant="headline" style={{ marginBottom: space.sm }}>
          {day ? new Date(day + 'T12:00:00').toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' }) : tr({ ar: 'كل مدفوعات الشهر', en: 'All payments this month' })}
        </Text>
        {list.length === 0 ? (
          <Text variant="callout" tone="secondary">
            {tr({ ar: 'مفيش مدفوعات في اليوم ده', en: 'Nothing due that day' })}
          </Text>
        ) : (
          list.map((it, i) => <ItemRow key={it.key} it={it} border={i < list.length - 1} />)
        )}
      </Stack>
    </ScrollView>
  );
}

function ItemRow({ it, border }: { it: UpcomingItem; border: boolean }) {
  const d = new Date(it.date + 'T12:00:00');
  let title = it.title;
  let badge: React.ReactNode = null;
  if (it.type === 'installment' && it.provider) {
    badge = <BankBadge bank={it.provider} size={36} />;
  } else if (it.type === 'card' && it.bank) {
    const b = BANKS[it.bank as BankCode];
    title = tr({ ar: `بطاقة ${b.nameAr}`, en: `${b.nameEn} card` });
    badge = <BankBadge bank={it.bank as BankCode} size={36} />;
  } else {
    const mm = MERCHANT.get(it.title);
    title = mm ? tr({ ar: mm.ar, en: mm.en }) : it.title;
    badge = (
      <View style={[styles.subIcon]}>
        <Icon name="repeat" size={18} color={colors.cat.subscriptions} />
      </View>
    );
  }
  const sub = it.type === 'installment' ? tr({ ar: `قسط ${it.subtitle}`, en: `Payment ${it.subtitle}` }) : it.type === 'card' ? tr({ ar: 'الحد الأدنى', en: 'Minimum due' }) : tr({ ar: 'اشتراك شهري', en: 'Monthly' });
  return (
    <Animated.View entering={FadeIn.duration(duration.base)} style={[styles.row, border && styles.border]}>
      <View style={styles.date}>
        <Text variant="calloutStrong" style={{ lineHeight: 20 }}>
          {d.getDate()}
        </Text>
        <Text variant="caption" tone="secondary" style={{ fontSize: 10 }}>
          {d.toLocaleDateString(loc(), { month: 'short' })}
        </Text>
      </View>
      {badge}
      <Stack gap={0} style={{ flex: 1 }}>
        <Text variant="calloutStrong" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" tone={it.paid ? 'accent' : 'secondary'}>
          {it.paid ? tr({ ar: `${sub} · اتدفع`, en: `${sub} · paid` }) : sub}
        </Text>
      </Stack>
      <Text variant="calloutStrong" style={{ writingDirection: 'ltr', color: it.paid ? colors.textSecondary : colors.text, textDecorationLine: it.paid ? 'line-through' : 'none' }}>
        {formatAmount(it.amountH)}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  round: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  subsLink: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: minTouch, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.accentSoft },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong },
  chipOn: { backgroundColor: colors.accentDeep, borderColor: colors.accentDeep },
  dot: { width: 6, height: 6, borderRadius: 3 },
  cal: { padding: space.md, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border },
  navBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.xs },
  cell: { width: `${100 / 7}%`, height: 48, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: radius.md },
  cellSel: { backgroundColor: colors.accentDeep },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 60 },
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  date: { width: 36, alignItems: 'center' },
  subIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.cat.subscriptions + '1A', alignItems: 'center', justifyContent: 'center' },
});
