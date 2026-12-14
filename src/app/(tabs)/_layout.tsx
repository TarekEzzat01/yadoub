import { Tabs } from 'expo-router';
import { Icon } from '../../design/icons';
import { colors, font } from '../../design/tokens';
import { t } from '../../i18n';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11 },
        tabBarStyle: { borderTopColor: colors.border, backgroundColor: colors.surface, height: 76, paddingTop: 6, paddingBottom: 14 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: ({ color }) => <Icon name="home" color={color as string} /> }} />
      <Tabs.Screen name="transactions" options={{ title: t('tabs.transactions'), tabBarIcon: ({ color }) => <Icon name="list" color={color as string} /> }} />
      <Tabs.Screen name="debts" options={{ title: t('tabs.debts'), tabBarIcon: ({ color }) => <Icon name="calendar" color={color as string} /> }} />
      <Tabs.Screen name="insights" options={{ title: t('tabs.insights'), tabBarIcon: ({ color }) => <Icon name="chart" color={color as string} /> }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarIcon: ({ color }) => <Icon name="settings" color={color as string} /> }} />
    </Tabs>
  );
}
