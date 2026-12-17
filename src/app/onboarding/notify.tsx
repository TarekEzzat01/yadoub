import { Platform, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { Text, Row, Stack } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius } from '../../design/tokens';
import { tr } from '../../i18n';
import { OnboardingShell } from '../../components/OnboardingShell';

/** UX 1.3: explain first, then the system dialog. «ليس الآن» is always fine. */
export default function NotifyStep() {
  const next = () => router.push('/onboarding/try');
  const ask = async () => {
    if (Platform.OS !== 'web') await Notifications.requestPermissionsAsync().catch(() => null);
    next();
  };
  const points = [
    { icon: 'calendar', ar: 'قبل كل قسط بيوم، الساعة 7 مساءً', en: 'The evening before each installment, at 7 pm' },
    { icon: 'bolt', ar: 'إذا توقف التسجيل 3 أيام', en: 'If logging stops for 3 days' },
    { icon: 'sparkle', ar: 'قبل نهاية التجربة بيومين', en: 'Two days before your trial ends' },
  ];
  return (
    <OnboardingShell
      step={4}
      of={5}
      title={tr({ ar: 'نذكّرك في الوقت المناسب', en: 'Reminders at the right time' })}
      body={tr({ ar: 'تنبيهات قليلة ومفيدة. كلها على جوالك ولا تحتوي على أي إعلانات.', en: 'Few, useful reminders. All on your phone, never ads.' })}
      cta={tr({ ar: 'فعّل التنبيهات', en: 'Turn on reminders' })}
      onCta={ask}
      secondary={tr({ ar: 'ليس الآن', en: 'Not now' })}
      onSecondary={next}
    >
      <View style={styles.box}>
        <Stack gap={space.md}>
          {points.map((p) => (
            <Row key={p.icon} gap={space.md}>
              <Icon name={p.icon} size={18} color={colors.accent} />
              <Text variant="callout" style={{ flex: 1 }}>{tr(p)}</Text>
            </Row>
          ))}
        </Stack>
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  box: { padding: space.lg, borderRadius: radius.xl, backgroundColor: colors.surfaceMuted },
});
