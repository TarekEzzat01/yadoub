import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Text, Row } from '../../design/ui';
import { colors, space, radius, font } from '../../design/tokens';
import { tr } from '../../i18n';
import { OnboardingShell } from '../../components/OnboardingShell';

/** In-app guide for iPhone Back Tap → "Add transaction" Shortcut (opens yadoub://add). */
export default function BackTap() {
  const steps = [
    { ar: 'افتح الإعدادات ← تسهيلات الاستخدام ← اللمس', en: 'Open Settings → Accessibility → Touch' },
    { ar: 'انزل لآخر الصفحة واختار "النقر للخلف"', en: 'Scroll down and tap "Back Tap"' },
    { ar: 'اختار "نقر مزدوج"', en: 'Choose "Double Tap"' },
    { ar: 'من الاختصارات اختار "يادوب: ضيف عملية"', en: 'Under Shortcuts pick "Yadoub: Add transaction"' },
  ];
  return (
    <OnboardingShell
      title={tr({ ar: 'ضيف عملية بلمستين على ضهر الموبايل', en: 'Add a transaction with a double tap on the back' })}
      body={tr({ ar: 'للكاش أو أي حاجة مالهاش رسالة بنك. بيفتح شاشة الإضافة على طول.', en: 'For cash or anything without a bank message. Opens the add screen instantly.' })}
      cta={tr({ ar: 'تمام', en: 'Done' })}
      onCta={() => router.back()}
    >
      <View style={styles.list}>
        {steps.map((s, i) => (
          <Row key={s.en} gap={space.md} style={[styles.row, i < steps.length - 1 && styles.hair]}>
            <View style={styles.num}>
              <Text variant="footnote" style={{ fontFamily: font.bold, color: colors.accent }}>
                {i + 1}
              </Text>
            </View>
            <Text variant="callout" style={{ flex: 1 }}>
              {tr(s)}
            </Text>
          </Row>
        ))}
      </View>
      <Text variant="caption" tone="secondary">
        {tr({ ar: 'متاح على آيفون 8 وأحدث. الشورت كات بيتضاف مع إعداد التسجيل الأوتوماتيك.', en: 'iPhone 8 or later. The Shortcut is added with the auto-logging setup.' })}
      </Text>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surfaceMuted, borderRadius: radius.xl, borderCurve: 'continuous', paddingHorizontal: space.lg },
  row: { paddingVertical: space.md },
  hair: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});
