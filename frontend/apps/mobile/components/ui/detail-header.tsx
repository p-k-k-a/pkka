import { HeaderButton, ScreenHeader } from "@/components/ui/screen-header";
import type { HeaderScroll } from "@/lib/header-scroll";
import { useThemeColors } from "@/lib/theme";
import { router } from "expo-router";
import { ArrowLeft } from "lucide-react-native";

export function DetailHeader({ title, scroll }: { title: string; scroll?: HeaderScroll }) {
  const theme = useThemeColors();

  return (
    <ScreenHeader
      title={title}
      scroll={scroll}
      leading={
        <HeaderButton aria-label="Wróć" onPress={() => router.back()}>
          <ArrowLeft size={24} color={theme.foreground} />
        </HeaderButton>
      }
    />
  );
}
