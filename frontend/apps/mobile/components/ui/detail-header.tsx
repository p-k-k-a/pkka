import { ScreenHeader } from "@/components/ui/screen-header";
import type { HeaderScroll } from "@/lib/header-scroll";
import { useThemeColors } from "@/lib/theme";
import { ArrowLeft } from "lucide-react-native";
import { Pressable } from "react-native";

type DetailHeaderProps = {
  title: string;
  onBack?: () => void;
  scroll?: HeaderScroll;
};

function DetailHeader({ title, onBack, scroll }: DetailHeaderProps) {
  const theme = useThemeColors();

  return (
    <ScreenHeader
      title={title}
      scroll={scroll}
      leading={
        <Pressable
          onPress={onBack}
          role="button"
          accessibilityLabel="Wróć"
          className="active:bg-foreground/10 size-12 items-center justify-center rounded-full"
        >
          <ArrowLeft size={24} color={theme.foreground} />
        </Pressable>
      }
    />
  );
}

export { DetailHeader };
