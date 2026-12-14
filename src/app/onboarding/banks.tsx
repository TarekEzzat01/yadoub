import { router } from 'expo-router';
import { tr } from '../../i18n';
import { useQuery } from '../../data/store';
import * as R from '../../data/repo';
import { OnboardingShell } from '../../components/OnboardingShell';
import { BankPicker } from '../../components/BankPicker';

/** Step 3: which banks to listen to (Android allowlist + iOS Shortcut filter). */
export default function Banks() {
  const n = useQuery((db) => (JSON.parse(R.getSetting(db, R.SettingKeys.banks) ?? '[]') as string[]).length);
  return (
    <OnboardingShell
      step={3}
      title={tr({ ar: 'بنوكك إيه؟', en: 'Which banks do you use?' })}
      body={tr({ ar: 'بنسمع بس للبنوك اللي تختارها.', en: 'We only listen to the banks you pick.' })}
      cta={n ? tr({ ar: `كمّل (${n})`, en: `Continue (${n})` }) : tr({ ar: 'اختار بنك واحد على الأقل', en: 'Pick at least one' })}
      ctaDisabled={!n}
      onCta={() => router.push('/onboarding/capture')}
    >
      <BankPicker />
    </OnboardingShell>
  );
}
