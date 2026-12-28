import { Button } from "@/components/ui/button";
import { ContactActions } from "@/components/alumni/contact-actions";
import { ProfileHero } from "@/components/alumni/profile-hero";
import { ProfileContact, ProfileStudies } from "@/components/alumni/profile-details";
import { ProfileSectionCard } from "@/components/alumni/profile-section-card";
import { SkillChips } from "@/components/alumni/skill-chips";
import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import type { AlumniProfileResponse, ProfileResponse } from "@pkka/api";
import { Pencil } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

/**
 * The viewer's own profile (`/api/profiles/me`) and another alumn's public profile
 * (`/api/alumni/{id}`) carry the same fields, so the profile presentation components
 * accept either. Both null out whatever the owner's visibility settings hide.
 */
export type AlumnProfile = ProfileResponse | AlumniProfileResponse;

type AlumniProfileViewProps = {
  profile: AlumnProfile;
  onEdit?: () => void;
  actions?: ReactNode;
};

export function AlumniProfileView({ profile, onEdit, actions }: AlumniProfileViewProps) {
  const theme = useThemeColors();
  return (
    <View className="gap-6">
      {onEdit ? (
        <Button variant="outline" size="sm" className="self-start" onPress={onEdit}>
          <Pencil size={16} color={theme.foreground} />
          <Text>Edytuj profil</Text>
        </Button>
      ) : null}

      <ProfileHero profile={profile} own={onEdit !== undefined} />
      <ContactActions profile={profile}>{actions}</ContactActions>
      <ProfileStudies profile={profile} />
      <ProfileContact profile={profile} />

      {profile.bio ? (
        <ProfileSectionCard title="O mnie">
          <Text className="leading-7 text-muted-foreground">{profile.bio}</Text>
        </ProfileSectionCard>
      ) : null}

      {profile.tags.length > 0 ? (
        <ProfileSectionCard title="Umiejętności">
          <SkillChips tags={profile.tags} />
        </ProfileSectionCard>
      ) : null}
    </View>
  );
}
