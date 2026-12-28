import type { Locator, Page } from "@playwright/test";

/**
 * The card holding a heading, so its own buttons can be told apart from the other cards'. Cards
 * have no ARIA role to find them by; `data-slot="card"` is set by the shadcn Card component on
 * every card, which makes it as stable a hook as a test id.
 */
export function card(page: Page, heading: string): Locator {
  return page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole("heading", { name: heading }) });
}
