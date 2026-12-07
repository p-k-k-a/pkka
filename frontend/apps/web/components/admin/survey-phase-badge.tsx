import { surveyPhaseLabel, type SurveyPhase } from "@pkka/domain";
import { Badge } from "@/components/ui/badge";

// Survey cards sit on the secondary color, so an ended survey gets an outline rather than a
// secondary fill, which would blend into the card in the dark theme.
const PHASE_VARIANT: Record<SurveyPhase, "default" | "outline"> = {
  active: "default",
  ended: "outline",
};

export function SurveyPhaseBadge({ phase }: { phase: SurveyPhase }) {
  return (
    <Badge
      variant={PHASE_VARIANT[phase]}
      className="rounded-lg uppercase data-[variant=outline]:border-muted-foreground/40"
    >
      {surveyPhaseLabel(phase)}
    </Badge>
  );
}
