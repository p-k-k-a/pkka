"use client";

import { CoverUploadField, type CoverValue } from "@/components/admin/cover-upload-field";
import { FieldLabel } from "@/components/admin/field-label";
import { SectionTitle } from "@/components/content/section-title";
import { MarkdownEditor } from "@/components/editor/markdown-editor";
import {
  isFileNotUploaded,
  isStorageUnavailable,
  contentRejectionMessage,
} from "@/lib/save-errors";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  hasUnsignedPictures,
  IMAGE_UPLOAD,
  isUnsignedPicture,
  POST_AUDIENCE_OPTIONS,
} from "@pkka/domain";
import {
  AdminUploadPurpose,
  getGetAdminPostQueryKey,
  getGetPostQueryKey,
  getListAdminPostsQueryKey,
  getListPostsQueryKey,
  presignAdminUpload,
  useCreateAdminPost,
  useFileUpload,
  useUpdateAdminPost,
  PostAudience,
  type AdminPostResponse,
  type PresignUpload,
} from "@pkka/api";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PublishNotice } from "@/components/admin/publish-notice";
import { useState } from "react";
import { toast } from "sonner";

const presignCover: PresignUpload = (file) =>
  presignAdminUpload({ purpose: AdminUploadPurpose.POST_COVER, ...file });
const presignContentImage: PresignUpload = (file) =>
  presignAdminUpload({ purpose: AdminUploadPurpose.POST_IMAGE, ...file });

type PostFormProps = {
  post?: AdminPostResponse;
};

