import { useThemeColors } from "@/lib/theme";
import { useWindowDimensions, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";

const between = (min: number, max: number) => min + Math.random() * (max - min);

const PIECES = Array.from({ length: 80 }, () => ({
  left: between(0, 100),
  size: between(8, 14),
  sway: between(-60, 60),
  spin: between(-900, 900),
  duration: between(2200, 3800),
  delay: between(0, 900),
}));

export function Confetti() {
  const theme = useThemeColors();
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const colors = [theme.primary, theme.accent, theme.mutedForeground];

  if (reducedMotion) return null;

  return (
    <View className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {PIECES.map(({ left, size, sway, spin, duration, delay }, index) => (
        <Animated.View
          key={index}
          style={{
            position: "absolute",
            top: -20,
            left: `${left}%`,
            width: size,
            height: size * 0.6,
            backgroundColor: colors[index % colors.length],
            animationName: {
              to: {
                transform: [
                  { translateY: height + 40 },
                  { translateX: sway },
                  { rotateZ: `${spin}deg` },
                  { rotateX: `${spin}deg` },
                ],
              },
            },
            animationDuration: duration,
            animationDelay: delay,
            animationTimingFunction: "linear",
            animationFillMode: "forwards",
          }}
        />
      ))}
    </View>
  );
}
