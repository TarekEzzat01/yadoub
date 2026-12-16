import { Stack } from 'expo-router';
import { colors } from '../../design/tokens';
import { useEntitlement } from '../../services/purchases/EntitlementProvider';
import { useEffect } from 'react';
import { usePathname } from 'expo-router';
import { track } from '../../services/analytics';

/** Welcome → subscribe (store trial) → the rest of setup, which needs an active entitlement (AC1.1b). */
const STEP: Record<string, 'welcome' | 'subscribe' | 'banks' | 'capture' | 'salary' | 'notify' | 'try'> = { '/onboarding': 'welcome', '/onboarding/subscribe': 'subscribe', '/onboarding/banks': 'banks', '/onboarding/capture': 'capture', '/onboarding/salary': 'salary', '/onboarding/notify': 'notify', '/onboarding/try': 'try' };

export default function OnboardingLayout() {
  const { state } = useEntitlement();
  const path = usePathname();
  useEffect(() => {
    const step = STEP[path];
    if (step) track('onboarding_step', { step });
  }, [path]);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="subscribe" options={{ gestureEnabled: false }} />
      <Stack.Protected guard={state.status === 'active'}>
        <Stack.Screen name="banks" />
        <Stack.Screen name="capture" />
        <Stack.Screen name="salary" />
        <Stack.Screen name="notify" />
        <Stack.Screen name="try" options={{ gestureEnabled: false }} />
        <Stack.Screen name="backtap" />
      </Stack.Protected>
    </Stack>
  );
}
