"use client";

import { SCREEN_STATE_COPY } from "@pkka/domain";
import { ScreenState } from "@/components/content/screen-state";
import "./globals.css";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="pl">
      <body className="font-sans">
        <ScreenState
          title={SCREEN_STATE_COPY.crashTitle}
          description={SCREEN_STATE_COPY.crashDescription}
          onRetry={reset}
        />
      </body>
    </html>
  );
}
