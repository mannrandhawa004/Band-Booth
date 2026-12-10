import { chromium } from "@playwright/test";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto("http://127.0.0.1:4177/", { waitUntil: "networkidle" });
await page.waitForFunction(() => {
  const s = document.querySelector(".site");
  return s && !s.hasAttribute("inert") && !document.querySelector(".loading-screen");
}, undefined, { timeout: 20000 }).catch(() => {});

// Scroll down with the mouse wheel like a person would.
for (let i = 0; i < 12; i++) {
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(120);
}
await page.waitForTimeout(4500);

const footer = await page.evaluate(() => {
  const f = document.querySelector(".fcf-root");
  const r = f.getBoundingClientRect();
  return { top: Math.round(r.top), bottom: Math.round(r.bottom), scrollY: Math.round(scrollY) };
});
console.log("FOOTER", JSON.stringify(footer));

const cdp = await context.newCDPSession(page);
const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
const analysis = await page.evaluate(async (url) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, c.width, c.height).data;
  const bands = {};
  let minY = 1e9, maxY = -1, total = 0;
  for (let y = 0; y < c.height; y++) {
    let row = 0;
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      const r = px[i], g = px[i+1], b = px[i+2], a = px[i+3];
      if (a < 20) continue;
      const mx = Math.max(r,g,b), mn = Math.min(r,g,b);
      if (mx - mn > 45) { row++; total++; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (row > 0) {
      const band = Math.floor(y / 100) * 100;
      bands[band] = (bands[band] || 0) + row;
    }
  }
  return { w: c.width, h: c.height, total, minY, maxY, bands };
}, "data:image/png;base64," + data);
console.log("VIEWPORT_PIXELS", JSON.stringify(analysis));
console.log("ERRORS", JSON.stringify(errors));
await browser.close();
