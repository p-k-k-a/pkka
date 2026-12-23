import { Text } from "@/components/ui/text";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const DURATION_MS = 2500;

type Listener = (message: string | null) => void;

let listener: Listener | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

export function toast(message: string) {
  clearTimeout(timer);
  listener?.(message);
  timer = setTimeout(() => listener?.(null), DURATION_MS);
}

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    listener = setMessage;
    return () => {
      listener = null;
    };
  }, []);

  if (!message) return null;

  return (
    <View
      pointerEvents="none"
      className="absolute inset-x-0 items-center px-5"
      style={{ bottom: insets.bottom + 24 }}
    >
      <Animated.View
        key={message}
        entering={FadeInDown.duration(180)}
        exiting={FadeOutDown.duration(150)}
        accessibilityLiveRegion="polite"
        className="bg-foreground rounded-full px-5 py-3"
      >
        <Text className="text-background text-sm font-medium">{message}</Text>
      </Animated.View>
    </View>
  );
}
