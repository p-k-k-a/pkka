"use client";

import { useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const MAX_WIDTH = 2560;

/** `null` keeps the picture's own proportions. */
const SHAPES = [
  { label: "Oryginał", aspect: null },
  { label: "16:9", aspect: 16 / 9 },
  { label: "4:3", aspect: 4 / 3 },
  { label: "1:1", aspect: 1 },
  { label: "3:4", aspect: 3 / 4 },
] as const;

/**
 * `cover`: a picture shown in a 16:9 box on cards and at the top of a page, like an event or post
 * cover. Always cropped to 16:9 and saved as JPEG.
 * `picture`: a picture placed in markdown text. Any shape, and a PNG stays PNG.
 */
type CropKind = "cover" | "picture";
type PendingCrop = { file: File; url: string; resolve: (file: File | null) => void };

/**
 * Asks how to crop a picked picture before it is uploaded: a cover always to 16:9, a picture in
 * the text to a shape the admin picks. Readers see the result whole, at full width, on every device.
 */
export function useImageCrop(kind: CropKind) {
  const [pending, setPending] = useState<PendingCrop | null>(null);

  useEffect(() => () => (pending ? URL.revokeObjectURL(pending.url) : undefined), [pending]);

  // A new pick while the dialog is open replaces the one waiting there, which is dropped.
  const prepare = (file: File) =>
    new Promise<File | null>((resolve) => {
      pending?.resolve(null);
      setPending({ file, url: URL.createObjectURL(file), resolve });
    });

  const finish = (file: File | null) => {
    pending?.resolve(file);
    setPending(null);
  };

  const dialog = pending ? (
    <ImageCropDialog key={pending.url} kind={kind} {...pending} onDone={finish} />
  ) : null;

  return { prepare, dialog };
}

type ImageCropDialogProps = {
  kind: CropKind;
  file: File;
  url: string;
  onDone: (file: File | null) => void;
};

function ImageCropDialog({ kind, file, url, onDone }: ImageCropDialogProps) {
  const isCover = kind === "cover";
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [shape, setShape] = useState<number | null>(isCover ? 16 / 9 : null);
  const [ownAspect, setOwnAspect] = useState<number | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const aspect = shape ?? ownAspect ?? 1;

  const save = async () => {
    if (!area) return;
    setIsSaving(true);
    // Always re-encoded, even uncropped: it caps the size and drops EXIF data such as GPS position.
    onDone(await cropFile(file, url, area, isCover));
  };

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onDone(null))}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isCover ? "Przytnij okładkę" : "Przytnij zdjęcie"}</DialogTitle>
          <DialogDescription>
            {isCover
              ? "Przeciągnij zdjęcie i przybliż je, żeby wybrać kadr 16:9."
              : "Wybierz kształt, przeciągnij i przybliż zdjęcie. Czytelnicy zobaczą je dokładnie tak, na całą szerokość tekstu."}
          </DialogDescription>
        </DialogHeader>
        {isCover ? null : (
          <div className="flex flex-wrap gap-2">
            {SHAPES.map((option) => (
              <Button
                key={option.label}
                type="button"
                size="sm"
                variant={shape === option.aspect ? "default" : "outline"}
                onClick={() => {
                  setShape(option.aspect);
                  setCrop({ x: 0, y: 0 });
                  setZoom(1);
                }}
              >
                {option.label}
              </Button>
            ))}
          </div>
        )}
        <div
          className={cn(
            "relative w-full overflow-hidden rounded-lg bg-black",
            isCover ? "aspect-[16/9]" : "h-[min(60vh,28rem)]",
          )}
        >
          <Cropper
            image={url}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            objectFit={isCover ? "cover" : "contain"}
            onMediaLoaded={(media) => setOwnAspect(media.naturalWidth / media.naturalHeight)}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        </div>
        <input
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          aria-label="Przybliżenie"
          className="accent-primary w-full"
          onChange={(changeEvent) => setZoom(Number(changeEvent.target.value))}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onDone(null)}>
            Anuluj
          </Button>
          <Button type="button" disabled={!area || isSaving} onClick={save}>
            {isCover ? "Użyj tego kadru" : "Wstaw zdjęcie"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

async function cropFile(
  file: File,
  url: string,
  area: Area,
  opaque: boolean,
): Promise<File | null> {
  const image = new Image();
  image.src = url;
  await image.decode();

  // Plenty for any screen, and keeps a crop of a large camera photo under the upload limit.
  const scale = Math.min(1, MAX_WIDTH / area.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(area.width * scale);
  canvas.height = Math.round(area.height * scale);
  // A cover is opaque, so JPEG: a pasted screenshot is a PNG several times the size. A picture in
  // the text keeps PNG, which may be a diagram with a transparent background.
  const type = opaque || file.type !== "image/png" ? "image/jpeg" : "image/png";
  const context = canvas.getContext("2d");
  if (context && type === "image/jpeg") {
    // JPEG has no transparency; without a fill a transparent background turns black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context?.drawImage(
    image,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
  const name = file.name.replace(/\.[^.]*$/, "") + (type === "image/png" ? ".png" : ".jpg");
  return blob ? new File([blob], name, { type: blob.type }) : null;
}
