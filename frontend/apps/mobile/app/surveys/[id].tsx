import { RequireSignedIn } from "@/components/auth/require-alumni";
import { Confetti } from "@/components/surveys/confetti";
import { SurveyForm } from "@/components/surveys/survey-form";
import { SurveyNotice, type SurveyOutcome } from "@/components/surveys/survey-notice";
import { StackHeader } from "@/components/ui/stack-header";
import { useGetActiveSurvey } from "@pkka/api";
import { surveyProblem } from "@pkka/domain";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";

function loadOutcome(error: unknown): SurveyOutcome {
  const problem = surveyProblem(error);
  return problem === "session" || problem === "invalid" ? "unknown" : problem;
}

function Survey({ id }: { id: string }) {
  const { data, error, isPending, refetch } = useGetActiveSurvey(id, {
    query: { staleTime: Infinity, gcTime: 0 },
  });
  const [outcome, setOutcome] = useState<SurveyOutcome | null>(null);

  const survey = data?.data;
  if (survey && !outcome) return <SurveyForm survey={survey} onFinished={setOutcome} />;
  return (
    <>
      <StackHeader title="Ankieta" />
      {isPending ? (
        <ActivityIndicator className="py-12" />
      ) : (
        <SurveyNotice outcome={outcome ?? loadOutcome(error)} onRetry={() => void refetch()} />
      )}
      {outcome === "sent" ? <Confetti /> : null}
    </>
  );
}

export default function SurveyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <RequireSignedIn>
      <View className="bg-background flex-1">
        <Survey id={id} />
      </View>
    </RequireSignedIn>
  );
}
