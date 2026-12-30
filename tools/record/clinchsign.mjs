// ClinchSign (formerly PactDoc / Signaturly) on its own throwaway test stack. From the Signaturly repo:
//   node e2e/stack.mjs      (in-memory database and mailbox; web :4173, control :5056)
import { chromium } from "@playwright/test";
import { start } from "./record.mjs";
const WEB = "http://localhost:4173", CONTROL = "http://localhost:5056";
const b = await chromium.launch({ channel: "chromium" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.25 });
// Only this computer: no ads, analytics or fonts from outside
await ctx.route((u) => !["localhost", "127.0.0.1"].includes(u.hostname), (r) => r.abort());
const page = await ctx.newPage();
const shot = async (n) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/c-${n}.png` }); };
try {
  const account = await (await fetch(`${CONTROL}/draft`, { method: "POST", body: JSON.stringify({ pages: 1 }) })).json();
  await page.goto(`${WEB}/login`);
  await page.getByPlaceholder("name@company.com").fill(account.ownerEmail);
  await page.getByPlaceholder("••••••••").fill(account.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/dashboard");
  await page.goto(`${WEB}/templates`);
  await page.getByRole("button", { name: /Template Library/ }).click();
  const card = page.getByTestId("template-rent-agreement-11-month");
  await card.waitFor();
  await page.waitForTimeout(1200);
  await shot("library");

  const rec = await start(page, "clinchsign", { width: 1600, height: 1000 });
  rec.speed(1.4);
  rec.step("Pick a ready-made template");
  await rec.hold(1500);
  await rec.click(card.getByRole("button", { name: "Use this template" }));
  await rec.cut(async () => { await page.waitForURL("**/templates/fill/**"); await page.getByTestId("template-preview").locator("canvas").waitFor(); await page.waitForTimeout(800); });
  rec.step("Answer plain questions; the document fills itself in");
  await rec.hold(900);
  await rec.type(page.getByLabel("Landlord's full name"), "Ramesh Kumar Sharma", 30);
  rec.speed(2.5);
  await rec.type(page.getByLabel("Landlord's address"), "14 MG Road, Pune 411001", 15);
  await rec.type(page.getByLabel("Tenant's full name"), "Asha Rao", 15);
  await rec.type(page.getByLabel("Tenant's permanent address"), "22 Lake View, Bengaluru 560001", 15);
  await rec.cut(async () => {
    await page.getByLabel("Address of the property being let").fill("Flat 302, Shree Ganesh Apartments, Kothrud, Pune 411038");
    await page.getByLabel("State where the property is").selectOption("MH");
    await page.getByLabel("City where the property is").fill("Pune");
    await page.getByLabel("Date the tenancy starts").fill("2027-02-01");
    await page.getByLabel("Monthly rent, in rupees").fill("18,500");
    await page.getByLabel("Security deposit, in rupees").fill("55000");
    await page.getByLabel("Who pays the society maintenance charges?").selectOption("tenant");
    await page.waitForTimeout(2500);
  });
  rec.speed(1.4);
  await rec.hold(1600);
  await shot("filled");
  await rec.click(page.getByRole("button", { name: "Next: who signs" }));
  rec.step("Say who signs, each in their own language");
  await rec.type(page.getByLabel("Landlord: email"), "ramesh@example.test", 25);
  await rec.type(page.getByLabel("Tenant: email"), "asha@example.test", 25);
  await rec.move(page.getByLabel("Tenant: language"));
  await page.getByLabel("Tenant: language").selectOption("hi");
  await rec.hold(1300);
  await shot("signers");
  await rec.click(page.getByRole("button", { name: "Send for signature" }));
  let doc;
  await rec.cut(async () => {
    await page.waitForURL("**/dashboard");
    doc = await (await fetch(`${CONTROL}/documents?owner=${encodeURIComponent(account.ownerEmail)}`)).json();
    await page.waitForTimeout(1200);
  });
  await rec.hold(1600);
  await shot("sent");
  await rec.cut(async () => { await page.goto(`${WEB}/sign/${doc.recipients[0].token}`); await page.locator(".react-pdf__Page__canvas").first().waitFor(); await page.waitForTimeout(1500); });
  rec.step("The signer opens the link and signs");
  await rec.hold(1200);
  await rec.click(page.getByTestId("field-signature").first().getByRole("button"));
  await rec.hold(500);
  await shot("dialog");
  await rec.click(page.getByRole("tab", { name: "Type", exact: true }));
  await rec.move(page.getByPlaceholder("Your full name")); // already filled in from the invitation
  await rec.hold(900);
  await rec.hold(500);
  await shot("typed");
  await rec.click(page.getByRole("button", { name: "Use Typed Signature" }));
  await rec.hold(700);
  await rec.click(page.getByRole("checkbox"));
  await shot("consent");
  await rec.click(page.getByRole("banner").getByRole("button", { name: "Agree & Sign Document" }));
  await rec.cut(() => page.getByRole("heading", { name: "Document Signed" }).waitFor({ timeout: 45000 }));
  rec.step("The first signature is recorded");
  rec.speed(1);
  await rec.hold(2600);
  await shot("done");
  await rec.finish({ posterAt: 1 });
} catch (e) { console.log(e.message.slice(0, 900)); await shot("fail"); process.exitCode = 1; }
await b.close();
