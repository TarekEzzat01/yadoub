import { router } from 'expo-router';
import { tr } from '../../i18n';
import { useData } from '../../data/store';
import * as R from '../../data/repo';
import { OnboardingShell } from '../../components/OnboardingShell';
import { SalaryForm } from '../../components/SalaryForm';
import { track } from '../../services/analytics';

/** Optional: payday + amount. Finishing marks onboarding done. */
export default function SalaryStep() {
  const { mutate } = useData();
  const finish = () => {
    mutate((db) => R.setSetting(db, R.SettingKeys.onboarded, '1'));
    track('onboarding_step', { step: 'done' });
    router.replace('/');
  };
  return (
    <OnboardingShell
      title={tr({ ar: 'الراتب بينزل إمتى؟', en: 'When is payday?' })}
      body={tr({ ar: 'اختياري. بيخلينا نحسبلك "باقي لك كام" و"تقدر تصرف كام النهارده".', en: 'Optional. Lets us show what is left and what you can spend today.' })}
      cta={tr({ ar: 'تخطّي دلوقتي', en: 'Skip for now' })}
      onCta={finish}
    >
      <SalaryForm onDone={finish} cta={tr({ ar: 'احفظ وابدأ', en: 'Save and start' })} />
    </OnboardingShell>
  );
}
