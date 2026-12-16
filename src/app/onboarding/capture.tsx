import { useEffect, useState } from 'react';
import { View, StyleSheet, Platform, Linking } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Text, Row, Stack, Button } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, font } from '../../design/tokens';
import { duration, spring } from '../../design/motion';
import { haptic } from '../../design/haptics';
import { tr } from '../../i18n';
import { parseMessage } from '../../core/parser';
import { Capture } from '../../services/capture';
import { OnboardingShell } from '../../components/OnboardingShell';
import { PressableScale } from '../../components/PressableScale';
import { formatAmount } from '../../core/money';
import { track } from '../../services/analytics';
import { useData } from '../../data/store';
import * as R from '../../data/repo';

const SHORTCUT_URL = process.env.EXPO_PUBLIC_SHORTCUT_URL ?? 'shortcuts://';


export default function CaptureSetup() {
  const { mutate } = useData();
  const isAndroid = Platform.OS === 'android';
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [step, setStep] = useState(isAndroid ? 0 : 1);

  useEffect(() => {
    Capture.isEnabled().then(setEnabled);
  }, []);

  const iosSteps = [
    { ar: 'ضيف الشورت كات الجاهز', en: 'Add the ready-made Shortcut' },
    { ar: 'اعمل أوتوميشن: "لما توصل رسالة فيها ريال"', en: 'Create an automation: "When a message contains SAR"' },
    { ar: 'خليه "يشتغل على طول" من غير ما يسأل', en: 'Set it to "Run Immediately"' },
  ];

  return (
    <OnboardingShell
      step={2}
      of={5}
      eyebrow={tr({ ar: 'آخر خطوة مهمة', en: 'One important step' })}
      title={tr({ ar: 'خلّي موبايلك يسجّل مصاريفك لوحده', en: 'Let your phone log spending for you' })}
      body={
        isAndroid
          ? tr({ ar: 'محتاجين نقرا إشعارات بنوكك وتابي وتمارا بس، عشان نسجل العملية أول ما تحصل.', en: 'We need to read notifications from your banks, Tabby and Tamara only, to log each payment as it happens.' })
          : tr({ ar: 'شورت كات أبل بيبعت رسالة البنك للتطبيق والتطبيق مش مفتوح. أقل من دقيقة.', en: 'An Apple Shortcut hands each bank SMS to the app in the background. Under a minute.' })
      }
      cta={tr({ ar: 'التالي', en: 'Next' })}
      onCta={() => router.push('/onboarding/salary')}
    >
      {isAndroid ? (
        <View style={styles.disclosure}>
          <Text variant="calloutStrong">{tr({ ar: 'إيه اللي هنقراه بالظبط؟', en: 'What exactly we read' })}</Text>
          {[
            { ar: 'إشعارات تطبيقات البنوك اللي اخترتها وتابي وتمارا بس', en: 'Only notifications from the banks you chose, Tabby and Tamara' },
            { ar: 'بنطلّع منها المبلغ والتاجر والكارت، على موبايلك', en: 'We extract amount, merchant and card, on your phone' },
            { ar: 'مش بنقرا الرسايل القصيرة SMS ولا إشعارات أي تطبيق تاني، وبنتجاهل أي إشعار فيه رمز تحقق', en: 'We do not read SMS or any other app, and we ignore anything with a verification code' },
            { ar: 'نص الإشعار مابيطلعش من موبايلك', en: 'Notification text never leaves your phone' },
          ].map((l) => (
            <Row key={l.en} gap={space.sm} align="flex-start">
              <Icon name="check" size={16} color={colors.accent} />
              <Text variant="footnote" tone="tertiary" style={{ flex: 1 }}>
                {tr(l)}
              </Text>
            </Row>
          ))}
          <Button
            label={enabled ? tr({ ar: 'الصلاحية شغالة', en: 'Access is on' }) : tr({ ar: 'أوافق، افتح الإعدادات', en: 'I agree, open settings' })}
            kind={enabled ? 'secondary' : 'primary'}
            onPress={async () => {
              // Prominent disclosure: explicit agreement recorded before the system settings open (Play policy).
              if (!enabled) mutate((db) => R.setConsent(db, 'notification_access', true, new Date()));
              await Capture.openSettings();
              setEnabled(await Capture.isEnabled());
            }}
          />
        </View>
      ) : (
        <View style={styles.steps}>
          {iosSteps.map((s, i) => {
            const done = i + 1 < step;
            const cur = i + 1 === step;
            return (
              <PressableScale key={s.en} onPress={() => setStep(i + 2)} style={styles.stepRow} accessibilityState={{ checked: done }}>
                <View style={[styles.num, done && styles.numDone, cur && styles.numCur]}>
                  {done ? <Icon name="check" size={14} color={colors.onAccent} strokeWidth={2.6} /> : <Text variant="footnote" style={{ fontFamily: font.bold, color: cur ? colors.accent : colors.textSecondary }}>{i + 1}</Text>}
                </View>
                <Text variant="callout" style={{ flex: 1, fontFamily: cur ? font.semibold : font.regular, color: done ? colors.textSecondary : colors.text }}>
                  {tr(s)}
                </Text>
              </PressableScale>
            );
          })}
          <View style={styles.video} accessibilityLabel={tr({ ar: 'فيديو 20 ثانية بيوريك الخطوات', en: '20-second video of the steps' })}>
            <Icon name="play" size={28} color={colors.textSecondary} />
            <Text variant="footnote" tone="secondary">
              {tr({ ar: 'فيديو 20 ثانية بيوريك الخطوات', en: '20-second walkthrough' })}
            </Text>
          </View>
          <Button label={tr({ ar: 'افتح الشورت كات', en: 'Open the Shortcut' })} onPress={() => Linking.openURL(SHORTCUT_URL).catch(() => {})} />
        </View>
      )}

    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  disclosure: { gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted },
  steps: { gap: space.sm, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  num: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  numCur: { borderColor: colors.accent },
  numDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  video: { height: 120, borderRadius: radius.md, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  test: { padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong },
  okIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
