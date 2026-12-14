import { useState } from 'react';
import { ScrollView, View, StyleSheet, Platform } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Updates from 'expo-updates';
import { Host, Switch } from '@expo/ui';
import { Text, Row, Stack, Button } from '../../design/ui';
import { Icon } from '../../design/icons';
import { colors, space, radius, minTouch } from '../../design/tokens';
import { haptic } from '../../design/haptics';
import { tr, setLang, getLang, setCalendar, getCalendar, applyDirection, type Lang } from '../../i18n';
import { formatAmount } from '../../core/money';
import { BANKS } from '../../core/parser/banks';
import { useData, useQuery } from '../../data/store';
import * as R from '../../data/repo';
import { PressableScale } from '../../components/PressableScale';
import { Section, SettingRow } from '../../components/Settings';
import { showToast } from '../../components/CaptureToast';
import Constants from 'expo-constants';
import { backend } from '../../services/backend';
import type { BankCode } from '../../core/types';

export default function Settings() {
  const insets = useSafeAreaInsets();
  const { mutate } = useData();
  const s = useQuery((db) => ({
    salaryDay: R.getNumber(db, R.SettingKeys.salaryDay),
    salaryH: R.getNumber(db, R.SettingKeys.salaryH),
    egp: R.getSetting(db, R.SettingKeys.egpRate),
    banks: JSON.parse(R.getSetting(db, R.SettingKeys.banks) ?? '[]') as BankCode[],
    offers: R.offersAllowed(db),
  }));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [hijri, setHijri] = useState(getCalendar() === 'hijri');

  const changeLang = (l: Lang) => {
    if (l === getLang()) return;
    mutate((db) => R.setSetting(db, R.SettingKeys.lang, l));
    setLang(l);
    const { needsReload } = applyDirection(l);
    if (needsReload && Platform.OS !== 'web') Updates.reloadAsync().catch(() => {});
  };

  // Separate, opt-in consent (D-023). Stores version + date. Gates nothing else in the app.
  const toggleOffers = (v: boolean) => {
    haptic.select();
    mutate((db) => R.setConsent(db, 'offers', v, new Date()));
  };

  const toggleHijri = (v: boolean) => {
    setHijri(v);
    setCalendar(v ? 'hijri' : 'gregorian');
    mutate((db) => R.setSetting(db, R.SettingKeys.calendar, v ? 'hijri' : 'gregorian'));
  };

  const deleteAll = async () => {
    // Server first (auth user + encrypted backup), then the phone. Not signed in → nothing on the server.
    if (backend.configured && (await backend.currentUserId())) {
      try {
        await backend.deleteAccount();
      } catch {
        showToast({ title: tr({ ar: 'ماقدرناش نوصل للسيرفر. جرّب تاني.', en: "Couldn't reach the server. Try again." }), tone: 'alert' });
        return;
      }
    }
    mutate((db) => R.wipeAll(db));
    haptic.success();
    showToast({ title: tr({ ar: 'اتمسح كل حاجة', en: 'Everything was deleted' }), subtitle: tr({ ar: 'من الموبايل ومن السيرفر', en: 'From this phone and our server' }) });
    router.replace('/');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.xl }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <PressableScale onPress={() => router.back()} style={styles.round} accessibilityLabel={tr({ ar: 'رجوع', en: 'Back' })}>
          <Icon name="back" size={20} />
        </PressableScale>
      </Row>
      <Text variant="title1" accessibilityRole="header">
        {tr({ ar: 'الإعدادات', en: 'Settings' })}
      </Text>

      {/* Pro */}
      <PressableScale onPress={() => router.push('/paywall')} style={styles.pro}>
        <View style={styles.proMark}>
          <Text variant="headline" tone="onAccent">
            Y
          </Text>
        </View>
        <Stack gap={0} style={{ flex: 1 }}>
          <Text variant="headline" tone="onAccent">
            {tr({ ar: 'يادوب Pro', en: 'Yadoub Pro' })}
          </Text>
          <Text variant="caption" style={{ color: 'rgba(255,255,255,0.75)' }}>
            {tr({ ar: 'لوحة الديون، تنبيهات الأقساط، تسجيل من غير حد', en: 'Debts board, installment alerts, unlimited auto-logging' })}
          </Text>
        </Stack>
        <Icon name="chevron" size={18} color={colors.onAccent} />
      </PressableScale>

      <Section title={tr({ ar: 'الشهر بتاعك', en: 'Your month' })}>
        <SettingRow icon="cash" label={tr({ ar: 'الراتب ويومه', en: 'Salary & payday' })} value={s.salaryH ? `${formatAmount(s.salaryH, { decimals: 0 })} · ${tr({ ar: 'يوم', en: 'day' })} ${s.salaryDay}` : tr({ ar: 'مش محدد', en: 'Not set' })} onPress={() => router.push('/settings/salary')} />
        <SettingRow
          icon="calendar"
          label={tr({ ar: 'التواريخ بالهجري', en: 'Hijri dates' })}
          sub={tr({ ar: 'تقويم أم القرى', en: 'Umm al-Qura calendar' })}
          trailing={
            <Host matchContents>
              <Switch value={hijri} onValueChange={toggleHijri} />
            </Host>
          }
        />
        <SettingRow icon="send" label={tr({ ar: 'سعر الجنيه', en: 'EGP rate' })} sub={tr({ ar: 'للتحويلات لمصر', en: 'For transfers to Egypt' })} value={s.egp ? `1 ر.س = ${s.egp} ج.م` : tr({ ar: 'حدده', en: 'Set it' })} onPress={() => router.push('/settings/salary')} last />
      </Section>

      <Section title={tr({ ar: 'اللغة', en: 'Language' })}>
        <Row style={styles.seg}>
          {(['ar', 'en'] as const).map((l) => (
            <PressableScale key={l} onPress={() => changeLang(l)} accessibilityState={{ selected: getLang() === l }} style={[styles.segItem, getLang() === l && styles.segOn]}>
              <Text variant="calloutStrong" style={{ color: getLang() === l ? colors.text : colors.textSecondary }}>
                {l === 'ar' ? 'العربية' : 'English'}
              </Text>
            </PressableScale>
          ))}
        </Row>
      </Section>

      <Section title={tr({ ar: 'التسجيل الأوتوماتيك', en: 'Auto-logging' })} footer={tr({ ar: 'رسايلك بتتقري على موبايلك. ما بتطلعش منه.', en: 'Messages are read on your phone and never leave it.' })}>
        <SettingRow icon="card" label={tr({ ar: 'البنوك اللي بتابعها', en: 'Banks you follow' })} value={s.banks.map((b) => BANKS[b]?.nameAr).filter(Boolean).slice(0, 2).join('، ') + (s.banks.length > 2 ? ` +${s.banks.length - 2}` : '')} onPress={() => router.push('/settings/banks')} />
        <SettingRow icon="bolt" label={Platform.OS === 'android' ? tr({ ar: 'صلاحية قراءة الإشعارات', en: 'Notification access' }) : tr({ ar: 'إعداد الشورت كات', en: 'Set up the Shortcut' })} onPress={() => router.push('/onboarding/capture')} />
        <SettingRow icon="sparkle" label={tr({ ar: 'الإضافة السريعة بالـ Back Tap', en: 'Quick add with Back Tap' })} sub={tr({ ar: 'لمستين على ضهر الآيفون', en: 'Double-tap the back of your iPhone' })} onPress={() => router.push('/onboarding/backtap')} last />
      </Section>

      <Section title={tr({ ar: 'البيانات والخصوصية', en: 'Data & privacy' })}>
        <SettingRow icon="shield" label={tr({ ar: 'النسخة الاحتياطية المشفرة', en: 'Encrypted backup' })} sub={tr({ ar: 'بتتشفر على موبايلك قبل ما تترفع', en: 'Encrypted on your phone before upload' })} onPress={() => router.push('/settings/backup')} />
        <SettingRow icon="lock" label={tr({ ar: 'سياسة الخصوصية', en: 'Privacy policy' })} onPress={() => router.push('/settings/privacy')} />
        <SettingRow
          icon="sparkle"
          label={tr({ ar: 'عروض على أماكن بتصرف فيها', en: 'Offers where you already spend' })}
          sub={tr({
            ar: 'يادوب يقدر يقترح عليك خصومات في الأماكن اللي بتشتري منها أصلًا. بياناتك مش بتتباع، ولا بتتبعت لأي محل.',
            en: "Yadoub can suggest discounts at places you already buy from. Your data isn't sold or sent to any store.",
          })}
          trailing={
            <Host matchContents>
              <Switch value={s.offers} onValueChange={toggleOffers} />
            </Host>
          }
        />
        <SettingRow icon="close" label={tr({ ar: 'امسح حسابي وبياناتي', en: 'Delete my account & data' })} danger onPress={() => setConfirmDelete(true)} last />
      </Section>

      {confirmDelete ? (
        <View style={styles.confirm}>
          <Text variant="headline">{tr({ ar: 'متأكد؟', en: 'Are you sure?' })}</Text>
          <Text variant="callout" tone="tertiary">
            {tr({ ar: 'هنمسح كل العمليات والخطط والإعدادات من الموبايل، والحساب والنسخة الاحتياطية من السيرفر. مش هنقدر نرجعهم.', en: 'This deletes every transaction, plan and setting on this phone, and your account and backup on our server. It cannot be undone.' })}
          </Text>
          <Row gap={space.sm}>
            <Button label={tr({ ar: 'امسح كل حاجة', en: 'Delete everything' })} onPress={deleteAll} style={{ flex: 1, backgroundColor: colors.danger }} />
            <Button label={tr({ ar: 'لأ', en: 'Cancel' })} kind="secondary" onPress={() => setConfirmDelete(false)} style={{ flex: 1 }} />
          </Row>
        </View>
      ) : null}

      {process.env.EXPO_PUBLIC_DEMO === '1' ? (
        <Section title={tr({ ar: 'المعاينة', en: 'Preview' })}>
          <SettingRow icon="play" label={tr({ ar: 'شوف شاشات الإعداد من الأول', en: 'Replay onboarding' })} onPress={() => router.push('/onboarding')} last />
        </Section>
      ) : null}

      <Text variant="caption" tone="secondary" style={{ textAlign: 'center' }}>
        {`يادوب ${Constants.expoConfig?.version ?? ''}`}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  round: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  pro: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.accentDeep },
  proMark: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  seg: { padding: 4, marginVertical: space.sm, borderRadius: radius.pill, backgroundColor: colors.track },
  segItem: { flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.surface, boxShadow: '0 1px 3px rgba(21,25,28,0.12)' },
  confirm: { gap: space.md, padding: space.lg, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.danger },
});
