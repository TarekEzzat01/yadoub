import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { applyDirection, getLang, onLangChange, setLang, setCalendar, type Lang } from '../i18n';
import * as R from '../data/repo';
import { colors } from '../design/tokens';
import { DataProvider, useData, useQuery } from '../data/store';
import { seedDemo } from '../data/seed';
import { runFollowUps } from '../data/ingest';
import { CaptureToastHost } from '../components/CaptureToast';
import { useCaptureSync } from '../services/capture/useCaptureSync';

const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

function DemoSeeder({ children }: { children: React.ReactNode }) {
  const { db, refresh } = useData();
  const [ready, setReady] = useState(!DEMO);
  useEffect(() => {
    if (!DEMO) {
      runFollowUps(db);
      return;
    }
    seedDemo(db).then(() => {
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
    return true;
  });
  return <>{children}</>;
}

/** First-time users only see onboarding; the tabs unlock once it's finished. */
const isProNow = () => true; // M7: RevenueCat entitlement

function AppStack() {
  useCaptureSync(isProNow);
  const onboarded = useQuery((db) => DEMO || R.getSetting(db, R.SettingKeys.onboarded) === '1');
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="bnpl-question" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.8, 1], sheetGrabberVisible: false, sheetCornerRadius: 28 }} />
      <Stack.Screen name="add" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.7, 1], sheetCornerRadius: 28 }} />
      <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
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
            <AppStack />
          </DemoSeeder>
        </DataProvider>
        <CaptureToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
