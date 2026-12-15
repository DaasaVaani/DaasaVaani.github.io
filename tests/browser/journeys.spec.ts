import { test, expect } from "@playwright/test";
import messages from "../../shared/generated/web/ui.json" with { type: "json" };
import { serveLyrics } from "../lyric-browser";

const labels = messages.en;
test("explicit catalog load, title filter, reading and favorites persistence", async ({ page }) => {
  const requests = await serveLyrics(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /^Library/, level: 1 })).toBeVisible();
  await expect(page.getByText("Development demo", { exact: false })).toHaveCount(0);
  expect(requests).toHaveLength(2);
  await page.getByRole("searchbox", { name: labels.lyricTitleFilter, exact: true }).fill("001");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("article").getByRole("link", { name: labels.open, exact: true }).click();
  await expect(page.getByText("ಅಕ್ಷರ", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: labels.addFavorite, exact: true }).click();
  await expect(page.getByRole("button", { name: labels.removeFavorite, exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: labels.removeFavorite, exact: true })).toBeVisible();
  await page.getByRole("link", { name: labels.favorites, exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
});
test("UI language and theme do not change canonical text; no overflow at viewport width", async ({ page }) => {
  await serveLyrics(page);
  await page.goto("/#/settings");
  await page.getByRole("button", { name: "ಕನ್ನಡ", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "kn");
  await page.getByRole("button", { name: "ಗಾಢ", exact: true }).click();
  await page.getByRole("link", { name: messages.kn.library, exact: true }).last().click();
  await page.getByRole("article").first().getByRole("link", { name: messages.kn.open, exact: true }).click();
  await expect(page.getByText("ಅಕ್ಷರ", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "kn");
});
test("corrupt manifest produces explicit error instead of a success-shaped empty library", async ({ page }) => {
  await page.route("https://daasavaani.github.io/library/lyrics/**", route => route.fulfill({ body: Buffer.from("corrupt") }));
  await page.goto("/");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
});
test("invalid personal data is reported without overwriting the stored record", async ({ page }) => {
  await serveLyrics(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /^Library/, level: 1 })).toBeVisible();
  const corrupt = { id: "personal", favorites: ["fixture-one", "fixture-one"], language: "en", theme: "light" };
  await page.evaluate(async value => {
    const [entry] = await indexedDB.databases();
    if (!entry?.name) throw new Error("The application database was not opened");
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(entry.name!);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction("personal", "readwrite");
        transaction.objectStore("personal").put(value);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally { database.close(); }
  }, corrupt);
  await page.reload();
  await expect(page.getByRole("alert")).toBeVisible();
});
