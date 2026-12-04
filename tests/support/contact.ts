import type { Page } from "@playwright/test";

// FR-25's contact as the journeys find it on a page: Push to Start where it shows, and the overlay by
// the title of the view it shows

/** Push to Start on screen: the title block's from 1024 px, the action bar's below */
export const pushToStart = (page: Page) => page.locator("[data-push-to-start]:visible").first();

/** The contact's overlay, by the title of the view it shows */
export const overlay = (page: Page, title: string) => page.getByRole("dialog", { name: title });
