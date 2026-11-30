import Image from "next/image";
import { remoteCoverImageSrc } from "@/lib/content-images";
import { cn } from "@/lib/utils";

type CardCoverProps = {
  imageUrl?: string;
  className?: string;
};

export function CardCover({ imageUrl, className }: CardCoverProps) {
  const src = remoteCoverImageSrc(imageUrl);
  if (!src) return null;

  return (
    <div className={cn("relative aspect-[16/9] w-full shrink-0", className)}>
      <Image
        src={src}
        alt=""
        fill
        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 420px"
        className="object-cover"
        unoptimized
      />
    </div>
  );
}
