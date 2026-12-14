import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Text, Row, Stack } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius } from '../../design/tokens';
import { tr } from '../../i18n';
import { OnboardingShell } from '../../components/OnboardingShell';
import { useData } from '../../data/store';
import * as R from '../../data/repo';

/** Step 2: privacy, stated plainly and specifically. */
export default function Privacy() {
  const { mutate } = useData();
  const facts = [
    { icon: 'lock', t: { ar: 'رسايلك ما بتطلعش من موبايلك', en: 'Your messages never leave your phone' }, d: { ar: 'بنقرا نص الرسالة على الموبايل نفسه وبنحفظ العملية بس.', en: 'We read the text on the phone itself and keep only the transaction.' } },
    { icon: 'shield', t: { ar: 'مش محتاجين باسورد البنك', en: 'No bank password needed' }, d: { ar: 'مفيش ربط بحسابك البنكي خالص.', en: 'We never connect to your bank account.' } },
    { icon: 'question', t: { ar: 'الرسالة الغامضة بس بتتنضف قبل أي حاجة', en: 'Unclear messages are cleaned first' }, d: { ar: 'بنشيل رقم الكارت والرصيد والأسماء والموبايل قبل ما نسأل الذكاء الاصطناعي.', en: 'Card numbers, balances, names and phone numbers are removed before AI sees anything.' } },
    { icon: 'close', t: { ar: 'تمسح كل حاجة بضغطة', en: 'Delete everything in one tap' }, d: { ar: 'من الإعدادات، من الموبايل والسيرفر.', en: 'From Settings, on the phone and our server.' } },
  ];
  return (
    <OnboardingShell
      step={2}
      title={tr({ ar: 'فلوسك تخصك لوحدك', en: 'Your money is your business' })}
      cta={tr({ ar: 'تمام، كمّل', en: 'Got it' })}
      onCta={() => {
        mutate((db) => R.setConsent(db, 'privacy', true, new Date())); // version + date (D-023)
        router.push('/onboarding/banks');
      }}
    >
      <View style={styles.list}>
        {facts.map((f, i) => (
          <Row key={f.icon} gap={space.md} align="flex-start" style={[styles.row, i < facts.length - 1 && styles.hair]}>
            <View style={styles.icon}>
              <Icon name={f.icon} size={18} color={colors.accent} />
            </View>
            <Stack gap={2} style={{ flex: 1 }}>
              <Text variant="bodyStrong">{tr(f.t)}</Text>
              <Text variant="footnote" tone="secondary">
                {tr(f.d)}
              </Text>
            </Stack>
          </Row>
        ))}
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surfaceMuted, borderRadius: radius.xl, borderCurve: 'continuous', paddingHorizontal: space.lg },
  row: { paddingVertical: space.lg },
  hair: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});
