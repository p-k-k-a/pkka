import { UserAvatar } from "@/components/ui/user-avatar";
import { MentorBadge } from "@/components/alumni/mentor-badge";
import { Button } from "@/components/ui/button";
import { CardLinkTitle } from "@/components/ui/card-link-title";
import { IconRow } from "@/components/ui/icon-row";
import { Text } from "@/components/ui/text";
import { openDiscordUser } from "@/lib/contact";
import { useThemeColors } from "@/lib/theme";
import type { AlumniListItemResponse } from "@pkka/api";
import { ALUMN_EMPTY, alumnName, alumnRoleLabel, graduationYearLabel } from "@pkka/domain";
import { DiscordIcon } from "@pkka/icons/native";
import { router } from "expo-router";
import { Briefcase, GraduationCap, Tags } from "lucide-react-native";
import { Pressable, View } from "react-native";

type AlumniCardProps = {
  alumn: AlumniListItemResponse;
  discordId?: string | null;
};

export function AlumniCard({ alumn, discordId }: AlumniCardProps) {
  const theme = useThemeColors();
  const name = alumnName(alumn);
  const year = graduationYearLabel(alumn.graduationYear);
  const role = alumnRoleLabel(alumn);
  const empty = (text: string) => <Text className="text-muted-foreground text-sm">{text}</Text>;

  return (
    <View className="bg-muted rounded-2xl">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={() => router.push({ pathname: "/alumni/[id]", params: { id: alumn.id } })}
        className="gap-5 p-6 active:opacity-80"
      >
        {alumn.willingToMentor ? <MentorBadge className="self-start" /> : null}

        <View className="flex-row items-center gap-4">
          <UserAvatar imageUrl={alumn.avatarUrl} name={name} />
          <CardLinkTitle className="flex-1">{name}</CardLinkTitle>
        </View>

        <View className="gap-3">
          <IconRow icon={GraduationCap} color={theme.mutedForeground}>
            {year ? (
              <Text className="text-foreground text-sm">{year}</Text>
            ) : (
              empty(ALUMN_EMPTY.year)
            )}
          </IconRow>
          <IconRow icon={Briefcase} color={theme.mutedForeground}>
            {role ? (
              <Text numberOfLines={2} className="text-foreground text-sm">
                {role}
              </Text>
            ) : (
              empty(ALUMN_EMPTY.role)
            )}
          </IconRow>
          <IconRow icon={Tags} color={theme.mutedForeground}>
            {alumn.tags.length > 0 ? (
              <Text numberOfLines={1} className="text-foreground text-sm">
                {alumn.tags.map((tag) => tag.name).join(", ")}
              </Text>
            ) : (
              empty(ALUMN_EMPTY.skills)
            )}
          </IconRow>
        </View>
      </Pressable>
      {discordId ? (
        <Button
          variant="outline"
          className="mx-6 mb-6"
          accessibilityLabel={`Napisz na Discordzie: ${name}`}
          onPress={() => void openDiscordUser(discordId)}
        >
          <DiscordIcon size={18} color={theme.foreground} />
          <Text>Napisz na Discordzie</Text>
        </Button>
      ) : null}
    </View>
  );
}
