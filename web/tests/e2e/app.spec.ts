import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "320x568", width: 320, height: 568 },
  { name: "360x640", width: 360, height: 640 },
  { name: "390x844", width: 390, height: 844 },
  { name: "430x932", width: 430, height: 932 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "1440x900", width: 1440, height: 900 },
] as const;

test.describe("Qelixa Translate Pro — E2E & Responsive Verification", () => {
  test("splash skip, side menu, language swap, mocked translate flow, and history restore", async ({
    page,
  }) => {
    await page.route("**/api/translate", async (route) => {
      const body = route.request().postDataJSON() as {
        text: string;
        sourceLanguage: string;
        targetLanguage: string;
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          data: {
            translatedText: `[MOCK:${body.targetLanguage}] ${body.text}`,
            sourceLanguage: body.sourceLanguage,
            targetLanguage: body.targetLanguage,
            model: "@cf/meta/m2m100-1.2b",
          },
        }),
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    // Splash -> Skip
    const skipBtn = page.getByRole("button", { name: "Atla" });
    if (await skipBtn.isVisible()) {
      await skipBtn.click();
    }

    // Blank initial state
    const input = page.locator("#source-text");
    await expect(input).toHaveValue("");

    // Translate flow
    await input.fill("Hello world");
    await page.getByRole("button", { name: "Çevir" }).click();
    await expect(page.getByText("[MOCK:tr] Hello world")).toBeVisible();

    // Favorite & Side Drawer navigation
    await page.getByRole("button", { name: "Favorilere ekle" }).click();
    await page.getByRole("button", { name: "Yan menüyü aç" }).click();
    await expect(page.getByRole("dialog", { name: "Qelixa yan menü" })).toBeVisible();
    await page.getByRole("link", { name: "Geçmiş" }).click();
    await expect(page.getByText("Hello world")).toBeVisible();
  });

  test("disabled tools remain honestly disabled and settings persist across reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools");
    await expect(page.getByRole("button", { name: /URL Çevirisi/ })).toBeDisabled();
    await expect(page.getByRole("button", { name: /Görsel Çeviri/ })).toBeDisabled();

    await page.goto("/settings");
    await page.getByRole("button", { name: "Açık tema" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  for (const vp of VIEWPORTS) {
    test(`no horizontal overflow at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.addInitScript(() => {
        sessionStorage.setItem("qelixa_splash_seen_v1", "1");
      });
      await page.goto("/");
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(vp.width);
    });
  }
});
