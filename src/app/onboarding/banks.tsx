import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Text, Row, Stack, Chip } from '../../design/ui';
import { colors, space, radius } from '../../design/tokens';
import { tr } from '../../i18n';
import { useData, useQuery } from '../../data/store';
import * as R from '../../data/repo';
import { OnboardingShell } from '../../components/OnboardingShell';
import { BankPicker } from '../../components/BankPicker';

/** Setup 1/5: banks + a mandatory AI choice (UX 1.3, Apple 5.1.2). */
export default function Banks() {
  const { mutate } = useData();
  const n = useQuery((db) => (JSON.parse(R.getSetting(db, R.SettingKeys.banks) ?? '[]') as string[]).length);
  const ai = useQuery((db) => R.getConsent(db, 'ai'));
  const [choice, setChoice] = useState<boolean | null>(ai ? ai.granted : null);
  const choose = (v: boolean) => {
    setChoice(v);
    mutate((db) => R.setConsent(db, 'ai', v, new Date()));
  };
  const ready = n > 0 && choice !== null;
  return (
    <OnboardingShell
      step={1}
      of={5}
      title={tr({ ar: 'ما بنوكك؟', en: 'Which banks do you use?' })}
      body={tr({ ar: 'نتابع فقط البنوك التي تختارها. تُقرأ رسائلك على جوالك ولا تخرج منه.', en: 'We only listen to the banks you pick. Messages are read on your phone and never leave it.' })}
      cta={!n ? tr({ ar: 'اختر بنكًا واحدًا على الأقل', en: 'Pick at least one' }) : choice === null ? tr({ ar: 'اختر بالأسفل: موافق أم لا', en: 'Choose below: yes or no' }) : tr({ ar: `التالي (${n})`, en: `Next (${n})` })}
      ctaDisabled={!ready}
      onCta={() => {
        mutate((db) => R.setConsent(db, 'privacy', true, new Date()));
        router.push('/onboarding/capture');
      }}
    >
      <BankPicker />
      <View style={styles.box}>
        <Stack gap={space.sm}>
          <Text variant="bodyStrong">{tr({ ar: 'هل نفهم الرسائل الغامضة بالذكاء الاصطناعي؟', en: 'Read unclear messages with AI?' })}</Text>
          <Text variant="footnote" tone="secondary">
            {tr({
              ar: 'إذا كانت الرسالة غير واضحة، نحذف منها رقم البطاقة والرصيد والـ IBAN والأسماء ورقم الجوال، ونرسل الباقي إلى خدمة خارجية (Anthropic) لفهمها، ولا يُحفظ. وإن رفضت، سنسألك أنت. تستطيع تغيير رأيك من الإعدادات.',
              en: 'If a message is unclear we remove card numbers, balances, IBANs, names and phone numbers and send the rest to an outside service (Anthropic). Nothing is stored. If not, we ask you instead. Change it anytime in Settings.',
            })}
          </Text>
          <Row gap={space.sm}>
            <Chip label={tr({ ar: 'موافق', en: 'Yes' })} selected={choice === true} onPress={() => choose(true)} />
            <Chip label={tr({ ar: 'لا، اسألني', en: 'No, ask me' })} selected={choice === false} onPress={() => choose(false)} />
          </Row>
        </Stack>
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  box: { padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted },
});
