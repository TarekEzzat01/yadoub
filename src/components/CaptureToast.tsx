import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { SlideInUp, SlideOutUp } from 'react-native-reanimated';
import { Text, BankBadge } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, radius, space, shadow, ds } from '../design/tokens';
import { spring } from '../design/motion';
import { haptic } from '../design/haptics';
import type { BankCode } from '../core/types';

export interface Toast {
  id: number;
  title: string;
  subtitle?: string;
  bank?: BankCode | null;
  tone?: 'success' | 'alert';
}

let seq = 0;
const listeners = new Set<(t: Toast) => void>();
/** Fire-and-forget: show a top banner (auto-captured transaction, saved answer, …). */
export function showToast(t: Omit<Toast, 'id'>) {
  const toast = { ...t, id: ++seq };
  listeners.forEach((l) => l(toast));
}

export function CaptureToastHost() {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => {
    const l = (t: Toast) => {
      setToast(t);
      haptic.light();
    };
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);
  if (!toast) return null;
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + space.sm, alignItems: 'center' }]}>
      <Animated.View
        key={toast.id}
        entering={SlideInUp.springify().damping(spring.card.damping).stiffness(spring.card.stiffness)}
        exiting={SlideOutUp.duration(200)}
        style={styles.toast}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        {toast.bank ? (
          <BankBadge bank={toast.bank} size={34} />
        ) : (
          <View style={styles.icon}>
            <Icon name="check" size={18} color={colors.onAccent} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text variant="calloutStrong" style={{ color: colors.onAccent }} numberOfLines={1}>
            {toast.title}
          </Text>
          {toast.subtitle ? (
            <Text variant="caption" style={{ color: 'rgba(255,255,255,0.72)' }} numberOfLines={1}>
              {toast.subtitle}
            </Text>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    width: '92%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: ds.stageDark, // dark pill toast
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    boxShadow: shadow.overlay,
  },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
