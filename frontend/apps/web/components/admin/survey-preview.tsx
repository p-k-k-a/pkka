"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import { isChoiceQuestion, type SurveyQuestionDraft } from "@pkka/domain";
import { SurveyQuestionField } from "@/components/surveys/survey-question-field";
import { Button } from "@/components/ui/button";

type SurveyPreviewProps = {
  title: string;
  description: string;
  questions: SurveyQuestionDraft[];
  /** Shown as a way back from an empty preview; left out where closing the preview is enough. */
  onEdit?: () => void;
};

/** The survey the way an alumn will fill it in. Answers given here are never sent. */
export function SurveyPreview({ title, description, questions, onEdit }: SurveyPreviewProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  // A question still without its content has nothing to show yet.
  const shown = questions.filter((question) => question.content.trim() !== "");

  if (title.trim() === "" && shown.length === 0) {
    return (
      <div className="border-border flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-16 text-center">
        <Eye className="text-muted-foreground size-8" aria-hidden />
        <p className="font-heading text-foreground text-lg font-semibold">
          Podgląd jest jeszcze pusty
        </p>
        <p className="text-muted-foreground max-w-sm text-sm">
          Wpisz tytuł i treść pytań, a zobaczysz tu ankietę tak, jak zobaczy ją wypełniający.
        </p>
        {onEdit ? (
          <Button type="button" variant="outline" className="mt-2" onClick={onEdit}>
            Wróć do edycji
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <h2
          className={
            title.trim()
              ? "font-heading text-foreground text-[23px] font-semibold tracking-tight break-words md:text-[28px]"
              : "font-heading text-muted-foreground text-[23px] font-semibold tracking-tight md:text-[28px]"
          }
        >
          {title.trim() || "Ankieta bez tytułu"}
        </h2>
        {description.trim() ? (
          <p className="text-muted-foreground max-w-2xl text-base leading-relaxed break-words whitespace-pre-line">
            {description.trim()}
          </p>
        ) : null}
      </div>
      {shown.length > 0 ? (
        <div className="max-w-2xl space-y-10">
          {shown.map((question, index) => (
            <SurveyQuestionField
              key={question.key}
              number={index + 1}
              question={{
                id: question.key,
                content: question.content.trim(),
                type: question.type,
                required: question.required,
                options: isChoiceQuestion(question.type)
                  ? question.options
                      .filter((option) => option.label.trim() !== "")
                      .map((option) => ({ id: option.key, label: option.label.trim() }))
                  : [],
                rows: question.rows
                  .filter((row) => row.label.trim() !== "")
                  .map((row) => ({ id: row.key, label: row.label.trim() })),
              }}
              value={answers[question.key] ?? ""}
              onChange={(value) => setAnswers((prev) => ({ ...prev, [question.key]: value }))}
            />
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          Pytania pojawią się tutaj, gdy wpiszesz ich treść.
        </p>
      )}
      <Button type="button" size="xl" disabled>
        Wyślij odpowiedzi
      </Button>
    </div>
  );
}
