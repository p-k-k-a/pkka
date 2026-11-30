"use client";

import Image from "next/image";
import Link from "next/link";
import { PostAudience, useListPosts } from "@pkka/api";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlumniOnlyBadge } from "@/components/content/alumni-only-badge";
import { CardLinkFooter } from "@/components/content/card-link-footer";
import { FeaturedCard } from "@/components/content/featured-card";
import { PublishedMeta } from "@/components/content/published-meta";
import { SectionShell } from "@/components/content/section-shell";
import { remoteCoverImageSrc } from "@/lib/content-images";

type AnnouncementsSectionProps = {
  /** "dashboard" makes the news the page itself, with its own heading band. */
  variant?: "public" | "dashboard";
};

const GRID_CLASS = "grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3";
const FEATURED_SPAN_CLASS = "md:col-span-2 lg:col-span-3";

export function AnnouncementsSkeleton() {
  return (
    <div className={GRID_CLASS}>
      <Skeleton className={`bg-muted h-80 w-full rounded-none ${FEATURED_SPAN_CLASS}`} />
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="bg-muted h-56 w-full rounded-none" />
      ))}
    </div>
  );
}

function AnnouncementsGrid({ basePath }: { basePath: string }) {
  const { data: response, isLoading, isError } = useListPosts({ size: 10 });
  const announcements = response?.data?.content ?? [];

  if (isLoading) return <AnnouncementsSkeleton />;
  if (isError) {
    return <p className="text-destructive font-medium">Nie udało się załadować aktualności.</p>;
  }
  if (announcements.length === 0) {
    return <p className="text-muted-foreground">Brak opublikowanych wpisów.</p>;
  }

  return (
    <div className={GRID_CLASS}>
      {announcements.map((post, index) => {
        const href = `${basePath}/${post.slug ?? ""}`;
        const badge = post.audience === PostAudience.ALUMNI ? <AlumniOnlyBadge /> : null;

        if (index === 0) {
          const coverSrc = remoteCoverImageSrc(post.coverImageUrl);
          return (
            <FeaturedCard
              key={post.id}
              href={href}
              imageSrc={coverSrc}
              imageAlt=""
              unoptimized
              label="Najnowsze"
              badge={badge}
              title={post.title ?? ""}
              meta={<PublishedMeta publishedAt={post.publishedAt} />}
              cta="Czytaj dalej"
              className={FEATURED_SPAN_CLASS}
            />
          );
        }

        const coverSrc = remoteCoverImageSrc(post.coverImageUrl);
        return (
          <Link
            key={post.id}
            href={href}
            className="group focus-visible:ring-ring block h-full min-w-0 rounded-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none"
          >
            <Card className="bg-muted flex h-full flex-col gap-0 overflow-hidden rounded-none p-0 shadow-none ring-0">
              {coverSrc ? (
                <div className="relative aspect-[16/9] w-full shrink-0">
                  <Image
                    src={coverSrc}
                    alt=""
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 420px"
                    className="object-cover"
                    unoptimized
                  />
                </div>
              ) : null}
              <div className="flex flex-1 flex-col gap-6 p-6">
                {badge}
                <h3 className="font-heading text-foreground text-lg leading-snug font-semibold">
                  {post.title}
                </h3>
                <PublishedMeta publishedAt={post.publishedAt} />
                <CardLinkFooter>Czytaj dalej</CardLinkFooter>
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

export function AnnouncementsSection({ variant = "public" }: AnnouncementsSectionProps) {
  if (variant === "public") {
    return (
      <SectionShell title="Aktualności" as="section">
        <AnnouncementsGrid basePath="/announcements" />
      </SectionShell>
    );
  }

  return (
    <div>
      <section className="bg-background px-4 pt-10 pb-6 md:px-10 md:pt-16 md:pb-8">
        <div className="mx-auto max-w-[1280px] space-y-6">
          <h1 className="font-heading text-foreground text-[28px] font-semibold tracking-tight md:text-[33px]">
            Aktualności
          </h1>
          <p className="text-muted-foreground max-w-2xl text-base leading-relaxed">
            Ogłoszenia i relacje od Klubu oraz Wydziału Informatyki AGH.
          </p>
        </div>
      </section>

      <section className="bg-background px-4 pb-10 md:px-10 md:pb-20">
        <div className="mx-auto max-w-[1280px]">
          <AnnouncementsGrid basePath="/dashboard/announcements" />
        </div>
      </section>
    </div>
  );
}
