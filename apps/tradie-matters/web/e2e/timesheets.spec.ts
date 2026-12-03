import { expect, test } from "@playwright/test";

test.describe("Timesheets", () => {
  test("guards /dashboard/timesheets behind authentication", async ({ page }) => {
    await page.goto("/dashboard/timesheets");
    await expect(page).toHaveURL(/\/sign-in/);
  });
});
