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
import { BACKUP_ENABLED } from '../../config';
import { canEnableLock } from '../../components/AppLock';
import { useEntitlement } from '../../services/purchases/EntitlementProvider';
import { deleteEverything } from '../../services/wipe';
import type { BankCode } from '../../core/types';

export default function Settings() {
  const insets = useSafeAreaInsets();
  const { db, mutate, refresh } = useData();
  const s = useQuery((db) => ({
    salaryDay: R.getNumber(db, R.SettingKeys.salaryDay),
    salaryH: R.getNumber(db, R.SettingKeys.salaryH),
    banks: JSON.parse(R.getSetting(db, R.SettingKeys.banks) ?? '[]') as BankCode[],
    offers: R.offersAllowed(db),
    ai: R.aiAllowed(db),
    lock: R.getSetting(db, R.SettingKeys.appLock) === '1',
    reminders: R.getSetting(db, R.SettingKeys.installmentReminders) !== '0',
  }));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { state: ent } = useEntitlement();
  const subLabel = ent.status !== 'active' ? '' : ent.period === 'trial' ? tr({ ar: 'تجربة', en: 'Trial' }) : tr({ ar: 'فعّال', en: 'Active' });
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
    const r = await deleteEverything(db);
    refresh();
    haptic.success();
    showToast({
      title: tr({ ar: 'حُذف كل شيء', en: 'Everything was deleted' }),
      subtitle: r.server === 'pending' ? tr({ ar: 'ستُحذف نسخة الخادم فور عودة الاتصال بالإنترنت', en: 'The server copy goes as soon as you are online' }) : undefined,
    });
    router.replace('/onboarding');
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

      <Section title={tr({ ar: 'الاشتراك', en: 'Subscription' })}>
        <SettingRow icon="sparkle" label={tr({ ar: 'اشتراك يادوب', en: 'Yadoub subscription' })} value={subLabel} onPress={() => router.push('/settings/subscription')} last />
      </Section>

      <Section title={tr({ ar: 'شهرك', en: 'Your month' })}>
        <SettingRow icon="cash" label={tr({ ar: 'الراتب ويومه', en: 'Salary & payday' })} value={s.salaryH ? `${formatAmount(s.salaryH, { decimals: 0 })} · ${tr({ ar: 'يوم', en: 'day' })} ${s.salaryDay}` : tr({ ar: 'غير محدد', en: 'Not set' })} onPress={() => router.push('/settings/salary')} />
        <SettingRow
          icon="calendar"
          label={tr({ ar: 'التواريخ بالهجري', en: 'Hijri dates' })}
          sub={tr({ ar: 'تقويم أم القرى', en: 'Umm al-Qura calendar' })}
          trailing={
            <Host matchContents>
              <Switch value={hijri} onValueChange={toggleHijri} />
            </Host>
          }
          last
        />
      </Section>

      <Section title={tr({ ar: 'التنبيهات', en: 'Reminders' })} footer={tr({ ar: 'الساعة 7 مساءً قبل موعد القسط بيوم. التنبيهات على جوالك فقط.', en: 'At 7 pm the day before an installment is due. Reminders live on your phone only.' })}>
        <SettingRow
          icon="calendar"
          label={tr({ ar: 'نبّهني قبل الأقساط', en: 'Remind me before installments' })}
          trailing={
            <Host matchContents>
              <Switch value={s.reminders} onValueChange={(v) => mutate((db) => R.setSetting(db, R.SettingKeys.installmentReminders, v ? '1' : '0'))} />
            </Host>
          }
          last
        />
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

      <Section title={tr({ ar: 'التسجيل التلقائي', en: 'Auto-logging' })} footer={tr({ ar: 'تُقرأ رسائلك على جوالك ولا تخرج منه.', en: 'Messages are read on your phone and never leave it.' })}>
        <SettingRow icon="card" label={tr({ ar: 'البنوك التي تتابعها', en: 'Banks you follow' })} value={s.banks.map((b) => BANKS[b]?.nameAr).filter(Boolean).slice(0, 2).join('، ') + (s.banks.length > 2 ? ` +${s.banks.length - 2}` : '')} onPress={() => router.push('/settings/banks')} />
        <SettingRow icon="check" label={tr({ ar: 'حالة التسجيل', en: 'Logging status' })} sub={tr({ ar: 'متى وصلت آخر رسالة ومن أي بنك', en: 'When the last message arrived, and from which bank' })} onPress={() => router.push('/settings/capture')} />
        <SettingRow icon="bolt" label={Platform.OS === 'android' ? tr({ ar: 'صلاحية قراءة الإشعارات', en: 'Notification access' }) : tr({ ar: 'إعداد الاختصار', en: 'Set up the Shortcut' })} onPress={() => router.push('/onboarding/capture')} />
        <SettingRow icon="sparkle" label={tr({ ar: 'الإضافة السريعة بالـ Back Tap', en: 'Quick add with Back Tap' })} sub={tr({ ar: 'نقرتان على ظهر الآيفون', en: 'Double-tap the back of your iPhone' })} onPress={() => router.push('/onboarding/backtap')} last />
      </Section>

      <Section title={tr({ ar: 'البيانات والخصوصية', en: 'Data & privacy' })}>
        {BACKUP_ENABLED ? (
          <SettingRow icon="shield" label={tr({ ar: 'النسخة الاحتياطية المشفرة', en: 'Encrypted backup' })} sub={tr({ ar: 'تُشفَّر على جوالك قبل رفعها', en: 'Encrypted on your phone before upload' })} onPress={() => router.push('/settings/backup')} />
        ) : null}
        <SettingRow icon="lock" label={tr({ ar: 'سياسة الخصوصية', en: 'Privacy policy' })} onPress={() => router.push('/settings/privacy')} />
        <SettingRow
          icon="lock"
          label={tr({ ar: 'قفل بالبصمة أو Face ID', en: 'Lock with Face ID / fingerprint' })}
          sub={tr({ ar: 'ورمز الجوال إذا لم تعمل البصمة', en: 'Phone passcode as a fallback' })}
          trailing={
            <Host matchContents>
              <Switch
                value={s.lock}
                onValueChange={async (v) => {
                  if (v && !(await canEnableLock())) return;
                  mutate((db) => R.setSetting(db, R.SettingKeys.appLock, v ? '1' : '0'));
                }}
              />
            </Host>
          }
        />
        <SettingRow
          icon="question"
          label={tr({ ar: 'فهم الرسائل الغامضة بالذكاء الاصطناعي', en: 'Understand unclear messages with AI' })}
          sub={tr({ ar: 'يُرسل نص منقّح إلى خدمة خارجية (Anthropic) ولا يُحفظ', en: 'Sanitized text goes to an outside service (Anthropic), not stored' })}
          trailing={
            <Host matchContents>
              <Switch value={s.ai} onValueChange={(v) => mutate((db) => R.setConsent(db, 'ai', v, new Date()))} />
            </Host>
          }
        />
        <SettingRow
          icon="sparkle"
          label={tr({ ar: 'عروض في أماكن تصرف فيها', en: 'Offers where you already spend' })}
          sub={tr({
            ar: 'يمكن ليادوب أن يقترح عليك خصومات في الأماكن التي تشتري منها أصلًا. بياناتك لا تُباع، ولا تُرسل إلى أي متجر.',
            en: "Yadoub can suggest discounts at places you already buy from. Your data isn't sold or sent to any store.",
          })}
          trailing={
            <Host matchContents>
              <Switch value={s.offers} onValueChange={toggleOffers} />
            </Host>
          }
        />
        <SettingRow icon="close" label={tr({ ar: 'احذف حسابي وبياناتي', en: 'Delete my account & data' })} danger onPress={() => setConfirmDelete(true)} last />
      </Section>

      {confirmDelete ? (
        <View style={styles.confirm}>
          <Text variant="headline">{tr({ ar: 'متأكد؟', en: 'Are you sure?' })}</Text>
          <Text variant="callout" tone="tertiary">
            {tr({ ar: 'سنحذف كل العمليات والخطط والقواعد والإعدادات من الجوال ومن الخادم. لن نستطيع استرجاعها. أما الاشتراك نفسه فيُلغى من المتجر فقط.', en: 'This deletes every transaction, plan, rule and setting on this phone and our server. It cannot be undone. The subscription itself is cancelled only in the store.' })}
          </Text>
          <Row gap={space.sm}>
            <Button label={tr({ ar: 'احذف كل شيء', en: 'Delete everything' })} onPress={deleteAll} style={{ flex: 1, backgroundColor: colors.danger }} />
            <Button label={tr({ ar: 'لا', en: 'Cancel' })} kind="secondary" onPress={() => setConfirmDelete(false)} style={{ flex: 1 }} />
          </Row>
        </View>
      ) : null}

      {process.env.EXPO_PUBLIC_DEMO === '1' ? (
        <Section title={tr({ ar: 'المعاينة', en: 'Preview' })}>
          <SettingRow icon="play" label={tr({ ar: 'اعرض شاشات الإعداد من البداية', en: 'Replay onboarding' })} onPress={() => router.push('/onboarding')} last />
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
  seg: { padding: 4, marginVertical: space.sm, borderRadius: radius.pill, backgroundColor: colors.track },
  segItem: { flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.surface, boxShadow: '0 1px 3px rgba(21,25,28,0.12)' },
  confirm: { gap: space.md, padding: space.lg, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.danger },
});
