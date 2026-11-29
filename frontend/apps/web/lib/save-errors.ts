import { ApiError } from "@pkka/api";

/**
 * The API answers 503 when a record that has an uploaded file attached is saved while the
 * object storage is not configured (it refuses rather than silently detaching the file), or
 * when a newly uploaded file cannot be checked because the storage does not answer.
 */
export function isStorageUnavailable(error: unknown) {
  return error instanceof ApiError && error.status === 503;
}

/**
 * The API answers 400 with reason `FILE_NOT_UPLOADED` when a file attached to a field (a cover,
 * a material's file) is not in the storage under the key the form sent. The form only gets a key
 * after its upload succeeded, so this means the file has to be picked again.
 */
export function isFileNotUploaded(error: unknown) {
  return (
    error instanceof ApiError &&
    error.status === 400 &&
    (error.body as { reason?: unknown } | null)?.reason === "FILE_NOT_UPLOADED"
  );
}

const POST_CONTENT_REASONS = {
  POST_CONTENT_LINK: "link",
  POST_CONTENT_PICTURE: "picture",
} as const;

/**
 * Why the API refused a post or an event because of its text, or null for any other error:
 * - `link`: a link to a stored file that is not a post picture (a material, a cover). Only
 *   pictures inserted with „Wstaw zdjęcie” can be placed in a post.
 * - `picture`: a picture that never reached the storage.
 */
export function postContentRejection(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 400) return null;
  const reason = (error.body as { reason?: unknown } | null)?.reason;
  return typeof reason === "string" && reason in POST_CONTENT_REASONS
    ? POST_CONTENT_REASONS[reason as keyof typeof POST_CONTENT_REASONS]
    : null;
}

const MARKDOWN_IMAGE_TARGET = /!\[[^\]]*\]\(([^)\s]+)/g;

/**
 * Which picture in the content (counting from 1) the API refused, from the `objectKey` it sent
 * back. The content holds a new picture by its key and an earlier one by a signed URL with the key
 * in its path, so a target containing the key is the one. Null when it cannot be told.
 */
function refusedPictureNumber(error: unknown, content: string) {
  if (!(error instanceof ApiError)) return null;
  const objectKey = (error.body as { objectKey?: unknown } | null)?.objectKey;
  if (typeof objectKey !== "string" || !objectKey) return null;
  const targets = [...content.matchAll(MARKDOWN_IMAGE_TARGET)].map((match) => match[1] ?? "");
  const index = targets.findIndex((target) => target.includes(objectKey));
  return index === -1 ? null : index + 1;
}

/**
 * The message for a post or an event refused because of its text; null for any other error. `content` is
 * what the editor holds, used to say which picture it was.
 */
export function postContentRejectionMessage(error: unknown, content: string) {
  switch (postContentRejection(error)) {
    case "link":
      return "W treści jest link do pliku z materiałów albo okładki. W treści mogą być tylko zdjęcia wstawione przyciskiem „Wstaw zdjęcie”. Usuń ten link.";
    case "picture": {
      const number = refusedPictureNumber(error, content);
      const which = number ? `Zdjęcie nr ${number} w treści` : "Jedno ze zdjęć w treści";
      return `${which} nie zostało przesłane. Usuń je i wstaw ponownie przyciskiem „Wstaw zdjęcie”.`;
    }
    default:
      return null;
  }
}
