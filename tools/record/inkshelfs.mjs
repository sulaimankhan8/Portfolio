// InkShelfs desktop interface, run by its own simulator with an invented library. From the InkShelfs repo:
//   python -I cmd/androidsim/testlib/make_showcase.py <new folder>
//   python -I cmd/androidsim/testlib/make_showcase.py --site                    (invented site, 127.0.0.1:34201)
//   go run ./cmd/androidsim -root <new folder> -port 34161 -desktop
import { chromium } from "@playwright/test";
import { start } from "./record.mjs";
const LINK = "http://127.0.0.1:34201/novel/small-hours";
const b = await chromium.launch({ channel: "chromium" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.25, colorScheme: "dark" });
await ctx.addInitScript(() => { localStorage.setItem("ink-style", "midnight"); localStorage.setItem("ink-hint", "1"); });
const page = await ctx.newPage();
page.setDefaultTimeout(12000);
const shot = async (n) => { if (process.env.SHOTS) { await page.screenshot({ path: `${process.env.SHOTS}/i-${n}.png` }); console.log(n, await page.evaluate(() => [...document.querySelectorAll("button,input")].filter((e) => e.offsetParent).map((e) => e.getAttribute("aria-label") || e.innerText.replace(/\s+/g, " ").slice(0, 28)).join(" | ").slice(0, 700))); } };
const btn = (name) => page.getByRole("button", { name }).filter({ visible: true }).first();
try {
  await page.goto("http://localhost:34161/ui.html");
  await page.waitForFunction(() => window.Ink?.data?.books?.length > 8, null, { timeout: 30000 });
  await page.evaluate(() => { document.documentElement.dataset.style = "midnight"; document.documentElement.dataset.theme = "dark"; Ink.bars?.(); Ink.goTab("library"); });
  await page.waitForTimeout(1500);
  await shot("library");
  const rec = await start(page, "inkshelfs", { width: 1600, height: 1000 });
  rec.speed(1.3);
  rec.step("Your library, saved on this PC");
  await rec.hold(2000);
  await rec.click(page.locator("#tabs").getByText("Discover"));
  rec.step("Paste a link to a novel");
  await rec.hold(500);
  await shot("discover");
  await rec.type(page.getByRole("textbox", { name: "Title or link" }), LINK, 28);
  await page.keyboard.press("Enter");
  await rec.hold(500);
  await rec.cut(() => page.waitForTimeout(4500));
  rec.step("Check what you’ll get");
  await shot("preview");
  await rec.hold(2200);
  await rec.click(btn(/^Get$/));
  await rec.hold(1200);
  await shot("get");
  await rec.click(btn(/^Download \d+$/));
  rec.step("Download the chapters");
  await rec.hold(700);
  await rec.click(page.locator("#tabs").getByText("Downloads"));
  await rec.hold(2500);
  await shot("downloading");
  await rec.cut(() => page.waitForFunction(() => Ink.data.books.some((x) => /Small Hours/.test(x.title)), null, { timeout: 40000 }));
  await rec.click(page.locator("#tabs").getByText("Library"));
  await rec.hold(1500);
  await shot("library2");
  await rec.click(btn(/Small Hours/));
  await rec.hold(1500);
  await shot("book");
  rec.step("Open the saved copy and read");
  await rec.click(btn(/^(Read|Start|Continue)/));
  await rec.hold(2000);
  await shot("reader");
  await page.mouse.move(640, 400);
  await rec.scroll(500, 2200);
  await rec.hold(1200);
  await shot("reader2");
  await rec.finish({ posterAt: 1.5 });
} catch (e) { console.log(e.message.slice(0, 900)); await shot("fail"); process.exitCode = 1; }
await b.close();
