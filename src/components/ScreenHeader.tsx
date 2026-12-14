import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Text, Row } from '../design/ui';
import { Icon } from '../design/icons';
import { colors, space, minTouch } from '../design/tokens';
import { tr } from '../i18n';
import { PressableScale } from './PressableScale';

export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: space.md }}>
      <Row>
        <PressableScale onPress={() => router.back()} style={styles.round} accessibilityLabel={tr({ ar: 'رجوع', en: 'Back' })}>
          <Icon name="back" size={20} />
        </PressableScale>
      </Row>
      <View style={{ gap: space.xs }}>
        <Text variant="title1" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="callout" tone="secondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  round: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
});
