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

const MAX_WIDTH = 2560;

type PendingCrop = { file: File; url: string; resolve: (file: File | null) => void };

/** Asks for a 16:9 crop of a picked cover before it is uploaded. */
export function useCoverCrop() {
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
    <CoverCropDialog key={pending.url} {...pending} onDone={finish} />
  ) : null;

  return { prepare, dialog };
}

type CoverCropDialogProps = { file: File; url: string; onDone: (file: File | null) => void };

function CoverCropDialog({ file, url, onDone }: CoverCropDialogProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    if (!area) return;
    setIsSaving(true);
    onDone(await cropFile(file, url, area));
  };

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onDone(null))}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Przytnij okładkę</DialogTitle>
          <DialogDescription>
            Przeciągnij zdjęcie i przybliż je, żeby wybrać kadr 16:9.
          </DialogDescription>
        </DialogHeader>
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-black">
          <Cropper
            image={url}
            crop={crop}
            zoom={zoom}
            aspect={16 / 9}
            objectFit="cover"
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
            Użyj tego kadru
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

async function cropFile(file: File, url: string, area: Area): Promise<File | null> {
  const image = new Image();
  image.src = url;
  await image.decode();

  // Plenty for a cover, and keeps a crop of a large camera photo under the upload limit.
  const scale = Math.min(1, MAX_WIDTH / area.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(area.width * scale);
  canvas.height = Math.round(area.height * scale);
  canvas
    .getContext("2d")
    ?.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);

  // JPEG whatever came in: a pasted screenshot is a PNG several times the size, and covers are opaque.
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.9),
  );
  const name = file.name.replace(/\.[^.]*$/, "") + ".jpg";
  return blob ? new File([blob], name, { type: blob.type }) : null;
}
