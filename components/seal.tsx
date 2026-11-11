import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Image, View } from 'react-native';
import { palette } from '@/constants/theme';

/**
 * Nikao's emblem: the shield of faith with the sword of the Spirit behind it (Ephesians 6:16-17).
 * Art: assets/emblem/shield.svg. The one light on the shield is drawn here, no words:
 * it breathes green while protection is on; it is red and still when it is not.
 */
export function Seal({ ok = true, size = 440 }: { ok?: boolean; size?: number }) {
  const glow = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!ok) return glow.setValue(1);
    let loop: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(Animated.sequence([
        Animated.timing(glow, { toValue: 0.35, duration: 2400, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 1, duration: 2400, useNativeDriver: true }),
      ]));
      loop.start();
    });
    return () => loop?.stop();
  }, [ok, glow]);
  const color = ok ? palette.accent : palette.error;
  const u = size / 480; // one unit of the drawing
  const d = 9 * u;
  return (
    <View style={{ width: 280 * u, height: size }} accessible accessibilityRole="image" accessibilityLabel={ok ? 'Protection is on' : 'Protection is not complete'}>
      <Image source={require('@/assets/emblem/shield.png')} style={{ width: 280 * u, height: size }} />
      <Animated.View style={{ position: 'absolute', left: 140 * u - d / 2, top: 326 * u - d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: color, boxShadow: `0px 0px ${14 * u}px ${2 * u}px ${color}`, opacity: glow }} />
    </View>
  );
}
