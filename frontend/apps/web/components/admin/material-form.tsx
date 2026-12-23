"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Trash2, Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AdminUploadPurpose,
  Audience,
  EventTimeframe,
  MaterialType,
  getGetAdminMaterialQueryKey,
  getListAdminMaterialsQueryKey,
  getListMaterialsQueryKey,
  presignAdminUpload,
  useCreateAdminMaterial,
  useFileUpload,
  useListAdminEvents,
  useUpdateAdminMaterial,
  type AdminMaterialResponse,
  type MaterialRequest,
  type PresignUpload,
} from "@pkka/api";
import {
  MATERIAL_AUDIENCE_OPTIONS,
  MATERIAL_TITLE_MAX,
  MATERIAL_TYPE_OPTIONS,
  MATERIAL_UPLOAD,
  MATERIAL_URL_MAX,
  SAVE_FAILED,
  SCREEN_STATE_COPY,
  fieldErrorsFrom,
  VISIBILITY_LABEL,
  formatEventDateShort,
  isMaterialAudience,
  isMaterialType,
  isValidMaterialUrl,
  uploadLimitLabel,
  uploadedMaterialExtension,
} from "@pkka/domain";
import { Label } from "@/components/ui/label";
import { SectionTitle } from "@/components/content/section-title";
import { MaterialCard } from "@/components/materials/material-card";
import { UploadControl } from "@/components/upload/upload-control";
import { DetailBackLink } from "@/components/content/detail-back-link";
import { PageHeader } from "@/components/content/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FieldError, useFieldErrors } from "@/components/forms/use-field-errors";
import { toast } from "sonner";
import { isFileNotUploaded } from "@/lib/save-errors";
import { ADMIN_MATERIALS_PATH } from "@/lib/admin-paths";

// Enough for the club's whole calendar in one select.
const EVENT_OPTIONS_SIZE = 200;

const presignMaterial: PresignUpload = (file) =>
  presignAdminUpload({ purpose: AdminUploadPurpose.MATERIAL, ...file });

type MaterialFormProps = {
  material?: AdminMaterialResponse;
};

