import { Stack } from 'expo-router';
import { colors } from '../../design/tokens';
import { useEntitlement } from '../../services/purchases/EntitlementProvider';
import { useEffect } from 'react';
import { usePathname } from 'expo-router';
import { track } from '../../services/analytics';

/** Welcome → subscribe (store trial) → the rest of setup, which needs an active entitlement (AC1.1b). */
const STEP: Record<string, 'welcome' | 'subscribe' | 'privacy' | 'banks' | 'capture' | 'salary'> = { '/onboarding': 'welcome', '/onboarding/subscribe': 'subscribe', '/onboarding/privacy': 'privacy', '/onboarding/banks': 'banks', '/onboarding/capture': 'capture', '/onboarding/salary': 'salary' };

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
        <Stack.Screen name="privacy" />
        <Stack.Screen name="banks" />
        <Stack.Screen name="capture" />
        <Stack.Screen name="salary" />
        <Stack.Screen name="backtap" />
      </Stack.Protected>
    </Stack>
  );
}
