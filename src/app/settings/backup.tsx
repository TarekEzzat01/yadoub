import { useEffect, useState } from 'react';
import { ScrollView, View, StyleSheet, TextInput, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Clipboard from 'expo-clipboard';
import { Text, Row, Stack, Button } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, font } from '../../design/tokens';
import { haptic } from '../../design/haptics';
import { tr, isRTL } from '../../i18n';
import { useData } from '../../data/store';
import * as R from '../../data/repo';
import { backend } from '../../services/backend';
import { setupBackupKey, backupNow, restore } from '../../services/backup';
import { ScreenHeader } from '../../components/ScreenHeader';
import { showToast } from '../../components/CaptureToast';

type Phase = 'loading' | 'unconfigured' | 'signedOut' | 'noKey' | 'showCode' | 'ready';

/** Encrypted backup. The key is derived from a recovery code the user keeps; the server only sees ciphertext. */
export default function Backup() {
  const insets = useSafeAreaInsets();
  const { db, mutate } = useData();
  const [phase, setPhase] = useState<Phase>('loading');
  const [code, setCode] = useState('');
  const [restoreCode, setRestoreCode] = useState('');
  const [busy, setBusy] = useState(false);
  const last = R.getSetting(db, 'backup_last_at');

  useEffect(() => {
    (async () => {
      if (!backend.configured) return setPhase('unconfigured');
      if (!(await backend.currentUserId())) return setPhase('signedOut');
      setPhase(R.getSetting(db, 'backup_enabled') === '1' ? 'ready' : 'noKey');
    })();
  }, [db]);

  const signInApple = async () => {
    try {
      const cred = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL] });
      if (!cred.identityToken) return;
      await backend.signInWithApple(cred.identityToken);
      setPhase('noKey');
    } catch {
      showToast({ title: tr({ ar: 'تعذّر تسجيل الدخول', en: 'Sign-in failed' }), tone: 'alert' });
    }
  };

  const enable = async () => {
    setBusy(true);
    try {
      setCode(await setupBackupKey());
      setPhase('showCode');
    } finally {
      setBusy(false);
    }
  };

  const runBackup = async () => {
    setBusy(true);
    try {
      const r = await backupNow(db);
      mutate((d) => {
        R.setSetting(d, 'backup_enabled', '1');
        R.setSetting(d, 'backup_last_at', r.uploadedAt);
      });
      haptic.success();
      showToast({ title: tr({ ar: 'تم حفظ نسخة مشفرة', en: 'Encrypted backup saved' }) });
      setPhase('ready');
    } catch {
      showToast({ title: tr({ ar: 'لم تُحفظ النسخة. حاول مرة أخرى.', en: 'Backup failed. Try again.' }), tone: 'alert' });
    } finally {
      setBusy(false);
    }
  };

  const runRestore = async () => {
    setBusy(true);
    try {
      const json = await restore(restoreCode, db);
      if (json) mutate(() => null);
      showToast({ title: json ? tr({ ar: 'وجدنا نسختك', en: 'Backup found' }) : tr({ ar: 'لا توجد نسخة على هذا الحساب', en: 'No backup on this account' }) });
    } catch {
      showToast({ title: tr({ ar: 'رمز الاسترجاع غير صحيح', en: 'Recovery code is wrong' }), tone: 'alert' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }} keyboardShouldPersistTaps="handled">
      <ScreenHeader title={tr({ ar: 'النسخة الاحتياطية', en: 'Backup' })} subtitle={tr({ ar: 'إذا غيّرت جوالك، تعود بياناتك كما هي.', en: 'Change phones and get everything back.' })} />

      <View style={styles.diagram}>
        {[
          { icon: 'device', ar: 'جوالك', en: 'Your phone' },
          { icon: 'lock', ar: 'تُشفَّر هنا', en: 'Encrypted here' },
          { icon: 'shield', ar: 'الخادم يرى ملفًا مقفلًا', en: 'Server sees a locked file' },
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

      {phase === 'unconfigured' ? (
        <Text variant="callout" tone="secondary">
          {tr({ ar: 'ستعمل النسخة الاحتياطية فور ربط الخادم.', en: 'Backup turns on once the server is connected.' })}
        </Text>
      ) : null}

      {phase === 'signedOut' ? (
        <Stack gap={space.sm}>
          {Platform.OS === 'ios' ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={radius.lg}
              style={{ height: 52 }}
              onPress={signInApple}
            />
          ) : null}
          <Text variant="caption" tone="secondary" style={{ textAlign: 'center' }}>
            {tr({ ar: 'تسجيل الدخول مطلوب للنسخة الاحتياطية فقط. التطبيق يعمل بدونه.', en: 'Sign-in is only needed for backup. The app works without it.' })}
          </Text>
        </Stack>
      ) : null}

      {phase === 'noKey' ? <Button label={tr({ ar: 'فعّل النسخة الاحتياطية', en: 'Turn on backup' })} onPress={enable} disabled={busy} /> : null}

      {phase === 'showCode' ? (
        <View style={styles.codeBox}>
          <Text variant="headline">{tr({ ar: 'هذا رمز الاسترجاع الخاص بك', en: 'Your recovery code' })}</Text>
          <Text style={styles.code} selectable accessibilityLabel={code.split('').join(' ')}>
            {code}
          </Text>
          <Text variant="footnote" tone="alertInk">
            {tr({ ar: 'احفظه في مكان آمن. بدونه لن تستطيع استرجاع نسختك على جوال جديد، ولن نستطيع نحن استرجاعه.', en: "Keep it somewhere safe. Without it you can't restore on a new phone, and we can't recover it." })}
          </Text>
          <Row gap={space.sm}>
            <Button label={tr({ ar: 'انسخه', en: 'Copy' })} kind="secondary" onPress={() => Clipboard.setStringAsync(code)} style={{ flex: 1 }} />
            <Button label={tr({ ar: 'حفظته، أنشئ نسخة', en: 'Saved it, back up' })} onPress={runBackup} disabled={busy} style={{ flex: 1 }} />
          </Row>
        </View>
      ) : null}

      {phase === 'ready' ? (
        <Stack gap={space.sm}>
          <Row gap={space.sm}>
            <Icon name="check" size={18} color={colors.accent} />
            <Text variant="callout">
              {last ? tr({ ar: `آخر نسخة: ${new Date(last).toLocaleString()}`, en: `Last backup: ${new Date(last).toLocaleString()}` }) : tr({ ar: 'مفعّلة', en: 'On' })}
            </Text>
          </Row>
          <Button label={tr({ ar: 'أنشئ نسخة الآن', en: 'Back up now' })} onPress={runBackup} disabled={busy} />
        </Stack>
      ) : null}

      {phase === 'noKey' || phase === 'ready' ? (
        <Stack gap={space.sm}>
          <Text variant="headline">{tr({ ar: 'استرجع من نسخة', en: 'Restore' })}</Text>
          <TextInput
            value={restoreCode}
            onChangeText={setRestoreCode}
            autoCapitalize="characters"
            placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
            accessibilityLabel={tr({ ar: 'رمز الاسترجاع', en: 'Recovery code' })}
          />
          <Button label={tr({ ar: 'استرجع', en: 'Restore' })} kind="secondary" onPress={runRestore} disabled={busy || restoreCode.replace(/[^A-Za-z0-9]/g, '').length < 20} />
        </Stack>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  diagram: { flexDirection: 'row', alignItems: 'flex-start', padding: space.lg, borderRadius: radius.xl, backgroundColor: colors.surfaceMuted },
  node: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  codeBox: { gap: space.md, padding: space.lg, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.alertBorder, backgroundColor: colors.alertSoft },
  code: { fontFamily: font.bold, fontSize: 22, letterSpacing: 1, textAlign: 'center', writingDirection: 'ltr', color: colors.text },
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: space.md, fontFamily: font.semibold, fontSize: 16, color: colors.text },
});
