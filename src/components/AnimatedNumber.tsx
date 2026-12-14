import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Text as RNText, type StyleProp, type TextStyle } from 'react-native';
import { formatAmount } from '../core/money';
import { duration } from '../design/motion';

/** Counts from the previous value to the new one (ease-out). Respects reduced motion. */
export function AnimatedNumber({ value, style, decimals = 'auto', prefix = '' }: { value: number; style?: StyleProp<TextStyle>; decimals?: 'auto' | 0 | 2; prefix?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const first = useRef(true);
  useEffect(() => {
    let raf = 0;
    let cancelled = false;
    const start = first.current ? Math.round(value * 0.82) : from.current;
    first.current = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce || start === value) {
        setShown(value);
        from.current = value;
        return;
      }
      const t0 = Date.now();
      const tick = () => {
        const p = Math.min(1, (Date.now() - t0) / duration.count);
        const e = 1 - Math.pow(1 - p, 3);
        setShown(Math.round(start + (value - start) * e));
        if (p < 1) raf = requestAnimationFrame(tick);
        else from.current = value;
      };
      raf = requestAnimationFrame(tick);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return (
    <RNText style={[{ writingDirection: 'ltr', fontVariant: ['tabular-nums'] }, style]} accessibilityLabel={prefix + formatAmount(value)}>
      {prefix}{formatAmount(shown, { decimals: decimals === 'auto' ? (value % 100 === 0 ? 0 : 2) : decimals })}
    </RNText>
  );
}
