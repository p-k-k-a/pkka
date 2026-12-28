import { AlumniProfileView } from "@/components/alumni/alumni-profile-view";
import { ContactToggleButton } from "@/components/alumni/contact-toggle-button";
import { RequireAlumni, useIsAlumni } from "@/components/auth/require-alumni";
import { StackHeader } from "@/components/ui/stack-header";
import { Text } from "@/components/ui/text";
import { ApiError, useGetAlumniProfile, useGetMyProfile } from "@pkka/api";
import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, ScrollView, View } from "react-native";

export default function AlumnDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isAlumni = useIsAlumni();
  // The guard below only redirects once rendered, so skip the request a
  // non-alumni would just get a 403 for.
  const { data, isPending, error } = useGetAlumniProfile(id ?? "", {
    query: { enabled: !!id && isAlumni },
  });
  const profile = data?.status === 200 ? data.data : undefined;
  // The directory lists the viewer too, who cannot be their own contact.
  const { data: myProfile } = useGetMyProfile({ query: { enabled: isAlumni } });
  const myId = myProfile?.data.id;
  // The contact list leaves out alumni who hide their name, so one could not be seen there.
  const canBeContact = !!profile?.visibility.name && !!myId && myId !== profile.id;
  // Every non-2xx throws out of the mutator, so a missing alumn arrives as an
  // ApiError rather than a ProblemDetail on `data`; anything else is a real failure.
  const notFound = error instanceof ApiError && error.status === 404;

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
            <AlumniProfileView
              profile={profile}
              actions={
                canBeContact ? (
                  <ContactToggleButton alumnId={profile.id} isContact={profile.isContact} />
                ) : null
              }
            />
          </ScrollView>
        ) : (
          <View className="flex-1 items-center justify-center px-8">
            <Text className="text-muted-foreground text-center">
              {notFound
                ? "Nie znaleziono profilu alumna."
                : "Nie udało się załadować profilu alumna."}
            </Text>
          </View>
        )}
      </View>
    </RequireAlumni>
  );
}
