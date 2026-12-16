import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { FloatingTabBar } from '../../components/FloatingTabBar';
import { SetupGate } from '../../components/SetupGate';
import { t } from '../../i18n';

export default function TabsLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Tabs tabBar={(p) => <FloatingTabBar {...p} />} screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
        <Tabs.Screen name="transactions" options={{ title: t('tabs.transactions') }} />
        <Tabs.Screen name="debts" options={{ title: t('tabs.debts') }} />
        <Tabs.Screen name="insights" options={{ title: t('tabs.insights') }} />
      </Tabs>
      {/* UX 1.3: example data + a gate that cannot be closed, until setup starts. */}
      <SetupGate />
    </View>
  );
}
