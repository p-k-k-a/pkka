import { MentorBadge } from "@/components/alumni/mentor-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Text } from "@/components/ui/text";
import type { AlumnProfile } from "@/components/alumni/alumni-profile-view";
import { useThemeColors } from "@/lib/theme";
import { alumnName } from "@pkka/domain";
import { EyeOff } from "lucide-react-native";
import { View } from "react-native";

type ProfileHeroProps = {
  profile: AlumnProfile;
  /** The viewer's own profile: shown in full, even what the owner hides from others. */
  own?: boolean;
};

export function ProfileHero({ profile, own = false }: ProfileHeroProps) {
  const theme = useThemeColors();
  const name = alumnName(profile);

  return (
    <View className="w-full items-center gap-3">
      {(own || profile.visibility.name) && name ? (
        <>
          <View className="relative mb-3">
            <UserAvatar imageUrl={profile.avatarUrl} name={name} size="xl" />
            {profile.willingToMentor ? (
              <View className="absolute -bottom-3 -left-12 -right-12 items-center">
                <MentorBadge className="border-2 border-background px-2.5 py-0.5" />
              </View>
            ) : null}
          </View>
          <Text
            role="heading"
            aria-level="1"
            className="font-heading w-full text-foreground text-center text-[33px] font-semibold leading-tight tracking-tight"
          >
            {name}
          </Text>
        </>
      ) : profile.willingToMentor ? (
        <MentorBadge />
      ) : null}
      {own && !profile.visibility.name ? (
        <View className="flex-row items-center gap-1.5">
          <EyeOff size={13} color={theme.mutedForeground} />
          <Text className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Imię i nazwisko ukryte przed innymi
          </Text>
        </View>
      ) : null}
      {profile.currentPosition || profile.company ? (
        <Text className="w-full text-center text-lg text-muted-foreground">
          {profile.currentPosition}
          {profile.currentPosition && profile.company ? " @ " : ""}
          {profile.company ? (
            <Text className="text-lg font-semibold text-foreground">{profile.company}</Text>
          ) : null}
        </Text>
      ) : null}
    </View>
  );
}
