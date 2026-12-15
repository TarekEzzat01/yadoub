import { useEffect, useState } from 'react';
import { Platform, ScrollView, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Stack, Button, Row } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius } from '../../design/tokens';
import { tr } from '../../i18n';
import { ScreenHeader } from '../../components/ScreenHeader';
import { formatDay, formatTime } from '../../components/TxRow';
import { Capture } from '../../services/capture';
import { BANKS, bankFromSender, bankFromPackage } from '../../core/parser/banks';
import { useData, useQuery } from '../../data/store';
import * as R from '../../data/repo';
import { captureLooksStalled } from '../../core/notifications';
import { showToast } from '../../components/CaptureToast';
import { track } from '../../services/analytics';

/** X3 / journey 11: is logging working? Last message, from which bank, likely cause, fix. */
export default function CaptureStatus() {
  const insets = useSafeAreaInsets();
  const { mutate } = useData();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const m = useQuery((db) => {
    const last = R.lastCapture(db);
    const travel = R.getSetting(db, R.SettingKeys.travelUntil);
    const now = new Date();
    return {
      last,
      travelUntil: travel && new Date(travel) > now ? new Date(travel) : null,
      stalled: captureLooksStalled({ now, lastCaptureAt: last ? new Date(last.receivedAt) : null, capturesLast14Days: R.countCapturesSince(db, new Date(now.getTime() - 14 * 86400_000).toISOString()), travelUntil: travel ? new Date(travel) : null }),
    };
  });
  useEffect(() => {
    Capture.isEnabled().then(setEnabled).catch(() => setEnabled(null));
  }, []);
  useEffect(() => {
    if (m.stalled || enabled === false) track('capture_stalled_detected', { platform: Platform.OS === 'ios' ? 'ios' : 'android', cause: enabled === false ? 'permission' : 'no_messages' });
  }, [m.stalled, enabled]);

  const bank = m.last ? (bankFromPackage(m.last.pkg) ?? bankFromSender(m.last.sender ?? undefined)) : null;
  const bankName = bank ? tr({ ar: BANKS[bank].nameAr, en: BANKS[bank].nameEn }) : null;
  const ok = enabled !== false && !m.stalled;

  const causes =
    Platform.OS === 'android'
      ? enabled === false
        ? [tr({ ar: 'صلاحية قراءة الإشعارات اتشالت. رجّعها من الإعدادات.', en: 'Notification access was turned off. Turn it back on in Settings.' })]
        : [tr({ ar: 'توفير البطارية ممكن يوقف التطبيق في الخلفية. استثني يادوب منه.', en: 'Battery saver may stop the app in the background. Exclude Yadoub.' })]
      : [
          tr({ ar: 'الأوتوميشن اتقفل أو اتمسح من تطبيق Shortcuts.', en: 'The automation was turned off or deleted in Shortcuts.' }),
          tr({ ar: '"اسأل قبل التشغيل" رجع يشتغل. خليه مقفول.', en: '"Ask Before Running" is back on. Turn it off.' }),
        ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }}>
      <ScreenHeader title={tr({ ar: 'حالة التسجيل', en: 'Logging status' })} />

      <Stack gap={space.xs} style={[styles.card, !ok && styles.warn]}>
        <Row gap={space.sm}>
          <Icon name={ok ? 'check' : 'bolt'} size={18} color={ok ? colors.accent : colors.alertInk} />
          <Text variant="headline">{!ok ? tr({ ar: 'ممكن يكون التسجيل وقف', en: 'Logging may have stopped' }) : m.last ? tr({ ar: 'التسجيل شغال', en: 'Logging is on' }) : tr({ ar: 'مستنيين أول رسالة من بنكك', en: 'Waiting for the first message from your bank' })}</Text>
        </Row>
        <Text variant="callout" tone="tertiary">
          {m.last
            ? tr({
                ar: `آخر رسالة وصلت ${formatDay(m.last.receivedAt)} الساعة ${formatTime(m.last.receivedAt)}${bankName ? ` من ${bankName}` : ''}.`,
                en: `Last message ${formatDay(m.last.receivedAt)} at ${formatTime(m.last.receivedAt)}${bankName ? ` from ${bankName}` : ''}.`,
              })
            : tr({ ar: 'لو عملت عملية ومش ظاهرة، دوس "جرّب تاني".', en: 'If you made a payment and it is not here, tap "Test again".' })}
        </Text>
        {m.travelUntil ? (
          <Text variant="footnote" tone="secondary">
            {tr({ ar: `التنبيه موقوف لحد ${formatDay(m.travelUntil.toISOString())} (مسافر).`, en: `Alerts paused until ${formatDay(m.travelUntil.toISOString())} (travelling).` })}
          </Text>
        ) : null}
      </Stack>

      {!ok ? (
        <Stack gap={space.sm}>
          <Text variant="headline">{tr({ ar: 'السبب المحتمل', en: 'Likely cause' })}</Text>
          {causes.map((c) => (
            <Text key={c} variant="callout" tone="tertiary">
              • {c}
            </Text>
          ))}
        </Stack>
      ) : null}

      <Stack gap={space.sm}>
        <Button label={tr({ ar: 'جرّب تاني', en: 'Test again' })} onPress={() => router.push('/onboarding/capture')} />
        {Platform.OS === 'android' && enabled === false ? <Button label={tr({ ar: 'افتح الإعدادات', en: 'Open Settings' })} kind="secondary" onPress={() => Capture.openSettings()} /> : null}
        <Button
          label={tr({ ar: 'أنا مسافر (وقّف التنبيه 7 أيام)', en: "I'm travelling (pause 7 days)" })}
          kind="ghost"
          onPress={() => {
            mutate((db) => R.setSetting(db, R.SettingKeys.travelUntil, new Date(Date.now() + 7 * 86400_000).toISOString()));
            showToast({ title: tr({ ar: 'تمام، مش هننبهك 7 أيام', en: "OK, no alerts for 7 days" }) });
          }}
        />
      </Stack>
      <View />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, borderRadius: radius.xl, backgroundColor: colors.surfaceMuted },
  warn: { backgroundColor: colors.alertSoft, borderWidth: 1, borderColor: colors.alertBorder },
});
