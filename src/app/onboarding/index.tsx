import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Text, Row, Stack } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, hero, font } from '../../design/tokens';
import { duration } from '../../design/motion';
import { tr } from '../../i18n';
import { OnboardingShell } from '../../components/OnboardingShell';
import { useEntitlement } from '../../services/purchases/EntitlementProvider';
import { isActive } from '../../core/entitlement';
import { useData } from '../../data/store';
import { setupStage, startExampleHome } from '../../data/setupFlow';

/** Step 1: the promise. A tiny runway shows the idea before any words. */
export default function Welcome() {
  const { state } = useEntitlement();
  const { db, refresh } = useData();
  const bars = [6, 10, 4, 14, 8, 22, 5, 9, 12, 3, 0, 0, 0, 0, 0, 0, 0];
  return (
    <OnboardingShell
      step={1}
      title={tr({ ar: 'اعرف باقي لك كام لحد الراتب', en: 'Know what is left until payday' })}
      body={tr({ ar: 'مصاريفك بتتسجل لوحدها من رسايل البنك، وكل أقساطك في مكان واحد.', en: 'Spending logs itself from bank messages, and every installment lives in one place.' })}
      cta={tr({ ar: 'يلا نبدأ', en: "Let's start" })}
      onCta={async () => {
        if (!isActive(state)) return router.push('/onboarding/subscribe');
        if (setupStage(db) === 'setup') return router.push('/onboarding/banks'); // resume an unfinished setup
        await startExampleHome(db);
        refresh();
        router.replace('/');
      }}
    >
      <Animated.View entering={FadeIn.duration(duration.slow)} style={styles.hero}>
        <Text variant="footnote" style={{ color: hero.textMuted }}>
          {tr({ ar: 'باقي لك لحد الراتب', en: 'Left until payday' })}
        </Text>
        <Row gap={space.sm} align="flex-end">
          <Text style={styles.big}>3,240</Text>
          <Text variant="headline" style={{ color: hero.textMuted, marginBottom: 8 }}>
            {tr({ ar: 'ر.س', en: 'SAR' })}
          </Text>
        </Row>
        <Row gap={3} align="flex-end" style={{ height: 40 }}>
          {bars.map((h, i) => (
            <View key={i} style={{ flex: 1, height: h ? h * 1.6 : 4, borderRadius: 3, backgroundColor: h > 18 ? hero.barOver : i === 9 ? hero.accent : h ? hero.bar : hero.future }} />
          ))}
        </Row>
        <Row style={styles.pill}>
          <Text variant="callout" style={{ color: hero.text, flex: 1 }}>
            {tr({ ar: 'تقدر تصرف النهارده', en: 'You can spend today' })}
          </Text>
          <Text variant="title3" style={{ color: hero.text }}>
            124
          </Text>
        </Row>
      </Animated.View>
      <Stack gap={space.md}>
        {[
          { icon: 'sparkle', ar: 'من غير ما تكتب حاجة: رسالة البنك بتتقري على موبايلك', en: 'No typing: bank messages are read on your phone' },
          { icon: 'calendar', ar: 'تابي وتمارا والبطاقات في لوحة واحدة، والقسط اللي اتدفع بيتقفل لوحده', en: 'Tabby, Tamara and cards on one board; paid installments close themselves' },
          { icon: 'send', ar: 'التحويل لمصر بالريال والجنيه', en: 'Transfers to Egypt in SAR and EGP' },
        ].map((r) => (
          <Row key={r.icon} gap={space.md} align="flex-start">
            <View style={styles.icon}>
              <Icon name={r.icon} size={18} color={colors.accent} />
            </View>
            <Text variant="callout" style={{ flex: 1, paddingTop: 6 }}>
              {tr(r)}
            </Text>
          </Row>
        ))}
      </Stack>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: hero.bg, borderRadius: radius.xxl, borderCurve: 'continuous', padding: space.xl, gap: space.md },
  big: { fontFamily: font.extraLight, fontSize: 44, lineHeight: 52, letterSpacing: -1, color: hero.text, writingDirection: 'ltr' },
  pill: { backgroundColor: hero.pill, borderRadius: radius.lg, padding: space.md },
  icon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
