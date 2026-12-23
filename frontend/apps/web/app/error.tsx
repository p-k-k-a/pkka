"use client";

import { SCREEN_STATE_COPY } from "@pkka/domain";
import { ScreenState } from "@/components/content/screen-state";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <ScreenState
      title={SCREEN_STATE_COPY.crashTitle}
      description={SCREEN_STATE_COPY.crashDescription}
      onRetry={reset}
      back={{ href: "/", label: "Strona główna" }}
    />
  );
}
