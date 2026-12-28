import { surveyPhaseLabel, type SurveyPhase } from "@pkka/domain";
import { StatusPill } from "@/components/content/status-pill";

const PHASE_TONE = {
  scheduled: "amber",
  active: "blue",
  ended: "neutral",
} as const;

export function SurveyPhaseBadge({ phase }: { phase: SurveyPhase }) {
  return <StatusPill tone={PHASE_TONE[phase]}>{surveyPhaseLabel(phase)}</StatusPill>;
}
