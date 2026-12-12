import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import type { SurveyListItemResponse } from "@pkka/api";
import { formatDateTime, formatQuestionCount, surveyTimeLeft } from "@pkka/domain";
import { Link } from "expo-router";
import {
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  ListChecks,
  type LucideIcon,
} from "lucide-react-native";
import { Pressable, View } from "react-native";

function Detail({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  const theme = useThemeColors();

  return (
    <View className="flex-row items-start gap-3">
      <Icon size={16} color={theme.mutedForeground} style={{ marginTop: 2 }} />
      <Text className="text-muted-foreground flex-1 text-sm">{children}</Text>
    </View>
  );
}

export function SurveyCard({ survey }: { survey: SurveyListItemResponse }) {
  const theme = useThemeColors();
  const { id, title, description, endsAt, questionCount, event } = survey;
  const timeLeft = surveyTimeLeft(endsAt);

  return (
    <Link href={{ pathname: "/surveys/[id]", params: { id } }} asChild>
      <Pressable
        accessibilityHint="Wypełnij ankietę"
        className="bg-muted gap-3.5 rounded-2xl px-6 py-5 active:opacity-90"
      >
        {timeLeft ? (
          <View className="bg-band self-start rounded-lg px-3 py-1">
            <Text className="text-band-foreground text-[11px] font-semibold uppercase tracking-widest">
              Zostało: {timeLeft}
            </Text>
          </View>
        ) : null}

        <View className="gap-1.5">
          <View className="flex-row items-center gap-3">
            <Text
              role="heading"
              aria-level="3"
              className="font-heading text-foreground flex-1 text-lg font-semibold leading-snug"
            >
              {title}
            </Text>
            <ChevronRight size={20} color={theme.mutedForeground} />
          </View>
          {description ? (
            <Text numberOfLines={3} className="text-muted-foreground text-sm leading-relaxed">
              {description}
            </Text>
          ) : null}
        </View>

        <View className="gap-2.5">
          {event ? <Detail icon={CalendarCheck}>{`Po wydarzeniu: ${event.title}`}</Detail> : null}
          <Detail icon={CalendarClock}>{`Termin: ${formatDateTime(endsAt)}`}</Detail>
          <Detail icon={ListChecks}>{formatQuestionCount(questionCount)}</Detail>
        </View>
      </Pressable>
    </Link>
  );
}
