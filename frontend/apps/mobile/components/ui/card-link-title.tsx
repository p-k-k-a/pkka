import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { ChevronRight } from "lucide-react-native";
import { View } from "react-native";

type CardLinkTitleProps = {
  children: string;
  className?: string;
  titleClassName?: string;
};

function CardLinkTitle({ children, className, titleClassName }: CardLinkTitleProps) {
  const theme = useThemeColors();
  return (
    <View className={cn("flex-row items-start gap-3", className)}>
      <Text
        numberOfLines={2}
        role="heading"
        aria-level={3}
        className={cn(
          "font-heading text-foreground flex-1 text-lg font-semibold leading-snug",
          titleClassName,
        )}
      >
        {children}
      </Text>
      <View className="pt-[3px]" aria-hidden>
        <ChevronRight size={20} color={theme.mutedForeground} />
      </View>
    </View>
  );
}

export { CardLinkTitle };
