import { Linking, Platform, ScrollView, View, StyleSheet } from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Stack, Button } from '../../design/ui';
import { colors, space, radius } from '../../design/tokens';
import { tr, dateLocale } from '../../i18n';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useEntitlement } from '../../services/purchases/EntitlementProvider';
import { showToast } from '../../components/CaptureToast';

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '—');

/** Settings → Subscription → "Cancel / manage" opens the store page: 3 taps (AC10.4). */
export default function SubscriptionScreen() {
  const insets = useSafeAreaInsets();
  const { state, manage, restore } = useEntitlement();
  const a = state.status === 'active' ? state : null;

  const line = !a
    ? tr({ ar: 'لا يوجد اشتراك فعّال', en: 'No active subscription' })
    : a.period === 'trial'
      ? a.willRenew
        ? tr({ ar: `تجربة مجانية حتى ${fmt(a.expiresAt)}، وبعدها يبدأ الاشتراك تلقائيًا`, en: `Free trial until ${fmt(a.expiresAt)}, then the subscription starts` })
        : tr({ ar: `تجربة مجانية حتى ${fmt(a.expiresAt)}، ولن تتجدد`, en: `Free trial until ${fmt(a.expiresAt)}; it won't renew` })
      : a.willRenew
        ? tr({ ar: `يتجدد يوم ${fmt(a.expiresAt)}`, en: `Renews on ${fmt(a.expiresAt)}` })
        : tr({ ar: `فعّال حتى ${fmt(a.expiresAt)}، ولن يتجدد`, en: `Active until ${fmt(a.expiresAt)}; won't renew` });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }}>
      <ScreenHeader title={tr({ ar: 'الاشتراك', en: 'Subscription' })} />
      <Stack gap={space.xs} style={styles.card}>
        <Text variant="headline">{a?.productId.includes('year') ? tr({ ar: 'يادوب · سنوي', en: 'Yadoub · Yearly' }) : tr({ ar: 'يادوب · شهري', en: 'Yadoub · Monthly' })}</Text>
        <Text variant="callout" tone="tertiary">
          {line}
        </Text>
        {a?.billingIssue ? (
          <Text variant="callout" tone="alert">
            {tr({ ar: 'هناك مشكلة في الدفع. التطبيق يعمل كالمعتاد، لكن حدّث طريقة الدفع من المتجر.', en: 'There is a payment problem. The app keeps working; update your payment method in the store.' })}
          </Text>
        ) : null}
      </Stack>
      <Stack gap={space.sm}>
        <Button label={Platform.OS === 'ios' ? tr({ ar: 'إدارة الاشتراك في App Store', en: 'Manage in the App Store' }) : tr({ ar: 'إدارة الاشتراك في Google Play', en: 'Manage in Google Play' })} kind="secondary" onPress={() => manage()} />
        <Text variant="caption" tone="secondary" style={{ textAlign: 'center' }}>
          {tr({ ar: 'تغيير الباقة والإلغاء من صفحة المتجر. تبقى بياناتك محفوظة بعد الإلغاء.', en: 'Change plan or cancel on the store page. Your data stays after you cancel.' })}
        </Text>
        {/* AC13.8: refunds come only from the store; no promise from Yadoub. */}
        <PressableScale onPress={() => Linking.openURL(Platform.OS === 'ios' ? 'https://support.apple.com/118223' : 'https://support.google.com/googleplay/answer/2479637')} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text variant="footnote" tone="secondary" style={{ textAlign: 'center', textDecorationLine: 'underline' }}>
            {Platform.OS === 'ios' ? tr({ ar: 'لطلب استرداد المبلغ، تواصل مع App Store', en: 'To request a refund, contact the App Store' }) : tr({ ar: 'لطلب استرداد المبلغ، تواصل مع Google Play', en: 'To request a refund, contact Google Play' })}
          </Text>
        </PressableScale>
      </Stack>
      <Button
        label={tr({ ar: 'استعادة المشتريات', en: 'Restore purchases' })}
        kind="ghost"
        onPress={async () => {
          const s = await restore().catch(() => null);
          showToast({ title: s?.status === 'active' ? tr({ ar: 'الاشتراك فعّال', en: 'Subscription is active' }) : tr({ ar: 'لم نجد اشتراكًا في حسابك على المتجر', en: 'No subscription found on your store account' }) });
        }}
      />
      <View />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, borderRadius: radius.xl, backgroundColor: colors.surfaceMuted },
});
