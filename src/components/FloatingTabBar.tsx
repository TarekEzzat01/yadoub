import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { BlurView } from 'expo-blur';
import Animated, { FadeIn, FadeOut, FadeInDown } from 'react-native-reanimated';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { Text } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, ds, radius, space, shadow, layout } from '../design/tokens';
import { duration } from '../design/motion';
import { PressableScale } from './PressableScale';
import { haptic } from '../design/haptics';
import { tr } from '../i18n';

const ICONS: Record<string, string> = { index: 'home', transactions: 'list', debts: 'calendar', insights: 'chart' };

/** Items of the (+) menu that exist today. Voice / fixed obligation / goal come with their journeys. */
const ADD_MENU = [
  { icon: 'plus', ar: 'أضف مصروفًا', en: 'Add an expense', go: () => router.push('/add') },
] as const;

/**
 * DESIGN.md §3: glass dock floating 16px above the safe area. Four tabs + an orange 56px (+) in
 * the middle that opens a glass menu. Only the active tab shows its label, on a `fill` pill.
 */
export function FloatingTabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [menu, setMenu] = useState(false);
  const routes = state.routes.filter((r) => ICONS[r.name]);
  const half = Math.ceil(routes.length / 2);

  const item = (r: (typeof routes)[number]) => {
    const focused = state.routes[state.index]?.key === r.key;
    const { options } = descriptors[r.key];
    const label = String(options.title ?? r.name);
    return (
      <PressableScale
        key={r.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        onPress={() => {
          if (!focused) navigateToTab(r.key);
        }}
        style={[styles.item, focused && styles.itemOn]}
      >
        <Icon name={ICONS[r.name]} size={21} color={focused ? colors.text : colors.textSecondary} strokeWidth={focused ? 2 : 1.7} />
        {focused ? (
          <Text variant="nav" numberOfLines={1} style={{ color: colors.text, fontFamily: 'Alexandria_600SemiBold' }}>
            {label}
          </Text>
        ) : null}
      </PressableScale>
    );
  };

  return (
    <>
      {menu ? (
        <Animated.View entering={FadeIn.duration(duration.fast)} exiting={FadeOut.duration(duration.exit)} style={StyleSheet.absoluteFill}>
          <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={() => setMenu(false)} accessibilityLabel={tr({ ar: 'إغلاق', en: 'Close' })} />
          <Animated.View entering={FadeInDown.duration(duration.base)} style={[styles.menu, { bottom: Math.max(insets.bottom, space.md) + layout.dockOffset + 74 }]}>
            <Glass style={styles.menuGlass}>
              {ADD_MENU.map((m, i) => (
                <PressableScale
                  key={m.en}
                  accessibilityRole="button"
                  onPress={() => {
                    setMenu(false);
                    m.go();
                  }}
                  style={[styles.menuRow, i < ADD_MENU.length - 1 && styles.hair]}
                >
                  <View style={styles.menuIcon}>
                    <Icon name={m.icon} size={18} color={colors.accentIcon} />
                  </View>
                  <Text variant="bodyStrong">{tr(m)}</Text>
                </PressableScale>
              ))}
            </Glass>
          </Animated.View>
        </Animated.View>
      ) : null}
      <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, space.md) + layout.dockOffset - space.md }]}>
        <Glass style={styles.bar}>
          {routes.slice(0, half).map(item)}
          <PressableScale
            accessibilityLabel={tr({ ar: 'إضافة', en: 'Add' })}
            accessibilityState={{ expanded: menu }}
            onPress={() => {
              haptic.select();
              // One action today → straight to it; the glass menu appears once there are more (voice, transfer, obligation, goal).
              if (ADD_MENU.length === 1) ADD_MENU[0].go();
              else setMenu((v) => !v);
            }}
            style={styles.add}
            scaleTo={0.9}
          >
            <Icon name={menu ? 'close' : 'plus'} size={26} color={colors.onAccent} strokeWidth={2.2} />
          </PressableScale>
          {routes.slice(half).map(item)}
        </Glass>
      </View>
    </>
  );
}

/** glass = rgba(255,255,255,.62) + blur(24) saturate(190%) + 1px white border + soft shadow. */
function Glass({ style, children }: { style?: object; children: React.ReactNode }) {
  if (Platform.OS === 'web') {
    return <View style={[styles.glassBase, { backgroundColor: ds.glass, backdropFilter: 'blur(24px) saturate(190%)' } as object, style]}>{children}</View>;
  }
  return (
    <View style={[styles.glassBase, style]}>
      <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: ds.glass }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: space.lg },
  glassBase: { overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', boxShadow: shadow.dock },
  bar: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 440, borderRadius: radius.pill, padding: 6, gap: 2 },
  item: { flexGrow: 1, flexShrink: 1, flexBasis: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 48, gap: 6, borderRadius: radius.pill, paddingHorizontal: space.sm },
  // Only the active tab shows its label: it takes its natural width, the others share the rest.
  itemOn: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', paddingHorizontal: 14, backgroundColor: colors.surfaceMuted },
  add: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accentBright, alignItems: 'center', justifyContent: 'center', marginHorizontal: 2, boxShadow: '0 6px 16px rgba(242,117,34,0.35)' },
  menu: { position: 'absolute', left: space.xl, right: space.xl, alignItems: 'center' },
  menuGlass: { width: '100%', maxWidth: 360, borderRadius: radius.card, paddingHorizontal: space.lg },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  menuIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  hair: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
