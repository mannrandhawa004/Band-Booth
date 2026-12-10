import { chromium } from "@playwright/test";

const base = "http://127.0.0.1:4177";
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const errors = [];
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push("PAGEERR " + e.message));

await page.goto(base + "/footer", { waitUntil: "networkidle" });
await page.waitForFunction(() => {
  const s = document.querySelector(".site");
  return s && !s.hasAttribute("inert") && !document.querySelector(".loading-screen");
}, undefined, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(4000);

const stageInfo = await page.evaluate(() => {
  const stage = document.querySelector(".fcf-stage");
  const r = stage?.getBoundingClientRect();
  return {
    ready: stage?.classList.contains("fcf-ready"),
    opacity: stage ? getComputedStyle(stage).opacity : null,
    scrollY: window.scrollY,
    innerHeight: window.innerHeight,
    rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
  };
});
console.log("STAGE", JSON.stringify(stageInfo));

const rect = stageInfo.rect;
const cdp = await context.newCDPSession(page);
const { data } = await cdp.send("Page.captureScreenshot", {
  format: "png",
  captureBeyondViewport: false,
  clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h, scale: 1 },
});
const dataUrl = "data:image/png;base64," + data;
const stats = await page.evaluate(async (url) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, c.width, c.height).data;
  let saturated = 0, dark = 0, total = 0;
  const buckets = new Set();
  let sample = null;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
    total++;
    if (a < 20) continue;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx - mn > 45) {
      saturated++;
      buckets.add((r >> 4) + "-" + (g >> 4) + "-" + (b >> 4));
      if (!sample && mx - mn > 90) sample = [r, g, b];
    }
    if (mx < 90) dark++;
  }
  return { w: c.width, h: c.height, saturated, dark, colorBuckets: buckets.size, ratio: +(saturated / total).toFixed(4), sample };
}, dataUrl);
console.log("PIXELS", JSON.stringify(stats));
console.log("ERRORS", JSON.stringify(errors));
await browser.close();
