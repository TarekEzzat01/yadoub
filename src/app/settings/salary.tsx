import { ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space } from '../../design/tokens';
import { tr } from '../../i18n';
import { ScreenHeader } from '../../components/ScreenHeader';
import { SalaryForm } from '../../components/SalaryForm';

export default function SalaryScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }} keyboardShouldPersistTaps="handled">
      <ScreenHeader title={tr({ ar: 'الراتب والشهر', en: 'Salary & month' })} />
      <SalaryForm onDone={() => router.back()} cta={tr({ ar: 'احفظ', en: 'Save' })} />
    </ScrollView>
  );
}

