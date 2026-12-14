import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import { Text, Row } from '../design/ui';
import { colors, radius, space } from '../design/tokens';
import { spring } from '../design/motion';
import { ReviewCardView } from './ReviewCard';
import type { ReviewCard } from '../data/schema';
import { t, tr } from '../i18n';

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
        <Text variant="headline">{t('home.needsAnswer')}</Text>
        <View style={styles.count}>
          <Text variant="micro" tone="alertInk">
            {tr({ ar: `${total} أسئلة`, en: `${total} questions` })}
          </Text>
        </View>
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
