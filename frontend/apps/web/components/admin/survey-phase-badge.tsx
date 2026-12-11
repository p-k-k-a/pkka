import { surveyPhaseLabel, type SurveyPhase } from "@pkka/domain";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Survey cards sit on the muted color, so the quieter phases get a tint of the text color, which
// shows on the card in both themes, rather than a secondary fill that blends into it.
const PHASE_CLASSES: Record<SurveyPhase, string> = {
  scheduled: "border-primary text-foreground",
  active: "",
  ended: "bg-foreground/10 text-foreground dark:bg-foreground/20",
};

export function SurveyPhaseBadge({ phase }: { phase: SurveyPhase }) {
  return (
    <Badge
      variant={phase === "active" ? "default" : "outline"}
      // The same pill as the deadline on the alumni list, so the text sits in the middle.
      className={cn(
        "h-auto rounded-lg px-3 py-1 text-[11px] font-semibold tracking-widest uppercase",
        PHASE_CLASSES[phase],
      )}
    >
      {surveyPhaseLabel(phase)}
    </Badge>
  );
}
