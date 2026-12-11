import { ProfileSectionCard } from "@/components/alumni/profile-section-card";
import type { AlumnProfile } from "@/components/alumni/alumni-profile-view";
import { IconRow } from "@/components/ui/icon-row";
import { Text } from "@/components/ui/text";
import { openDiscordUser, openEmail, openWithFallback } from "@/lib/contact";
import { useThemeColors } from "@/lib/theme";
import { ALUMN_SINCE_LABEL, formatAlumnSince, getProfileContacts } from "@pkka/domain";
import { DiscordIcon, GithubIcon, LinkedinIcon } from "@pkka/icons/native";
import { BookOpen, CalendarCheck, GraduationCap, Mail } from "lucide-react-native";
import { Pressable, View } from "react-native";

type ProfileDetailsProps = {
  profile: AlumnProfile;
};

function ContactRow({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="link"
      accessibilityLabel={label}
      onPress={onPress}
      className="flex-row items-center gap-3 active:opacity-70"
    >
      {icon}
      <Text className="text-accent flex-1 text-sm font-semibold underline">{label}</Text>
    </Pressable>
  );
}

export function ProfileDetails({ profile }: ProfileDetailsProps) {
  const theme = useThemeColors();
  const { email, discordId, linkedinUrl, githubUrl } = getProfileContacts(profile);
  const alumnSince = formatAlumnSince(profile.alumnSince);
  const hasStudies = !!(profile.fieldOfStudy || profile.graduationYear || alumnSince);

  return (
    <>
      {hasStudies ? (
        <ProfileSectionCard title="Studia">
          <View className="gap-4">
            {profile.fieldOfStudy ? (
              <StudyRow icon={BookOpen} label="Kierunek" value={profile.fieldOfStudy} />
            ) : null}
            {profile.graduationYear ? (
              <StudyRow
                icon={GraduationCap}
                label="Rok ukończenia"
                value={String(profile.graduationYear)}
              />
            ) : null}
            {alumnSince ? (
              <StudyRow icon={CalendarCheck} label={ALUMN_SINCE_LABEL} value={alumnSince} />
            ) : null}
          </View>
        </ProfileSectionCard>
      ) : null}

      {email || discordId || linkedinUrl || githubUrl ? (
        <ProfileSectionCard title="Kontakt">
          <View className="gap-4">
            {email ? (
              <ContactRow
                label={email}
                icon={<Mail size={16} color={theme.mutedForeground} />}
                onPress={() => openEmail(email)}
              />
            ) : null}
            {discordId ? (
              <ContactRow
                label="Discord"
                icon={<DiscordIcon size={16} color={theme.mutedForeground} />}
                onPress={() => openDiscordUser(discordId)}
              />
            ) : null}
            {linkedinUrl ? (
              <ContactRow
                label="LinkedIn"
                icon={<LinkedinIcon size={16} />}
                onPress={() => openWithFallback(linkedinUrl, linkedinUrl)}
              />
            ) : null}
            {githubUrl ? (
              <ContactRow
                label="GitHub"
                icon={<GithubIcon size={16} color={theme.foreground} />}
                onPress={() => openWithFallback(githubUrl, githubUrl)}
              />
            ) : null}
          </View>
        </ProfileSectionCard>
      ) : null}
    </>
  );
}

function StudyRow({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof IconRow>["icon"];
  label: string;
  value: string;
}) {
  const theme = useThemeColors();
  return (
    <IconRow icon={icon} color={theme.mutedForeground}>
      <Text className="text-muted-foreground text-xs">{label}</Text>
      <Text className="text-foreground text-sm">{value}</Text>
    </IconRow>
  );
}
