import { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Paywall } from '../components/Paywall';
import { Text, Row, Button } from '../design/ui';
import { colors, space, radius } from '../design/tokens';
import { tr } from '../i18n';
import { useData } from '../data/store';
import { deleteEverything } from '../services/wipe';
import { showToast } from '../components/CaptureToast';
import { track } from '../services/analytics';
import { useEntitlement } from '../services/purchases/EntitlementProvider';

/** Entitlement ended: data kept, capture keeps running. Only subscribe / restore / delete / legal (AC10.5). */
export default function Locked() {
  const { db, refresh } = useData();
  const { state } = useEntitlement();
  const [confirm, setConfirm] = useState(false);
  useEffect(() => track('locked_open'), []);
  const wipe = async () => {
    const r = await deleteEverything(db);
    refresh();
    showToast({
      title: tr({ ar: 'حُذف كل شيء', en: 'Everything was deleted' }),
      subtitle: r.server === 'pending' ? tr({ ar: 'ستُحذف نسخة الخادم فور عودة الاتصال بالإنترنت', en: 'The server copy goes as soon as you are online' }) : undefined,
    });
    router.replace('/onboarding');
  };
  return (
    <View style={{ flex: 1 }}>
      {/* Never subscribed (e.g. App Review demo code) → the trial page, not "your subscription ended". */}
      <Paywall mode={state.status === 'locked' && !state.hadAccess ? 'onboarding' : 'locked'} onActive={() => router.replace('/')} onDelete={() => setConfirm(true)} />
      {confirm ? (
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text variant="headline">{tr({ ar: 'هل نحذف كل بياناتك؟', en: 'Delete all your data?' })}</Text>
          <Text variant="callout" tone="tertiary">
            {tr({
              ar: 'سنحذف كل العمليات والخطط والإعدادات من الجوال ومن الخادم. أما الاشتراك نفسه فيُلغى من المتجر فقط.',
              en: 'This deletes every transaction, plan and setting on this phone and our server. The subscription itself is cancelled only in the store.',
            })}
          </Text>
          <Row gap={space.sm}>
            <Button label={tr({ ar: 'احذف نهائيًا', en: 'Delete for good' })} onPress={wipe} style={{ flex: 1, backgroundColor: colors.danger }} />
            <Button label={tr({ ar: 'لا', en: 'Cancel' })} kind="secondary" onPress={() => setConfirm(false)} style={{ flex: 1 }} />
          </Row>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.xxxl, gap: space.md, padding: space.lg, borderRadius: radius.xl, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, boxShadow: '0 8px 30px rgba(21,25,28,0.18)' },
});
