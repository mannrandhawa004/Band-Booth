import { chromium } from "@playwright/test";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const logs = [];
page.on("console", (m) => { if (m.type() === "error") logs.push("console: " + m.text()); });
page.on("pageerror", (e) => logs.push("pageerror: " + e.message));
await page.goto("http://127.0.0.1:4177/", { waitUntil: "networkidle" });
await page.waitForTimeout(6500);
console.log("inert", await page.evaluate(() => document.querySelector(".site")?.hasAttribute("inert")));
await page.locator(".fc-footer").scrollIntoViewIfNeeded();
await page.waitForTimeout(2500);
const info = await page.evaluate(() => {
  const footer = document.querySelector(".fc-footer");
  const stage = document.querySelector(".fc-stage");
  const wrap = document.querySelector(".fc-wordmark-wrap");
  const mark = document.querySelector(".fc-wordmark");
  const canvas = document.querySelector("canvas.fc-canvas");
  const fcs = getComputedStyle(footer);
  const rect = (el) => {
    const r = el?.getBoundingClientRect();
    return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null;
  };
  return {
    stageVar: fcs.getPropertyValue("--fc-stage-h"),
    footer: rect(footer),
    stage: rect(stage),
    wrap: rect(wrap),
    mark: rect(mark),
    markScrollWidth: mark?.scrollWidth,
    markFont: mark ? getComputedStyle(mark).fontSize : null,
    canvas: rect(canvas),
    buffer: canvas ? { w: canvas.width, h: canvas.height } : null,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
});
console.log(JSON.stringify(info, null, 2));
await page.locator(".fc-footer").screenshot({ path: "C:/Users/hp/AppData/Local/Temp/opencode/footer-home2.png", timeout: 60000, animations: "disabled" }).catch((e) => console.log("screenshot fail", e.message));
console.log("LOGS", logs.slice(0, 10));
await browser.close();
