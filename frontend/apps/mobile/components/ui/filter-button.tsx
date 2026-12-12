import { Button } from "@/components/ui/button";
import { CountBadge } from "@/components/ui/count-badge";
import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import { SlidersHorizontal } from "lucide-react-native";

export function FilterButton({ count, onPress }: { count: number; onPress: () => void }) {
  const theme = useThemeColors();

  return (
    <Button variant="outline" className="flex-1" onPress={onPress}>
      <SlidersHorizontal size={16} color={theme.foreground} />
      <Text>Filtruj</Text>
      <CountBadge count={count} />
    </Button>
  );
}
