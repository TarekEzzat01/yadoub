import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { Text } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, radius, space, shadow } from '../design/tokens';
import { PressableScale } from './PressableScale';
import { haptic } from '../design/haptics';
import { tr } from '../i18n';

const ICONS: Record<string, string> = { index: 'home', transactions: 'list', debts: 'calendar', insights: 'chart' };

/** Floating pill tab bar with a centered "add" action. */
export function FloatingTabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => ICONS[r.name]);
  const half = Math.ceil(routes.length / 2);
  const item = (r: (typeof routes)[number]) => {
    const focused = state.routes[state.index]?.key === r.key;
    const { options } = descriptors[r.key];
    const color = focused ? colors.accent : colors.textSecondary;
    return (
      <PressableScale
        key={r.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={String(options.title ?? r.name)}
        onPress={() => {
          if (!focused) navigateToTab(r.key);
        }}
        style={styles.item}
      >
        <Icon name={ICONS[r.name]} size={22} color={color} strokeWidth={focused ? 2.2 : 1.8} />
        <Text variant="micro" style={{ color, fontSize: 10.5 }}>
          {String(options.title ?? r.name)}
        </Text>
        {focused ? <View style={styles.dot} /> : <View style={[styles.dot, { opacity: 0 }]} />}
      </PressableScale>
    );
  };
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
      <View style={styles.bar}>
        {routes.slice(0, half).map(item)}
        <PressableScale
          accessibilityLabel={tr({ ar: 'ضيف عملية', en: 'Add transaction' })}
          onPress={() => {
            haptic.select();
            router.push('/add');
          }}
          style={styles.add}
          scaleTo={0.9}
        >
          <Icon name="plus" size={26} color={colors.onAccent} strokeWidth={2.4} />
        </PressableScale>
        {routes.slice(half).map(item)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: space.lg },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs + 2,
    boxShadow: shadow.raised,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 50, gap: 1 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accent, marginTop: 1 },
  add: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.accentDeep, alignItems: 'center', justifyContent: 'center', marginHorizontal: space.xs, boxShadow: '0 6px 16px rgba(14,59,46,0.35)' },
});
