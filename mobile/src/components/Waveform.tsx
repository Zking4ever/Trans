import { useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { colors } from "@/lib/theme";

const HEIGHTS = [14, 28, 40, 22, 34, 46, 26, 38, 18, 30, 14];

/** Bars that move while someone is being heard. */
export function Waveform({
  active,
  scale = 1,
  onDark = false,
}: {
  active: boolean;
  scale?: number;
  onDark?: boolean;
}) {
  const [phase] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!active) return;
    const loop = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => {
      loop.stop();
      phase.setValue(0);
    };
  }, [active, phase]);

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ height: 48 * scale, flexDirection: "row", alignItems: "center", gap: 5 * scale }}
    >
      {HEIGHTS.map((height, index) => {
        const peak = ((index * 3) % 8) / 10 + 0.1;
        return (
          <Animated.View
            key={index}
            style={{
              width: 5 * scale,
              height: height * scale,
              borderRadius: 3,
              backgroundColor: onDark ? colors.onInk : height > 32 ? colors.primary : colors.ink,
              opacity: active ? 1 : 0.45,
              transform: [
                {
                  scaleY: phase.interpolate({
                    inputRange: [0, peak, 1],
                    outputRange: [0.55, 1.05, 0.55],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
