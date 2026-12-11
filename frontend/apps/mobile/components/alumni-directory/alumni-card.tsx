import { UserAvatar } from "@/components/ui/user-avatar";
import { SkillChips } from "@/components/alumni/skill-chips";
import { CardLinkTitle } from "@/components/ui/card-link-title";
import { IconRow } from "@/components/ui/icon-row";
import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import type { AlumniListItemResponse } from "@pkka/api";
import { NOT_PROVIDED, alumnName, alumnRoleLabel, graduationYearLabel } from "@pkka/domain";
import { router } from "expo-router";
import { Briefcase, GraduationCap, Tags } from "lucide-react-native";
import { Pressable, View } from "react-native";

type AlumniCardProps = {
  alumn: AlumniListItemResponse;
};

export function AlumniCard({ alumn }: AlumniCardProps) {
  const theme = useThemeColors();
  const name = alumnName(alumn);
  const year = graduationYearLabel(alumn.graduationYear);
  const role = alumnRoleLabel(alumn);
  const notProvided = <Text className="text-muted-foreground text-sm">{NOT_PROVIDED}</Text>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={() => router.push({ pathname: "/alumni/[id]", params: { id: alumn.id } })}
      className="bg-muted gap-5 rounded-2xl p-6 active:opacity-80"
    >
      <View className="flex-row items-center gap-4">
        <UserAvatar imageUrl={alumn.avatarUrl} name={name} />
        <CardLinkTitle className="flex-1">{name}</CardLinkTitle>
      </View>

      <View className="gap-3">
        <IconRow icon={GraduationCap} color={theme.mutedForeground}>
          {year ? <Text className="text-foreground text-sm">{year}</Text> : notProvided}
        </IconRow>
        <IconRow icon={Briefcase} color={theme.mutedForeground}>
          {role ? <Text className="text-foreground text-sm">{role}</Text> : notProvided}
        </IconRow>
        <IconRow icon={Tags} color={theme.mutedForeground}>
          {alumn.tags.length > 0 ? <SkillChips tags={alumn.tags.slice(0, 3)} /> : notProvided}
        </IconRow>
      </View>
    </Pressable>
  );
}
