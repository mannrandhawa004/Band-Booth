import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = "http://127.0.0.1:4177";
const token = readFileSync(".data/test-token.txt", "utf8").trim();
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

async function analyzeClip(page, context, rect) {
  const cdp = await context.newCDPSession(page);
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: false,
    clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h, scale: 1 },
  });
  await cdp.detach();
  return page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, c.width, c.height).data;
    let sat = 0, total = 0; const bk = new Set();
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i+1], b = px[i+2], a = px[i+3]; total++;
      if (a < 20) continue;
      const mx = Math.max(r,g,b), mn = Math.min(r,g,b);
      if (mx - mn > 45) { sat++; bk.add((r>>4)+"-"+(g>>4)+"-"+(b>>4)); }
    }
    return { w: c.width, h: c.height, sat, buckets: bk.size, ratio: +(sat/total).toFixed(4) };
  }, "data:image/png;base64," + data);
}

// Admin preview
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  await context.addCookies([{ name: "band_booth_session", value: token, domain: "127.0.0.1", path: "/" }]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "/admin", { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const s = document.querySelector(".site");
    return s && !s.hasAttribute("inert") && !document.querySelector(".loading-screen");
  }, undefined, { timeout: 20000 }).catch(() => {});
  await page.getByRole("tab", { name: /3D footer/i }).click();
  await page.waitForSelector(".fa-preview-frame .fcf-stage.fcf-ready", { timeout: 20000 });
  await page.waitForTimeout(3500);
  const rect = await page.evaluate(() => {
    const st = document.querySelector(".fa-preview-frame .fcf-stage");
    const r = st.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  });
  console.log("ADMIN_STAGE", JSON.stringify(rect), JSON.stringify(await analyzeClip(page, context, rect)));
  console.log("ADMIN_ERRORS", JSON.stringify(errors));
  await context.close();
}

// Mobile home footer
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const s = document.querySelector(".site");
    return s && !s.hasAttribute("inert") && !document.querySelector(".loading-screen");
  }, undefined, { timeout: 20000 }).catch(() => {});
  for (let i = 0; i < 16; i++) {
    await page.mouse.wheel(0, 800);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(4000);
  const rect = await page.evaluate(() => {
    const st = document.querySelector(".fcf-stage");
    const r = st.getBoundingClientRect();
    const f = document.querySelector(".fcf-root").getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), footerTop: Math.round(f.top), footerBottom: Math.round(f.bottom) };
  });
  console.log("MOBILE_STAGE", JSON.stringify(rect), JSON.stringify(await analyzeClip(page, context, rect)));
  console.log("MOBILE_ERRORS", JSON.stringify(errors));
  await context.close();
}

await browser.close();
