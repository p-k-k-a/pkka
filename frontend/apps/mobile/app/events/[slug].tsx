import { EventDetailView } from "@/components/events/event-detail-view";
import { EventParticipationFooter } from "@/components/events/event-participation-footer";
import { StackHeader } from "@/components/ui/stack-header";
import { ScreenState, goToNews } from "@/components/ui/screen-state";
import { useGetEventBySlug } from "@pkka/api";
import { screenStateFrom } from "@pkka/domain";
import { rememberSignUpSource } from "@/lib/signup-source";
import { useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function EventDetailScreen() {
  const { slug, ref } = useLocalSearchParams<{ slug: string; ref?: string }>();

  useEffect(() => rememberSignUpSource(slug, ref), [slug, ref]);

  const { data, error, isError, isPending, refetch } = useGetEventBySlug(slug ?? "", {
    query: { enabled: !!slug },
  });

  const event = data?.data;

  return (
    <View className="flex-1 bg-background">
      <StackHeader title="Szczegóły wydarzenia" />

      {isError ? (
        <ScreenState
          kind={screenStateFrom(error)}
          entity="event"
          onRetry={screenStateFrom(error) === "error" ? () => void refetch() : undefined}
          onBack={goToNews}
        />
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
