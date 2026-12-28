import { RequireSignedIn } from "@/components/auth/require-alumni";
import { SurveysList } from "@/components/surveys/surveys-list";

export default function SurveysScreen() {
  return (
    <RequireSignedIn>
      <SurveysList />
    </RequireSignedIn>
  );
}
