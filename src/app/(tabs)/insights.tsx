import { useEffect } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Text, Row, Stack } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, font } from '../../design/tokens';
import { duration, stagger } from '../../design/motion';
import { tr, getLang, dateLocale } from '../../i18n';
import { formatAmount } from '../../core/money';
import { CATEGORY_BY_KEY } from '../../core/categorize';
import { useQuery } from '../../data/store';
import { insightsModel } from '../../data/selectors';
import { categoryColor } from '../../components/TxRow';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { PressableScale } from '../../components/PressableScale';
import { ReviewCardView } from '../../components/ReviewCard';
import { track } from '../../services/analytics';
import { otherShareBucket } from '../../core/telemetry';

const enter = (i: number) => FadeInDown.delay(Math.min(i, stagger.max) * stagger.step).duration(duration.slow);

export default function Insights() {
  const insets = useSafeAreaInsets();
  const m = useQuery((db) => insightsModel(db));
  useEffect(() => track('other_share', { bucket: otherShareBucket(m.otherShare) }), [m.otherShare]);
  const max = Math.max(1, ...m.cats.map((c) => Math.max(c.amount, c.before)));
  const top = m.cats.filter((c) => c.delta !== null && c.amount > 0).sort((a, b) => (b.amount - b.before) - (a.amount - a.before))[0];
  const range = `${m.cycle.start.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })} – ${new Date(m.cycle.end.getTime() - 86400_000).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })}`;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.md, paddingHorizontal: space.xl, paddingBottom: 120, gap: space.xxl }}>
      <Row style={{ justifyContent: 'space-between' }} align="flex-end">
        <Text variant="title1" accessibilityRole="header">
          {tr({ ar: 'أين صرفت؟', en: 'Where it went' })}
        </Text>
        <View style={styles.range}>
          <Text variant="caption" tone="tertiary">
            {range}
          </Text>
        </View>
      </Row>

      <Animated.View entering={enter(0)}>
        <Text variant="footnote" tone="secondary">
          {tr({ ar: 'صرفت هذا الشهر', en: 'Spent this cycle' })}
        </Text>
        <Row gap={space.sm} align="flex-end">
          <AnimatedNumber value={m.total} style={styles.total} decimals={0} />
          <Text variant="headline" tone="secondary" style={{ marginBottom: 8 }}>
            {tr({ ar: 'ر.س', en: 'SAR' })}
          </Text>
        </Row>
        {m.delta !== null ? (
          <Row gap={6}>
            <View style={[styles.deltaPill, { backgroundColor: m.delta > 0 ? colors.alertSoft : colors.accentSoft }]}>
              <Text variant="footnote" style={{ color: m.delta > 0 ? colors.alert : colors.accent, fontFamily: font.semibold, writingDirection: 'ltr' }}>
                {`${m.delta > 0 ? '+' : ''}${Math.round(m.delta * 100)}%`}
              </Text>
            </View>
            <Text variant="footnote" tone="tertiary">
              {tr({ ar: 'عن الشهر السابق', en: 'vs. last cycle' })}
              {top && top.amount > top.before ? tr({ ar: ` · السبب الأكبر ${CATEGORY_BY_KEY[top.category]?.ar ?? ''}`, en: ` · mostly ${CATEGORY_BY_KEY[top.category]?.en ?? ''}` }) : ''}
            </Text>
          </Row>
        ) : (
          <Text variant="footnote" tone="secondary">
            {tr({ ar: 'ستظهر المقارنة بعد أول شهر كامل', en: 'Comparison appears after your first full cycle' })}
          </Text>
        )}
      </Animated.View>

      {/* Category bars: this cycle (solid) vs. last cycle (outline tick) */}
      <Animated.View entering={enter(1)} style={styles.panel}>
        {m.cats.length === 0 ? (
          <Text variant="callout" tone="secondary" style={{ textAlign: 'center', paddingVertical: space.xl }}>
            {tr({ ar: 'لم تصرف شيئًا هذا الشهر بعد', en: 'No spending yet this cycle' })}
          </Text>
        ) : (
          m.cats.map((c, i) => {
            const meta = CATEGORY_BY_KEY[c.category] ?? CATEGORY_BY_KEY.other;
            const col = categoryColor(c.category);
            const up = c.delta !== null && c.delta > 0.05;
            return (
              <PressableScale key={c.category} onPress={() => router.push('/transactions')} style={styles.catRow} accessibilityLabel={`${tr({ ar: meta.ar, en: meta.en })} ${formatAmount(c.amount)}`}>
                <Row gap={space.sm}>
                  <View style={[styles.catIcon, { backgroundColor: col + '1A' }]}>
                    <Icon name={meta.icon} size={16} color={col} />
                  </View>
                  <Text variant="calloutStrong" style={{ flex: 1 }} numberOfLines={1}>
                    {tr({ ar: meta.ar, en: meta.en })}
                  </Text>
                  {c.delta !== null ? (
                    <Text variant="caption" style={{ color: up ? colors.alert : colors.accent, fontFamily: font.semibold, writingDirection: 'ltr' }}>
                      {`${c.delta > 0 ? '+' : ''}${Math.round(c.delta * 100)}%`}
                    </Text>
                  ) : (
                    <Text variant="caption" tone="secondary">
                      {tr({ ar: 'جديد', en: 'New' })}
                    </Text>
                  )}
                  <Text variant="calloutStrong" style={{ minWidth: 64, textAlign: 'left', writingDirection: 'ltr' }}>
                    {formatAmount(c.amount, { decimals: 0 })}
                  </Text>
                </Row>
                <View style={styles.track}>
                  <Animated.View entering={FadeIn.delay(120 + i * 40).duration(duration.slow)} style={{ width: `${(Math.max(0, c.amount) / max) * 100}%`, height: 8, borderRadius: 4, backgroundColor: i === 0 || up ? colors.accentBright : colors.accentMuted }} />
                  {c.before > 0 ? <View style={[styles.prevTick, { left: undefined, start: `${(c.before / max) * 100}%` }]} /> : null}
                </View>
              </PressableScale>
            );
          })
        )}
        <Row gap={space.md} style={{ marginTop: space.xs }}>
          <Row gap={6}>
            <View style={{ width: 14, height: 8, borderRadius: 4, backgroundColor: colors.textTertiary }} />
            <Text variant="caption" tone="secondary">
              {tr({ ar: 'هذا الشهر', en: 'This cycle' })}
            </Text>
          </Row>
          <Row gap={6}>
            <View style={{ width: 2, height: 12, backgroundColor: colors.text }} />
            <Text variant="caption" tone="secondary">
              {tr({ ar: 'الشهر السابق', en: 'Last cycle' })}
            </Text>
          </Row>
        </Row>
      </Animated.View>

      {/* "Other" health */}
      <Animated.View entering={enter(2)}>
        <Row style={styles.otherRow}>
          <Icon name={m.otherShare < 0.15 ? 'check' : 'question'} size={18} color={m.otherShare < 0.15 ? colors.accent : colors.alert} />
          <Text variant="footnote" tone="tertiary" style={{ flex: 1 }}>
            {m.otherShare < 0.15
              ? tr({ ar: `${Math.round((1 - m.otherShare) * 100)}% من مصاريفك مصنّفة بشكل صحيح`, en: `${Math.round((1 - m.otherShare) * 100)}% of your spending is categorized` })
              : tr({ ar: `"أخرى" فيها ${Math.round(m.otherShare * 100)}%. أجب عن الأسئلة بالأسفل ليصبح التحليل أدق`, en: `"Other" holds ${Math.round(m.otherShare * 100)}%. Answer below to sharpen this` })}
          </Text>
        </Row>
      </Animated.View>

      {m.question ? (
        <Animated.View entering={enter(3)}>
          <ReviewCardView card={m.question} />
        </Animated.View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  range: { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6, marginBottom: 6 },
  total: { fontFamily: font.extraLight, fontSize: 44, lineHeight: 52, color: colors.text, letterSpacing: -1 },
  deltaPill: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  panel: { gap: space.lg, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border },
  catRow: { gap: space.sm },
  catIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.track },
  prevTick: { position: 'absolute', top: -3, width: 2, height: 14, backgroundColor: colors.text, borderRadius: 1 },
  otherRow: { gap: space.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: space.md },
});
