import { AlumniProfileView } from "@/components/alumni/alumni-profile-view";
import { RequireAlumni, useIsAlumni } from "@/components/auth/require-alumni";
import { StackHeader } from "@/components/ui/stack-header";
import { ScreenState } from "@/components/ui/screen-state";
import { useGetAlumniProfile } from "@pkka/api";
import { screenStateFrom } from "@pkka/domain";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, ScrollView, View } from "react-native";

export default function AlumnDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isAlumni = useIsAlumni();
  // The guard below only redirects once rendered, so skip the request a
  // non-alumni would just get a 403 for.
  const { data, isPending, error, refetch } = useGetAlumniProfile(id ?? "", {
    query: { enabled: !!id && isAlumni },
  });
  const profile = data?.status === 200 ? data.data : undefined;
  const kind = screenStateFrom(error);

  return (
    <RequireAlumni>
      <View className="bg-background flex-1">
        <StackHeader title="Profil alumna" />
        {isPending ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator />
          </View>
        ) : profile ? (
          <ScrollView contentContainerClassName="px-4 py-8" showsVerticalScrollIndicator={false}>
            <AlumniProfileView profile={profile} />
          </ScrollView>
        ) : (
          <ScreenState
            kind={kind}
            entity="alumn"
            onRetry={kind === "error" ? () => void refetch() : undefined}
            backLabel="Wróć do alumnów"
            onBack={() => router.replace("/(drawer)/(tabs)/alumni")}
          />
        )}
      </View>
    </RequireAlumni>
  );
}
