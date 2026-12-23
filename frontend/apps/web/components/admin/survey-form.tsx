"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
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
  SAVE_FAILED,
  SURVEY_TITLE_MAX,
  fieldErrorsFrom,
  formatLostAnswers,
  fromDatetimeLocalValue,
  isEventPast,
  isSurveyAudience,
  formatDateTime,
  lostAnswers,
  surveyAudienceDescription,
  surveyQuestionIssue,
  toDatetimeLocalValue,
  toSurveyQuestionRequest,
  type SurveyQuestionDraft,
} from "@pkka/domain";
import { Label } from "@/components/ui/label";
import { PublishNotice } from "@/components/admin/publish-notice";
import { SurveyPreviewDialog } from "@/components/admin/survey-preview";
import { newSurveyQuestion } from "@/components/admin/survey-question-editor";
import { SurveyQuestionList, toQuestionDrafts } from "@/components/admin/survey-question-list";
import { SectionTitle } from "@/components/content/section-title";
import { DetailBackLink } from "@/components/content/detail-back-link";
import { PageHeader } from "@/components/content/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FieldError, useFieldErrors } from "@/components/forms/use-field-errors";
import { ADMIN_SURVEYS_PATH } from "@/lib/admin-paths";

const DEFAULT_OPEN_DAYS = 14;

// Two weeks from now, at the end of that day, so the deadline doesn't land mid-afternoon.
function defaultDeadline() {
  const date = new Date();
  date.setDate(date.getDate() + DEFAULT_OPEN_DAYS);
  date.setHours(23, 59, 0, 0);
  return toDatetimeLocalValue(date.toISOString());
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
  const fieldErrors = useFieldErrors();

  const [title, setTitle] = useState(survey?.title ?? "");
  const [description, setDescription] = useState(survey?.description ?? "");
  const [audience, setAudience] = useState<SurveyAudience>(
    survey?.audience ?? SurveyAudience.VERIFIED_ALUMNI,
  );
  const [endsAt, setEndsAt] = useState(() =>
    survey ? toDatetimeLocalValue(survey.endsAt) : defaultDeadline(),
  );
  const [questions, setQuestions] = useState<SurveyQuestionDraft[]>(() =>
    survey ? toQuestionDrafts(survey.questions) : [newSurveyQuestion()],
  );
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
    toast.error(fieldId === "survey-ends-at" ? deadline : "Uzupełnij zaznaczone pola ankiety.");
    focusField(fieldId);
    return false;
  };

  const save = () => {
    if (!endsAtIso || saved || isPending || !validate()) return;
    fieldErrors.reset();
    const data = {
      title: title.trim(),
      description: description.trim() || undefined,
      endsAt: endsAtIso,
      audience,
      questions: questions.map(toSurveyQuestionRequest),
    };

    const onSuccess = (savedId: string) => {
      void queryClient.invalidateQueries({ queryKey: getListAdminSurveysQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetAdminSurveyQueryKey(savedId) });
      void queryClient.invalidateQueries({ queryKey: getGetAdminSurveyResultsQueryKey(savedId) });
      setSaved(true);
      toast.success(isEditing ? "Zapisano zmiany" : "Ankieta opublikowana");
      router.push(ADMIN_SURVEYS_PATH);
    };
    const onError = (error: unknown) => {
      const errors = fieldErrorsFrom(error);
      fieldErrors.setErrors(errors);
      if (Object.keys(errors).length === 0) toast.error(SAVE_FAILED);
    };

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

  return (
    <div className="bg-background page-start pb-10 md:pb-16">
      <div className="page-width">
        <DetailBackLink href={ADMIN_SURVEYS_PATH} label="Wróć do listy ankiet" className="mb-8" />

        <PageHeader
          className="mb-10"
          title={isEditing ? "Edytuj ankietę" : "Nowa ankieta"}
          action={
            <div className="flex flex-wrap items-center gap-3">
              <SurveyPreviewDialog title={title} description={description} questions={questions}>
                <Button type="button" size="xl" variant="outline">
                  <Eye data-icon="inline-start" />
                  Podgląd ankiety
                </Button>
              </SurveyPreviewDialog>
              <Button type="button" size="xl" disabled={isPending || saved} onClick={save}>
                {isPending ? "Zapisywanie…" : isEditing ? "Zapisz zmiany" : "Opublikuj ankietę"}
              </Button>
            </div>
          }
        />

        {!isEditing ? (
          <PublishNotice className="mb-6">
            Po publikacji wyślemy e-mail i powiadomienie push do wszystkich odbiorców ankiety.
          </PublishNotice>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-16 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-12">
            <section className="space-y-5">
              <Label htmlFor="survey-title">Tytuł</Label>
              <Input
                id="survey-title"
                value={title}
                maxLength={SURVEY_TITLE_MAX}
                placeholder="np. Jakich wydarzeń chcesz w przyszłym roku?"
                aria-invalid={showIssues && titleIssue !== null}
                aria-describedby={showIssues && titleIssue ? "survey-title-issue" : undefined}
                onChange={(changeEvent) => {
                  setTitle(changeEvent.target.value);
                  fieldErrors.clear("title");
                }}
              />
              <FieldError message={fieldErrors.errors.title} />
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
                onChange={(changeEvent) => {
                  setDescription(changeEvent.target.value);
                  fieldErrors.clear("description");
                }}
              />
              <FieldError message={fieldErrors.errors.description} />
            </section>

            <section className="space-y-5">
              <SectionTitle>Pytania</SectionTitle>
              <SurveyQuestionList
                questions={questions}
                onChange={setQuestions}
                issues={showIssues ? questionIssues : []}
              />
            </section>
          </div>

          <div className="space-y-10 lg:sticky lg:top-6">
            <Card className="gap-5 rounded-lg p-5 shadow-none">
              <SectionTitle>Publikacja</SectionTitle>
              {audience === SurveyAudience.EVENT_PARTICIPANTS ? (
                <div className="space-y-2">
                  <p className="text-foreground text-sm font-medium">Kto może wypełnić</p>
                  <p className="text-muted-foreground text-sm">
                    {surveyAudienceDescription({ audience, event: survey?.event })}
                    {survey?.event && !isEventPast(survey.event.endsAt)
                      ? `. Ankieta otworzy się ${formatDateTime(survey.event.endsAt)}, gdy wydarzenie się skończy.`
                      : "."}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="survey-audience">Kto może wypełnić</Label>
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
              )}
              <div className="space-y-2">
                <Label htmlFor="survey-ends-at">Termin zakończenia</Label>
                <Input
                  id="survey-ends-at"
                  type="datetime-local"
                  value={endsAt}
                  aria-invalid={shownDeadlineIssue !== null}
                  aria-describedby="survey-ends-at-hint"
                  onChange={(changeEvent) => {
                    setEndsAt(changeEvent.target.value);
                    setShownDeadlineIssue(null);
                    fieldErrors.clear("endsAt");
                  }}
                />
                <FieldError message={fieldErrors.errors.endsAt} />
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
