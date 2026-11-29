"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { ImageIcon, ImagePlus, Trash2 } from "lucide-react";
import type { FileUpload } from "@pkka/api";
import { uploadLimitLabel, type LabelledUploadRule } from "@pkka/domain";
import {
  imageFile,
  UploadMessage,
  UploadProgress,
  useFilePicker,
} from "@/components/upload/upload-control";
import { Button } from "@/components/ui/button";
import { useObjectUrl } from "@/lib/use-object-url";
import { cn } from "@/lib/utils";
import { useImageCrop } from "@/components/admin/image-crop-dialog";

export type CoverValue = {
  /** What goes into the request: the `objectKey` of a new upload, or the URL the API returned. */
  reference?: string;
  /** What the browser can show: a local preview of a new upload, or the URL the API returned. */
  previewUrl?: string;
};

type CoverUploadFieldProps = {
  value: CoverValue;
  onChange: (value: CoverValue) => void;
  upload: FileUpload;
  rule: LabelledUploadRule;
};

/** Cover image picker for the admin editor forms: preview, upload, replace, remove, paste. */
export function CoverUploadField({ value, onChange, upload, rule }: CoverUploadFieldProps) {
  const createPreview = useObjectUrl();
  const coverCrop = useImageCrop("cover");
  const picker = useFilePicker({
    upload,
    rule,
    prepare: coverCrop.prepare,
    onUploaded: (objectKey, file) =>
      onChange({ reference: objectKey, previewUrl: createPreview(file) }),
  });
  // A cover saved before uploads existed can be anything; only show what a browser can load.
  const previewUrl = /^(https?:|blob:)/i.test(value.previewUrl ?? "") ? value.previewUrl : null;

  // A picture pasted or dropped anywhere on the form becomes the cover, unless the post editor
  // takes it or it is pasted into a text field. Covering the whole page also keeps the browser
  // from opening a file dropped next to the drop zone, which would lose the form.
  const [isDragging, setIsDragging] = useState(false);
  const onTransfer = useEffectEvent((transferEvent: ClipboardEvent | DragEvent) => {
    const isPaste = transferEvent.type === "paste";
    const data = isPaste
      ? (transferEvent as ClipboardEvent).clipboardData
      : (transferEvent as DragEvent).dataTransfer;
    if (!data?.types.includes("Files")) return;
    // Already taken by the text editor, which handles its own drags and drops.
    if (transferEvent.defaultPrevented) return setIsDragging(false);
    const target = transferEvent.target as HTMLElement | null;
    if (isPaste && target?.closest("input, textarea, [contenteditable]")) return;

    transferEvent.preventDefault();
    if (transferEvent.type === "dragover") return setIsDragging(true);
    setIsDragging(false);
    const image = imageFile(data);
    if (image && !upload.isUploading) void picker.pick(image);
  });

  useEffect(() => {
    const listener = (transferEvent: Event) => onTransfer(transferEvent as DragEvent);
    const stopDragging = (dragEvent: DragEvent) => dragEvent.relatedTarget ?? setIsDragging(false);
    for (const type of ["paste", "dragover", "drop"]) document.addEventListener(type, listener);
    document.addEventListener("dragleave", stopDragging);
    // Capture phase: the text editor stops the drops it takes before they reach the document.
    const dropped = () => setIsDragging(false);
    document.addEventListener("drop", dropped, true);
    return () => {
      document.removeEventListener("drop", dropped, true);
      for (const type of ["paste", "dragover", "drop"])
        document.removeEventListener(type, listener);
      document.removeEventListener("dragleave", stopDragging);
    };
  }, []);

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "bg-background border-border text-muted-foreground relative flex aspect-[16/9] w-full max-w-xl items-center justify-center overflow-hidden rounded-lg border-2 border-dashed",
          isDragging && "border-primary bg-primary/10",
        )}
      >
        {isDragging ? (
          <p className="text-primary absolute z-10 rounded-md bg-black/60 px-3 py-1.5 text-sm font-medium">
            Upuść, aby ustawić okładkę
          </p>
        ) : null}
        {previewUrl ? (
          // A plain <img>: next/image cannot show a local blob: preview.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="Podgląd okładki" className="size-full object-cover" />
        ) : isDragging ? null : (
          <ImageIcon className="size-8" aria-hidden="true" />
        )}
      </div>
      <div className="flex flex-col gap-2">
        {picker.fileInput}
        {upload.isUploading ? (
          <UploadProgress upload={upload} />
        ) : (
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" onClick={picker.open}>
              <ImagePlus data-icon="inline-start" aria-hidden="true" />
              {value.reference ? "Zmień okładkę" : "Wgraj okładkę"}
            </Button>
            {value.reference ? (
              <Button type="button" variant="ghost" onClick={() => onChange({})}>
                <Trash2 data-icon="inline-start" aria-hidden="true" />
                Usuń okładkę
              </Button>
            ) : null}
          </div>
        )}
        {picker.message ? (
          <UploadMessage message={picker.message} />
        ) : (
          <p className="text-muted-foreground text-xs">
            {rule.formats}, do {uploadLimitLabel(rule)}. Najlepiej w proporcjach 16:9. Możesz też
            wkleić zdjęcie (Ctrl+V) albo je tu przeciągnąć.
          </p>
        )}
      </div>
      {coverCrop.dialog}
    </div>
  );
}
