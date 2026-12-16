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
      title={tr({ ar: 'الراتب بينزل إمتى؟', en: 'When is payday?' })}
      body={tr({ ar: 'اختياري. بيخلينا نحسبلك "باقي لك كام" و"تقدر تصرف كام النهارده".', en: 'Optional. Lets us show what is left and what you can spend today.' })}
      cta={tr({ ar: 'تخطّي دلوقتي', en: 'Skip for now' })}
      onCta={finish}
    >
      <SalaryForm onDone={finish} cta={tr({ ar: 'احفظ وابدأ', en: 'Save and start' })} />
    </OnboardingShell>
  );
}
