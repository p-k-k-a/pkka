import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { MENTOR_LABEL } from "@pkka/domain";
import { GraduationCap } from "lucide-react-native";

type MentorBadgeProps = {
  className?: string;
};

export function MentorBadge({ className }: MentorBadgeProps) {
  const theme = useThemeColors();
  return (
    <Badge className={cn("gap-1 rounded-lg px-3 py-1", className)}>
      <GraduationCap size={14} color={theme.primaryForeground} />
      <Text className="text-[11px] font-semibold uppercase tracking-widest">{MENTOR_LABEL}</Text>
    </Badge>
  );
}
