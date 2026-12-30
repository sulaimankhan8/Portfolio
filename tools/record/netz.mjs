// Netz, running locally as a guest: npx next dev -p 3210 (with the Supabase and Razorpay settings blanked)
import { chromium } from "@playwright/test";
import { loop, sum } from "./ink.mjs";
import { start } from "./record.mjs";
const BASE = "http://localhost:3210";
const b = await chromium.launch({ channel: "chromium" });
const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(() => { const add = () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.documentElement.appendChild(s); }; if (document.documentElement) add(); else addEventListener("DOMContentLoaded", add); });
// A recording must never show up in the app's real visitor numbers
await ctx.route(/google-analytics|googletagmanager|doubleclick|googlesyndication|clarity\.ms|posthog|supabase\.co|razorpay/, (r) => r.abort());
const page = await ctx.newPage();
const shot = (n) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/n-${n}.png` });
try {
  await page.goto(`${BASE}/Profile`, { waitUntil: "load" });
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ timeout: 45000 });
  await page.waitForTimeout(1200);

  const rec = await start(page, "netz");
  rec.speed(1.5);
  rec.step("Meet the study robot and name it");
  await rec.hold(700);
  await rec.type(dialog.getByLabel("Robot name"), "Pixel", 60);
  await rec.click(dialog.getByRole("button", { name: "Next" }));
  await rec.hold(700);
  rec.step("Say what you’re studying");
  await rec.type(dialog.getByRole("textbox"), "Asha", 55);
  await rec.click(dialog.getByRole("button", { name: /Roots and systems/ }));
  await rec.hold(500);
  await rec.click(dialog.getByRole("button", { name: "Done" }));
  await rec.hold(1700);
  await shot(1);

  await rec.cut(async () => {
    await page.goto(`${BASE}/newton-raphson-method`, { waitUntil: "load" });
    await page.waitForTimeout(2500);
    await page.getByPlaceholder("e.g., x^3 - 4*x - 9").evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(500);
  });
  rec.step("Type an equation into a solver");
  const eq = page.getByPlaceholder("e.g., x^3 - 4*x - 9");
  await rec.click(eq);
  await page.keyboard.press("Control+A");
  await page.keyboard.type("x^3 - 4*x - 9", { delay: 50 });
  const guess = page.getByPlaceholder("e.g. 2.5");
  await rec.click(guess);
  await page.keyboard.press("Control+A");
  await page.keyboard.type("2.5", { delay: 60 });
  await shot(2);
  await rec.click(page.locator("form button[type=submit], button:has-text('Solve'), button:has-text('Calculate')").first());
  await page.locator("#newton-raphson-results-container").waitFor({ timeout: 15000 });
  rec.step("See the working, table and plot");
  await page.locator("#newton-raphson-results-container").evaluate((e) => e.scrollIntoView({ block: "start", behavior: "smooth" }));
  await rec.hold(1900);
  await shot(3);
  await rec.click(page.getByRole("button", { name: "Tangent Plot" }));
  await rec.hold(1900);
  await shot(4);

  await rec.cut(async () => { await page.goto(`${BASE}/Playground`, { waitUntil: "load" }); await page.waitForTimeout(6000); });
  rec.step("Write a sum by hand, circle it, get the answer");
  await rec.click(page.getByRole("button", { name: "Pen options" }));
  await rec.click(page.getByRole("button", { name: "Amber" }));
  await rec.click(page.getByRole("button", { name: "Close Pen options" }));
  rec.speed(3);
  for (const st of sum(420)) await rec.stroke(st);
  await rec.click(page.getByRole("button", { name: "Lasso Select" }));
  await rec.stroke(loop(420));
  rec.speed(1);
  await rec.hold(700);
  await rec.cut(() => page.getByText("Turn into typed text").waitFor({ timeout: 60000 })); // the on-device model is slow the first time
  await rec.move(page.locator("body"), 0.62, 0.62);
  await rec.hold(3000);
  await shot(5);
  await rec.finish({ posterAt: 0.6 });
} catch (e) { console.log(e.message.slice(0, 900)); await shot("fail"); process.exitCode = 1; }
await b.close();
