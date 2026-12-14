import { ScrollView, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Row, Stack, Button } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius } from '../../design/tokens';
import { tr } from '../../i18n';
import { ScreenHeader } from '../../components/ScreenHeader';

/** Encrypted backup (wired to Supabase in M6). The key never leaves the device's Keychain/Keystore. */
export default function Backup() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }}>
      <ScreenHeader title={tr({ ar: 'النسخة الاحتياطية', en: 'Backup' })} subtitle={tr({ ar: 'لو غيّرت موبايلك، ترجع بياناتك زي ما هي.', en: 'Change phones and get everything back.' })} />
      <View style={styles.diagram}>
        {[
          { icon: 'device', ar: 'موبايلك', en: 'Your phone' },
          { icon: 'lock', ar: 'بتتشفر هنا', en: 'Encrypted here' },
          { icon: 'shield', ar: 'السيرفر شايف ملف مقفول', en: 'Server sees a locked file' },
        ].map((n, i) => (
          <Row key={n.icon} gap={space.sm} style={{ flex: 1 }}>
            <Stack gap={space.xs} style={{ alignItems: 'center', flex: 1 }}>
              <View style={styles.node}>
                <Icon name={n.icon} size={22} color={colors.accent} />
              </View>
              <Text variant="caption" tone="tertiary" style={{ textAlign: 'center' }}>
                {tr(n)}
              </Text>
            </Stack>
            {i < 2 ? <Icon name="chevron" size={16} color={colors.textSecondary} /> : null}
          </Row>
        ))}
      </View>
      <Text variant="callout" tone="tertiary">
        {tr({
          ar: 'المفتاح بيتعمل على موبايلك ويتحفظ في Keychain أو Keystore، ومش بيطلع منه. إحنا مش هنقدر نقرا نسختك حتى لو حبينا.',
          en: 'The key is created on your phone and stored in the Keychain/Keystore. It never leaves. We cannot read your backup even if we wanted to.',
        })}
      </Text>
      <Stack gap={space.sm}>
        <Button label={tr({ ar: 'سجّل بـ Apple وفعّل النسخة', en: 'Sign in with Apple and turn on' })} onPress={() => {}} />
        <Button label={tr({ ar: 'سجّل بـ Google', en: 'Sign in with Google' })} kind="secondary" onPress={() => {}} />
        <Text variant="caption" tone="secondary" style={{ textAlign: 'center' }}>
          {tr({ ar: 'التسجيل مطلوب للنسخة الاحتياطية بس. التطبيق شغال من غيره.', en: 'Sign-in is only needed for backup. The app works without it.' })}
        </Text>
      </Stack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  diagram: { flexDirection: 'row', alignItems: 'flex-start', padding: space.lg, borderRadius: radius.xl, backgroundColor: colors.surfaceMuted },
  node: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});
