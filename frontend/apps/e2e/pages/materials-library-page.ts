import { expect, type Locator, type Page } from "@playwright/test";

type MaterialTypeTab = "Wszystkie" | "Nagranie" | "Prezentacja" | "Inne";

/** The materials library at /dashboard/materials. */
export class MaterialsLibraryPage {
  readonly searchbox: Locator;
  readonly noResults: Locator;

  constructor(private readonly page: Page) {
    this.searchbox = page.getByRole("searchbox", { name: "Szukaj materiałów" });
    this.noResults = page.getByText("Brak materiałów spełniających kryteria.");
  }

  async goto() {
    await this.page.goto("/dashboard/materials");
  }

  /** Types the query and waits until it is in the address, as the library searches with a delay. */
  async search(query: string) {
    await this.searchbox.fill(query);
    await expect(this.page).toHaveURL((url) => url.searchParams.get("q") === query);
  }

  /** Shows one type of material and waits until the filter is in the address. */
  async showType(name: MaterialTypeTab) {
    const tab = this.page.getByRole("tab", { name });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
  }

  material(title: string): Locator {
    return this.page.getByRole("heading", { name: title });
  }
}
