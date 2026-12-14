import { Tabs } from 'expo-router';
import { FloatingTabBar } from '../../components/FloatingTabBar';
import { t } from '../../i18n';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <FloatingTabBar {...p} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="transactions" options={{ title: t('tabs.transactions') }} />
      <Tabs.Screen name="debts" options={{ title: t('tabs.debts') }} />
      <Tabs.Screen name="insights" options={{ title: t('tabs.insights') }} />
    </Tabs>
  );
}
