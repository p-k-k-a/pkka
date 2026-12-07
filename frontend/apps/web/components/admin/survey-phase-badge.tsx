import { surveyPhaseLabel, type SurveyPhase } from "@pkka/domain";
import { Badge } from "@/components/ui/badge";

// The same badges as an application's status, which read in both themes.
const PHASE_VARIANT: Record<SurveyPhase, "default" | "secondary" | "outline"> = {
  scheduled: "outline",
  active: "default",
  ended: "secondary",
};

export function SurveyPhaseBadge({ phase }: { phase: SurveyPhase }) {
  return (
    <Badge variant={PHASE_VARIANT[phase]} className="rounded-lg uppercase">
      {surveyPhaseLabel(phase)}
    </Badge>
  );
}
