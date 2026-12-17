import { ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Stack, Button } from '../../design/ui';
import { BankPicker } from '../../components/BankPicker';
import { colors, space } from '../../design/tokens';
import { tr } from '../../i18n';
import { ScreenHeader } from '../../components/ScreenHeader';

export default function BanksScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }}>
      <ScreenHeader title={tr({ ar: 'بنوكك', en: 'Your banks' })} subtitle={tr({ ar: 'نقرأ فقط رسائل وإشعارات البنوك التي تختارها.', en: 'We only read messages and notifications from the banks you pick.' })} />
      <BankPicker />
      <Stack gap={space.sm}>
        <Text variant="caption" tone="secondary">
          {tr({ ar: 'بنكك غير موجود؟ أخبرنا وسنضيفه.', en: "Bank missing? Tell us and we'll add it." })}
        </Text>
      </Stack>
      <Button label={tr({ ar: 'تم', en: 'Done' })} onPress={() => router.back()} />
    </ScrollView>
  );
}

