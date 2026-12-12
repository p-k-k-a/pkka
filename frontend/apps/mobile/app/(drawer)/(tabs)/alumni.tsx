import { AlumniDirectory } from "@/components/alumni-directory/alumni-directory";
import { TabHeader } from "@/components/app-menu/tab-header";
import { RequireAlumni } from "@/components/auth/require-alumni";
import { View } from "react-native";

export default function AlumniScreen() {
  return (
    <RequireAlumni>
      <View className="bg-background flex-1">
        <TabHeader title="Alumni" />
        <AlumniDirectory />
      </View>
    </RequireAlumni>
  );
}
