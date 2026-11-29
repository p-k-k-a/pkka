"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BellRing } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  Audience,
  EventType,
  getGetAdminEventBySlugQueryKey,
  getGetEventBySlugQueryKey,
  getListAdminEventsQueryKey,
  getListEventOccupancyQueryKey,
  getListEventsQueryKey,
  getListTagsQueryKey,
  getGetEventStatisticsQueryKey,
  getListEventRegistrationsQueryKey,
  getListAdminSurveysQueryKey,
  useCreateAdminEvent,
  useListTags,
  useUpdateAdminEvent,
  type AdminEventResponse,
  type EventRequest,
} from "@pkka/api";
import { FieldLabel } from "@/components/admin/field-label";
import { SectionTitle } from "@/components/content/section-title";
import { TagPicker } from "@/components/profile/tag-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { MarkdownEditor } from "@/components/editor/markdown-editor";
import { eventDetailHref } from "@/lib/event-paths";
import {
  SurveyQuestionList,
  focusQuestion,
  newEventRatingQuestion,
  toQuestionDrafts,
} from "@/components/admin/survey-question-list";
import {
  AUDIENCE_OPTIONS,
  EVENT_TYPE_OPTIONS,
  audienceLabel,
  formatSubmissionCount,
  fromDatetimeLocalValue,
  surveyQuestionIssue,
  toSurveyQuestionRequest,
  type SurveyQuestionDraft,
  toDatetimeLocalValue,
} from "@pkka/domain";

const ADMIN_EVENTS_PATH = "/dashboard/admin/events";

type EventFormProps = {
  event?: AdminEventResponse;
};

