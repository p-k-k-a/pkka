"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  SurveyAudience,
  SurveyStatus,
  getGetAdminSurveyQueryKey,
  getGetAdminSurveyResultsQueryKey,
  getListAdminSurveysQueryKey,
  useCreateAdminSurvey,
  useGetAdminSurveyResults,
  useUpdateAdminSurvey,
  type AdminSurveyResponse,
} from "@pkka/api";
import {
  SURVEY_AUDIENCE_OPTIONS,
  SURVEY_MAX_QUESTIONS,
  SURVEY_TITLE_MAX,
  formatLostAnswers,
  fromDatetimeLocalValue,
  isSurveyAudience,
  lostAnswers,
  surveyQuestionIssue,
  toDatetimeLocalValue,
  toSurveyQuestionRequest,
  type SurveyQuestionDraft,
} from "@pkka/domain";
import { FieldLabel } from "@/components/admin/field-label";
import { SurveyPreview } from "@/components/admin/survey-preview";
import {
  SurveyQuestionEditor,
  newDraftKey,
  newSurveyOption,
  newSurveyQuestion,
} from "@/components/admin/survey-question-editor";
import { SectionTitle } from "@/components/content/section-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ADMIN_SURVEYS_PATH } from "@/lib/survey-paths";

const DEFAULT_OPEN_DAYS = 14;

// Two weeks from now, at the end of that day, so the deadline doesn't land mid-afternoon.
function defaultDeadline() {
  const date = new Date();
  date.setDate(date.getDate() + DEFAULT_OPEN_DAYS);
  date.setHours(23, 59, 0, 0);
  return toDatetimeLocalValue(date.toISOString());
}

