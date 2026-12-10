import type { SurveyOutcome } from "@/components/surveys/survey-notice";
import { SurveyQuestionField } from "@/components/surveys/survey-question-field";
import { Button } from "@/components/ui/button";
import { StackHeader } from "@/components/ui/stack-header";
import { PageHeader } from "@/components/ui/page-header";
import { Text } from "@/components/ui/text";
import { useHeaderScroll } from "@/lib/header-scroll";
import { useInvalidateActiveSurveys } from "@/lib/surveys";
import {
  QuestionType,
  useSubmitSurvey,
  type SurveyQuestionResponse,
  type SurveyResponse,
} from "@pkka/api";
import { isSurveyAnswerGiven, isSurveyQuestionAnswered, surveyProblem } from "@pkka/domain";
import { useRef, useState } from "react";
import { View } from "react-native";
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from "react-native-keyboard-controller";

type SurveyFormProps = {
  survey: SurveyResponse;
  onFinished: (outcome: SurveyOutcome) => void;
};

export function SurveyForm({ survey, onFinished }: SurveyFormProps) {
  const { questions } = survey;
  const scroll = useHeaderScroll();
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const questionOffsets = useRef<Record<string, number>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showMissing, setShowMissing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const invalidateActiveSurveys = useInvalidateActiveSurveys();
  const { mutate: submitSurvey, isPending } = useSubmitSurvey();

  const isMissing = (question: SurveyQuestionResponse) =>
    question.required && !isSurveyQuestionAnswered(question, answers[question.id]);
  const missing = questions.filter(isMissing);
  const given = questions.filter((question) => isSurveyAnswerGiven(answers[question.id]));
  const answeredCount = given.filter((question) => !isMissing(question)).length;

  const submit = () => {
    setSubmitError(null);
    if (missing.length > 0) {
      setShowMissing(true);
      scrollRef.current?.scrollTo({
        y: Math.max(0, (questionOffsets.current[missing[0].id] ?? 0) - 24),
        animated: true,
      });
      return;
    }
    if (given.length === 0) {
      setSubmitError("Odpowiedz na co najmniej jedno pytanie.");
      return;
    }

    submitSurvey(
      {
        id: survey.id,
        data: {
          answers: given.map((question) => ({
            questionId: question.id,
            value: answers[question.id].trim(),
          })),
        },
      },
      {
        onSuccess: () => {
          void invalidateActiveSurveys();
          onFinished("sent");
        },
        onError: (error) => {
          const problem = surveyProblem(error);
          if (problem === "session") {
            setSubmitError("Sesja wygasła. Zaloguj się ponownie.");
          } else if (problem === "invalid") {
            setSubmitError(
              "Ankieta zmieniła się w międzyczasie. Wróć do listy i otwórz ją ponownie.",
            );
          } else if (problem === "unknown") {
            setSubmitError("Nie udało się wysłać odpowiedzi. Spróbuj ponownie.");
          } else {
            void invalidateActiveSurveys();
            onFinished(problem);
          }
        },
      },
    );
  };

  const footerError =
    submitError ??
    (showMissing && missing.length > 0
      ? `Brakuje odpowiedzi na pytania obowiązkowe: ${missing.length}.`
      : null);

  return (
    <View className="flex-1">
      <StackHeader title="Ankieta" scroll={scroll} />
      <KeyboardAwareScrollView
        onScroll={scroll.onScroll}
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 32 }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <PageHeader
          title={survey.title}
          description={survey.description ?? undefined}
          scroll={scroll}
          className="-mx-5"
        />

        {questions.map((question, index) => (
          <SurveyQuestionField
            key={question.id}
            question={question}
            number={index + 1}
            value={answers[question.id] ?? ""}
            disabled={isPending}
            error={
              showMissing && isMissing(question)
                ? question.type === QuestionType.GRID
                  ? "Wybierz odpowiedź w każdym wierszu."
                  : "Odpowiedz na to pytanie."
                : undefined
            }
            onChange={(update) =>
              setAnswers((previous) => ({
                ...previous,
                [question.id]: update(previous[question.id] ?? ""),
              }))
            }
            onLayout={({ nativeEvent }) => {
              questionOffsets.current[question.id] = nativeEvent.layout.y;
            }}
          />
        ))}
      </KeyboardAwareScrollView>

      <View className="border-border bg-card gap-3 border-t px-5 py-4">
        {footerError ? (
          <Text className="text-destructive dark:text-foreground text-sm font-semibold">
            {footerError}
          </Text>
        ) : (
          <Text className="text-foreground text-sm">
            Odpowiedziano na <Text className="text-sm font-semibold">{answeredCount}</Text> z{" "}
            {questions.length}
          </Text>
        )}
        <View className="bg-accent/15 h-2 overflow-hidden rounded-full">
          <View
            className="bg-accent h-full rounded-full"
            style={{ width: `${(answeredCount / questions.length) * 100}%` }}
          />
        </View>
        <Button size="lg" className="w-full" disabled={isPending} onPress={submit}>
          <Text>{isPending ? "Wysyłanie..." : "Wyślij odpowiedzi"}</Text>
        </Button>
      </View>
    </View>
  );
}
