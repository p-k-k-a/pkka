import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useThemeColors } from "@/lib/theme";
import type { SurveyProblem } from "@pkka/domain";
import { router } from "expo-router";
import { CircleCheck, ClipboardX } from "lucide-react-native";
import { View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";

export type SurveyOutcome = "sent" | Exclude<SurveyProblem, "session" | "invalid">;

const COPY: Record<SurveyOutcome, { title: string; description: string }> = {
  sent: {
    title: "Dziękujemy za wypełnienie ankiety",
    description: "Twoje odpowiedzi zostały zapisane.",
  },
  submitted: {
    title: "Ta ankieta jest już wypełniona",
    description: "Twoje odpowiedzi są zapisane. Każdą ankietę można wypełnić tylko raz.",
  },
  ended: {
    title: "Ta ankieta jest już zakończona",
    description: "Termin minął albo organizatorzy zamknęli ją wcześniej.",
  },
  missing: {
    title: "Nie znaleziono ankiety",
    description: "Ta ankieta nie istnieje albo została usunięta.",
  },
  unknown: {
    title: "Nie udało się załadować ankiety",
    description: "Sprawdź połączenie z internetem i spróbuj ponownie.",
  },
};

type SurveyNoticeProps = {
  outcome: SurveyOutcome;
  onRetry: () => void;
};

export function SurveyNotice({ outcome, onRetry }: SurveyNoticeProps) {
  const theme = useThemeColors();
  const { title, description } = COPY[outcome];
  const Icon = outcome === "submitted" ? CircleCheck : ClipboardX;

  return (
    <View className="flex-1 items-center justify-center gap-4 px-5 pb-16">
      {outcome === "sent" ? (
        <Animated.View entering={ZoomIn}>
          <Text aria-hidden className="text-[64px] leading-[80px]">
            🎉
          </Text>
        </Animated.View>
      ) : (
        <Icon size={40} color={theme.accent} />
      )}
      <Text
        role="heading"
        aria-level="1"
        className="font-heading text-foreground text-center text-[28px] font-semibold leading-tight"
      >
        {title}
      </Text>
      <Text className="text-muted-foreground text-center text-base leading-relaxed">
        {description}
      </Text>
      <Button
        size="lg"
        className="mt-4 w-full"
        onPress={outcome === "unknown" ? onRetry : () => router.dismissTo("/surveys")}
      >
        <Text>{outcome === "unknown" ? "Spróbuj ponownie" : "Wróć do ankiet"}</Text>
      </Button>
    </View>
  );
}
