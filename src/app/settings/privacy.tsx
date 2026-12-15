import { ScrollView, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Stack } from '../../design/ui';
import { colors, space } from '../../design/tokens';
import { tr } from '../../i18n';
import { ScreenHeader } from '../../components/ScreenHeader';

const SECTIONS: { h: { ar: string; en: string }; p: { ar: string; en: string } }[] = [
  { h: { ar: 'بنجمع إيه', en: 'What we collect' }, p: { ar: 'العمليات اللي بتتسجل (المبلغ، التاجر، التصنيف، التاريخ) بتتحفظ على موبايلك بس. على السيرفر: رقم تعريفي مجهول (من غير إيميل ولا اسم ولا رقم موبايل)، وحالة اشتراكك، وعدّاد استخدام يومي.', en: 'Logged transactions (amount, merchant, category, date) are stored on your phone only. On our server: an anonymous ID (no email, name or phone number), your subscription status, and a daily usage counter.' } },
  { h: { ar: 'رسايل البنك', en: 'Bank messages' }, p: { ar: 'نص الرسالة بيتقري على موبايلك وما بيطلعش منه. لو رسالة مش واضحة، بنشيل منها رقم الكارت والرصيد والـ IBAN والأسماء وأرقام الموبايل، وبعدين بنبعت الباقي لسيرفرنا عشان نفهمها. السيرفر ما بيحفظش النص ولا النتيجة.', en: 'Message text is read on your phone and never leaves it. If a message is unclear, we strip card numbers, balances, IBANs, names and phone numbers, then send the rest to our server to understand it. The server keeps neither the text nor the result.' } },
  { h: { ar: 'التحليلات والأعطال', en: 'Analytics & crashes' }, p: { ar: 'بنعرف إن شاشة اتفتحت أو حصل عطل، من غير مبالغ ولا تجار ولا نص رسايل.', en: 'We learn that a screen opened or a crash happened, never amounts, merchants or message text.' } },
  { h: { ar: 'فين بياناتك', en: 'Where data lives' }, p: { ar: 'السيرفر في لندن (المملكة المتحدة)، ومش بيتخزن عليه أي بيانات مالية مقروءة. النقل خارج المملكة بيتم بضمانات نظام حماية البيانات الشخصية (PDPL).', en: 'Our server is in London (UK) and stores no readable financial data. Transfers outside the Kingdom follow the PDPL safeguards.' } },
  { h: { ar: 'حقوقك', en: 'Your rights' }, p: { ar: 'تقدر تشوف بياناتك أو تصدّرها أو تمسحها كلها من الإعدادات، من الموبايل والسيرفر.', en: 'You can view, export or delete all your data from Settings, on the phone and the server.' } },
];

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }}>
      <ScreenHeader title={tr({ ar: 'الخصوصية', en: 'Privacy' })} subtitle={tr({ ar: 'الملخص. النص الكامل في سياسة الخصوصية.', en: 'The summary. Full text in the privacy policy.' })} />
      {SECTIONS.map((s) => (
        <Stack key={s.h.en} gap={space.xs}>
          <Text variant="headline">{tr(s.h)}</Text>
          <Text variant="callout" tone="tertiary">
            {tr(s.p)}
          </Text>
        </Stack>
      ))}
      <View style={{ height: 1 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({});
