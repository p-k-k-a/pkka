import Image from "next/image";
import { cn } from "@/lib/utils";

const EMBLEM = "/brand/emblem.png";
/** The navy of the emblem vanishes on dark surfaces; this one is pale blue and white. */
const EMBLEM_ON_DARK = "/brand/emblem-on-dark.png";

/**
 * The faculty emblem next to the club name, laid out like the printed logo.
 * `onDark` for the footer band, which stays dark in both themes; otherwise the
 * emblem follows the theme.
 */
export function BrandLogo({ onDark = false, className }: { onDark?: boolean; className?: string }) {
  const emblemClass = "size-10 md:size-11";
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      {onDark ? (
        <Image src={EMBLEM_ON_DARK} alt="" width={44} height={44} className={emblemClass} />
      ) : (
        <>
          <Image
            src={EMBLEM}
            alt=""
            width={44}
            height={44}
            className={cn(emblemClass, "dark:hidden")}
          />
          <Image
            src={EMBLEM_ON_DARK}
            alt=""
            width={44}
            height={44}
            className={cn(emblemClass, "hidden dark:block")}
          />
        </>
      )}
      {/* Navy lettering, as in the printed logo; band is the palette's navy, and the background in dark. */}
      <span
        className={cn(
          "flex flex-col",
          onDark ? "text-band-foreground" : "text-band dark:text-foreground",
        )}
      >
        <span className="font-heading text-[20px] leading-none font-semibold tracking-tight md:text-[23px]">
          Klub Alumnów
        </span>
        <span
          className={cn(
            "mt-1.5 text-[11px] leading-none font-semibold tracking-widest uppercase",
            // In the header the centred menu sits right next to the logo below lg, so only the name stays.
            onDark ? null : "hidden lg:block",
          )}
        >
          Wydział Informatyki AGH
        </span>
      </span>
    </span>
  );
}
