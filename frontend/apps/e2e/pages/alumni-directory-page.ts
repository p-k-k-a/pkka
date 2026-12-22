import { expect, type Locator, type Page } from "@playwright/test";

/** The alumni directory, the alumni's own at /dashboard/alumni or the admin's. */
export class AlumniDirectoryPage {
  readonly searchbox: Locator;
  readonly mentorsOnly: Locator;
  readonly noResults: Locator;

  constructor(
    private readonly page: Page,
    private readonly path: "/dashboard/alumni" | "/dashboard/admin/alumni" = "/dashboard/alumni",
  ) {
    this.searchbox = page.getByRole("searchbox");
    this.mentorsOnly = page.getByRole("checkbox", { name: "Tylko chętni do mentoringu" });
    this.noResults = page.getByText("Brak alumnów spełniających kryteria.");
  }

  async goto() {
    await this.page.goto(this.path);
  }

  /**
   * Types the query and waits until the page has put it in the address. The directory searches a
   * moment after the last key; a click made before that would be undone by the late search.
   */
  async search(query: string) {
    await this.searchbox.fill(query);
    await expect(this.page).toHaveURL((url) => url.searchParams.get("q") === query);
  }

  /** The "Wyniki" heading above the results, with the number of alumni found beside it. */
  resultCount(count: number): Locator {
    return this.page.getByRole("heading", { level: 2, name: new RegExp(`^Wyniki\\s*${count}$`) });
  }

  /** An alumn's card: a link to the profile, named after the alumn among other details. */
  alumn(fullName: string): Locator {
    return this.page
      .getByRole("link")
      .filter({ has: this.page.getByRole("heading", { name: fullName }) });
  }
}
