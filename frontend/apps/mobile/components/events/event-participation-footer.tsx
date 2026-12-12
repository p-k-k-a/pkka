import { Button } from "@/components/ui/button";
import { ParticipationMenu } from "@/components/events/participation-menu";
import { Text } from "@/components/ui/text";
import { Icon } from "@/components/ui/icon";
import { useAuth } from "@/lib/auth-context";
import { openWithFallback } from "@/lib/contact";
import { toast } from "@/lib/toast";
import { forgetSignUpSource, savedSignUpSource } from "@/lib/signup-source";
import {
  getGetEventBySlugQueryKey,
  getListEventsQueryKey,
  useCancelEventRegistration,
  useRegisterForEvent,
  EventRegistrationStatus,
  EventType,
  type EventDetailsResponse,
} from "@pkka/api";
import {
  EVENT_ACTION_LABELS,
  eventCalendarLocation,
  eventLeaveConfirm,
  eventRegistrationErrorMessage,
  hasOnlineLink,
  isEventFull,
  isEventPast,
  isEventRegistrationClosed,
  registrationStatusLabel,
  TOAST_COPY,
} from "@pkka/domain";
import { useQueryClient } from "@tanstack/react-query";
import * as Calendar from "expo-calendar";
import { router } from "expo-router";
import { CalendarPlus, Check, Clock, LogOut, Video } from "lucide-react-native";
import { useState } from "react";
import { Alert, Linking, View } from "react-native";

function waitlistDescription(event: EventDetailsResponse) {
  const base = "Dostaniesz miejsce, gdy ktoś zrezygnuje.";
  if (!hasOnlineLink(event.type)) return base;
  if (event.transmissionUrl)
    return `${base} Do tego czasu możesz uczestniczyć w wydarzeniu online.`;
  return event.type === EventType.ONLINE
    ? `${base} Link do spotkania dostaniesz, gdy zwolni się dla Ciebie miejsce.`
    : `${base} Link do spotkania pojawi się, gdy organizator go doda.`;
}

function JoinOnlineMeeting({ url }: { url: string }) {
  return (
    <Button size="lg" onPress={() => void openWithFallback(url, url)}>
      <Icon as={Video} size={18} />
      <Text className="shrink">{EVENT_ACTION_LABELS.joinMeeting}</Text>
    </Button>
  );
}

