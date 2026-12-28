import { AlumniOnlyBadge, EventTypeBadge } from "@/components/events/event-type-badge";
import { CardLinkTitle } from "@/components/ui/card-link-title";
import { CoverImage } from "@/components/ui/cover-image";
import { IconRow } from "@/components/ui/icon-row";
import { Text } from "@/components/ui/text";
import { formatEventDateLong, formatSeatsCompact, registrationStatusLabel } from "@pkka/domain";
import { useThemeColors } from "@/lib/theme";
import {
  Audience,
  EventRegistrationStatus,
  EventType,
  type EventListItemResponse,
} from "@pkka/api";
import { Link } from "expo-router";
import { Calendar, Check, Clock, Link2, MapPin, Users } from "lucide-react-native";
import { Pressable, View } from "react-native";

type EventCardProps = {
  event: EventListItemResponse;
};

function EventCard({ event }: EventCardProps) {
  const theme = useThemeColors();
  const {
    slug,
    title,
    startsAt,
    type,
    audience,
    location,
    seatLimit,
    seatsTaken,
    registrationStatus,
    coverImageUrl,
  } = event;
  const seatsLabel = formatSeatsCompact(seatLimit, seatsTaken);
  const isOnline = type === EventType.ONLINE;

  const card = (
    <View className="bg-muted overflow-hidden rounded-2xl">
      <CoverImage fallback imageUrl={coverImageUrl} className="aspect-video" />
      <View className="gap-5 p-6">
        <View className="flex-row flex-wrap items-center gap-2">
          <EventTypeBadge type={type} />
          {audience === Audience.ALL_ALUMNI ? <AlumniOnlyBadge /> : null}
          {registrationStatus ? (
            <View className="border-primary bg-primary/15 flex-row items-center gap-1.5 rounded-lg border px-3 py-1">
              {registrationStatus === EventRegistrationStatus.WAITLISTED ? (
                <Clock size={12} color={theme.foreground} />
              ) : (
                <Check size={12} color={theme.foreground} />
              )}
              <Text className="text-foreground text-[11px] font-semibold uppercase tracking-widest">
                {registrationStatusLabel(registrationStatus)}
              </Text>
            </View>
          ) : null}
        </View>

        <CardLinkTitle>{title}</CardLinkTitle>

        <View className="gap-3">
          <IconRow icon={Calendar} color={theme.mutedForeground}>
            <Text className="text-muted-foreground text-sm">{formatEventDateLong(startsAt)}</Text>
          </IconRow>
          {location ? (
            <IconRow icon={isOnline ? Link2 : MapPin} color={theme.mutedForeground}>
              <Text numberOfLines={2} className="text-muted-foreground text-sm">
                {location}
              </Text>
            </IconRow>
          ) : null}
          {seatsLabel ? (
            <IconRow icon={Users} color={theme.mutedForeground}>
              <Text className="text-muted-foreground text-sm">{seatsLabel}</Text>
            </IconRow>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <Link href={{ pathname: "/events/[slug]", params: { slug } }} asChild>
      <Pressable className="active:opacity-90">{card}</Pressable>
    </Link>
  );
}

export { EventCard };
