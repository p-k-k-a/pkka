import { Text } from "@/components/ui/text";
import { HEADER_RADIUS, type HeaderScroll } from "@/lib/header-scroll";
import type { ReactNode } from "react";
import { Pressable, View, type PressableProps } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type ScreenHeaderProps = {
  title: string;
  leading: ReactNode;
  /** Set on pages with a PageHeader: the bottom line shows only after it scrolls away. */
  scroll?: HeaderScroll;
};

const CORNERS = {
  borderBottomLeftRadius: HEADER_RADIUS,
  borderBottomRightRadius: HEADER_RADIUS,
};

export function HeaderButton(props: PressableProps) {
  return (
    <Pressable
      role="button"
      className="active:bg-foreground/10 size-12 items-center justify-center rounded-full"
      {...props}
    />
  );
}

export function ScreenHeader({ title, leading, scroll }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const lineVisible = useDerivedValue(
    () => !scroll || scroll.scrollY.get() >= scroll.headerBottom.get(),
  );
  const lineStyle = useAnimatedStyle(() => ({
    opacity: withTiming(lineVisible.get() ? 1 : 0, { duration: 150 }),
  }));

  return (
    <View
      className="bg-muted z-10"
      style={[CORNERS, { paddingTop: insets.top, marginBottom: scroll ? -HEADER_RADIUS : 0 }]}
    >
      <View className="h-14 flex-row items-center px-2">
        {leading}
        <Text
          role="heading"
          aria-level="1"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          className="font-heading text-foreground flex-1 text-center text-[23px] font-semibold tracking-tight"
        >
          {title}
        </Text>
        <View className="size-12" />
      </View>
      {/* A bottom-only border fades out on the corners, so it has all sides and the others sit off screen. */}
      <Animated.View
        className="border-muted-foreground/25 dark:border-border pointer-events-none absolute -inset-x-px -top-px bottom-0 border"
        style={[CORNERS, lineStyle]}
      />
    </View>
  );
}
