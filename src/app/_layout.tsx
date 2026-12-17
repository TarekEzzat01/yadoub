import { useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import * as Updates from 'expo-updates';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Alexandria_200ExtraLight,
  Alexandria_300Light,
  Alexandria_400Regular,
  Alexandria_500Medium,
  Alexandria_600SemiBold,
} from '@expo-google-fonts/alexandria';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { applyDirection, getLang, onLangChange, setLang, setCalendar, type Lang } from '../i18n';
import * as R from '../data/repo';
import { colors } from '../design/tokens';
import { DataProvider, useData, useQuery } from '../data/store';
import { seedDemo } from '../data/seed';
import { seedStress } from '../data/seedStress';
import { runFollowUps } from '../data/ingest';
import { CaptureToastHost } from '../components/CaptureToast';
import { useCaptureSync } from '../services/capture/useCaptureSync';
import { EntitlementProvider, useEntitlement } from '../services/purchases/EntitlementProvider';
import { retryPendingServerDelete } from '../services/wipe';
import { useNotificationSync } from '../services/notifications/useNotificationSync';
import { AppLock } from '../components/AppLock';
import { track } from '../services/analytics';
import { initMonitoring, wrapRoot } from '../services/monitoring';

const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
initMonitoring();

function DemoSeeder({ children }: { children: React.ReactNode }) {
  const { db, refresh } = useData();
  const [ready, setReady] = useState(!DEMO);
  useEffect(() => {
    if (!DEMO) {
      runFollowUps(db);
      return;
    }
    // Layout checks on the web preview: ?stress=1 (worst-case data) or ?empty=1 (no data at all).
    const q = typeof window !== 'undefined' && window.location ? window.location.search : '';
    const seed = q.includes('stress=1')
      ? seedStress(db)
      : q.includes('empty=1')
        ? Promise.resolve(R.setSetting(db, R.SettingKeys.onboarded, '1'))
        : seedDemo(db);
    seed.then(() => {
      runFollowUps(db);
      refresh();
      setReady(true);
    });
  }, [db, refresh]);
  if (!ready) return null;
  return <Boot>{children}</Boot>;
}

/** Applies saved language/calendar once, before the first screen renders. */
function Boot({ children }: { children: React.ReactNode }) {
  const { db } = useData();
  useState(() => {
    const lang = R.getSetting(db, R.SettingKeys.lang) as Lang | null;
    const cal = R.getSetting(db, R.SettingKeys.calendar);
    if (lang && lang !== getLang()) setLang(lang);
    if (cal === 'hijri') setCalendar('hijri');
    // Arabic-first: make the layout direction match the language before the first screen.
    // Native: if the device was LTR, flip once and reload (only on the very first launch).
    const { needsReload } = applyDirection(getLang());
    if (needsReload && Platform.OS !== 'web') Updates.reloadAsync().catch(() => {});
    return true;
  });
  return <>{children}</>;
}

/**
 * Routing by two facts: setup finished, and entitlement active (one plan, D-024).
 * Not set up → onboarding. Set up + active → the app. Set up + ended → the locked page only.
 */
function AppStack() {
  const { db } = useData();
  const { state, isActiveNow } = useEntitlement();
  useCaptureSync(isActiveNow); // keeps recording even while locked (AC10.5)
  useNotificationSync();
  // UX 1.3: after subscribing, the example home (+ gate) is reachable before setup is finished.
  const onboarded = useQuery((d) => DEMO || R.getSetting(d, R.SettingKeys.onboarded) === '1' || R.getSetting(d, R.SettingKeys.setupStage) === 'example');

  // Remember the last known status so a slow/offline store check never flashes the wrong screen.
  useEffect(() => {
    if (state.status !== 'unknown') R.setSetting(db, R.SettingKeys.entitlementCache, state.status);
  }, [db, state.status]);
  useEffect(() => {
    retryPendingServerDelete(db);
  }, [db]);
  const prev = useRef(state.status);
  useEffect(() => {
    if (prev.current === 'active' && state.status === 'locked') track('subscription_lapsed');
    prev.current = state.status;
  }, [state.status]);
  const active = state.status === 'unknown' ? R.getSetting(db, R.SettingKeys.entitlementCache) !== 'locked' : state.status === 'active';

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={onboarded && active}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="transaction/[id]" />
        <Stack.Screen name="bnpl-question" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.8, 1], sheetGrabberVisible: false, sheetCornerRadius: 28 }} />
        <Stack.Screen name="add" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.7, 1], sheetCornerRadius: 28 }} />
        <Stack.Screen name="upcoming" />
        <Stack.Screen name="subscriptions" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="needs-answer" />
      </Stack.Protected>
      <Stack.Protected guard={onboarded && !active}>
        <Stack.Screen name="locked" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Screen name="onboarding" />
    </Stack>
  );
}

function RootLayout() {
  // DESIGN.md: one font everywhere — Alexandria.
  const [loaded] = useFonts({
    Alexandria_200ExtraLight,
    Alexandria_300Light,
    Alexandria_400Regular,
    Alexandria_500Medium,
    Alexandria_600SemiBold,
  });
  const [, force] = useState(0);
  useEffect(() => {
    const off = onLangChange(() => force((n) => n + 1));
    return () => {
      off();
    };
  }, []);
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);
  if (!loaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <DataProvider>
          <DemoSeeder>
            <EntitlementProvider>
              <AppLock>
                <AppStack />
              </AppLock>
            </EntitlementProvider>
          </DemoSeeder>
        </DataProvider>
        <CaptureToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default wrapRoot(RootLayout);
