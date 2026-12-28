import { EventDetailView } from "@/components/events/event-detail-view";
import { EventParticipationFooter } from "@/components/events/event-participation-footer";
import { StackHeader } from "@/components/ui/stack-header";
import { Text } from "@/components/ui/text";
import { useGetEventBySlug } from "@pkka/api";
import { rememberSignUpSource } from "@/lib/signup-source";
import { useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function EventDetailScreen() {
  const { slug, ref } = useLocalSearchParams<{ slug: string; ref?: string }>();

  useEffect(() => rememberSignUpSource(slug, ref), [slug, ref]);

  const { data, isError, isPending } = useGetEventBySlug(slug ?? "", {
    query: { enabled: !!slug },
  });

  const event = data?.data;

  return (
    <View className="flex-1 bg-background">
      <StackHeader title="Szczegóły wydarzenia" />

      {isError ? (
        <Text className="py-12 text-center text-sm text-muted-foreground">
          Nie udało się załadować wydarzenia.
        </Text>
      ) : isPending ? (
        <ActivityIndicator className="py-12" />
      ) : event ? (
        <>
          <EventDetailView event={event} />
          <EventParticipationFooter event={event} />
        </>
      ) : null}
    </View>
  );
}
