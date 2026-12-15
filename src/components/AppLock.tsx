import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Text, Button } from '../design/ui';
import { colors, space, hero, font } from '../design/tokens';
import { tr } from '../i18n';
import { useQuery } from '../data/store';
import * as R from '../data/repo';

/**
 * X1: Face ID / fingerprint lock with the phone passcode as fallback.
 * While the app is inactive (app switcher), a plain cover hides every number on screen.
 */
export function AppLock({ children }: { children: React.ReactNode }) {
  const enabled = useQuery((db) => R.getSetting(db, R.SettingKeys.appLock) === '1');
  const [locked, setLocked] = useState(enabled);
  const [covered, setCovered] = useState(false);
  const busy = useRef(false);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await LocalAuthentication.authenticateAsync({
        promptMessage: tr({ ar: 'افتح يادوب', en: 'Unlock Yadoub' }),
        cancelLabel: tr({ ar: 'إلغاء', en: 'Cancel' }),
        disableDeviceFallback: false, // passcode fallback
      });
      if (r.success) setLocked(false);
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (enabled && locked) unlock();
  }, [enabled, locked, unlock]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (s) => {
      if (!enabled) return setCovered(false);
      if (s === 'inactive' || s === 'background') {
        setCovered(true);
        if (s === 'background') setLocked(true);
      } else if (s === 'active') setCovered(false);
    });
    return () => sub.remove();
  }, [enabled]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {enabled && (locked || covered) ? (
        <View style={styles.cover} accessibilityViewIsModal>
          <View style={styles.logo}>
            <Text style={styles.y}>Y</Text>
          </View>
          {locked && !covered ? <Button label={tr({ ar: 'افتح', en: 'Unlock' })} onPress={unlock} style={{ alignSelf: 'stretch', marginHorizontal: space.xxxl }} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Turning the lock on needs one successful check first, so nobody locks themselves out. */
export async function canEnableLock(): Promise<boolean> {
  const has = await LocalAuthentication.hasHardwareAsync();
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  if (!has && level === LocalAuthentication.SecurityLevel.NONE) return false;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: tr({ ar: 'أكّد إنك إنت', en: 'Confirm it is you' }), disableDeviceFallback: false });
  return r.success;
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: hero.bg, alignItems: 'center', justifyContent: 'center', gap: space.xxl },
  logo: { width: 72, height: 72, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  y: { fontFamily: font.bold, fontSize: 40, lineHeight: 48, color: hero.bg },
});
