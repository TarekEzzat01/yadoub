import { Easing } from 'react-native-reanimated';

/**
 * Motion tokens — DESIGN.md: fast 150, base 250, sheet 320 cubic-bezier(.2,.8,.2,1),
 * count 900 ease-out-cubic, bar-grow 700 cubic-bezier(.2,.8,.2,1), pop cubic-bezier(.2,1.3,.4,1).
 * Exit faster than enter. Reduce Motion: all animation off (Reanimated respects the system setting).
 */
export const duration = { fast: 150, base: 250, sheet: 320, slow: 400, barGrow: 700, count: 900, exit: 180 } as const;
export const spring = {
  press: { damping: 18, stiffness: 220, mass: 0.6 },
  card: { damping: 20, stiffness: 140 },
  settle: { damping: 26, stiffness: 180 },
} as const;
export const easing = {
  out: Easing.bezier(0.2, 0.8, 0.2, 1),
  sheet: Easing.bezier(0.2, 0.8, 0.2, 1),
  barGrow: Easing.bezier(0.2, 0.8, 0.2, 1),
  pop: Easing.bezier(0.2, 1.3, 0.4, 1),
  count: Easing.out(Easing.cubic),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
} as const;
export const stagger = { step: 40, max: 6 } as const;
