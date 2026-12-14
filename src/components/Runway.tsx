import { memo } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Text } from '../design/ui';
import { hero, space } from '../design/tokens';
import { duration } from '../design/motion';
import type { RunwayDay } from '../data/selectors';
import { tr } from '../i18n';
import { formatAmount } from '../core/money';

const H = 56; // max bar height

/**
 * The month as a strip of days (payday → payday). Past days: bar height = spent vs the daily budget
 * (orange when over). Today: highlighted. Future: dots; orange dot where an installment is due.
 */
export const Runway = memo(function Runway({ days, dailyBudgetH }: { days: RunwayDay[]; dailyBudgetH: number }) {
  const cap = Math.max(dailyBudgetH * 2, 1);
  const todayIdx = days.findIndex((d) => d.isToday);
  const today = days[todayIdx];
  const label = tr({
    ar: `الشهر يوم بيوم. النهارده صرفت ${formatAmount(today?.spentH ?? 0)} ريال من ${formatAmount(dailyBudgetH)} في اليوم`,
    en: `Your month day by day. Today you spent SAR ${formatAmount(today?.spentH ?? 0)} of ${formatAmount(dailyBudgetH)} a day`,
  });
  return (
    <View accessible accessibilityLabel={label}>
      <View style={styles.row}>
        {days.map((d, i) => {
          if (d.isPayday) {
            return (
              <View key={d.key} style={[styles.col, styles.paydayCol]}>
                <View style={styles.payday}>
                  <Text variant="micro" style={{ color: hero.bg, fontSize: 9 }}>
                    {tr({ ar: 'راتب', en: 'Pay' })}
                  </Text>
                </View>
              </View>
            );
          }
          if (d.isPast || d.isToday) {
            const h = Math.max(3, Math.min(H, (d.spentH / cap) * H));
            const over = dailyBudgetH > 0 && d.spentH > dailyBudgetH;
            return (
              <View key={d.key} style={styles.col}>
                <Animated.View
                  entering={FadeIn.delay(Math.min(i, 30) * 12).duration(duration.base)}
                  style={[styles.bar, { height: h, backgroundColor: over ? hero.barOver : hero.bar, opacity: d.isToday ? 1 : 0.75 }, d.isToday && styles.todayBar]}
                />
                {d.dueH > 0 ? <View style={styles.dueDot} /> : null}
                {d.isToday ? <View style={styles.todayTick} /> : null}
              </View>
            );
          }
          return (
            <View key={d.key} style={styles.col}>
              <View style={[styles.future, d.dueH > 0 && styles.futureDue]} />
            </View>
          );
        })}
      </View>
      <View style={styles.axis}>
        <Text variant="caption" style={{ color: hero.textMuted }}>
          {days[0]?.date.getDate()}
        </Text>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="caption" style={{ color: hero.accent, fontFamily: 'IBMPlexSansArabic_600SemiBold' }}>
            {tr({ ar: `النهارده · صرفت ${formatAmount(today?.spentH ?? 0)}`, en: `Today · spent ${formatAmount(today?.spentH ?? 0)}` })}
          </Text>
        </View>
        <Text variant="caption" style={{ color: hero.textMuted }}>
          {tr({ ar: 'يوم الراتب', en: 'Payday' })} {days[days.length - 1]?.date.getDate()}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', height: H + 10, gap: 3 },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: H + 10 },
  bar: { width: '100%', maxWidth: 7, borderRadius: 4 },
  todayBar: { maxWidth: 9, borderWidth: 2, borderColor: hero.accent },
  todayTick: { position: 'absolute', bottom: -8, width: 5, height: 5, borderRadius: 3, backgroundColor: hero.accent },
  dueDot: { position: 'absolute', top: 0, width: 5, height: 5, borderRadius: 3, backgroundColor: hero.barOver },
  future: { width: 4, height: 4, borderRadius: 2, backgroundColor: hero.future, marginBottom: 2 },
  futureDue: { width: 7, height: 7, borderRadius: 4, backgroundColor: hero.barOver },
  paydayCol: { flex: 0, width: 26 },
  payday: { width: 26, height: 26, borderRadius: 13, backgroundColor: hero.accent, alignItems: 'center', justifyContent: 'center', marginBottom: -2 },
  axis: { flexDirection: 'row', marginTop: space.sm + 2 },
});
