import type { LayoutChangeEvent } from "react-native";
import { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";

/** The page scrolls under the bar by this much, so that it shows behind the rounded corners. */
export const HEADER_RADIUS = 18;

/** Links a scrolling page to its ScreenHeader, which gets a bottom line once PageHeader scrolls away. */
export function useHeaderScroll() {
  const scrollY = useSharedValue(0);
  const headerBottom = useSharedValue(Infinity);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });
  const onHeaderLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    headerBottom.set(layout.y + layout.height - HEADER_RADIUS);

  return { scrollY, headerBottom, onScroll, onHeaderLayout };
}

export type HeaderScroll = ReturnType<typeof useHeaderScroll>;
