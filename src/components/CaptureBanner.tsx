import { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Text, Row } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, radius } from '../design/tokens';
import { tr } from '../i18n';
import { PressableScale } from './PressableScale';
import { useQuery } from '../data/store';
import * as R from '../data/repo';
import { captureLooksStalled } from '../core/notifications';
import { Capture } from '../services/capture';

/** Journey 11 banner: Android permission removed (AC11.1, checked on every open) or 3 quiet days. */
export function CaptureBanner() {
  const [permissionOff, setPermissionOff] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const check = () => Capture.isEnabled().then((on) => setPermissionOff(!on)).catch(() => {});
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, []);
  const stalled = useQuery((db) => {
    const now = new Date();
    const travel = R.getSetting(db, R.SettingKeys.travelUntil);
    return captureLooksStalled({ now, lastCaptureAt: R.lastCaptureAt(db), capturesLast14Days: R.countCapturesSince(db, new Date(now.getTime() - 14 * 86400_000).toISOString()), travelUntil: travel ? new Date(travel) : null });
  });
  if (!permissionOff && !stalled) return null;
  return (
    <PressableScale onPress={() => router.push('/settings/capture')} style={styles.box} accessibilityRole="button">
      <Row gap={space.md}>
        <Icon name="bolt" size={18} color={colors.alertInk} />
        <Text variant="callout" style={{ flex: 1, color: colors.alertInk }}>
          {permissionOff
            ? tr({ ar: 'أُلغيت صلاحية قراءة الإشعارات، فتوقف التسجيل. أعد تفعيلها.', en: 'Notification access was removed, so logging stopped. Turn it back on.' })
            : tr({ ar: 'لم نسجّل أي عملية منذ 3 أيام. نتأكد أن التسجيل يعمل؟', en: 'Nothing logged for 3 days. Check logging still works?' })}
        </Text>
        <Icon name="chevron" size={16} color={colors.alertInk} />
      </Row>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  box: { padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.alertSoft, borderWidth: 1, borderColor: colors.alertBorder },
});
