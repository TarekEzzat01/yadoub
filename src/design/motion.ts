import { Easing } from 'react-native-reanimated';

/** Motion tokens — every animation draws from here. */
export const duration = { fast: 150, base: 250, slow: 400, count: 700 } as const;
export const spring = {
  press: { damping: 18, stiffness: 220, mass: 0.6 },
  card: { damping: 20, stiffness: 140 },
  settle: { damping: 26, stiffness: 180 },
} as const;
export const easing = {
  out: Easing.bezier(0.22, 1, 0.36, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
} as const;
export const stagger = { step: 40, max: 6 } as const;
