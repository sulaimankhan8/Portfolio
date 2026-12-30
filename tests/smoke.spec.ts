import { expect, test } from "@playwright/test";
import { GU, getGu } from "../content/gu";

test.describe("home", () => {
  test("renders the hero, every section and no horizontal scroll", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Sulaiman");
    for (const name of ["The ascent", "Major Gu", "Lesser Gu", "Sects joined", "Battle record", "Gu arsenal", "Summon"]) {
      await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test("Lesser Gu filter narrows the cards", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("#lesser");
    const cards = section.getByRole("listitem");
    await expect(cards).toHaveCount(5);

    const theft = section.getByRole("button", { name: /Theft/ });
    await theft.click();
    await expect(theft).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(1);

    await section.getByRole("button", { name: /All/ }).click();
    await expect(cards).toHaveCount(5);
  });

  test("contact: validates, opens the mail app, copies the address", async ({ page, context, browserName }) => {
    await page.goto("/#summon");
    const status = page.locator("#c-status");

    await page.getByLabel("The problem").fill("short");
    await page.getByRole("button", { name: "Open in mail app" }).click();
    await expect(status).toContainText("at least 10 characters");

    await page.getByLabel("Subject").fill("Backend role");
    await page.getByLabel("The problem").fill("We need help scaling our queue workers.");
    await page.getByRole("button", { name: "Open in mail app" }).click();
    await expect(status).toContainText("Opening your mail app");

    if (browserName === "chromium") {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: "Copy email" }).click();
      await expect(status).toContainText("Copied");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("sulaimanclass12b@gmail.com");
    }
  });

  test("Major Gu cards open their dossiers", async ({ page }) => {
    await page.goto("/");
    await page
      .locator("#major")
      .getByRole("link", { name: /Myriad Voices Gu/ })
      .click();
    await expect(page).toHaveURL(/\/gu\/myriad-voices$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Myriad Voices Gu");
  });
});

test("path switch changes the theme and remembers it", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-theme", "righteous");
  const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const dark = await ground();

  await page.getByRole("radio", { name: /Righteous/ }).click();
  await expect(html).toHaveAttribute("data-theme", "righteous");
  await expect(page.getByRole("radio", { name: /Righteous/ })).toHaveAttribute("aria-checked", "true");
  expect(await ground()).not.toBe(dark);

  await page.goto("/gu/blood-seal");
  await expect(html).toHaveAttribute("data-theme", "righteous");

  await page.getByRole("radio", { name: /Demonic/ }).click();
  await expect(html).not.toHaveAttribute("data-theme", "righteous");
});

test.describe("dossiers", () => {
  for (const slug of ["myriad-voices", "numeral-insight", "bookworm", "blood-seal"]) {
    test(`${slug} renders with gallery and next link`, async ({ page }) => {
      await page.goto(`/gu/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const thumbs = page.getByRole("group", { name: "Choose a screen" }).getByRole("button");
      await expect(thumbs).toHaveCount(getGu(slug)!.dossier!.shots.length);
      await thumbs.nth(2).click();
      await expect(thumbs.nth(2)).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByRole("link", { name: /Next Gu/ })).toBeVisible();
    });
  }

  test("unknown Gu shows the 404 page", async ({ page }) => {
    const res = await page.goto("/gu/not-a-gu");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("This Gu self-detonated.")).toBeVisible();
  });
});

test("share images are generated", async ({ request }) => {
  for (const path of ["/opengraph-image", "/gu/myriad-voices/opengraph-image"]) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/png");
  }
});

test.describe("no sideways scroll", () => {
  for (const path of ["/", "/gu/myriad-voices", "/gu/numeral-insight", "/gu/bookworm", "/gu/blood-seal"]) {
    test(`${path} fits the viewport width`, async ({ page }) => {
      await page.goto(path);
      const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(scroll).toBeLessThanOrEqual(client);
    });
  }
});

test("music starts on the first interaction, follows the path, and stays off once muted", async ({ page }) => {
  const audio: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/audio/")) audio.push(new URL(r.url()).pathname);
  });
  await page.goto("/");
  const music = page.getByRole("button", { name: "Music" });
  await expect(music).toHaveAttribute("aria-pressed", "true"); // on by default, waiting for a click
  await page.waitForLoadState("networkidle");
  expect(audio).toEqual([]); // nothing downloaded before the first interaction

  await page.locator("h1").click();
  await expect(music.locator(".sound-bars")).toHaveAttribute("data-state", "on", { timeout: 15_000 });
  expect(audio.some((a) => a.startsWith("/audio/dark-zen."))).toBe(true);

  await page.getByRole("radio", { name: /Righteous/ }).click();
  await expect.poll(() => audio.some((a) => a.startsWith("/audio/lotus-pond."))).toBe(true);

  await music.click();
  await expect(music).toHaveAttribute("aria-pressed", "false");

  // muting is remembered: after a reload, clicks no longer start music
  audio.length = 0;
  await page.reload();
  await expect(music).toHaveAttribute("aria-pressed", "false");
  await page.locator("h1").click();
  await page.waitForTimeout(500);
  expect(audio).toEqual([]);
});

test.describe("walkthrough videos", () => {
  for (const { slug, dossier } of GU.filter((g) => g.dossier?.walkthrough)) {
    test(`${slug}: loads nothing until asked, then plays and jumps to a step`, async ({ page }) => {
      const { src, steps, seconds } = dossier!.walkthrough!;
      const asked: string[] = [];
      page.on("request", (r) => {
        if (r.url().includes(`${src}.mp4`)) asked.push(r.url());
      });
      await page.goto(`/gu/${slug}`);
      const section = page.getByRole("region", { name: "Walkthrough video" });
      await section.scrollIntoViewIfNeeded();
      await page.waitForLoadState("networkidle");
      expect(asked).toEqual([]);

      await section.getByRole("button", { name: /Watch the walkthrough/ }).click();
      const video = section.locator("video");
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
      // the file, the length on the page and the captions belong together
      expect(Math.abs((await video.evaluate((v: HTMLVideoElement) => v.duration)) - seconds)).toBeLessThan(1);
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.textTracks[0]?.cues?.length)).toBe(steps.length);

      const last = section.getByRole("list", { name: "Walkthrough steps" }).getByRole("button").last();
      await last.click();
      await expect(last).toHaveAttribute("aria-current", "step");
    });
  }
});
