import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import { Text, Row } from '../design/ui';
import { colors, radius, space } from '../design/tokens';
import { spring } from '../design/motion';
import { ReviewCardView } from './ReviewCard';
import type { ReviewCard } from '../data/schema';
import { t, tr } from '../i18n';
import { router } from 'expo-router';
import { PressableScale } from './PressableScale';

/**
 * "Needs an answer" as a deck: one question in front, the edge of the next one behind it.
 * Answering animates the card out and the next one rises into place.
 */
export function ReviewDeck({ cards, total }: { cards: ReviewCard[]; total: number }) {
  if (!cards.length) return null;
  const [top] = cards;
  const behind = Math.min(cards.length - 1, 2);
  return (
    <View>
      <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
        <Text variant="footnote" tone="secondary" accessibilityRole="header">{t('home.needsAnswer')}</Text>
        {total > 1 ? (
          <PressableScale onPress={() => router.push('/needs-answer')} accessibilityRole="link" style={styles.count} hitSlop={12}>
            <Text variant="micro" tone="alertInk">
              {tr({ ar: `+${total - 1} · الكل`, en: `+${total - 1} · All` })}
            </Text>
          </PressableScale>
        ) : null}
      </Row>
      <View style={{ paddingBottom: behind * 6 }}>
        {behind >= 2 ? <View style={[styles.edge, { bottom: 0, marginHorizontal: space.xl }]} /> : null}
        {behind >= 1 ? <View style={[styles.edge, { bottom: behind >= 2 ? 6 : 0, marginHorizontal: space.md, opacity: 0.9 }]} /> : null}
        <Animated.View
          key={top.id}
          entering={FadeInDown.springify().damping(spring.card.damping).stiffness(spring.card.stiffness)}
          exiting={FadeOutUp.duration(180)}
          layout={LinearTransition.springify()}
        >
          <ReviewCardView card={top} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { position: 'absolute', left: 0, right: 0, height: 24, borderRadius: radius.lg, backgroundColor: colors.track, borderCurve: 'continuous' },
  count: { backgroundColor: colors.alertSoft, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
});
