"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Eye } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  AdminUploadPurpose,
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
  presignAdminUpload,
  useCreateAdminEvent,
  useFileUpload,
  useListTags,
  useUpdateAdminEvent,
  type AdminEventResponse,
  type EventRequest,
  type PresignUpload,
} from "@pkka/api";
import { CoverUploadField, type CoverValue } from "@/components/admin/cover-upload-field";
import { SectionTitle } from "@/components/content/section-title";
import { TagPicker } from "@/components/profile/tag-picker";
import { DetailBackLink } from "@/components/content/detail-back-link";
import { PageHeader } from "@/components/content/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, useFieldErrors } from "@/components/forms/use-field-errors";
import { Select } from "@/components/ui/select";
import { MarkdownEditor } from "@/components/editor/markdown-editor";
import { eventDetailHref } from "@/lib/event-paths";
import {
  SurveyQuestionList,
  focusQuestion,
  newEventSurveyQuestions,
  toQuestionDrafts,
} from "@/components/admin/survey-question-list";
import { PublishNotice } from "@/components/admin/publish-notice";
import { SurveyPreviewDialog } from "@/components/admin/survey-preview";
import {
  isFileNotUploaded,
  isStorageUnavailable,
  contentRejectionMessage,
} from "@/lib/save-errors";
import {
  AUDIENCE_OPTIONS,
  SAVE_FAILED,
  fieldErrorsFrom,
  VISIBILITY_LABEL,
  IMAGE_UPLOAD,
  hasUnsignedPictures,
  isUnsignedPicture,
  EVENT_TYPE_OPTIONS,
  audienceLabel,
  formatSubmissionCount,
  fromDatetimeLocalValue,
  surveyQuestionIssue,
  toSurveyQuestionRequest,
  type SurveyQuestionDraft,
  toDatetimeLocalValue,
} from "@pkka/domain";
import { ADMIN_EVENTS_PATH } from "@/lib/admin-paths";

const presignCover: PresignUpload = (file) =>
  presignAdminUpload({ purpose: AdminUploadPurpose.EVENT_COVER, ...file });
