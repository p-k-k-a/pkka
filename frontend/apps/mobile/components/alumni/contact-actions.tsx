import { Button } from "@/components/ui/button";
import { DiscordIcon } from "@pkka/icons/native";
import { Text } from "@/components/ui/text";
import type { AlumnProfile } from "@/components/alumni/alumni-profile-view";
import { CONTACT_ACTION_LABELS, getProfileContacts } from "@pkka/domain";
import { callPhone, openDiscordUser, openEmail } from "@/lib/contact";
import { useThemeColors } from "@/lib/theme";
import { Mail, Phone } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

type ContactActionsProps = {
  profile: AlumnProfile;
  children?: ReactNode;
};

export function ContactActions({ profile, children }: ContactActionsProps) {
  const theme = useThemeColors();
  const { email, discordId, phoneNumber } = getProfileContacts(profile);

  const hasButtons = !!discordId || !!email || !!phoneNumber;
  if (!hasButtons && !children) return null;

  return (
    <View className="gap-3">
      {discordId ? (
        <Button size="lg" className="w-full" onPress={() => openDiscordUser(discordId)}>
          <DiscordIcon size={18} color={theme.primaryForeground} />
          <Text>{CONTACT_ACTION_LABELS.discord}</Text>
        </Button>
      ) : null}
      {email ? (
        <Button size="lg" variant="outline" className="w-full" onPress={() => openEmail(email)}>
          <Mail size={18} color={theme.foreground} />
          <Text>{CONTACT_ACTION_LABELS.email}</Text>
        </Button>
      ) : null}
      {phoneNumber ? (
        <Button
          size="lg"
          variant="outline"
          className="w-full"
          accessibilityLabel={`Zadzwoń: ${phoneNumber}`}
          onPress={() => callPhone(phoneNumber)}
        >
          <Phone size={18} color={theme.foreground} />
          <Text>{phoneNumber}</Text>
        </Button>
      ) : null}
      {children}
    </View>
  );
}
