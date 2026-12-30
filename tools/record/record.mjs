// Records a scripted walkthrough of a real app as sharp 1600x1000 video.
// Usage in a script:
//   const rec = await start(page, "netz");           // page: a Playwright page, 1600x1000
//   await rec.step("Pick a solver");                 // starts a caption / step
//   await rec.click(locator); await rec.type(locator, "text"); await rec.hold(1200);
//   await rec.cut(async () => { ...slow loading... }); // not shown in the video
//   await rec.finish();                              // writes public/video/<name>.{mp4,webp,vtt}
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "public/video");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ffmpegPath = () => spawnSync("python", ["-c", "import imageio_ffmpeg as i;print(i.get_ffmpeg_exe())"], { encoding: "utf8" }).stdout.trim();

// A visible pointer: automated clicks have none
const POINTER = () => {
  const add = () => {
    if (document.getElementById("__ptr") || !document.documentElement) return;
    const p = document.createElement("div");
    p.id = "__ptr";
    p.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:28px;height:28px;transform:translate(-100px,-100px)";
    p.innerHTML = '<svg width="28" height="28" viewBox="0 0 28 28"><path d="M4 3l17 9.5-7.4 1.9L10 21.5z" fill="#111" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(p);
    addEventListener("mousemove", (e) => { p.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 3}px)`; }, true);
    addEventListener("mousedown", (e) => {
      const r = document.createElement("div");
      r.style.cssText = `position:fixed;left:${e.clientX - 20}px;top:${e.clientY - 20}px;width:40px;height:40px;border-radius:50%;border:3px solid #d6a54a;z-index:2147483646;pointer-events:none`;
      document.documentElement.appendChild(r);
      r.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.3)", opacity: 0 }], { duration: 450 }).onfinish = () => r.remove();
    }, true);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", add);
  add();
};

export async function start(page, name, { width = 1600, height = 1000 } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "walkthrough-"));
  await page.addInitScript(POINTER);
  await page.evaluate(POINTER);
  const cdp = await page.context().newCDPSession(page);
  const frames = [], steps = [];
  let live = true, rate = 1, base = 0, mark = Date.now(), mouse = { x: width * 0.6, y: height * 0.6 };
  // The video's own clock: stops during cuts and runs slower than real time while sped up
  const now = () => base + (live ? (Date.now() - mark) / 1000 / rate : 0);
  const rebase = (fn) => { base = now(); mark = Date.now(); fn(); };
  cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    if (!live) return;
    const file = path.join(tmp, `${String(frames.length).padStart(5, "0")}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ file, at: now() });
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 86, maxWidth: width, maxHeight: height, everyNthFrame: 2 });

  // Follows a path in a fixed time, however slowly the browser answers
  const follow = async (at, ms, least) => { const from = Date.now(); for (let k = 1, t = 0; t < 1; k++) { t = Math.max(Math.min(1, (Date.now() - from) / ms), 0); if (least) t = Math.min(t, k / least); await page.mouse.move(...at(t)); if (t < 1) await sleep(8); } };
  const glide = async (x, y) => { const m = mouse, ms = Math.max(220, Math.min(560, Math.hypot(x - m.x, y - m.y) * 0.9)); await follow((t) => { const e = t * t * (3 - 2 * t); return [m.x + (x - m.x) * e, m.y + (y - m.y) * e]; }, ms); mouse = { x, y }; };
  const rec = {
    hold: sleep,
    step(text) { steps.push({ at: Math.round(now() * 10) / 10, text }); },
    async move(locator, fx = 0.5, fy = 0.5) { await locator.scrollIntoViewIfNeeded(); const b = await locator.boundingBox(); if (!b) throw new Error("nothing to point at"); await glide(b.x + b.width * fx, b.y + b.height * fy); },
    async click(locator, fx, fy) { await rec.move(locator, fx, fy); await sleep(180); await page.mouse.down(); await sleep(60); await page.mouse.up(); await sleep(350); },
    async type(locator, text, delay = 55) { await rec.click(locator); await page.keyboard.type(text, { delay }); await sleep(250); },
    async scroll(dy, ms = 900) { const n = Math.round(ms / 16); for (let i = 0; i < n; i++) { await page.mouse.wheel(0, dy / n); await sleep(16); } await sleep(250); },
    /** draw one stroke with the mouse; pts in page pixels */
    async stroke(pts, ms = 260) { await glide(...pts[0]); await page.mouse.down(); const n = pts.length - 1; await follow((t) => { const k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k; return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]; }, ms, Math.min(n, 24)); await page.mouse.up(); mouse = { x: pts.at(-1)[0], y: pts.at(-1)[1] }; await sleep(60); },
    /** play the next part this many times faster */
    speed(x) { rebase(() => { rate = x; }); },
    async cut(fn) { rebase(() => { live = false; }); try { return await fn(); } finally { rebase(() => { live = true; }); } },
    async finish({ posterAt } = {}) {
      const total = now();
      live = false;
      await cdp.send("Page.stopScreencast").catch(() => {});
      if (frames.length < 10) throw new Error(`only ${frames.length} frames captured`);
      // Constant 30 fps from irregular frames: each tick shows the newest frame, so captions stay in step
      const ticks = Math.round(total * 30), order = [];
      for (let t = 0, k = 0; t < ticks; t++) { while (k + 1 < frames.length && frames[k + 1].at <= t / 30) k++; order.push(k); }
      const uniq = [...new Set(order)], held = uniq.map((k) => order.filter((o) => o === k).length);
      fs.writeFileSync(path.join(tmp, "list.txt"), uniq.map((k, i) => `file '${frames[k].file.replaceAll("\\", "/")}'\n`.repeat(held[i])).join(""));
      fs.mkdirSync(outDir, { recursive: true });
      const out = path.join(outDir, name), ff = ffmpegPath();
      const ts = (s) => new Date(s * 1000).toISOString().slice(11, 23);
      fs.writeFileSync(`${out}.vtt`, "WEBVTT\n\n" + steps.map((s, i) => `${ts(s.at)} --> ${ts(steps[i + 1]?.at ?? total)}\n${s.text}\n`).join("\n"));
      fs.writeFileSync(path.join(os.tmpdir(), `${name}-steps.json`), JSON.stringify({ seconds: Math.round(total), steps }, null, 2));
      const run = (...a) => { const r = spawnSync(ff, ["-y", "-loglevel", "error", ...a], { encoding: "utf8" }); if (r.status !== 0) throw new Error(r.stderr); };
      const src = ["-r", "30", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "list.txt"), "-vf", `scale=${width}:${height}:flags=lanczos,format=yuv420p`, "-an"];
      run(...src, "-c:v", "libx264", "-preset", "medium", "-crf", "25", "-tune", "animation", "-movflags", "+faststart", `${out}.mp4`);
      run("-ss", String(posterAt ?? Math.min(total - 0.5, 2)), "-i", `${out}.mp4`, "-frames:v", "1", "-c:v", "libwebp", "-quality", "86", `${out}.webp`);
      fs.rmSync(tmp, { recursive: true, force: true });
      console.log(JSON.stringify({ name, seconds: Math.round(total), frames: frames.length, mp4: fs.statSync(`${out}.mp4`).size, steps }, null, 1));
    },
  };
  return rec;
}
