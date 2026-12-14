import { ScrollView, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import { Text, Row, Stack, Money } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, radius, font, minTouch } from '../design/tokens';
import { duration } from '../design/motion';
import { haptic } from '../design/haptics';
import { tr, getLang } from '../i18n';
import { formatAmount } from '../core/money';
import { MERCHANTS } from '../core/categorize';
import { useData, useQuery } from '../data/store';
import * as R from '../data/repo';
import { PressableScale } from '../components/PressableScale';
import { showToast } from '../components/CaptureToast';
import type { Subscription } from '../data/schema';

const M = new Map(MERCHANTS.map((m) => [m.key, m]));
const name = (k: string) => {
  const m = M.get(k);
  return m ? tr({ ar: m.ar, en: m.en }) : k;
};
const fmt = (ymd: string) => new Date(ymd + 'T12:00:00').toLocaleDateString(getLang() === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US', { day: 'numeric', month: 'long' });

export default function Subscriptions() {
  const insets = useSafeAreaInsets();
  const { mutate } = useData();
  const subs = useQuery((db) => R.listSubscriptions(db));
  const suggested = subs.filter((s) => s.status === 'suggested');
  const tracked = subs.filter((s) => s.status === 'tracked').sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const monthly = tracked.reduce((s, x) => s + (x.cadence === 'yearly' ? Math.round(x.amountH / 12) : x.amountH), 0);

  const track = (s: Subscription) => {
    mutate((db) => R.setSubscriptionStatus(db, s.id, 'tracked'));
    haptic.success();
    showToast({ title: tr({ ar: `بنتابع ${name(s.merchantKey)}`, en: `Tracking ${name(s.merchantKey)}` }), subtitle: tr({ ar: 'هيظهر في التقويم ويتحسب في "باقي لك كام"', en: 'Shows in the calendar and in what is left' }) });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }}>
      <PressableScale onPress={() => router.back()} style={styles.round} accessibilityLabel={tr({ ar: 'رجوع', en: 'Back' })}>
        <Icon name="back" size={20} />
      </PressableScale>
      <Stack gap={2}>
        <Text variant="title1" accessibilityRole="header">
          {tr({ ar: 'الاشتراكات', en: 'Subscriptions' })}
        </Text>
        <Row gap={space.xs} align="flex-end">
          <Money halalas={monthly} variant="title2" />
          <Text variant="footnote" tone="secondary" style={{ marginBottom: 4 }}>
            {tr({ ar: 'في الشهر', en: 'a month' })}
          </Text>
        </Row>
      </Stack>

      {suggested.length > 0 ? (
        <Stack gap={space.sm}>
          <Row gap={space.xs}>
            <Icon name="sparkle" size={16} color={colors.accent} />
            <Text variant="headline">{tr({ ar: 'لقيناهم ليك', en: 'Spotted for you' })}</Text>
          </Row>
          {suggested.map((s) => (
            <Animated.View key={s.id} entering={FadeInDown.duration(duration.base)} exiting={FadeOutUp.duration(180)} layout={LinearTransition} style={styles.suggest}>
              <View style={styles.icon}>
                <Text variant="calloutStrong" style={{ color: colors.cat.subscriptions }}>
                  {name(s.merchantKey).slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <Stack gap={0} style={{ flex: 1 }}>
                <Text variant="calloutStrong">{name(s.merchantKey)}</Text>
                <Text variant="caption" tone="secondary">
                  {tr({ ar: `${formatAmount(s.amountH)} كل شهر تقريبًا`, en: `About ${formatAmount(s.amountH)} monthly` })}
                </Text>
              </Stack>
              <PressableScale onPress={() => track(s)} style={styles.trackBtn} accessibilityLabel={tr({ ar: `تابع ${name(s.merchantKey)}`, en: `Track ${name(s.merchantKey)}` })}>
                <Icon name="plus" size={16} color={colors.onAccent} strokeWidth={2.4} />
                <Text variant="footnote" tone="onAccent" style={{ fontFamily: font.semibold }}>
                  {tr({ ar: 'تابع', en: 'Track' })}
                </Text>
              </PressableScale>
              <PressableScale onPress={() => mutate((db) => R.setSubscriptionStatus(db, s.id, 'dismissed'))} hitSlop={8} accessibilityLabel={tr({ ar: 'مش اشتراك', en: 'Not a subscription' })} style={styles.x}>
                <Icon name="close" size={16} color={colors.textSecondary} />
              </PressableScale>
            </Animated.View>
          ))}
        </Stack>
      ) : null}

      <Stack gap={0}>
        <Text variant="headline" style={{ marginBottom: space.sm }}>
          {tr({ ar: 'بتتابعهم', en: 'Tracked' })}
        </Text>
        {tracked.length === 0 ? (
          <Text variant="callout" tone="secondary">
            {tr({ ar: 'أول ما نشوف اشتراك متكرر (شاهد، نتفليكس، stc tv…) هيظهرلك فوق وتضيفه بضغطة.', en: 'When we spot a recurring charge (Shahid, Netflix, stc tv…) it shows up above.' })}
          </Text>
        ) : (
          tracked.map((s, i) => (
            <Animated.View key={s.id} layout={LinearTransition} entering={FadeInDown.duration(duration.base)} style={[styles.row, i < tracked.length - 1 && styles.border]}>
              <View style={styles.icon}>
                <Text variant="calloutStrong" style={{ color: colors.cat.subscriptions }}>
                  {name(s.merchantKey).slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <Stack gap={0} style={{ flex: 1 }}>
                <Text variant="calloutStrong">{name(s.merchantKey)}</Text>
                <Text variant="caption" tone="secondary">
                  {tr({ ar: `الجاي ${fmt(s.nextDate)}`, en: `Next ${fmt(s.nextDate)}` })}
                </Text>
              </Stack>
              <Money halalas={s.amountH} variant="calloutStrong" unit="none" />
            </Animated.View>
          ))
        )}
      </Stack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  round: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  suggest: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.cat.subscriptions },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.cat.subscriptions + '1A', alignItems: 'center', justifyContent: 'center' },
  trackBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.accentDeep },
  x: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