export function EventParticipationFooter({ event }: { event: EventDetailsResponse }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getGetEventBySlugQueryKey(event.slug) }),
      queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() }),
    ]);

  const register = useRegisterForEvent({ mutation: { onSettled: refresh } });
  const unregister = useCancelEventRegistration({ mutation: { onSettled: refresh } });
  const pending = register.isPending || unregister.isPending;
  const waitlisted = event.registrationStatus === EventRegistrationStatus.WAITLISTED;
  const full = isEventFull(event.seatLimit, event.seatsTaken);
  const closed = isEventRegistrationClosed(event);
  const online = hasOnlineLink(event.type);
  const meetingUrl = online ? event.transmissionUrl : undefined;
  const onlineOnly = waitlisted && Boolean(meetingUrl);

  const onJoin = async () => {
    setError(null);
    try {
      const { data: registration } = await register.mutateAsync({
        eventId: event.id,
        params: { source: savedSignUpSource(event.slug) },
      });
      forgetSignUpSource(event.slug);
      toast(
        registration.status === EventRegistrationStatus.REGISTERED
          ? TOAST_COPY.registered
          : TOAST_COPY.waitlisted,
      );
    } catch (e) {
      setError(eventRegistrationErrorMessage(e, "join"));
    }
  };

  const onLeave = async () => {
    setError(null);
    try {
      await unregister.mutateAsync({ eventId: event.id });
      toast(waitlisted ? TOAST_COPY.leftWaitlist : TOAST_COPY.unregistered);
    } catch (e) {
      setError(eventRegistrationErrorMessage(e, "leave"));
    }
  };

  const confirmLeave = () => {
    const { title, description } = eventLeaveConfirm(waitlisted);
    Alert.alert(title, description, [
      { text: "Anuluj", style: "cancel" },
      {
        text: waitlisted ? EVENT_ACTION_LABELS.leaveWaitlist : EVENT_ACTION_LABELS.leave,
        style: "destructive",
        onPress: () => void onLeave(),
      },
    ]);
  };

  const onAddToCalendar = async () => {
    try {
      const { granted } = await Calendar.requestCalendarPermissionsAsync();
      if (!granted) {
        Alert.alert("Brak dostępu do kalendarza", "Zezwól aplikacji na dostęp w ustawieniach.", [
          { text: "Anuluj", style: "cancel" },
          { text: "Otwórz ustawienia", onPress: () => void Linking.openSettings() },
        ]);
        return;
      }
      await Calendar.createEventInCalendarAsync({
        title: event.title,
        startDate: new Date(event.startsAt),
        endDate: new Date(event.endsAt),
        location: eventCalendarLocation(onlineOnly ? undefined : event.location, meetingUrl),
        // Pictures come as links that expire within the hour; a calendar keeps the notes for good.
        notes: [
          meetingUrl && `Link do spotkania: ${meetingUrl}`,
          withoutPictures(event.fullDescription),
        ]
          .filter(Boolean)
          .join("\n\n"),
      });
    } catch {
      setError("Nie udało się otworzyć kalendarza.");
    }
  };

  const ended = isEventPast(event.endsAt);
  if (ended && !error) return null;

  return (
    <View className="border-border bg-card gap-3 border-t px-5 py-4">
      {error ? (
        <Text className="text-destructive dark:text-foreground text-xs font-semibold">{error}</Text>
      ) : null}

      {ended ? null : closed && !event.registrationStatus ? (
        <Button size="lg" className="w-full" disabled>
          <Text>{EVENT_ACTION_LABELS.registrationClosed}</Text>
        </Button>
      ) : !user ? (
        <Button size="lg" className="w-full" onPress={() => router.push("/login")}>
          <Text>{EVENT_ACTION_LABELS.logInToSignUp}</Text>
        </Button>
      ) : waitlisted ? (
        <View className="gap-3">
          {onlineOnly && meetingUrl ? <JoinOnlineMeeting url={meetingUrl} /> : null}
          <ParticipationMenu
            label={registrationStatusLabel(EventRegistrationStatus.WAITLISTED)}
            icon={Clock}
            disabled={pending}
            header={{
              title: "Jesteś na liście rezerwowej",
              description: waitlistDescription(event),
            }}
            items={[
              ...(onlineOnly
                ? [
                    {
                      label: EVENT_ACTION_LABELS.addToCalendar,
                      icon: CalendarPlus,
                      onPress: onAddToCalendar,
                    },
                  ]
                : []),
              {
                label: EVENT_ACTION_LABELS.leaveWaitlist,
                icon: LogOut,
                destructive: true,
                onPress: confirmLeave,
              },
            ]}
          />
        </View>
      ) : event.registrationStatus ? (
        <>
          {online && !meetingUrl ? (
            <Text className="text-muted-foreground text-center text-xs">
              Link do spotkania pojawi się tutaj, gdy organizator go doda.
            </Text>
          ) : null}
          <View className="gap-3">
            {meetingUrl ? <JoinOnlineMeeting url={meetingUrl} /> : null}
            <ParticipationMenu
              label={registrationStatusLabel(event.registrationStatus)}
              icon={Check}
              disabled={pending}
              items={[
                {
                  label: EVENT_ACTION_LABELS.addToCalendar,
                  icon: CalendarPlus,
                  onPress: onAddToCalendar,
                },
                {
                  label: EVENT_ACTION_LABELS.leave,
                  icon: LogOut,
                  destructive: true,
                  onPress: confirmLeave,
                },
              ]}
            />
          </View>
        </>
      ) : (
        <Button size="lg" className="w-full" disabled={pending} onPress={onJoin}>
          <Text>
            {pending
              ? EVENT_ACTION_LABELS.signingUp
              : full
                ? EVENT_ACTION_LABELS.signUpToWaitlist
                : EVENT_ACTION_LABELS.signUp}
          </Text>
        </Button>
      )}
    </View>
  );
}

function withoutPictures(markdown?: string | null) {
  return markdown?.replace(/!\[[^\]]*\]\([^)]*\)/g, "").trim();
}
