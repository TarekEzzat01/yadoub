import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/** Haptics only for confirmations and auto-captured transactions (not navigation). */
export const haptic = {
  success: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  light: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  select: () => Platform.OS !== 'web' && Haptics.selectionAsync().catch(() => {}),
};
