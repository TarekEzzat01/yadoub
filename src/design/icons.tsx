import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { I18nManager, Platform, View } from 'react-native';
import { isRTL } from '../i18n';

const hidden = Platform.OS === 'web' ? ({ 'aria-hidden': true } as object) : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/** Line icon set, 24px grid, stroke 1.8. Directional icons flip in RTL. */
const P: Record<string, (c: string) => React.ReactNode> = {
  home: () => <Path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  list: () => <Path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  chart: () => <Path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  calendar: () => (
    <>
      <Rect x={3} y={5} width={18} height={16} rx={2} />
      <Path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  settings: () => (
    <>
      <Circle cx={12} cy={12} r={3} />
      <Path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
    </>
  ),
  bell: () => (
    <>
      <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
      <Path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  chevron: () => <Path d="M9 6l6 6-6 6" />,
  back: () => <Path d="M15 6l-6 6 6 6" />,
  plus: () => <Path d="M12 5v14M5 12h14" />,
  check: () => <Path d="M5 12l5 5 9-10" />,
  close: () => <Path d="M6 6l12 12M18 6L6 18" />,
  search: () => (
    <>
      <Circle cx={11} cy={11} r={7} />
      <Path d="M20 20l-3.5-3.5" />
    </>
  ),
  cart: () => (
    <>
      <Path d="M3 4h2l2.4 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 7H6" />
      <Circle cx={9} cy={19} r={1.5} />
      <Circle cx={17} cy={19} r={1.5} />
    </>
  ),
  fork: () => <Path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-3 4-3 7h3v11" />,
  bag: () => (
    <>
      <Path d="M5 8h14l-1 12H6z" />
      <Path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </>
  ),
  car: () => (
    <>
      <Path d="M5 16v-5l2-5h10l2 5v5" />
      <Path d="M3 16h18v3H3z" />
    </>
  ),
  fuel: () => <Path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3M7 8h4" />,
  shirt: () => <Path d="M8 3l-5 3 2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z" />,
  device: () => (
    <>
      <Rect x={6} y={2} width={12} height={20} rx={2} />
      <Path d="M11 18h2" />
    </>
  ),
  pill: () => <Path d="M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 10l7 7" />,
  bolt: () => <Path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  repeat: () => <Path d="M17 2l3 3-3 3M3 11V9a4 4 0 0 1 4-4h13M7 22l-3-3 3-3M21 13v2a4 4 0 0 1-4 4H4" />,
  id: () => (
    <>
      <Rect x={3} y={5} width={18} height={14} rx={2} />
      <Circle cx={9} cy={12} r={2} />
      <Path d="M14 10h4M14 14h3" />
    </>
  ),
  send: () => <Path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />,
  book: () => <Path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z" />,
  ticket: () => <Path d="M3 8a2 2 0 0 0 0 4v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4a2 2 0 0 0 0-4V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z" />,
  plane: () => <Path d="M10 21l2-7-7-3V9l7 2V5a2 2 0 0 1 4 0v6l7-2v2l-7 3 2 7-4-2z" />,
  receipt: () => <Path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6" />,
  cash: () => (
    <>
      <Rect x={2} y={6} width={20} height={12} rx={2} />
      <Circle cx={12} cy={12} r={2.5} />
    </>
  ),
  arrows: () => <Path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />,
  card: () => (
    <>
      <Rect x={2} y={5} width={20} height={14} rx={2} />
      <Path d="M2 10h20" />
    </>
  ),
  arrowDown: () => <Path d="M12 4v16M5 13l7 7 7-7" />,
  dots: () => <Path d="M5 12h.01M12 12h.01M19 12h.01" />,
  lock: () => (
    <>
      <Rect x={4} y={10} width={16} height={11} rx={2} />
      <Path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
  shield: () => <Path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  sparkle: () => <Path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" />,
  play: () => (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M10 8.5v7l6-3.5z" />
    </>
  ),
  backspace: () => (
    <>
      <Path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z" />
      <Path d="M12 9.5l5 5M17 9.5l-5 5" />
    </>
  ),
  question: () => (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01" />
    </>
  ),
};

const DIRECTIONAL = new Set(['chevron', 'back', 'send', 'arrows']);

export type IconName = keyof typeof P;

export function Icon({ name, size = 22, color = '#15191C', strokeWidth = 1.8 }: { name: string; size?: number; color?: string; strokeWidth?: number }) {
  const draw = P[name] ?? P.dots;
  const flip = DIRECTIONAL.has(name) && (Platform.OS === 'web' ? isRTL() : I18nManager.isRTL);
  return (
    <View {...hidden} pointerEvents="none">
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={flip ? { transform: [{ scaleX: -1 }] } : undefined}
    >
      {draw(color)}
    </Svg>
    </View>
  );
}
