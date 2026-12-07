import { surveyPhaseLabel, type SurveyPhase } from "@pkka/domain";
import { Badge } from "@/components/ui/badge";

// Survey cards sit on the secondary color, so the quieter phases get an outline rather than a
// secondary fill, which would blend into the card in the dark theme.
const PHASE_VARIANT: Record<SurveyPhase, "default" | "outline"> = {
  scheduled: "outline",
  active: "default",
  ended: "outline",
};

const PHASE_CLASSES: Record<SurveyPhase, string> = {
  scheduled: "border-primary text-primary",
  active: "",
  ended: "border-muted-foreground/40",
};

export function SurveyPhaseBadge({ phase }: { phase: SurveyPhase }) {
  return (
    <Badge
      variant={PHASE_VARIANT[phase]}
      className={`rounded-lg uppercase ${PHASE_CLASSES[phase]}`}
    >
      {surveyPhaseLabel(phase)}
    </Badge>
  );
}
