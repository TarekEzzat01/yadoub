import { StyleSheet, View } from 'react-native';
import { Host, Switch } from '@expo/ui';
import { Text, Row, Stack } from '../design/ui';
import { colors, space, radius } from '../design/tokens';
import { tr } from '../i18n';
import { useData, useQuery } from '../data/store';
import * as R from '../data/repo';

/**
 * Apple 5.1.2: ask before sharing anything with an outside AI service. Off by default.
 * Off → only on-device templates; unclear messages become "needs an answer" cards.
 */
export function AiConsentCard() {
  const { mutate } = useData();
  const on = useQuery((db) => R.aiAllowed(db));
  return (
    <View style={styles.box}>
      <Row gap={space.md} align="flex-start">
        <Stack gap={space.xs} style={{ flex: 1 }}>
          <Text variant="bodyStrong">{tr({ ar: 'فهم الرسايل الغامضة بالذكاء الاصطناعي', en: 'Understand unclear messages with AI' })}</Text>
          <Text variant="footnote" tone="secondary">
            {tr({
              ar: 'لو رسالة مش واضحة، بنشيل منها رقم الكارت والرصيد والـ IBAN والأسامي والموبايل، وبنبعت الباقي لخدمة ذكاء اصطناعي خارجية (Anthropic) عشان تفهمها. مابيتحفظش. لو قفلته، هنسألك إنت بدل كده.',
              en: 'If a message is unclear, we remove card numbers, balances, IBANs, names and phone numbers, then send the rest to an outside AI service (Anthropic) to read it. Nothing is stored. If off, we ask you instead.',
            })}
          </Text>
        </Stack>
        <Host matchContents>
          <Switch value={on} onValueChange={(v) => mutate((db) => R.setConsent(db, 'ai', v, new Date()))} />
        </Host>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted },
});
