import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, useReducedMotion } from 'react-native-reanimated';
import { spring } from '../design/motion';

const APressable = Animated.createAnimatedComponent(Pressable);

/** Every tappable surface: spring scale-down on press (< 150ms feedback). */
export function PressableScale({ style, scaleTo = 0.97, children, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number }) {
  const s = useSharedValue(1);
  const reduce = useReducedMotion();
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APressable
      accessibilityRole="button"
      {...rest}
      onPressIn={(e) => {
        if (!reduce) s.value = withSpring(scaleTo, spring.press);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.value = withSpring(1, spring.press);
        rest.onPressOut?.(e);
      }}
      style={[style, a]}
    >
      {children as React.ReactNode}
    </APressable>
  );
}
