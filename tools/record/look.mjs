// node tools/record/look.mjs <outDir> <url> [url...]: screenshots + visible controls, for planning a walkthrough
import { chromium } from "@playwright/test";
const [out, ...urls] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chromium" });
await Promise.all(urls.map(async (u, i) => {
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  await p.goto(u, { waitUntil: "load", timeout: 90000 }).catch((e) => console.log(e.message.split("\n")[0]));
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${out}/look-${i}.png` });
  const c = await p.evaluate(() => [...document.querySelectorAll("button,a,input,textarea,select,[role=button]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.top < 1000 && r.bottom > 0; }).map((e) => `${e.tagName.toLowerCase()}:${(e.getAttribute("aria-label") || e.placeholder || e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 40)}`).slice(0, 45).join(" | "));
  console.log(`[${i}] ${p.url()}\n${c}\n`);
}));
await b.close();
