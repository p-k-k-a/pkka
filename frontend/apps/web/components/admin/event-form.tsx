"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BellRing } from "lucide-react";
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
import { FieldLabel } from "@/components/admin/field-label";
import { SectionTitle } from "@/components/content/section-title";
import { TagPicker } from "@/components/profile/tag-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { MarkdownEditor } from "@/components/editor/markdown-editor";
import { eventDetailHref } from "@/lib/event-paths";
import {
  isFileNotUploaded,
  isStorageUnavailable,
  postContentRejectionMessage,
} from "@/lib/save-errors";
import {
  AUDIENCE_OPTIONS,
  IMAGE_UPLOAD,
  hasUnsignedPictures,
  isUnsignedPicture,
  EVENT_TYPE_OPTIONS,
  audienceLabel,
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from "@pkka/domain";

const ADMIN_EVENTS_PATH = "/dashboard/admin/events";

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
    queryClient.invalidateQueries({ queryKey: getListAdminEventsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListTagsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListEventOccupancyQueryKey() });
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
    }),
    [
      audience,
      cover.reference,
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
            {isStorageUnavailable(saveError)
              ? "Przechowywanie plików jest chwilowo niedostępne, więc nie da się zapisać nowej okładki ani nowych zdjęć. Spróbuj później albo zapisz wydarzenie bez nich."
              : isFileNotUploaded(saveError)
                ? "Okładka nie została przesłana. Usuń ją i wybierz ponownie."
                : (postContentRejectionMessage(saveError, fullDescription) ??
                "Nie udało się zapisać wydarzenia. Spróbuj ponownie.")}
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
                imageUpload={{ upload: descriptionImageUpload, rule: IMAGE_UPLOAD }}
              />
            </section>

            <section className="space-y-5">
              <SectionTitle>Okładka</SectionTitle>
              <CoverUploadField
                value={cover}
                onChange={setCover}
                upload={coverUpload}
                rule={IMAGE_UPLOAD}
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
