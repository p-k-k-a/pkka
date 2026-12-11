import { ProfileEditForm } from "@/components/profile/profile-edit-form";
import { StackHeader } from "@/components/ui/stack-header";
import { View } from "react-native";

export default function ProfileEditScreen() {
  return (
    <View className="flex-1 bg-background">
      <StackHeader title="Edytuj profil" />
      <ProfileEditForm />
    </View>
  );
}
