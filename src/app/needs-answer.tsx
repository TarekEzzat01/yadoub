import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, Row, Button } from '../design/ui';
import { colors, space, radius } from '../design/tokens';
import { tr } from '../i18n';
import { ScreenHeader } from '../components/ScreenHeader';
import { ReviewCardView } from '../components/ReviewCard';
import { PressableScale } from '../components/PressableScale';
import { showToast } from '../components/CaptureToast';
import { useData, useQuery } from '../data/store';
import * as R from '../data/repo';

/** UX 1.3: every open question, oldest first. Seen on screen = read. Clear all = questions only. */
export default function NeedsAnswer() {
  const insets = useSafeAreaInsets();
  const { db, mutate } = useData();
  const cards = useQuery((d) => R.listOpenCards(d));
  const unread = useQuery((d) => R.unreadCardCount(d));
  const [confirm, setConfirm] = useState(false);

  const onViewable = useCallback(
    ({ viewableItems }: { viewableItems: { item: unknown }[] }) => {
      const ids = viewableItems.map((v) => (v.item as { id: string }).id);
      if (ids.length) R.markCardsRead(db, ids, new Date()); // silent: no re-render storm
    },
    [db],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={cards}
        keyExtractor={(c) => c.id}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60, minimumViewTime: 600 }}
        contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.xxxl, gap: space.md }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.sm }}>
            <ScreenHeader title={tr({ ar: 'يحتاج ردّك', en: 'Needs your answer' })} subtitle={unread ? tr({ ar: `${unread} غير مقروء`, en: `${unread} unread` }) : undefined} />
            {cards.length ? (
              <Row gap={space.lg}>
                <PressableScale onPress={() => mutate((d) => R.markCardsRead(d, 'all', new Date()))} accessibilityRole="button" style={styles.link}>
                  <Text variant="calloutStrong" tone="accent">{tr({ ar: 'علّم الكل كمقروء', en: 'Mark all read' })}</Text>
                </PressableScale>
                <PressableScale onPress={() => setConfirm(true)} accessibilityRole="button" style={styles.link}>
                  <Text variant="calloutStrong" style={{ color: colors.danger }}>{tr({ ar: 'احذف الكل', en: 'Clear all' })}</Text>
                </PressableScale>
              </Row>
            ) : null}
            {confirm ? (
              <View style={styles.confirm}>
                <Text variant="callout">
                  {tr({ ar: 'سنحذف الأسئلة فقط. ستبقى العمليات محسوبة بتصنيف «غير مصنّف»، وتجدها بالفلتر في العمليات.', en: 'Only the questions go. Transactions stay counted as «Uncategorized» and can be found with the filter.' })}
                </Text>
                <Row gap={space.sm}>
                  <Button
                    label={tr({ ar: 'احذف الأسئلة', en: 'Clear questions' })}
                    style={{ flex: 1, backgroundColor: colors.danger }}
                    onPress={() => {
                      const n = mutate((d) => R.clearAllCards(d, new Date()));
                      setConfirm(false);
                      showToast({ title: tr({ ar: `حُذفت الأسئلة: ${n}`, en: `${n} questions cleared` }) });
                    }}
                  />
                  <Button label={tr({ ar: 'لا', en: 'Cancel' })} kind="secondary" style={{ flex: 1 }} onPress={() => setConfirm(false)} />
                </Row>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.item, !item.readAt && styles.unread]}>
            {!item.readAt ? <View style={styles.dot} accessibilityLabel={tr({ ar: 'غير مقروء', en: 'Unread' })} /> : null}
            <ReviewCardView card={item} />
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="bodyStrong">{tr({ ar: 'لا توجد أسئلة الآن', en: 'No questions right now' })}</Text>
            <Text variant="footnote" tone="secondary">
              {tr({ ar: 'عندما تكون عملية غير واضحة سنسألك هنا.', en: 'When a transaction is unclear, we ask here.' })}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 44, justifyContent: 'center' },
  confirm: { gap: space.md, padding: space.lg, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.danger },
  item: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border },
  unread: { borderColor: colors.alertBorder, backgroundColor: colors.alertSoft },
  dot: { position: 'absolute', top: 12, end: 12, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.alert, zIndex: 2 },
  empty: { gap: space.xs, padding: space.xl, borderRadius: radius.xl, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, alignItems: 'center' },
});
