import { router } from 'expo-router';
import { Paywall } from '../../components/Paywall';

/** Setup step 2 (UX-SPEC 1.2): store intro trial. Setup can't continue without an active entitlement. */
export default function Subscribe() {
  return <Paywall mode="onboarding" onActive={() => router.replace('/onboarding/privacy')} />;
}