export function PostForm({ post }: PostFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isEditing = post !== undefined;

  const [title, setTitle] = useState(post?.title ?? "");
  const [content, setContent] = useState(post?.content ?? "");
  const [audience, setAudience] = useState<PostAudience>(post?.audience ?? PostAudience.PUBLIC);
  // The API returns the stored cover as a signed URL and takes it back unchanged on save.
  const [cover, setCover] = useState<CoverValue>({
    reference: post?.coverImageUrl,
    previewUrl: post?.coverImageUrl,
  });
  const coverUpload = useFileUpload({ rule: IMAGE_UPLOAD, presign: presignCover });
  const contentImageUpload = useFileUpload({
    rule: IMAGE_UPLOAD,
    presign: presignContentImage,
  });
  // Checked once, on what the API sent: a picture picked since then is shown from the browser.
  const [picturesUnavailable] = useState(
    () => isUnsignedPicture(post?.coverImageUrl) || hasUnsignedPictures(post?.content),
  );

  const createPost = useCreateAdminPost();
  const updatePost = useUpdateAdminPost();

  const [saved, setSaved] = useState(false);
  const isPending = createPost.isPending || updatePost.isPending || saved;
  const isError = createPost.isError || updatePost.isError;
  const saveError = createPost.error ?? updatePost.error;
  // A picture pasted in from another editor is only a preview in this browser: the file never
  // reached the storage, so the post would be saved with a dead image.
  const hasUnsentPicture = content.includes("](blob:");
  const canSave =
    title.trim().length > 0 &&
    content.trim().length > 0 &&
    !hasUnsentPicture &&
    !coverUpload.isUploading &&
    !contentImageUpload.isUploading &&
    !isPending;

  const onSaved = (savedId: string) => {
    queryClient.invalidateQueries({ queryKey: getListAdminPostsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetAdminPostQueryKey(savedId) });
    queryClient.invalidateQueries({ queryKey: getListPostsQueryKey() });
    if (isEditing) queryClient.invalidateQueries({ queryKey: getGetPostQueryKey(post.slug) });
    setSaved(true);
    toast.success(isEditing ? "Zapisano zmiany" : "Wpis opublikowany");
    router.push("/dashboard/posts");
  };

  const save = () => {
    if (!canSave) return;
    const data = {
      title: title.trim(),
      content,
      audience,
      coverImageUrl: cover.reference,
    } as const;
    if (isEditing) {
      updatePost.mutate({ id: post.id, data }, { onSuccess: () => onSaved(post.id) });
    } else {
      createPost.mutate({ data }, { onSuccess: (response) => onSaved(response.data.id) });
    }
  };

  return (
    <div className="bg-background px-4 py-10 md:px-10 md:py-16">
      <div className="mx-auto max-w-[1280px]">
        <Button asChild variant="ghost" size="sm" className="mb-8 -ml-2">
          <Link href="/dashboard/posts">
            <ArrowLeft data-icon="inline-start" />
            Wróć do listy wpisów
          </Link>
        </Button>

        <div className="mb-10 flex flex-wrap items-start justify-between gap-4">
          <h1 className="font-heading text-foreground text-[28px] font-semibold tracking-tight md:text-[33px]">
            {isEditing ? "Edytuj wpis" : "Nowy wpis"}
          </h1>
          <Button type="button" size="xl" disabled={!canSave} onClick={save}>
            {isPending ? "Zapisywanie…" : isEditing ? "Zapisz zmiany" : "Opublikuj wpis"}
          </Button>
        </div>

        {!isEditing ? (
          <PublishNotice className="mb-6">
            Po publikacji wyślemy e-mail i powiadomienie push do wszystkich odbiorców wpisu.
          </PublishNotice>
        ) : null}

        {isError ? (
          <p className="text-destructive mb-6 font-medium">
            {isStorageUnavailable(saveError)
              ? "Przechowywanie plików jest chwilowo niedostępne, więc nie da się zapisać nowej okładki ani nowych zdjęć. Spróbuj później albo zapisz wpis bez nich."
              : isFileNotUploaded(saveError)
                ? "Okładka nie została przesłana. Usuń ją i wybierz ponownie."
                : (contentRejectionMessage(saveError, content) ??
                  "Nie udało się zapisać wpisu. Spróbuj ponownie.")}
          </p>
        ) : null}

        {picturesUnavailable ? (
          <p className="text-destructive mb-6 font-medium" role="status">
            Zdjęć tego wpisu nie da się teraz pokazać, bo przechowywanie plików jest niedostępne.
            Możesz zapisać inne zmiany, jeśli nie zmienisz okładki ani zdjęć w treści.
          </p>
        ) : null}

        {hasUnsentPicture ? (
          <p className="text-destructive mb-6 font-medium">
            Jedno ze zdjęć w treści nie zostało przesłane. Usuń je i wstaw ponownie przyciskiem
            „Wstaw zdjęcie”.
          </p>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-16 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-12">
            <section className="space-y-5">
              <FieldLabel htmlFor="post-title">Tytuł</FieldLabel>
              <Input
                id="post-title"
                value={title}
                maxLength={300}
                placeholder="np. Relacja z debaty: AI w przemyśle"
                className="font-heading h-auto min-h-14 py-3 text-lg font-semibold md:text-[23px]"
                onChange={(event) => setTitle(event.target.value)}
              />
              <p className="text-muted-foreground text-xs">
                {!isEditing
                  ? "Adres wpisu wygenerujemy automatycznie z tytułu."
                  : `Adres wpisu: /${post.slug}. Nie zmienia się przy edycji.`}
              </p>
            </section>

            <section className="space-y-5">
              <SectionTitle>Treść</SectionTitle>
              <MarkdownEditor
                initialContent={post?.content ?? ""}
                onChange={setContent}
                imageUpload={{ upload: contentImageUpload, rule: IMAGE_UPLOAD }}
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
          </div>

          <div className="space-y-10">
            <Card className="gap-5 rounded-lg p-5 shadow-none">
              <SectionTitle>Ustawienia</SectionTitle>
              <div className="space-y-2">
                <FieldLabel htmlFor="post-audience">Odbiorcy</FieldLabel>
                <Select
                  id="post-audience"
                  value={audience}
                  onChange={(changeEvent) => setAudience(changeEvent.target.value as PostAudience)}
                >
                  {POST_AUDIENCE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
