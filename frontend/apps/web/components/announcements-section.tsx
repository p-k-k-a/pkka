"use client";

import Link from "next/link";
import { PostAudience, useListPosts } from "@pkka/api";
import { Card } from "@/components/ui/card";
import { CardHeading } from "@/components/content/card-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AlumniOnlyBadge } from "@/components/content/alumni-only-badge";
import { FeaturedCard } from "@/components/content/featured-card";
import { PageHeader, PageIntro } from "@/components/content/page-header";
import { ScreenState } from "@/components/content/screen-state";
import { PublishedMeta } from "@/components/content/published-meta";
import { SectionShell } from "@/components/content/section-shell";
import { cardCoverImageSrc } from "@/lib/content-images";
import { CardCover } from "@/components/content/card-cover";
import { PAGE_INTROS } from "@pkka/domain";

type AnnouncementsSectionProps = {
  /** "dashboard" makes the news the page itself, with its own heading band. */
  variant?: "public" | "dashboard";
};

const GRID_CLASS = "grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3";
const FEATURED_SPAN_CLASS = "md:col-span-2 lg:col-span-3";

export function AnnouncementsSkeleton() {
  return (
    <div className={GRID_CLASS}>
      <Skeleton className={`bg-muted h-80 w-full rounded-xl ${FEATURED_SPAN_CLASS}`} />
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="bg-muted h-56 w-full rounded-xl" />
      ))}
    </div>
  );
}

function AnnouncementsGrid({ basePath }: { basePath: string }) {
  const {
    data: response,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useListPosts({
    size: 10,
  });
  const announcements = response?.data?.content ?? [];

  if (isLoading) return <AnnouncementsSkeleton />;
  if (isError) {
    return <ScreenState compact error={error} onRetry={refetch} isRetrying={isFetching} />;
  }
  if (announcements.length === 0) {
    return <p className="text-muted-foreground">Brak wpisów.</p>;
  }

  return (
    <div className={GRID_CLASS}>
      {announcements.map((post, index) => {
        const href = `${basePath}/${post.slug ?? ""}`;
        const badge = post.audience === PostAudience.ALUMNI ? <AlumniOnlyBadge /> : null;

        if (index === 0) {
          return (
            <FeaturedCard
              key={post.id}
              href={href}
              imageSrc={cardCoverImageSrc(post.coverImageUrl)}
              imageAlt=""
              unoptimized
              badge={badge}
              title={post.title ?? ""}
              meta={<PublishedMeta publishedAt={post.publishedAt} />}
              className={FEATURED_SPAN_CLASS}
            />
          );
        }

        return (
          <Link
            key={post.id}
            href={href}
            className="group focus-visible:ring-ring block h-full min-w-0 rounded-xl transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none"
          >
            <Card className="bg-muted flex h-full flex-col gap-0 overflow-hidden rounded-xl p-0 shadow-none ring-0">
              <CardCover imageUrl={post.coverImageUrl} />
              <div className="flex flex-1 flex-col gap-6 p-6">
                {badge}
                <CardHeading>{post.title}</CardHeading>
                <PublishedMeta publishedAt={post.publishedAt} />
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
      <PageIntro>
        <PageHeader title="Aktualności" description={PAGE_INTROS.news} />
      </PageIntro>

      <section className="bg-background px-4 pb-10 md:px-10 md:pb-20">
        <div className="page-width">
          <AnnouncementsGrid basePath="/dashboard/announcements" />
        </div>
      </section>
    </div>
  );
}
