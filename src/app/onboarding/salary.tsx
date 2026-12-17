import { router } from 'expo-router';
import { tr } from '../../i18n';
import { OnboardingShell } from '../../components/OnboardingShell';
import { SalaryForm } from '../../components/SalaryForm';

/** Payday (+ optional amount). Next: the notifications pre-prompt. */
export default function SalaryStep() {
  const finish = () => router.push('/onboarding/notify');
  return (
    <OnboardingShell
      step={3}
      of={5}
      title={tr({ ar: 'متى ينزل الراتب؟', en: 'When is payday?' })}
      body={tr({ ar: 'اختياري. يساعدنا على حساب "كم باقي لك" و"كم تقدر تصرف اليوم".', en: 'Optional. Lets us show what is left and what you can spend today.' })}
      cta={tr({ ar: 'تخطَّ الآن', en: 'Skip for now' })}
      onCta={finish}
    >
      <SalaryForm onDone={finish} cta={tr({ ar: 'احفظ وابدأ', en: 'Save and start' })} />
    </OnboardingShell>
  );
}
