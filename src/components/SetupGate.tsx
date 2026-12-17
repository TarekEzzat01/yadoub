import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Text, Row, Stack, Button } from '../design/ui';
import { colors, space, radius, font } from '../design/tokens';
import { tr } from '../i18n';
import { PressableScale } from './PressableScale';
import { useData, useQuery } from '../data/store';
import { beginSetup, enterReviewMode, setupStage } from '../data/setupFlow';
import { REVIEW_CODE } from '../config';

/**
 * UX 1.3: over the example home, a gate that cannot be closed. «ابدأ الإعداد» clears every example
 * number and opens the setup steps. «عندي رمز مراجعة» (App Review) keeps the example as a demo.
 */
export function SetupGate() {
  const { db, refresh } = useData();
  const stage = useQuery((d) => setupStage(d));
  const [askCode, setAskCode] = useState(false);
  const [code, setCode] = useState('');
  const [bad, setBad] = useState(false);
  if (stage !== 'example') return null;
  return (
    <View style={styles.scrim} accessibilityViewIsModal>
      <View style={styles.sheet}>
        <Stack gap={space.sm}>
          <View style={styles.badge}>
            <Text variant="micro" tone="alertInk">{tr({ ar: 'مثال', en: 'Example' })}</Text>
          </View>
          <Text variant="title3">{tr({ ar: 'هذا شكل يادوب ببيانات مثال', en: 'This is Yadoub with example data' })}</Text>
          <Text variant="callout" tone="secondary">
            {tr({ ar: 'ابدأ الإعداد لنسجّل مصاريفك أنت. ستُحذف الأرقام التي في الخلفية.', en: 'Start setup so we log your own spending. These numbers will be removed.' })}
          </Text>
        </Stack>
        <Button
          label={tr({ ar: 'ابدأ الإعداد · دقيقة واحدة', en: 'Start setup · one minute' })}
          onPress={() => {
            beginSetup(db);
            refresh();
            router.push('/onboarding/banks');
          }}
        />
        {askCode ? (
          <Row gap={space.sm}>
            <TextInput
              value={code}
              onChangeText={(v) => {
                setCode(v);
                setBad(false);
              }}
              autoCapitalize="characters"
              placeholder={tr({ ar: 'رمز المراجعة', en: 'Review code' })}
              accessibilityLabel={tr({ ar: 'رمز المراجعة', en: 'Review code' })}
              style={[styles.code, bad && { borderColor: colors.danger }]}
            />
            <Button
              label={tr({ ar: 'دخول', en: 'Enter' })}
              kind="secondary"
              onPress={() => {
                if (code.trim().toUpperCase() !== REVIEW_CODE) return setBad(true);
                enterReviewMode(db);
                refresh();
              }}
            />
          </Row>
        ) : (
          <PressableScale onPress={() => setAskCode(true)} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'center' }}>
            <Text variant="footnote" tone="secondary" style={{ textDecorationLine: 'underline' }}>
              {tr({ ar: 'لديّ رمز مراجعة', en: 'I have a review code' })}
            </Text>
          </PressableScale>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { gap: space.lg, padding: space.xl, paddingBottom: space.xxxl + space.lg, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: colors.surface },
  badge: { alignSelf: 'flex-start', paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.alertSoft },
  code: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: space.md, fontFamily: font.semibold, fontSize: 16, color: colors.text },
});
