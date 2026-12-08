import { LinkedAccounts } from "@/components/account/linked-accounts";
import { ProfileSectionCard } from "@/components/alumni/profile-section-card";
import { DeleteAccount } from "@/components/profile/delete-account";
import { ManageAccount } from "@/components/profile/manage-account";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { useMe } from "@pkka/api";
import { View } from "react-native";

/** Account settings every signed-in user gets, verified or not. */
export function AccountSection() {
  const { data: me } = useMe();

  return (
    <ProfileSectionCard title="Konto">
      <View className="gap-4">
        <Text className="text-muted-foreground text-xs font-semibold uppercase tracking-widest">
          Połączone konta
        </Text>
        <LinkedAccounts />
        <Separator />
        <View className="gap-3">
          <ManageAccount />
          <DeleteAccount accountEmail={me?.data.email} />
        </View>
      </View>
    </ProfileSectionCard>
  );
}
