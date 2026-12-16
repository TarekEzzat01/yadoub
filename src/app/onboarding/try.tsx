import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Text, Stack, Button } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius } from '../../design/tokens';
import { duration, spring } from '../../design/motion';
import { haptic } from '../../design/haptics';
import { tr } from '../../i18n';
import { parseMessage } from '../../core/parser';
import { formatAmount } from '../../core/money';
import { Capture } from '../../services/capture';
import { OnboardingShell } from '../../components/OnboardingShell';
import { track } from '../../services/analytics';
import { useData } from '../../data/store';
import * as R from '../../data/repo';

/** ⚠️ FICTIONAL sample used by the "try it" button. Never written to the user's data. */
const SAMPLE = 'شراء عبر نقاط البيع\nبطاقة: 0000;مدى\nمبلغ: SAR 1.00\nلدى: YADOUB TEST';

/** Last setup step (UX 1.3): prove capture works, then the real, empty home. */
export default function TryIt() {
  const { mutate } = useData();
  const [test, setTest] = useState<'idle' | 'running' | 'ok' | 'fail'>('idle');
  const [result, setResult] = useState('');

  const runTest = async () => {
    setTest('running');
    try {
      await Capture.enqueueTest(SAMPLE);
      const queued = await Capture.drain();
      let ok = false;
      for (const q of queued) {
        const r = parseMessage({ body: q.body, sender: q.sender, receivedAt: new Date(q.receivedAt) });
        if (r.status === 'parsed') {
          setResult(`${r.tx.merchantRaw ?? ''} · ${formatAmount(r.tx.amount)} ${tr({ ar: 'ر.س', en: 'SAR' })}`);
          ok = true;
        }
      }
      setTest(ok ? 'ok' : 'fail');
      track('test_capture_result', ok ? { ok: true } : { ok: false, reason: 'not_parsed' });
      if (ok) haptic.success();
    } catch {
      setTest('fail');
      track('test_capture_result', { ok: false, reason: 'timeout' });
    }
  };

  const finish = () => {
    mutate((db) => {
      R.setSetting(db, R.SettingKeys.onboarded, '1');
      R.setSetting(db, R.SettingKeys.setupStage, 'done');
    });
    track('onboarding_step', { step: 'done' });
    router.replace('/');
  };

  return (
    <OnboardingShell
      step={5}
      of={5}
      title={tr({ ar: 'جرّب قبل ما تبدأ', en: 'Try it before you start' })}
      body={tr({ ar: 'هنبعت رسالة بنك تجريبية بـ 1 ريال ونتأكد إنها اتسجلت. مش هتتحسب في مصاريفك.', en: "We'll send a SAR 1 test bank message and check it was logged. It won't count." })}
      cta={test === 'ok' ? tr({ ar: 'ابدأ', en: 'Start' }) : tr({ ar: 'ابدأ من غير تجربة', en: 'Start without testing' })}
      onCta={finish}
    >
      <View style={[styles.test, test === 'ok' && styles.ok, test === 'fail' && styles.fail]}>
        {test === 'ok' ? (
          <Animated.View entering={FadeIn.duration(duration.base)} style={{ alignItems: 'center', gap: space.sm }}>
            <Animated.View entering={ZoomIn.springify().damping(spring.card.damping)} style={styles.okIcon}>
              <Icon name="check" size={26} color={colors.onAccent} strokeWidth={2.6} />
            </Animated.View>
            <Text variant="headline">{tr({ ar: 'شغّال! الرسالة اتسجلت لوحدها', en: 'It works! The message was logged' })}</Text>
            <Text variant="footnote" tone="secondary">{result}</Text>
          </Animated.View>
        ) : (
          <Stack gap={space.sm}>
            {test === 'fail' ? (
              <Text variant="callout" tone="alertInk">
                {tr({ ar: 'الرسالة ماوصلتش. غالبًا خطوة التوصيل ناقصة: الأوتوميشن مش متفعّل أو "يشتغل على طول" مقفول.', en: "The message didn't arrive. The connect step is likely incomplete: the automation is off or not set to Run Immediately." })}
              </Text>
            ) : null}
            <Button label={test === 'running' ? tr({ ar: 'بنجرّب…', en: 'Testing…' }) : tr({ ar: 'جرّب: ابعتلي رسالة تجريبية', en: 'Try: send me a test message' })} onPress={runTest} disabled={test === 'running'} />
            {test === 'fail' ? <Button label={tr({ ar: 'ارجع لخطوة التوصيل', en: 'Back to the connect step' })} kind="secondary" onPress={() => router.navigate('/onboarding/capture')} /> : null}
          </Stack>
        )}
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  test: { padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong },
  ok: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  fail: { borderColor: colors.alert, backgroundColor: colors.alertSoft },
  okIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