export function MaterialForm({ material }: MaterialFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isEditing = material !== undefined;
  const fieldErrors = useFieldErrors();

  const [title, setTitle] = useState(material?.title ?? "");
  const [description, setDescription] = useState(material?.description ?? "");
  const [type, setType] = useState<MaterialType>(material?.type ?? MaterialType.RECORDING);
  // A stored file is edited as its object key, so saving it unchanged sends the key back.
  const [url, setUrl] = useState(material?.fileKey ?? material?.url ?? "");
  const [eventId, setEventId] = useState(material?.eventId ?? "");
  const [audience, setAudience] = useState<Audience>(material?.audience ?? Audience.ALL_ALUMNI);
  // Known only for a file picked in this session; a stored one is named after the material.
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileUpload = useFileUpload({ rule: MATERIAL_UPLOAD, presign: presignMaterial });
  const uploadedExtension = uploadedMaterialExtension(url);

  const eventsQuery = useListAdminEvents({
    timeframe: EventTimeframe.ALL,
    size: EVENT_OPTIONS_SIZE,
    sort: ["startsAt,desc"],
  });
  const events = eventsQuery.data?.status === 200 ? (eventsQuery.data.data.content ?? []) : [];
  // A material can point at an event the list no longer returns (e.g. one deleted
  // since); keep it selectable so saving doesn't silently unlink it.
  const eventOptions =
    material?.eventId && !events.some((item) => item.id === material.eventId)
      ? [
          {
            id: material.eventId,
            title: material.eventDeleted
              ? "Usunięte wydarzenie"
              : (material.eventTitle ?? "Wydarzenie"),
            startsAt: undefined,
          },
        ]
      : [];
  const keepsDeletedEvent = material?.eventDeleted === true && eventId === material.eventId;
  const selectedEventTitle =
    events.find((item) => item.id === eventId)?.title ??
    (eventId === material?.eventId ? material?.eventTitle : undefined);

  const urlInvalid = url.trim() !== "" && !isValidMaterialUrl(url);

  const onSaved = () => {
    queryClient.invalidateQueries({ queryKey: getListAdminMaterialsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListMaterialsQueryKey() });
    if (material) {
      queryClient.invalidateQueries({ queryKey: getGetAdminMaterialQueryKey(material.id) });
    }
    toast.success(material ? "Zapisano zmiany w materiale." : "Materiał został dodany.");
    router.push(ADMIN_MATERIALS_PATH);
  };

  const onError = (error: unknown) => fieldErrors.setErrors(fieldErrorsFrom(error));
  const createMaterial = useCreateAdminMaterial({ mutation: { onSuccess: onSaved, onError } });
  const updateMaterial = useUpdateAdminMaterial({ mutation: { onSuccess: onSaved, onError } });

  const isPending = createMaterial.isPending || updateMaterial.isPending;
  const isError = createMaterial.isError || updateMaterial.isError;
  const canSave =
    title.trim().length > 0 && isValidMaterialUrl(url) && !fileUpload.isUploading && !isPending;

  const handleSave = () => {
    if (!canSave) return;
    fieldErrors.reset();
    const trimmedDescription = description.trim();
    const payload: MaterialRequest = {
      title: title.trim(),
      description: trimmedDescription || undefined,
      type,
      url: url.trim(),
      eventId: eventId || undefined,
      audience,
    };
    if (isEditing) {
      updateMaterial.mutate({ id: material.id, data: payload });
    } else {
      createMaterial.mutate({ data: payload });
    }
  };

  return (
    <div className="bg-background page-start pb-10 md:pb-16">
      <div className="page-width">
        <DetailBackLink
          href={ADMIN_MATERIALS_PATH}
          label="Wróć do listy materiałów"
          className="mb-8"
        />

        <PageHeader
          className="mb-10"
          title={isEditing ? "Edytuj materiał" : "Dodaj materiał"}
          action={
            <Button
              type="button"
              size="xl"
              className="gap-2"
              disabled={!canSave}
              onClick={handleSave}
            >
              {isPending ? "Zapisywanie…" : isEditing ? "Zapisz zmiany" : "Dodaj materiał"}
            </Button>
          }
        />

        {isError && Object.keys(fieldErrors.errors).length === 0 ? (
          <p className="text-destructive mb-6 font-medium">
            {isFileNotUploaded(createMaterial.error ?? updateMaterial.error)
              ? "Plik nie został przesłany. Usuń go i wybierz ponownie."
              : SAVE_FAILED}
          </p>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-16 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-12">
            <section className="space-y-5">
              <Label htmlFor="material-title">Tytuł</Label>
              <Input
                id="material-title"
                value={title}
                maxLength={MATERIAL_TITLE_MAX}
                placeholder="np. Nagranie: Między Zoomem a doświadczeniem"
                onChange={(changeEvent) => {
                  setTitle(changeEvent.target.value);
                  fieldErrors.clear("title");
                }}
              />
              <FieldError message={fieldErrors.errors.title} />
            </section>

            <section className="space-y-5">
              <SectionTitle>Link lub plik</SectionTitle>
              {uploadedExtension ? (
                <div className="border-border flex flex-wrap items-center gap-3 rounded-lg border p-4">
                  <FileText className="text-accent size-5 shrink-0" aria-hidden="true" />
                  <p className="text-foreground min-w-0 flex-1 text-sm font-medium break-words">
                    {uploadedFileName ?? `Wgrany plik ${uploadedExtension.toUpperCase()}`}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setUrl("");
                      setUploadedFileName(null);
                    }}
                  >
                    <Trash2
                      data-icon="inline-start"
                      className="text-destructive"
                      aria-hidden="true"
                    />
                    Usuń plik
                  </Button>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <Input
                      id="material-url"
                      type="url"
                      aria-label="Adres materiału"
                      value={url}
                      maxLength={MATERIAL_URL_MAX}
                      placeholder="https://www.youtube.com/watch?v=…"
                      aria-invalid={urlInvalid}
                      disabled={fileUpload.isUploading}
                      onChange={(changeEvent) => {
                        setUrl(changeEvent.target.value);
                        fieldErrors.clear("url");
                      }}
                    />
                    <FieldError message={fieldErrors.errors.url} />
                    {urlInvalid ? (
                      <p className="text-destructive text-xs font-medium">
                        Podaj pełny adres zaczynający się od http:// lub https://.
                      </p>
                    ) : (
                      <p className="text-muted-foreground text-xs">
                        YouTube, Google Drive lub inny publiczny link. Dla YouTube miniatura pojawi
                        się automatycznie.
                      </p>
                    )}
                  </div>
                  <UploadControl
                    upload={fileUpload}
                    rule={MATERIAL_UPLOAD}
                    onUploaded={(objectKey, file) => {
                      setUrl(objectKey);
                      setUploadedFileName(file.name);
                    }}
                    hint={
                      <p className="text-muted-foreground text-xs">
                        Zamiast linku możesz wgrać plik do {uploadLimitLabel(MATERIAL_UPLOAD)}:{" "}
                        {MATERIAL_UPLOAD.formats}.
                      </p>
                    }
                  >
                    <Upload data-icon="inline-start" aria-hidden="true" />
                    Wgraj plik
                  </UploadControl>
                </>
              )}
            </section>

            <section className="space-y-5">
              <SectionTitle>Opis</SectionTitle>
              <Textarea
                id="material-description"
                aria-label="Opis materiału"
                value={description}
                rows={5}
                placeholder="Krótko: czego dotyczy materiał i dla kogo jest."
                onChange={(changeEvent) => {
                  setDescription(changeEvent.target.value);
                  fieldErrors.clear("description");
                }}
              />
              <FieldError message={fieldErrors.errors.description} />
            </section>
          </div>

          <div className="space-y-10 lg:sticky lg:top-6">
            <Card className="gap-5 rounded-lg p-5 shadow-none">
              <SectionTitle>Ustawienia</SectionTitle>
              <div className="space-y-2">
                <Label htmlFor="material-type">Typ</Label>
                <Select
                  id="material-type"
                  value={type}
                  onChange={(changeEvent) => {
                    if (isMaterialType(changeEvent.target.value)) setType(changeEvent.target.value);
                  }}
                >
                  {MATERIAL_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="material-event">Wydarzenie</Label>
                <Select
                  id="material-event"
                  value={eventId}
                  disabled={eventsQuery.isPending}
                  onChange={(changeEvent) => setEventId(changeEvent.target.value)}
                >
                  <option value="">Bez wydarzenia</option>
                  {[...eventOptions, ...events].map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.startsAt
                        ? `${formatEventDateShort(item.startsAt)} · ${item.title}`
                        : item.title}
                    </option>
                  ))}
                </Select>
                {eventsQuery.isError ? (
                  <p className="text-muted-foreground text-xs">{SCREEN_STATE_COPY.errorTitle}</p>
                ) : keepsDeletedEvent ? (
                  <p className="text-destructive text-xs font-medium">
                    To wydarzenie zostało usunięte, więc materiał widzą tylko administratorzy.
                    Wybierz inne wydarzenie albo „Bez wydarzenia”, żeby go pokazać.
                  </p>
                ) : eventId ? (
                  <p className="text-muted-foreground text-xs">
                    Materiał zobaczą tylko osoby, które widzą to wydarzenie.
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="material-audience">{VISIBILITY_LABEL}</Label>
                <Select
                  id="material-audience"
                  value={audience}
                  disabled={eventId !== ""}
                  onChange={(changeEvent) => {
                    if (isMaterialAudience(changeEvent.target.value)) {
                      setAudience(changeEvent.target.value);
                    }
                  }}
                >
                  {MATERIAL_AUDIENCE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <p className="text-muted-foreground text-xs">
                  {eventId
                    ? "O widoczności decyduje wybrane wydarzenie. To ustawienie zadziała, gdy materiał nie będzie miał wydarzenia."
                    : "Kto zobaczy materiał, który nie jest przypisany do wydarzenia."}
                </p>
              </div>
            </Card>

            <div className="space-y-4">
              <SectionTitle>Podgląd karty</SectionTitle>
              <MaterialCard
                material={{
                  title,
                  description: description.trim() || undefined,
                  type,
                  url,
                  fileExtension: uploadedExtension,
                  eventTitle: selectedEventTitle,
                }}
                footer={<span />}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
