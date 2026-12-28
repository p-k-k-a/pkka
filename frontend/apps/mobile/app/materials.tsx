import { RequireSignedIn } from "@/components/auth/require-alumni";
import { MaterialsLibrary } from "@/components/materials/materials-library";
import { StackHeader } from "@/components/ui/stack-header";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";

export default function MaterialsScreen() {
  const { eventId, eventTitle } = useLocalSearchParams<{ eventId?: string; eventTitle?: string }>();

  return (
    <RequireSignedIn>
      <View className="bg-background flex-1">
        <StackHeader title="Materiały" />
        <MaterialsLibrary
          key={eventId ?? "all"}
          initialEvent={eventId ? { id: eventId, title: eventTitle } : undefined}
        />
      </View>
    </RequireSignedIn>
  );
}