const presignDescriptionImage: PresignUpload = (file) =>
  presignAdminUpload({ purpose: AdminUploadPurpose.EVENT_IMAGE, ...file });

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
  const fieldErrors = useFieldErrors();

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
    existingSurvey ? toQuestionDrafts(existingSurvey.questions) : newEventSurveyQuestions(),
  );
  const [showSurveyIssues, setShowSurveyIssues] = useState(false);
  const surveyIssues = surveyQuestions.map(surveyQuestionIssue);
  // The API returns the stored cover as a signed URL and takes it back unchanged on save.
  const [cover, setCover] = useState<CoverValue>({
    reference: event?.coverImageUrl,
    previewUrl: event?.coverImageUrl,
  });
  const coverUpload = useFileUpload({ rule: IMAGE_UPLOAD, presign: presignCover });
  const descriptionImageUpload = useFileUpload({
    rule: IMAGE_UPLOAD,
    presign: presignDescriptionImage,
  });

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
    void queryClient.invalidateQueries({ queryKey: getListAdminEventsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListTagsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListEventOccupancyQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListAdminSurveysQueryKey() });
    if (event) {
      void queryClient.invalidateQueries({ queryKey: getGetEventStatisticsQueryKey(event.id) });
      void queryClient.invalidateQueries({ queryKey: getListEventRegistrationsQueryKey(event.id) });
      void queryClient.invalidateQueries({ queryKey: getGetAdminEventBySlugQueryKey(event.slug) });
      void queryClient.invalidateQueries({ queryKey: getGetEventBySlugQueryKey(event.slug) });
    }
    toast.success(event ? "Zapisano zmiany w wydarzeniu." : "Wydarzenie zostało opublikowane.");
    router.push(event ? `${ADMIN_EVENTS_PATH}/${event.slug}` : ADMIN_EVENTS_PATH);
  };

  const onSaveError = (error: unknown) => {
    fieldErrors.setErrors(fieldErrorsFrom(error));
  };

  const createEvent = useCreateAdminEvent({
    mutation: { onSuccess: onSaved, onError: onSaveError },
  });
  const updateEvent = useUpdateAdminEvent({
    mutation: { onSuccess: onSaved, onError: onSaveError },
  });

  const isPending = createEvent.isPending || updateEvent.isPending;
  const isError = createEvent.isError || updateEvent.isError;
  // Checked once, on what the API sent: a cover picked since then is shown from the browser.
  const [picturesUnavailable] = useState(
    () => isUnsignedPicture(event?.coverImageUrl) || hasUnsignedPictures(event?.fullDescription),
  );
  const saveError = createEvent.error ?? updateEvent.error;
  // A picture pasted in from another editor is only a preview in this browser.
  const hasUnsentPicture = fullDescription.includes("](blob:");
  const canSave =
    title.trim().length > 0 &&
    Boolean(startsAtIso) &&
    Boolean(endsAtIso) &&
    periodValid &&
    registrationWindowValid &&
    !seatLimitInvalid &&
    !coverUpload.isUploading &&
    !descriptionImageUpload.isUploading &&
    !hasUnsentPicture &&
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
      coverImageUrl: cover.reference,
      reminderLeadTimeMinutes: reminderLeadTime === "" ? undefined : Number(reminderLeadTime),
      tags: selectedTags,
      feedbackSurvey: feedbackSurvey
        ? { questions: surveyQuestions.map(toSurveyQuestionRequest) }
        : undefined,
    }),
    [
      audience,
      cover.reference,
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
    const firstIssue = feedbackSurvey ? surveyIssues.findIndex(Boolean) : -1;
    if (firstIssue !== -1) {
      setShowSurveyIssues(true);
      toast.error("Uzupełnij zaznaczone pytania ankiety.");
      focusQuestion(surveyQuestions[firstIssue]);
      return;
    }
    const link = transmissionUrl.trim();
    if (link && !link.toLowerCase().startsWith("https://")) {
      fieldErrors.set("transmissionUrl", "Podaj link zaczynający się od https://.");
      document.getElementById("event-transmission-url")?.focus();
      return;
    }
    fieldErrors.reset();
    if (isEditing) {
      updateEvent.mutate({ id: event.id, data: payload });
    } else {
      createEvent.mutate({ data: payload });
    }
  };

  return (
    <div className="bg-background page-start pb-10 md:pb-16">
      <div className="page-width">
        <DetailBackLink
          href={event ? `${ADMIN_EVENTS_PATH}/${event.slug}` : ADMIN_EVENTS_PATH}
          label={event ? "Wróć do wydarzenia" : "Wróć do listy wydarzeń"}
          className="mb-8"
        />

        <PageHeader
          className="mb-10"
          title={isEditing ? "Edytuj wydarzenie" : "Dodaj wydarzenie do kalendarza"}
          action={
            <Button type="button" size="xl" disabled={!canSave} onClick={handleSave}>
              {isPending ? "Zapisywanie…" : isEditing ? "Zapisz zmiany" : "Opublikuj wydarzenie"}
            </Button>
          }
        />

        {!isEditing ? (
          <PublishNotice className="mb-6">
            Po publikacji wyślemy e-mail i powiadomienie push do wszystkich odbiorców wydarzenia.
          </PublishNotice>
        ) : null}

        {isEditing && startsAtIso && new Date(startsAtIso) > new Date() ? (
          <p className="bg-accent/10 text-foreground mb-6 flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm">
            <BellRing className="text-accent mt-0.5 size-4 shrink-0" aria-hidden />
            Zmiana terminu, formy, miejsca albo linku do transmisji wyśle zapisanym powiadomienie i
            maila z opisem zmian.
          </p>
        ) : null}

        {isError && Object.keys(fieldErrors.errors).length === 0 ? (
          <p className="text-destructive mb-6 font-medium">
            {isStorageUnavailable(saveError)
              ? "Przechowywanie plików jest chwilowo niedostępne, więc nie da się zapisać nowej okładki ani nowych zdjęć. Spróbuj później albo zapisz wydarzenie bez nich."
              : isFileNotUploaded(saveError)
                ? "Okładka nie została przesłana. Usuń ją i wybierz ponownie."
                : (contentRejectionMessage(saveError, fullDescription) ?? SAVE_FAILED)}
          </p>
        ) : null}

        {picturesUnavailable ? (
          <p className="text-destructive mb-6 font-medium" role="status">
            Zdjęć tego wydarzenia nie da się teraz pokazać, bo przechowywanie plików jest
            niedostępne. Możesz zapisać inne zmiany, jeśli nie zmienisz okładki ani zdjęć w opisie.
          </p>
        ) : null}

        {hasUnsentPicture ? (
          <p className="text-destructive mb-6 font-medium">
            Jedno ze zdjęć w opisie nie zostało przesłane. Usuń je i wstaw ponownie przyciskiem
            „Wstaw zdjęcie”.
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
              <Label htmlFor="event-title">Tytuł</Label>
              <Input
                id="event-title"
                value={title}
                maxLength={200}
                placeholder="np. Między Zoomem a doświadczeniem…"
                onChange={(changeEvent) => {
                  setTitle(changeEvent.target.value);
                  fieldErrors.clear("title");
                }}
              />
              <FieldError message={fieldErrors.errors.title} />
              {isEditing ? (
                <p className="text-muted-foreground text-xs">
                  Adres wydarzenia: {eventDetailHref(event.slug)}. Nie zmienia się przy edycji.
                </p>
              ) : null}
            </section>

            <section className="space-y-5">
              <SectionTitle>O wydarzeniu</SectionTitle>
              <MarkdownEditor
                initialContent={event?.fullDescription ?? ""}
                onChange={(value) => {
                  setFullDescription(value);
                  fieldErrors.clear("fullDescription");
                }}
                ariaLabel="Opis wydarzenia"
                imageUpload={{ upload: descriptionImageUpload, rule: IMAGE_UPLOAD }}
              />
              <FieldError message={fieldErrors.errors.fullDescription} />
            </section>

            <section className="space-y-5">
              <SectionTitle>Termin i miejsce</SectionTitle>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="event-starts-at">Start</Label>
                  <Input
                    id="event-starts-at"
                    type="datetime-local"
                    value={startsAt}
                    onChange={(changeEvent) => {
                      setStartsAt(changeEvent.target.value);
                      fieldErrors.clear("startsAt");
                    }}
                  />
                  <FieldError message={fieldErrors.errors.startsAt} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="event-ends-at">Koniec</Label>
                  <Input
                    id="event-ends-at"
                    type="datetime-local"
                    value={endsAt}
                    onChange={(changeEvent) => {
                      setEndsAt(changeEvent.target.value);
                      fieldErrors.clear("endsAt");
                    }}
                  />
                  <FieldError message={fieldErrors.errors.endsAt} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="event-location">Lokalizacja</Label>
                <Input
                  id="event-location"
                  value={location}
                  maxLength={300}
                  placeholder="Budynek D-17, sala 1.20, Kawiory 21, Kraków"
                  onChange={(changeEvent) => {
                    setLocation(changeEvent.target.value);
                    fieldErrors.clear("location");
                  }}
                />
                <FieldError message={fieldErrors.errors.location} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="event-transmission-url">Link do transmisji</Label>
                <Input
                  id="event-transmission-url"
                  value={transmissionUrl}
                  maxLength={500}
                  placeholder="https://"
                  onChange={(changeEvent) => {
                    setTransmissionUrl(changeEvent.target.value);
                    fieldErrors.clear("transmissionUrl");
                  }}
                />
                <FieldError message={fieldErrors.errors.transmissionUrl} />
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
                  ? `Uczestnicy już odpowiadają (${formatSubmissionCount(existingSurvey?.submissionCount ?? 0)}). Pytania możesz zmieniać, ale usunięcie pytania lub odpowiedzi skasuje to, co na nie odpowiedziano.`
                  : existingSurvey && !feedbackSurvey
                    ? "Zapisanie zmian usunie ankietę."
                    : "Gdy wydarzenie się skończy, ankieta otworzy się zapisanym uczestnikom i od razu wyślemy im e-mail oraz powiadomienie push. Będzie dostępna przez tydzień w zakładce Ankiety."}
              </p>
              {feedbackSurvey ? (
                <>
                  <SurveyQuestionList
                    questions={surveyQuestions}
                    onChange={setSurveyQuestions}
                    issues={showSurveyIssues ? surveyIssues : []}
                  />
                  <SurveyPreviewDialog
                    title={`Ocena wydarzenia: ${title.trim() || "bez tytułu"}`}
                    description=""
                    questions={surveyQuestions}
                  >
                    <Button type="button" variant="outline">
                      <Eye data-icon="inline-start" />
                      Podgląd ankiety
                    </Button>
                  </SurveyPreviewDialog>
                </>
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
                <Label htmlFor="event-type">Forma</Label>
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
                <Label htmlFor="event-audience">{VISIBILITY_LABEL}</Label>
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
                <Label htmlFor="event-seat-limit">Limit miejsc</Label>
                <Input
                  id="event-seat-limit"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={seatLimit}
                  placeholder="Bez limitu"
                  onChange={(changeEvent) => {
                    setSeatLimit(changeEvent.target.value);
                    fieldErrors.clear("seatLimit");
                  }}
                />
                <FieldError message={fieldErrors.errors.seatLimit} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="event-reminder">Przypomnienie</Label>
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
                <Label htmlFor="event-registration-closes-at">Zamknięcie zapisów</Label>
                <Input
                  id="event-registration-closes-at"
                  type="datetime-local"
                  value={registrationClosesAt}
                  onChange={(changeEvent) => {
                    setRegistrationClosesAt(changeEvent.target.value);
                    fieldErrors.clear("registrationClosesAt");
                  }}
                />
                <FieldError message={fieldErrors.errors.registrationClosesAt} />
              </div>
            </Card>
            <Card className="gap-5 rounded-lg p-5 shadow-none">
              <SectionTitle>Okładka</SectionTitle>
              <CoverUploadField
                value={cover}
                onChange={setCover}
                upload={coverUpload}
                rule={IMAGE_UPLOAD}
              />
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
