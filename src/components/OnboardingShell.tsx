import { Pressable, ScrollView, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Text, Row, Button } from '../design/ui';
import { colors, space } from '../design/tokens';
import { duration } from '../design/motion';
import { tr } from '../i18n';
import { PressableScale } from './PressableScale';

/** Shared layout for onboarding steps: progress, content, one primary action pinned to the bottom. */
export function OnboardingShell({
  step,
  of = 3,
  eyebrow,
  title,
  body,
  children,
  cta,
  onCta,
  secondary,
  onSecondary,
  ctaDisabled,
  onTitleLongPress,
}: {
  step?: number;
  of?: number;
  eyebrow?: string;
  title: string;
  body?: string;
  children?: React.ReactNode;
  cta: string;
  onCta: () => void;
  secondary?: string;
  onSecondary?: () => void;
  ctaDisabled?: boolean;
  /** Hidden entry (App Review demo mode). */
  onTitleLongPress?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.xl, flexGrow: 1 }}>
        {step ? (
          <Row gap={space.sm} accessibilityLabel={tr({ ar: `خطوة ${step} من ${of}`, en: `Step ${step} of ${of}` })}>
            {Array.from({ length: of }, (_, i) => (
              <View key={i} style={[styles.bar, { backgroundColor: i < step ? colors.accent : colors.borderStrong }]} />
            ))}
            {onSecondary && secondary ? null : (
              <PressableScale onPress={() => router.canGoBack() && router.back()} hitSlop={10} accessibilityRole="link">
                <Text variant="footnote" tone="secondary">
                  {step > 1 ? tr({ ar: 'رجوع', en: 'Back' }) : ' '}
                </Text>
              </PressableScale>
            )}
          </Row>
        ) : null}
        <Animated.View entering={FadeInDown.duration(duration.slow)} style={{ gap: space.sm }}>
          {eyebrow ? (
            <Text variant="footnote" tone="accent" style={{ fontFamily: 'IBMPlexSansArabic_600SemiBold' }}>
              {eyebrow}
            </Text>
          ) : null}
          <Pressable onLongPress={onTitleLongPress} delayLongPress={800} disabled={!onTitleLongPress} accessible={false}>
            <Text variant="title1" accessibilityRole="header">
              {title}
            </Text>
          </Pressable>
          {body ? (
            <Text variant="body" tone="secondary">
              {body}
            </Text>
          ) : null}
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(80).duration(duration.slow)} style={{ gap: space.lg }}>
          {children}
        </Animated.View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.md, paddingTop: space.sm, gap: space.sm }}>
        <Button label={cta} onPress={onCta} disabled={ctaDisabled} style={ctaDisabled ? { opacity: 0.4 } : undefined} />
        {secondary && onSecondary ? <Button label={secondary} kind="ghost" onPress={onSecondary} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1, height: 5, borderRadius: 3 },
});
