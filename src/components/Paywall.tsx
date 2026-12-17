import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Text, Row, Stack, Button } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, radius, minTouch } from '../design/tokens';
import { duration } from '../design/motion';
import { haptic } from '../design/haptics';
import { tr } from '../i18n';
import { PressableScale } from './PressableScale';
import { useEntitlement } from '../services/purchases/EntitlementProvider';
import type { Plan } from '../services/purchases';
import { TERMS_URL, PRIVACY_URL } from '../config';
import { track } from '../services/analytics';


/**
 * The one subscription page (UX-SPEC 1.2). `onboarding`: second setup screen, store intro trial.
 * `locked`: entitlement ended — data kept, capture continues; only subscribe / restore / delete / legal work.
 * No close button in either mode: there is no free tier to fall back to.
 */
export function Paywall({ mode, onActive, onDelete }: { mode: 'onboarding' | 'locked'; onActive: () => void; onDelete?: () => void }) {
  const insets = useSafeAreaInsets();
  const { loadPlans, purchase, restore } = useEntitlement();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoadError(false);
    setPlans(null);
    loadPlans()
      .then((p) => {
        if (!p.length) return setLoadError(true);
        setPlans(p);
        setSel((p.find((x) => x.period === 'yearly') ?? p[0]).id); // yearly is the default (AC10.3)
      })
      .catch(() => setLoadError(true));
  }, [loadPlans]);
  useEffect(load, [load]);
  useEffect(() => track('paywall_shown', { trigger: mode }), [mode]);

  const plan = plans?.find((p) => p.id === sel) ?? null;
  const trial = !!plan?.trialEligible && mode === 'onboarding';

  const buy = async () => {
    if (!plan || busy) return;
    setMsg(null);
    setBusy('buy');
    const r = await purchase(plan.id);
    setBusy(null);
    if (r.ok) {
      track(trial ? 'trial_started' : 'subscribed', { plan: plan.period });
      haptic.success();
      onActive();
    } else {
      // Cancelled or failed: stay here, no blame (journey 1 / 10).
      setMsg(r.reason === 'not_configured' ? tr({ ar: 'الاشتراك غير متاح في هذه النسخة.', en: 'Subscriptions are not available in this build.' }) : tr({ ar: 'لم تتم العملية. حاول مرة أخرى.', en: "It didn't go through. Try again." }));
    }
  };

  const doRestore = async () => {
    if (busy) return;
    setMsg(null);
    setBusy('restore');
    const s = await restore().catch(() => null);
    setBusy(null);
    if (s?.status === 'active') {
      haptic.success();
      onActive();
    } else setMsg(tr({ ar: 'لم نجد اشتراكًا فعّالًا في حسابك على المتجر.', en: 'No active subscription found on your store account.' }));
  };

  const cta = trial
    ? tr({ ar: `ابدأ ${plan!.trialDays} أيام مجانًا`, en: `Start ${plan!.trialDays} days free` })
    : tr({ ar: 'اشترك', en: 'Subscribe' });
  const fine = !plan
    ? ''
    : trial
      ? tr({
          ar: `بعد ${plan.trialDays} أيام: ${plan.priceString} ${plan.period === 'yearly' ? 'في السنة' : 'في الشهر'}. سنذكّرك قبلها بيومين، وتستطيع الإلغاء من المتجر في أي وقت.`,
          en: `After ${plan.trialDays} days: ${plan.priceString} per ${plan.period === 'yearly' ? 'year' : 'month'}. We'll remind you 2 days before; cancel anytime in the store.`,
        })
      : tr({ ar: 'يتجدد تلقائيًا. تستطيع الإلغاء من المتجر في أي وقت.', en: 'Renews automatically. Cancel anytime in the store.' });

  const title =
    mode === 'onboarding'
      ? tr({ ar: 'جرّب يادوب كاملًا 7 أيام مجانًا', en: 'Try all of Yadoub free for 7 days' })
      : tr({ ar: 'انتهى اشتراكك', en: 'Your subscription ended' });
  const body =
    mode === 'onboarding'
      ? tr({ ar: 'باقة واحدة فيها كل شيء. يتم التأكيد من صفحة المتجر نفسها.', en: 'One plan with everything. You confirm on the store page itself.' })
      : tr({ ar: 'بياناتك محفوظة كما هي، ونواصل تسجيل رسائلك على جوالك. اشترك وستجدها كلها.', en: "Your data is kept and we keep logging messages on your phone. Subscribe and it's all there." });

  const benefits = [
    { icon: 'bolt', ar: 'كل مصاريفك تُسجَّل تلقائيًا من رسائل البنك', en: 'Every expense logs itself from bank messages' },
    { icon: 'calendar', ar: 'كل أقساطك في مكان واحد، وتنبيه قبل كل قسط بيوم', en: 'All installments in one place, with a reminder the day before' },
    { icon: 'cash', ar: 'كم باقي لك حتى الراتب، كل يوم', en: 'What is left until payday, every day' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.xxl, paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.xl, flexGrow: 1 }}>
        <Animated.View entering={FadeInDown.duration(duration.slow)} style={{ gap: space.sm }}>
          <Text variant="title1" accessibilityRole="header">
            {title}
          </Text>
          <Text variant="body" tone="secondary">
            {body}
          </Text>
        </Animated.View>

        <Stack gap={space.md}>
          {benefits.map((b) => (
            <Row key={b.icon} gap={space.md} align="flex-start">
              <View style={styles.icon}>
                <Icon name={b.icon} size={18} color={colors.accent} />
              </View>
              <Text variant="callout" style={{ flex: 1, paddingTop: 6 }}>
                {tr(b)}
              </Text>
            </Row>
          ))}
        </Stack>

        {/* Plans: prices come from the store (RevenueCat offerings), never hardcoded. */}
        {loadError ? (
          <Stack gap={space.sm} style={styles.notice}>
            <Text variant="callout">{tr({ ar: 'لم نتمكن من جلب الأسعار من المتجر.', en: "Couldn't load prices from the store." })}</Text>
            <Button label={tr({ ar: 'حاول مرة أخرى', en: 'Try again' })} kind="secondary" onPress={load} />
          </Stack>
        ) : !plans ? (
          <Row gap={space.sm} style={styles.notice} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.accent} />
            <Text variant="callout" tone="secondary">
              {tr({ ar: 'نجلب الأسعار من المتجر…', en: 'Getting prices from the store…' })}
            </Text>
          </Row>
        ) : (
          <Stack gap={space.sm} accessibilityRole="radiogroup">
            {plans.map((p) => {
              const on = p.id === sel;
              return (
                <PressableScale
                  key={p.id}
                  onPress={() => {
                    haptic.select();
                    setSel(p.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[styles.plan, on && styles.planOn]}
                >
                  <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.dot} /> : null}</View>
                  <Stack gap={0} style={{ flex: 1 }}>
                    <Row gap={space.sm}>
                      <Text variant="headline">{p.period === 'yearly' ? tr({ ar: 'سنوي', en: 'Yearly' }) : tr({ ar: 'شهري', en: 'Monthly' })}</Text>
                      {p.period === 'yearly' ? (
                        <View style={styles.badge}>
                          <Text variant="micro" tone="onAccent">
                            {tr({ ar: 'الأوفر', en: 'Best value' })}
                          </Text>
                        </View>
                      ) : null}
                    </Row>
                    {p.pricePerMonthString ? (
                      <Text variant="caption" tone="secondary">
                        {tr({ ar: `أي ${p.pricePerMonthString} في الشهر`, en: `That's ${p.pricePerMonthString} a month` })}
                      </Text>
                    ) : null}
                  </Stack>
                  <Text variant="bodyStrong" style={{ writingDirection: 'ltr' }}>
                    {p.priceString}
                  </Text>
                </PressableScale>
              );
            })}
          </Stack>
        )}

        <View style={{ flex: 1 }} />

        <Stack gap={space.sm}>
          {msg ? (
            <Text variant="callout" tone="alert" accessibilityLiveRegion="assertive" style={{ textAlign: 'center' }}>
              {msg}
            </Text>
          ) : null}
          <Button label={busy === 'buy' ? tr({ ar: 'لحظة…', en: 'One moment…' }) : cta} onPress={buy} disabled={!plan || !!busy} style={(!plan || busy) && { opacity: 0.6 }} />
          {fine ? (
            <Text variant="caption" tone="secondary" style={{ textAlign: 'center' }}>
              {fine}
            </Text>
          ) : null}
          <Row gap={space.lg} style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link label={busy === 'restore' ? tr({ ar: 'جارٍ البحث…', en: 'Checking…' }) : tr({ ar: 'استعادة المشتريات', en: 'Restore purchases' })} onPress={doRestore} />
            <Link label={tr({ ar: 'الشروط', en: 'Terms' })} onPress={() => Linking.openURL(TERMS_URL)} />
            <Link label={tr({ ar: 'الخصوصية', en: 'Privacy' })} onPress={() => Linking.openURL(PRIVACY_URL)} />
            {onDelete ? <Link label={tr({ ar: 'امسح بياناتي', en: 'Delete my data' })} onPress={onDelete} danger /> : null}
          </Row>
        </Stack>
        <View style={{ height: insets.bottom }} />
      </ScrollView>
    </View>
  );
}

function Link({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="link" style={{ minHeight: minTouch, justifyContent: 'center' }}>
      <Text variant="footnote" style={{ color: danger ? colors.danger : colors.textSecondary, textDecorationLine: 'underline' }}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  icon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  notice: { padding: space.lg, borderRadius: radius.xl, backgroundColor: colors.surfaceMuted },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, minHeight: 64, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  planOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.accent },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  badge: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.accent },
});
