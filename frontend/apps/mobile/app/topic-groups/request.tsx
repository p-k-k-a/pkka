import { RequireAlumni } from "@/components/auth/require-alumni";
import { TopicGroupRequestForm } from "@/components/topic-groups/request-form";
import { StackHeader } from "@/components/ui/stack-header";
import { View } from "react-native";

export default function TopicGroupRequestScreen() {
  return (
    <RequireAlumni>
      <View className="bg-background flex-1">
        <StackHeader title="Nowa grupa tematyczna" />
        <TopicGroupRequestForm />
      </View>
    </RequireAlumni>
  );
}
