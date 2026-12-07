"use client";

import type { Dispatch, SetStateAction } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { QuestionType, type SurveyQuestionResponse } from "@pkka/api";
import {
  EVENT_FEEDBACK_QUESTION,
  EVENT_RATING_QUESTION,
  EVENT_RATING_ROWS,
  EVENT_RATING_SCALE,
  SURVEY_MAX_QUESTIONS,
  type SurveyQuestionDraft,
} from "@pkka/domain";
import {
  SurveyQuestionEditor,
  newDraftKey,
  newSurveyOption,
  newSurveyQuestion,
} from "@/components/admin/survey-question-editor";
import { Button } from "@/components/ui/button";

/** Saved questions as drafts the editor can change. */
export function toQuestionDrafts(questions: SurveyQuestionResponse[]): SurveyQuestionDraft[] {
  return questions.map((question) => ({
    key: question.id,
    id: question.id,
    content: question.content,
    type: question.type,
    required: question.required,
    // A text question comes back without options and anything but a grid without rows;
    // two blanks wait in case the type changes.
    options: question.options?.length
      ? question.options.map((option) => ({ key: option.id, id: option.id, label: option.label }))
      : [newSurveyOption(), newSurveyOption()],
    rows: question.rows?.length
      ? question.rows.map((row) => ({ key: row.id, id: row.id, label: row.label }))
      : [newSurveyOption(), newSurveyOption()],
  }));
}

/**
 * The questions a survey after an event starts with: the event rated from 1 to 5 on a few
 * aspects, then an optional note.
 */
export function newEventSurveyQuestions(): SurveyQuestionDraft[] {
  return [
    {
      key: newDraftKey(),
      content: EVENT_RATING_QUESTION,
      type: QuestionType.GRID,
      required: true,
      options: EVENT_RATING_SCALE.map((label) => newSurveyOption(label)),
      rows: EVENT_RATING_ROWS.map((label) => newSurveyOption(label)),
    },
    {
      key: newDraftKey(),
      content: EVENT_FEEDBACK_QUESTION,
      type: QuestionType.TEXT,
      required: false,
      options: [newSurveyOption(), newSurveyOption()],
      rows: [newSurveyOption(), newSurveyOption()],
    },
  ];
}

export function focusQuestion(question: SurveyQuestionDraft) {
  const element = document.getElementById(`survey-question-${question.key}-content`);
  element?.scrollIntoView({ behavior: "smooth", block: "center" });
  element?.focus({ preventScroll: true });
}

type SurveyQuestionListProps = {
  questions: SurveyQuestionDraft[];
  onChange: Dispatch<SetStateAction<SurveyQuestionDraft[]>>;
  /** One per question, shown only after a save attempt. */
  issues: (string | null)[];
};

/** The questions of a survey, each editable, with moving, copying, removing and adding. */
export function SurveyQuestionList({ questions, onChange, issues }: SurveyQuestionListProps) {
  const canAddQuestion = questions.length < SURVEY_MAX_QUESTIONS;

  const updateQuestion = (question: SurveyQuestionDraft) =>
    onChange((prev) => prev.map((item) => (item.key === question.key ? question : item)));

  const moveQuestion = (index: number, direction: -1 | 1) =>
    onChange((prev) => {
      const next = [...prev];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });

  const duplicateQuestion = (index: number) =>
    onChange((prev) => {
      const source = prev[index];
      // A copy is a new question: no ids, so it starts without answers.
      const copy = {
        ...source,
        key: newDraftKey(),
        id: undefined,
        options: source.options.map((option) => newSurveyOption(option.label)),
        rows: source.rows.map((row) => newSurveyOption(row.label)),
      };
      return [...prev.slice(0, index + 1), copy, ...prev.slice(index + 1)];
    });

  const removeQuestion = (index: number) => {
    const removed = questions[index];
    onChange((prev) => prev.filter((item) => item.key !== removed.key));
    toast("Usunięto pytanie", {
      action: {
        label: "Cofnij",
        onClick: () => onChange((prev) => [...prev.slice(0, index), removed, ...prev.slice(index)]),
      },
    });
  };

  const addQuestion = () => {
    const question = newSurveyQuestion();
    onChange((prev) => [...prev, question]);
    requestAnimationFrame(() => focusQuestion(question));
  };

  return (
    <>
      <div className="space-y-5">
        {questions.map((question, index) => (
          <SurveyQuestionEditor
            key={question.key}
            question={question}
            number={index + 1}
            isFirst={index === 0}
            isLast={index === questions.length - 1}
            canRemove={questions.length > 1}
            canDuplicate={canAddQuestion}
            issue={issues[index] ?? null}
            onChange={updateQuestion}
            onMove={(direction) => moveQuestion(index, direction)}
            onDuplicate={() => duplicateQuestion(index)}
            onRemove={() => removeQuestion(index)}
          />
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-full border-dashed"
        disabled={!canAddQuestion}
        onClick={addQuestion}
      >
        <Plus data-icon="inline-start" />
        Dodaj pytanie
      </Button>
    </>
  );
}
