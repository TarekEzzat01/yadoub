import { Stack } from 'expo-router';
import { colors } from '../../design/tokens';
import { useEntitlement } from '../../services/purchases/EntitlementProvider';

/** Welcome → subscribe (store trial) → the rest of setup, which needs an active entitlement (AC1.1b). */
export default function OnboardingLayout() {
  const { state } = useEntitlement();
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
