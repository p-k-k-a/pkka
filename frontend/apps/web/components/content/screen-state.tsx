"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { CloudOff, FileQuestion, Lock } from "lucide-react";
import { SCREEN_STATE_COPY, screenStateFrom, type ScreenStateEntity } from "@pkka/domain";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ScreenStateProps = {
  error?: unknown;
  entity?: ScreenStateEntity;
  routeNotFound?: boolean;
  back?: { href: string; label: string };
  onRetry?: () => unknown;
  isRetrying?: boolean;
  title?: string;
  description?: string;
  compact?: boolean;
};

export function ScreenState({
  error,
  entity = "page",
  routeNotFound,
  back,
  onRetry,
  isRetrying,
  title,
  description,
  compact,
}: ScreenStateProps) {
  const kind = screenStateFrom(error);
  if (routeNotFound && kind === "not-found") notFound();

  const copy = {
    "not-found": {
      Icon: FileQuestion,
      title: SCREEN_STATE_COPY.notFoundTitle(entity),
      description: SCREEN_STATE_COPY.notFoundDescription,
    },
    "no-access": {
      Icon: Lock,
      title: SCREEN_STATE_COPY.noAccessTitle,
      description: SCREEN_STATE_COPY.noAccessDescription,
    },
    error: {
      Icon: CloudOff,
      title: SCREEN_STATE_COPY.errorTitle,
      description: SCREEN_STATE_COPY.errorDescription,
    },
  }[kind];
  const Icon = copy.Icon;
  const Heading = compact ? "h2" : "h1";

  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-[720px] flex-col items-center gap-3 px-4 text-center",
        compact ? "py-10" : "py-16 md:py-24",
      )}
    >
      <Icon className="text-muted-foreground size-8" aria-hidden="true" />
      <Heading className="font-heading text-foreground text-[24px] leading-tight font-semibold">
        {title ?? copy.title}
      </Heading>
      <p className="text-muted-foreground leading-relaxed">{description ?? copy.description}</p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        {onRetry && kind === "error" ? (
          <Button type="button" disabled={isRetrying} onClick={() => void onRetry()}>
            {SCREEN_STATE_COPY.retry}
          </Button>
        ) : null}
        {back ? (
          <Button asChild variant="outline">
            <Link href={back.href}>{back.label}</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
