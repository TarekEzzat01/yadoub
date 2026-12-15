import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { useData } from '../../data/store';
import { useEntitlement } from '../purchases/EntitlementProvider';
import { syncNotifications } from './index';

/** Re-plans local notifications after data / entitlement changes (debounced) and handles taps. */
export function useNotificationSync() {
  const { db, version } = useData();
  const { state } = useEntitlement();
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => {
      syncNotifications(db, state).catch(() => {});
    }, 800);
    return () => {
      if (t.current) clearTimeout(t.current);
    };
  }, [db, version, state]);

  // Tap → open the screen the notification is about (AC9.3), also on cold start.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const url = (r?.notification.request.content.data as any)?.url;
      if (typeof url === 'string' && url.startsWith('/')) router.push(url as any);
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}
