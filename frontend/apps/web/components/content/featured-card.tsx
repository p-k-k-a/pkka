import Image from "next/image";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { CardHeading } from "@/components/content/card-heading";

type FeaturedCardProps = {
  href: string;
  /** Without one the card has no picture. */
  imageSrc: string | null;
  imageAlt: string;
  /** Load the image straight from its URL instead of through the image optimizer; see CoverImage. */
  unoptimized?: boolean;
  badge?: React.ReactNode;
  title: string;
  meta: React.ReactNode;
  className?: string;
};

export function FeaturedCard({
  href,
  imageSrc,
  imageAlt,
  unoptimized = false,
  badge,
  title,
  meta,
  className,
}: FeaturedCardProps) {
  return (
    <Link
      href={href}
      className={`group focus-visible:ring-ring block rounded-xl transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none ${className ?? ""}`}
    >
      <Card className="bg-muted flex h-full flex-col gap-0 overflow-hidden rounded-xl p-0 shadow-none ring-0 md:flex-row">
        {imageSrc ? (
          <div className="relative aspect-[4/3] w-full shrink-0 md:aspect-auto md:min-h-80 md:w-1/2">
            <Image
              src={imageSrc}
              alt={imageAlt}
              fill
              sizes="(max-width: 768px) 100vw, 640px"
              className="object-cover"
              priority
              unoptimized={unoptimized}
            />
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col gap-6 p-6 md:p-10">
          {badge ? <div className="flex flex-wrap items-center gap-2">{badge}</div> : null}
          <CardHeading className="text-[23px] md:text-[28px]">{title}</CardHeading>
          {meta}
        </div>
      </Card>
    </Link>
  );
}
