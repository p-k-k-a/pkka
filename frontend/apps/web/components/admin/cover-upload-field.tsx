"use client";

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

/** Cover image picker for the admin editor forms: preview, upload, replace, remove. */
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

  return (
    <div className="space-y-4">
      {/* A picture dropped on the box becomes the cover. */}
      <div
        className="bg-background border-border text-muted-foreground relative flex aspect-[16/9] w-full max-w-xl items-center justify-center overflow-hidden rounded-lg border-2 border-dashed"
        onDragOver={(dragEvent) => dragEvent.preventDefault()}
        onDrop={(dropEvent) => {
          dropEvent.preventDefault();
          const image = imageFile(dropEvent.dataTransfer);
          if (image && !upload.isUploading) void picker.pick(image);
        }}
      >
        {previewUrl ? (
          // A plain <img>: next/image cannot show a local blob: preview.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="Podgląd okładki" className="size-full object-cover" />
        ) : (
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
              <Button type="button" variant="outline" onClick={() => onChange({})}>
                <Trash2 data-icon="inline-start" className="text-destructive" aria-hidden="true" />
                Usuń okładkę
              </Button>
            ) : null}
          </div>
        )}
        {picker.message ? (
          <UploadMessage message={picker.message} />
        ) : (
          <p className="text-muted-foreground text-xs">
            {rule.formats}, do {uploadLimitLabel(rule)}.
          </p>
        )}
      </div>
      {coverCrop.dialog}
    </div>
  );
}
