import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Text, Row, Stack, Chip } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, radius } from '../design/tokens';
import { tr, dateLocale } from '../i18n';
import { PressableScale } from './PressableScale';
import { useEntitlement } from '../services/purchases/EntitlementProvider';
import { showTrialEndingCard } from '../core/entitlement';
import { useData, useQuery } from '../data/store';
import * as R from '../data/repo';
import { useEffect } from 'react';
import { track } from '../services/analytics';

/**
 * Home notices about the subscription. Billing problem → banner while access continues (AC10.6).
 * Trial ends in ≤48h → one card with the date and amount from the store, closable once (AC10.2).
 */
export function SubscriptionNotices() {
  const { state } = useEntitlement();
  const { mutate } = useData();
  const dismissedFor = useQuery((db) => R.getSetting(db, R.SettingKeys.trialCardDismissedFor));
  const cancelShownFor = useQuery((db) => R.getSetting(db, R.SettingKeys.cancelCardShownFor));
  if (state.status !== 'active') return null;

  if (state.billingIssue) {
    return (
      <PressableScale onPress={() => router.push('/settings/subscription')} style={[styles.box, styles.alert]} accessibilityRole="button">
        <Row gap={space.md}>
          <Icon name="card" size={18} color={colors.alertInk} />
          <Text variant="callout" style={{ flex: 1, color: colors.alertInk }}>
            {tr({ ar: 'في مشكلة في الدفع. التطبيق شغال عادي، بس حدّث طريقة الدفع من المتجر.', en: 'There is a payment problem. The app keeps working; update your payment method in the store.' })}
          </Text>
          <Icon name="chevron" size={16} color={colors.alertInk} />
        </Row>
      </PressableScale>
    );
  }

  // Journey 13: cancelled in the store → access continues to the end date; one optional question, no offers.
  if (!state.willRenew && state.expiresAt && cancelShownFor !== state.expiresAt) {
    return <CancelledCard until={state.expiresAt} onClose={() => mutate((db) => R.setSetting(db, R.SettingKeys.cancelCardShownFor, state.expiresAt ?? ''))} />;
  }

  if (!showTrialEndingCard(state, new Date()) || dismissedFor === state.expiresAt) return null;
  return <TrialCard expiresAt={state.expiresAt!} onClose={() => mutate((db) => R.setSetting(db, R.SettingKeys.trialCardDismissedFor, state.expiresAt ?? ''))} />;
}

function TrialCard({ expiresAt, onClose }: { expiresAt: string; onClose: () => void }) {
  useEffect(() => track('trial_reminder_shown'), []);
  const day = new Date(expiresAt).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <View style={styles.box} accessibilityRole="summary">
      <Row gap={space.md} align="flex-start">
        <Stack gap={space.xs} style={{ flex: 1 }}>
          <Text variant="headline">{tr({ ar: `التجربة بتخلص ${day}`, en: `Your trial ends ${day}` })}</Text>
          <Text variant="callout" tone="tertiary">
            {tr({
              ar: 'بعدها الاشتراك بيبدأ لوحده بالسعر اللي اخترته. لو مش عايز تكمّل، الغيه من المتجر قبلها.',
              en: "After that the plan you chose starts automatically. If you don't want to continue, cancel in the store before then.",
            })}
          </Text>
          <PressableScale onPress={() => router.push('/settings/subscription')} accessibilityRole="link" style={{ paddingVertical: space.xs }}>
            <Text variant="calloutStrong" tone="accent">
              {tr({ ar: 'تفاصيل الاشتراك', en: 'Subscription details' })}
            </Text>
          </PressableScale>
        </Stack>
        <PressableScale
          onPress={onClose}
          accessibilityLabel={tr({ ar: 'قفل', en: 'Close' })}
          hitSlop={12}
          style={styles.close}
        >
          <Icon name="close" size={16} color={colors.textSecondary} />
        </PressableScale>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted },
  alert: { backgroundColor: colors.alertSoft, borderWidth: 1, borderColor: colors.alertBorder },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: -10, marginEnd: -10 },
});

const REASONS = [
  { id: 'price', ar: 'غالي', en: 'Too expensive' },
  { id: 'not_using', ar: 'مش بستخدمه كفاية', en: "I don't use it enough" },
  { id: 'inaccurate', ar: 'التسجيل مش دقيق', en: 'Logging is not accurate' },
  { id: 'alternative', ar: 'لقيت بديل', en: 'Found an alternative' },
  { id: 'other', ar: 'سبب تاني', en: 'Other reason' },
] as const;

function CancelledCard({ until, onClose }: { until: string; onClose: () => void }) {
  const day = new Date(until).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <View style={styles.box}>
      <Stack gap={space.sm}>
        <Text variant="headline">{tr({ ar: `اشتراكك شغال لحد ${day}`, en: `Your subscription runs until ${day}` })}</Text>
        <Text variant="callout" tone="tertiary">
          {tr({ ar: 'كل حاجة شغالة لحد التاريخ ده، وبياناتك هتفضل محفوظة بعده. ممكن تقولنا ليه لغيت؟', en: 'Everything works until then and your data stays after. Mind telling us why you cancelled?' })}
        </Text>
        <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
          {REASONS.map((r) => (
            <Chip
              key={r.id}
              label={tr(r)}
              onPress={() => {
                track('subscription_cancel_reason', { reason: r.id });
                onClose();
              }}
            />
          ))}
          <Chip label={tr({ ar: 'تخطَّ', en: 'Skip' })} onPress={onClose} />
        </Row>
      </Stack>
    </View>
  );
}
