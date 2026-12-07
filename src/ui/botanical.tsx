import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, View, type ImageStyle, type ViewStyle } from 'react-native';
import { COLORS } from './theme';

/** One leaf from the app's own icon, set at a quiet opacity. */
function Leaf({ size, opacity, rotate, style }: { size: number; opacity: number; rotate: string; style: ImageStyle }) {
  return (
    <Image
      source={require('../../assets/leaf.png')}
      accessibilityIgnoresInvertColors
      style={[{ position: 'absolute', width: size, height: (size * 195) / 230, opacity, transform: [{ rotate }] }, style]}
    />
  );
}

/**
 * Soft botanical ground behind a screen: two broad green washes and a few leaves from the app's icon, all
 * at whisper strength so a seller's own plant photos stay the heroes. `lush` is for the home screen, the
 * empty states and the setup walk, where there is room to breathe.
 */
export function Backdrop({ lush = false }: { lush?: boolean }) {
  const k = lush ? 1 : 0.55;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: -140, right: -120, width: 360, height: 360, borderRadius: 180, backgroundColor: COLORS.mossTint, opacity: 0.55 * k }} />
      <View style={{ position: 'absolute', bottom: -160, left: -140, width: 380, height: 380, borderRadius: 190, backgroundColor: COLORS.mossTint, opacity: 0.45 * k }} />
      <Leaf size={190} opacity={0.07 * k} rotate="18deg" style={{ top: 70, right: -46 }} />
      <Leaf size={120} opacity={0.06 * k} rotate="-28deg" style={{ bottom: 150, left: -30 }} />
      {lush ? <Leaf size={84} opacity={0.05} rotate="40deg" style={{ top: 380, left: 24 }} /> : null}
    </View>
  );
}

/** Fades and settles a card in when it is built. Short and still: nothing bounces. */
export function Reveal({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 240, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}

/** A small gear, drawn from plain shapes so it needs no icon library: a ring with eight teeth. */
export function GearIcon({ color, size = 22 }: { color: string; size?: number }) {
  const tooth = { position: 'absolute' as const, left: size * 0.42, top: 0, width: size * 0.16, height: size, borderRadius: size * 0.05, backgroundColor: color };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 45, 90, 135].map((deg) => (
        <View key={deg} style={[tooth, { transform: [{ rotate: `${deg}deg` }] }]} />
      ))}
      <View style={{ width: size * 0.72, height: size * 0.72, borderRadius: size * 0.36, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: size * 0.3, height: size * 0.3, borderRadius: size * 0.15, backgroundColor: COLORS.card }} />
      </View>
    </View>
  );
}