function optionalText(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseSeatLimit(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

const REMINDER_OPTIONS = [
  { value: "", label: "Bez przypomnienia" },
  { value: "60", label: "1 godzina przed" },
  { value: "180", label: "3 godziny przed" },
  { value: "1440", label: "24 godziny przed" },
  { value: "2880", label: "2 dni przed" },
];

export function EventForm({ event }: EventFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isEditing = event !== undefined;

  const [title, setTitle] = useState(event?.title ?? "");
  const [fullDescription, setFullDescription] = useState(event?.fullDescription ?? "");
  const [type, setType] = useState<EventRequest["type"]>(event?.type ?? EventType.ONLINE);
  const [startsAt, setStartsAt] = useState(toDatetimeLocalValue(event?.startsAt));
  const [endsAt, setEndsAt] = useState(toDatetimeLocalValue(event?.endsAt));
  const [registrationClosesAt, setRegistrationClosesAt] = useState(
    toDatetimeLocalValue(event?.registrationClosesAt),
  );
  const [location, setLocation] = useState(event?.location ?? "");
  const [transmissionUrl, setTransmissionUrl] = useState(event?.transmissionUrl ?? "");
  const [seatLimit, setSeatLimit] = useState(
    event?.seatLimit != null ? String(event.seatLimit) : "",
  );
  const [audience, setAudience] = useState<EventRequest["audience"]>(
    event?.audience ?? Audience.PUBLIC,
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(event?.tags ?? []);
  const [reminderLeadTime, setReminderLeadTime] = useState(
    event?.reminderLeadTimeMinutes != null ? String(event.reminderLeadTimeMinutes) : "",
  );

  const existingSurvey = event?.feedbackSurvey;
  const surveyAnswered = (existingSurvey?.submissionCount ?? 0) > 0;
  const [feedbackSurvey, setFeedbackSurvey] = useState(existingSurvey != null);
  // Kept while the box is unticked, so ticking it again brings the questions back.
  const [surveyQuestions, setSurveyQuestions] = useState<SurveyQuestionDraft[]>(() =>
    existingSurvey ? toQuestionDrafts(existingSurvey.questions) : [newEventRatingQuestion()],
  );
  const [showSurveyIssues, setShowSurveyIssues] = useState(false);
  const surveyIssues = surveyQuestions.map(surveyQuestionIssue);

  const { data: tagsResponse } = useListTags();
  const catalogTags = tagsResponse?.data ?? [];

  const startsAtIso = fromDatetimeLocalValue(startsAt);
  const endsAtIso = fromDatetimeLocalValue(endsAt);
  const registrationClosesAtIso = fromDatetimeLocalValue(registrationClosesAt);
  const periodValid = !startsAtIso || !endsAtIso || startsAtIso < endsAtIso;
  const registrationWindowValid =
    !registrationClosesAtIso || !startsAtIso || registrationClosesAtIso <= startsAtIso;
  const seatLimitInvalid = seatLimit.trim() !== "" && parseSeatLimit(seatLimit) === undefined;
  const audienceOptions = AUDIENCE_OPTIONS.some((option) => option.value === audience)
    ? AUDIENCE_OPTIONS
    : [...AUDIENCE_OPTIONS, { value: audience, label: audienceLabel(audience) }];

  const onSaved = () => {
    queryClient.invalidateQueries({ queryKey: getListAdminEventsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListTagsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListEventOccupancyQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListAdminSurveysQueryKey() });
    if (event) {
      queryClient.invalidateQueries({ queryKey: getGetEventStatisticsQueryKey(event.id) });
      queryClient.invalidateQueries({ queryKey: getListEventRegistrationsQueryKey(event.id) });
      queryClient.invalidateQueries({ queryKey: getGetAdminEventBySlugQueryKey(event.slug) });
      queryClient.invalidateQueries({ queryKey: getGetEventBySlugQueryKey(event.slug) });
    }
    router.push(event ? `${ADMIN_EVENTS_PATH}/${event.slug}` : ADMIN_EVENTS_PATH);
  };

  const createEvent = useCreateAdminEvent({ mutation: { onSuccess: onSaved } });
  const updateEvent = useUpdateAdminEvent({ mutation: { onSuccess: onSaved } });

  const isPending = createEvent.isPending || updateEvent.isPending;
  const isError = createEvent.isError || updateEvent.isError;
  const canSave =
    title.trim().length > 0 &&
    Boolean(startsAtIso) &&
    Boolean(endsAtIso) &&
    periodValid &&
    registrationWindowValid &&
    !seatLimitInvalid &&
    !isPending;

  const payload = useMemo<EventRequest>(
    () => ({
      title: title.trim(),
      fullDescription: optionalText(fullDescription),
      type,
      startsAt: startsAtIso ?? "",
      endsAt: endsAtIso ?? "",
      transmissionUrl: optionalText(transmissionUrl),
      location: optionalText(location),
      seatLimit: parseSeatLimit(seatLimit),
      registrationClosesAt: registrationClosesAtIso,
      audience,
      coverImageUrl: event?.coverImageUrl,
      reminderLeadTimeMinutes: reminderLeadTime === "" ? undefined : Number(reminderLeadTime),
      tags: selectedTags,
      feedbackSurvey: feedbackSurvey
        ? { questions: surveyQuestions.map(toSurveyQuestionRequest) }
        : undefined,
    }),
    [
      audience,
      event,
      feedbackSurvey,
      surveyQuestions,
      endsAtIso,
      fullDescription,
      location,
      registrationClosesAtIso,
      reminderLeadTime,
      seatLimit,
      selectedTags,
      startsAtIso,
      title,
      transmissionUrl,
      type,
    ],
  );

  const handleSave = () => {
    if (!canSave) return;
    const firstIssue = feedbackSurvey && !surveyAnswered ? surveyIssues.findIndex(Boolean) : -1;
    if (firstIssue !== -1) {
      setShowSurveyIssues(true);
      toast.error("Uzupełnij zaznaczone pytania ankiety.");
      focusQuestion(surveyQuestions[firstIssue]);
      return;
    }
    if (isEditing) {
      updateEvent.mutate({ id: event.id, data: payload });
    } else {
      createEvent.mutate({ data: payload });
    }
  };

  return (
    <div className="bg-background px-4 py-10 md:px-10 md:py-16">
      <div className="mx-auto max-w-[1280px]">
        <Button asChild variant="ghost" size="sm" className="mb-8 -ml-2">
          <Link href={event ? `${ADMIN_EVENTS_PATH}/${event.slug}` : ADMIN_EVENTS_PATH}>
            <ArrowLeft data-icon="inline-start" />
            {event ? "Wróć do wydarzenia" : "Wróć do listy wydarzeń"}
          </Link>
        </Button>

        <div className="mb-10 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <p className="bg-accent/10 text-accent inline-flex rounded-lg px-3 py-1 text-xs font-semibold tracking-widest uppercase">
              {isEditing ? "Edycja" : "Nowe wydarzenie"}
            </p>
            <h1 className="font-heading text-foreground text-[28px] font-semibold tracking-tight md:text-[33px]">
              {isEditing ? "Edytuj wydarzenie" : "Dodaj wydarzenie do kalendarza"}
            </h1>
          </div>
          <Button type="button" size="xl" disabled={!canSave} onClick={handleSave}>
            {isPending ? "Zapisywanie…" : isEditing ? "Zapisz zmiany" : "Opublikuj wydarzenie"}
          </Button>
        </div>

        {isEditing && startsAtIso && new Date(startsAtIso) > new Date() ? (
          <p className="bg-accent/10 text-foreground mb-6 flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm">
            <BellRing className="text-accent mt-0.5 size-4 shrink-0" aria-hidden />
            Zmiana terminu, formy, miejsca albo linku do transmisji wyśle zapisanym powiadomienie i
            maila z opisem zmian.
          </p>
        ) : null}

        {isError ? (
          <p className="text-destructive mb-6 font-medium">
            Nie udało się zapisać wydarzenia. Spróbuj ponownie.
          </p>
        ) : null}

        {!periodValid ? (
          <p className="text-destructive mb-6 font-medium">
            Data zakończenia musi być późniejsza niż data rozpoczęcia.
          </p>
        ) : null}

        {!registrationWindowValid ? (
          <p className="text-destructive mb-6 font-medium">
            Zapisy muszą zamknąć się przed startem wydarzenia.
          </p>
        ) : null}

        {seatLimitInvalid ? (
          <p className="text-destructive mb-6 font-medium">
            Limit miejsc musi być liczbą całkowitą większą lub równą zero.
          </p>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-16 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-12">
            <section className="space-y-5">
              <FieldLabel htmlFor="event-title">Tytuł</FieldLabel>
              <Input
                id="event-title"
                value={title}
                maxLength={200}
                placeholder="np. Między Zoomem a doświadczeniem…"
                className="font-heading h-auto min-h-14 py-3 text-lg font-semibold md:text-[23px]"
                onChange={(changeEvent) => setTitle(changeEvent.target.value)}
              />
              <p className="text-muted-foreground text-xs">
                {isEditing
                  ? `Adres wydarzenia: ${eventDetailHref(event.slug)}. Nie zmienia się przy edycji.`
                  : "Adres wydarzenia wygenerujemy automatycznie z tytułu."}
              </p>
            </section>

            <section className="space-y-5">
              <SectionTitle>O wydarzeniu</SectionTitle>
              <MarkdownEditor
                initialContent={event?.fullDescription ?? ""}
                onChange={setFullDescription}
                ariaLabel="Opis wydarzenia"
              />
            </section>

            <section className="space-y-5">
              <SectionTitle>Termin i miejsce</SectionTitle>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel htmlFor="event-starts-at">Start</FieldLabel>
                  <Input
                    id="event-starts-at"
                    type="datetime-local"
                    value={startsAt}
                    onChange={(changeEvent) => setStartsAt(changeEvent.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel htmlFor="event-ends-at">Koniec</FieldLabel>
                  <Input
                    id="event-ends-at"
                    type="datetime-local"
                    value={endsAt}
                    onChange={(changeEvent) => setEndsAt(changeEvent.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="event-location">Lokalizacja</FieldLabel>
                <Input
                  id="event-location"
                  value={location}
                  maxLength={300}
                  placeholder="Budynek D-17, sala 1.20, Kawiory 21, Kraków"
                  onChange={(changeEvent) => setLocation(changeEvent.target.value)}
                />
                <p className="text-muted-foreground text-xs">
                  Część przed przecinkiem będzie pogrubiona w panelu „Lokalizacja i czas”.
                </p>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="event-transmission-url">Link do transmisji</FieldLabel>
                <Input
                  id="event-transmission-url"
                  value={transmissionUrl}
                  maxLength={500}
                  placeholder="https://"
                  onChange={(changeEvent) => setTransmissionUrl(changeEvent.target.value)}
                />
              </div>
            </section>

            <section className="space-y-5">
              <SectionTitle>Ankieta po wydarzeniu</SectionTitle>
              <div className="flex items-center gap-3">
                <Checkbox
                  id="event-feedback-survey"
                  checked={feedbackSurvey}
                  // Answers can't be thrown away by unticking a box.
                  disabled={surveyAnswered}
                  aria-describedby="event-feedback-survey-hint"
                  onCheckedChange={(checked) => setFeedbackSurvey(checked === true)}
                />
                <Label htmlFor="event-feedback-survey" className="text-foreground text-sm">
                  Zapytaj uczestników o opinię
                </Label>
              </div>
              <p id="event-feedback-survey-hint" className="text-muted-foreground text-sm">
                {surveyAnswered
                  ? `Uczestnicy już odpowiadają (${formatSubmissionCount(existingSurvey?.submissionCount ?? 0)}), więc pytań nie można już zmienić.`
                  : existingSurvey && !feedbackSurvey
                    ? "Zapisanie zmian usunie ankietę."
                    : "Ankieta otworzy się zapisanym uczestnikom, gdy wydarzenie się skończy, i będzie dostępna przez tydzień w zakładce Ankiety."}
              </p>
              {feedbackSurvey && surveyAnswered ? (
                <ol className="text-foreground list-decimal space-y-1 pl-5 text-sm">
                  {surveyQuestions.map((question) => (
                    <li key={question.key}>{question.content}</li>
                  ))}
                </ol>
              ) : null}
              {feedbackSurvey && !surveyAnswered ? (
                <SurveyQuestionList
                  questions={surveyQuestions}
                  onChange={setSurveyQuestions}
                  issues={showSurveyIssues ? surveyIssues : []}
                />
              ) : null}
            </section>

            <section className="space-y-4 pb-56">
              <SectionTitle>Tagi wydarzenia</SectionTitle>
              <TagPicker
                options={catalogTags.map((tag) => tag.name).sort()}
                value={selectedTags}
                onChange={(names) => setSelectedTags(names.map((name) => name.toLowerCase()))}
                label="Szukaj lub dodaj tag"
                placeholder="Szukaj lub dodaj tag, np. warsztat…"
                allowCreate
                format={(name) => `#${name}`}
              />
            </section>
          </div>

          <div className="space-y-10">
            <Card className="gap-5 rounded-lg p-5 shadow-none">
              <SectionTitle>Ustawienia</SectionTitle>
              <div className="space-y-2">
                <FieldLabel htmlFor="event-type">Forma</FieldLabel>
                <Select
                  id="event-type"
                  value={type}
                  onChange={(changeEvent) =>
                    setType(changeEvent.target.value as EventRequest["type"])
                  }
                >
                  {EVENT_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="event-audience">Odbiorcy</FieldLabel>
                <Select
                  id="event-audience"
                  value={audience}
                  onChange={(changeEvent) =>
                    setAudience(changeEvent.target.value as EventRequest["audience"])
                  }
                >
                  {audienceOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="event-seat-limit">Limit miejsc</FieldLabel>
                <Input
                  id="event-seat-limit"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={seatLimit}
                  placeholder="Bez limitu"
                  onChange={(changeEvent) => setSeatLimit(changeEvent.target.value)}
                />
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="event-reminder">Przypomnienie</FieldLabel>
                <Select
                  id="event-reminder"
                  value={reminderLeadTime}
                  onChange={(changeEvent) => setReminderLeadTime(changeEvent.target.value)}
                >
                  {REMINDER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="event-registration-closes-at">Zamknięcie zapisów</FieldLabel>
                <Input
                  id="event-registration-closes-at"
                  type="datetime-local"
                  value={registrationClosesAt}
                  onChange={(changeEvent) => setRegistrationClosesAt(changeEvent.target.value)}
                />
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
