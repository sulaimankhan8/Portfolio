// Myriad Voices (demo-discord) on throwaway services: web :3000, backend :4000 with its message and reaction workers.
// Needs an empty Postgres (backend/drizzle/*.sql) and a Redis; pass them as DATABASE_URL / REDIS_URL and start the
// backend from a folder without a .env, so the real settings are never read. NEXT_PUBLIC_API_URL=http://localhost:4000.
// Or use deploy/docker-compose.local.yml. Every person and message here is invented.
import { chromium } from "@playwright/test";
import { start } from "./record.mjs";
const WEB = "http://localhost:3000", API = "http://localhost:4000";
const b = await chromium.launch({ channel: "chromium", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const context = async () => {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.25, permissions: ["microphone", "camera"] });
  // Only this computer: no analytics or fonts from outside
  await c.route((u) => !["localhost", "127.0.0.1"].includes(u.hostname), (r) => r.abort());
  await c.addInitScript(() => addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }));
  return c;
};
const mine = await context(), theirs = await context();
const page = await mine.newPage(), other = await theirs.newPage();
const phones = {};
const shot = async (n, p = page) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/m-${n}.png` }); };
const box = (p) => p.getByPlaceholder("Message #general-chat");
const say = async (text) => { await box(other).pressSequentially(text, { delay: 25 }); await box(other).press("Enter"); };
const cameraOff = async (p) => { await p.getByRole("button", { name: "Camera Off" }).click(); await p.waitForTimeout(1500); };
try {
  // Meera is already in the room
  await other.goto(WEB);
  await other.evaluate(async (api) => {
    const r = await fetch(`${api}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "Meera" }) });
    localStorage.setItem("user", JSON.stringify(await r.json()));
  }, API);
  await other.goto(`${WEB}/chat`);
  await box(other).waitFor();
  await other.waitForTimeout(1500);
  if (!(await other.getByText("Morning! The new build is on the test phones.").count())) await say("Morning! The new build is on the test phones.");
  // Compile the pages once, so the video doesn't wait for them
  for (const p of ["voice", "mesh", "chat"]) await other.goto(`${WEB}/${p}`);
  await page.goto(WEB);
  await page.getByLabel("Pick a name").waitFor();
  await page.waitForTimeout(1200);

  const rec = await start(page, "myriad-voices");
  rec.speed(1.3);
  rec.step("Pick a name and walk in");
  await rec.hold(900);
  await rec.type(page.getByLabel("Pick a name"), "Arjun", 70);
  await rec.click(page.getByRole("button", { name: /Enter Workspace/ }));
  await rec.cut(async () => { await page.waitForURL("**/chat"); await box(page).waitFor(); await page.waitForTimeout(1500); });
  rec.step("Chat live: typing, delivery and reactions");
  await rec.hold(900);
  await rec.type(box(page), "Great, joining from the web. Calls next?", 35);
  await page.keyboard.press("Enter");
  await rec.hold(500);
  await say("Yes, hop into voice when you're ready");
  const reply = page.getByText("Yes, hop into voice when you're ready").last();
  await reply.waitFor();
  await shot("chat");
  await rec.move(reply, 0.8);
  await rec.hold(300);
  await shot("hover");
  await rec.click(page.locator("div.group\\/btn button:visible").nth(2));
  await rec.hold(1300);
  await shot("reacted");
  await rec.cut(async () => { await other.goto(`${WEB}/voice`); await other.getByRole("button", { name: "Connect to Stage" }).click(); await other.waitForTimeout(2000); });
  rec.step("Join the voice stage");
  await rec.click(page.locator('nav a[href="/voice"]').first());
  await rec.cut(async () => { await page.getByRole("button", { name: "Connect to Stage" }).waitFor(); await page.waitForTimeout(500); });
  await rec.hold(500);
  await rec.click(page.getByRole("button", { name: "Connect to Stage" }));
  await rec.cut(async () => { await page.waitForTimeout(1500); await cameraOff(other); await cameraOff(page); }); // the test camera is only a green pattern
  await rec.hold(1800);
  await shot("voice");
  await rec.click(page.getByRole("button", { name: "Mute", exact: true }));
  await rec.hold(1300);
  await shot("muted");
  rec.step("No internet? The mesh passes messages phone to phone");
  await rec.click(page.locator('nav a[href="/mesh"]').first());
  // Two more tabs act as phones, each in range of only the next one
  await rec.cut(async () => {
    await page.getByRole("button", { name: "Start simulation" }).waitFor();
    await theirs.close();
    for (const [name, pos] of [["Ravi", 2], ["Meera", 3]]) {
      const phone = await mine.newPage();
      await phone.addInitScript(([n, k]) => { sessionStorage.setItem("mesh:sim:nickname", n); sessionStorage.setItem("mesh:sim:position", k); }, [name, String(pos)]);
      await phone.goto(`${WEB}/mesh`);
      await phone.getByRole("button", { name: "Start simulation" }).click();
      await phone.getByRole("combobox").selectOption(String(pos));
      phones[name] = phone;
    }
    await page.evaluate(() => sessionStorage.setItem("mesh:sim:nickname", "Arjun"));
    await page.bringToFront();
  });
  await rec.hold(700);
  await rec.click(page.getByRole("button", { name: "Start simulation" }));
  const range = page.getByRole("combobox");
  await range.waitFor();
  await rec.move(range);
  await range.selectOption("1");
  await rec.cut(() => page.getByText(/· 2 hops/).waitFor({ timeout: 60000 }));
  await rec.hold(900);
  await shot("mesh");
  const field = page.getByLabel("Message phones nearby");
  await rec.type(field, "Network's down here. Anyone reading?", 35);
  await page.keyboard.press("Enter");
  await rec.hold(700);
  const far = phones.Meera;
  await far.getByText("Network's down here. Anyone reading?").waitFor({ timeout: 15000 });
  await far.getByLabel("Message phones nearby").fill("Got it, through Ravi's phone");
  await far.keyboard.press("Enter");
  await page.getByText("Got it, through Ravi's phone").waitFor({ timeout: 15000 });
  rec.speed(1);
  await rec.hold(2800);
  await shot("mesh-reply");
  await rec.finish({ posterAt: 11.2 });
} catch (e) { console.log(e.message.slice(0, 900)); await shot("fail"); process.exitCode = 1; }
await b.close();