function toDrafts(survey: AdminSurveyResponse): SurveyQuestionDraft[] {
  return survey.questions.map((question) => ({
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

function focusField(id: string) {
  const element = document.getElementById(id);
  element?.scrollIntoView({ behavior: "smooth", block: "center" });
  element?.focus({ preventScroll: true });
}

type SurveyFormProps = {
  survey?: AdminSurveyResponse;
};

export function SurveyForm({ survey }: SurveyFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState(survey?.title ?? "");
  const [description, setDescription] = useState(survey?.description ?? "");
  const [audience, setAudience] = useState<SurveyAudience>(
    survey?.audience ?? SurveyAudience.VERIFIED_ALUMNI,
  );
  const [endsAt, setEndsAt] = useState(() =>
    survey ? toDatetimeLocalValue(survey.endsAt) : defaultDeadline(),
  );
  const [questions, setQuestions] = useState<SurveyQuestionDraft[]>(() =>
    survey ? toDrafts(survey) : [newSurveyQuestion()],
  );
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [showIssues, setShowIssues] = useState(false);
  // A deadline in the past is judged on a save attempt and forgotten once the date changes.
  const [shownDeadlineIssue, setShownDeadlineIssue] = useState<string | null>(null);
  // Stays set after a save until the page changes, so a survey can't be published twice.
  const [saved, setSaved] = useState(false);

  const createSurvey = useCreateAdminSurvey();
  const updateSurvey = useUpdateAdminSurvey();
  // What has been answered so far, to warn before a save deletes some of it.
  const answered = (survey?.submissionCount ?? 0) > 0;
  const resultsQuery = useGetAdminSurveyResults(survey?.id ?? "", {
    query: { enabled: answered },
  });
  const results = resultsQuery.data?.status === 200 ? resultsQuery.data.data.questions : [];

  const isEditing = survey !== undefined;
  const isPending = createSurvey.isPending || updateSurvey.isPending;
  const endsAtIso = fromDatetimeLocalValue(endsAt);
  const titleIssue = title.trim() === "" ? "Wpisz tytuł ankiety." : null;
  const questionIssues = questions.map(surveyQuestionIssue);
  const lost = lostAnswers(questions, results);

  // A closed survey may keep a deadline that has passed; an open one has to end later.
  const deadlineIssue = () => {
    if (!endsAtIso) return "Ustaw termin zakończenia.";
    if (survey?.status !== SurveyStatus.CLOSED && Date.parse(endsAtIso) <= Date.now()) {
      return "Termin zakończenia musi być w przyszłości.";
    }
    return null;
  };
  /** Points at the first thing to fix; true when there is nothing left. */
  const validate = () => {
    const deadline = deadlineIssue();
    setShownDeadlineIssue(deadline);
    const firstQuestionWithIssue = questionIssues.findIndex((issue) => issue !== null);
    const fieldId = titleIssue
      ? "survey-title"
      : firstQuestionWithIssue !== -1
        ? `survey-question-${questions[firstQuestionWithIssue].key}-content`
        : deadline
          ? "survey-ends-at"
          : null;
    if (fieldId === null) return true;

    setShowIssues(true);
    setView("edit");
    toast.error(fieldId === "survey-ends-at" ? deadline : "Uzupełnij zaznaczone pola ankiety.");
    // The editor may have just been swapped back in for the preview.
    requestAnimationFrame(() => focusField(fieldId));
    return false;
  };

  const save = () => {
    if (!endsAtIso || saved || isPending || !validate()) return;
    const data = {
      title: title.trim(),
      description: description.trim() || undefined,
      endsAt: endsAtIso,
      audience,
      questions: questions.map(toSurveyQuestionRequest),
    };

    const onSuccess = (savedId: string) => {
      queryClient.invalidateQueries({ queryKey: getListAdminSurveysQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetAdminSurveyQueryKey(savedId) });
      queryClient.invalidateQueries({ queryKey: getGetAdminSurveyResultsQueryKey(savedId) });
      setSaved(true);
      toast.success(isEditing ? "Zapisano zmiany" : "Ankieta opublikowana");
      router.push(ADMIN_SURVEYS_PATH);
    };
    const onError = () => toast.error("Nie udało się zapisać ankiety. Spróbuj ponownie.");

    if (survey) {
      updateSurvey.mutate(
        { id: survey.id, data },
        { onSuccess: () => onSuccess(survey.id), onError },
      );
    } else {
      createSurvey.mutate(
        { data },
        { onSuccess: (response) => onSuccess(response.data.id), onError },
      );
    }
  };

  const updateQuestion = (question: SurveyQuestionDraft) =>
    setQuestions((prev) => prev.map((item) => (item.key === question.key ? question : item)));

  const moveQuestion = (index: number, direction: -1 | 1) =>
    setQuestions((prev) => {
      const next = [...prev];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });

  const duplicateQuestion = (index: number) =>
    setQuestions((prev) => {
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
    setQuestions((prev) => prev.filter((item) => item.key !== removed.key));
    toast("Usunięto pytanie", {
      action: {
        label: "Cofnij",
        onClick: () =>
          setQuestions((prev) => [...prev.slice(0, index), removed, ...prev.slice(index)]),
      },
    });
  };

  const addQuestion = () => {
    const question = newSurveyQuestion();
    setQuestions((prev) => [...prev, question]);
    requestAnimationFrame(() => focusField(`survey-question-${question.key}-content`));
  };

  const canAddQuestion = questions.length < SURVEY_MAX_QUESTIONS;

  return (
    <div className="bg-background px-4 py-10 md:px-10 md:py-16">
      <div className="mx-auto max-w-[1280px]">
        <Button asChild variant="ghost" size="sm" className="mb-8 -ml-2">
          <Link href={ADMIN_SURVEYS_PATH}>
            <ArrowLeft data-icon="inline-start" />
            Wróć do listy ankiet
          </Link>
        </Button>

        <div className="mb-10 flex flex-wrap items-start justify-between gap-4">
          <h1 className="font-heading text-foreground text-[28px] font-semibold tracking-tight md:text-[33px]">
            {isEditing ? "Edytuj ankietę" : "Nowa ankieta"}
          </h1>
          <div className="flex flex-wrap items-center gap-3">
            <Tabs value={view} onValueChange={(value) => setView(value as "edit" | "preview")}>
              <TabsList>
                <TabsTrigger value="edit">Edycja</TabsTrigger>
                <TabsTrigger value="preview">Podgląd</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button type="button" size="xl" disabled={isPending || saved} onClick={save}>
              {isPending ? "Zapisywanie…" : isEditing ? "Zapisz zmiany" : "Opublikuj ankietę"}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-16 lg:grid-cols-[minmax(0,1fr)_320px]">
          {view === "preview" ? (
            <SurveyPreview
              title={title}
              description={description}
              questions={questions}
              onEdit={() => setView("edit")}
            />
          ) : (
            <div className="space-y-12">
              <section className="space-y-5">
                <FieldLabel htmlFor="survey-title">Tytuł</FieldLabel>
                <Input
                  id="survey-title"
                  value={title}
                  maxLength={SURVEY_TITLE_MAX}
                  placeholder="np. Jakich wydarzeń chcesz w przyszłym roku?"
                  className="font-heading h-auto min-h-14 py-3 text-lg font-semibold md:text-[23px]"
                  aria-invalid={showIssues && titleIssue !== null}
                  aria-describedby={showIssues && titleIssue ? "survey-title-issue" : undefined}
                  onChange={(changeEvent) => setTitle(changeEvent.target.value)}
                />
                {showIssues && titleIssue ? (
                  <p id="survey-title-issue" className="text-destructive text-xs font-medium">
                    {titleIssue}
                  </p>
                ) : null}
              </section>

              <section className="space-y-5">
                <SectionTitle>Opis</SectionTitle>
                <Textarea
                  id="survey-description"
                  aria-label="Opis ankiety"
                  value={description}
                  rows={3}
                  placeholder="Krótko: po co jest ankieta i co zrobicie z odpowiedziami. Opcjonalnie."
                  onChange={(changeEvent) => setDescription(changeEvent.target.value)}
                />
              </section>

              <section className="space-y-5">
                <SectionTitle>Pytania</SectionTitle>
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
                      issue={showIssues ? questionIssues[index] : null}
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
              </section>
            </div>
          )}

          <div className="space-y-10 lg:sticky lg:top-6">
            <Card className="gap-5 rounded-lg p-5 shadow-none">
              <SectionTitle>Publikacja</SectionTitle>
              <div className="space-y-2">
                <FieldLabel htmlFor="survey-audience">Kto może wypełnić</FieldLabel>
                <Select
                  id="survey-audience"
                  value={audience}
                  aria-describedby="survey-audience-hint"
                  onChange={(changeEvent) => {
                    if (isSurveyAudience(changeEvent.target.value)) {
                      setAudience(changeEvent.target.value);
                    }
                  }}
                >
                  {SURVEY_AUDIENCE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <p id="survey-audience-hint" className="text-muted-foreground text-xs">
                  {audience === SurveyAudience.ALL_USERS
                    ? "Także osoby, których wniosek nie został jeszcze zatwierdzony."
                    : "Tylko osoby z zatwierdzonym wnioskiem."}
                </p>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="survey-ends-at">Termin zakończenia</FieldLabel>
                <Input
                  id="survey-ends-at"
                  type="datetime-local"
                  value={endsAt}
                  aria-invalid={shownDeadlineIssue !== null}
                  aria-describedby="survey-ends-at-hint"
                  onChange={(changeEvent) => {
                    setEndsAt(changeEvent.target.value);
                    setShownDeadlineIssue(null);
                  }}
                />
                {shownDeadlineIssue ? (
                  <p id="survey-ends-at-hint" className="text-destructive text-xs font-medium">
                    {shownDeadlineIssue}
                  </p>
                ) : (
                  <p id="survey-ends-at-hint" className="text-muted-foreground text-xs">
                    Po tym terminie ankieta zniknie z listy ankiet.
                  </p>
                )}
              </div>
              {lost.length > 0 ? (
                <div
                  role="status"
                  className="border-destructive/40 bg-destructive/10 space-y-2 rounded-lg border p-4 text-sm"
                >
                  <p className="text-foreground font-medium">Zapis usunie część odpowiedzi:</p>
                  <ul className="text-muted-foreground list-disc space-y-1 pl-5">
                    {lost.map((item) => (
                      <li key={`${item.question}-${item.part}`} className="break-words">
                        „{item.question}”{item.part ? `, ${item.part}` : ""}:{" "}
                        <span className="text-foreground font-medium">
                          {formatLostAnswers(item)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
