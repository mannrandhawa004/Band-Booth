import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = "http://127.0.0.1:4177";
const token = readFileSync(".data/test-token.txt", "utf8").trim();
const errors = [];
const out = "C:/Users/hp/AppData/Local/Temp/opencode";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

async function newPage(viewport, withCookie = false) {
  const context = await browser.newContext({ viewport });
  if (withCookie) {
    await context.addCookies([
      { name: "band_booth_session", value: token, domain: "127.0.0.1", path: "/" },
    ]);
  }
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text());
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return { context, page };
}

async function waitReady(page) {
  await page.waitForSelector(".loading-screen", { state: "detached", timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => {
    const site = document.querySelector(".site");
    return site && !site.hasAttribute("inert");
  }, undefined, { timeout: 20000 }).catch(() => {});
}

async function shot(context, page, file) {
  const cdp = await context.newCDPSession(page);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${out}/${file}`, Buffer.from(data, "base64"));
  await cdp.detach();
}

async function footerMetrics(page) {
  return page.evaluate(() => {
    const footer = document.querySelector(".fc-footer");
    const stage = document.querySelector(".fc-stage");
    const mark = document.querySelector(".fc-wordmark");
    const wrap = document.querySelector(".fc-wordmark-wrap");
    const canvas = document.querySelector("canvas.fc-canvas");
    const cs = footer ? getComputedStyle(footer) : null;
    return {
      theme: footer?.getAttribute("data-theme"),
      bg: cs?.getPropertyValue("--fc-bg").trim(),
      accent: cs?.getPropertyValue("--fc-accent").trim(),
      footerH: footer ? Math.round(footer.getBoundingClientRect().height) : 0,
      stageH: stage ? Math.round(stage.getBoundingClientRect().height) : 0,
      canvas: canvas ? { w: canvas.clientWidth, h: canvas.clientHeight, bw: canvas.width, bh: canvas.height } : null,
      wordmark: mark ? Math.round(mark.getBoundingClientRect().width) : 0,
      wrap: wrap ? Math.round(wrap.clientWidth) : 0,
      wordmarkColor: mark ? getComputedStyle(mark).color : null,
      srText: document.querySelector(".fc-sr-only")?.textContent?.trim().slice(0, 80),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

try {
  // 1. Home page footer
  {
    const { context, page } = await newPage({ width: 1440, height: 1000 });
    await page.goto(base + "/", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.evaluate(() => document.querySelector(".fc-footer")?.scrollIntoView({ block: "end" }));
    await page.waitForTimeout(2600);
    const metrics = await footerMetrics(page);
    console.log("HOME", JSON.stringify(metrics));
    await shot(context, page, "v-home-footer.png");
    await context.close();
  }

  // 2. Footer-only route
  {
    const { context, page } = await newPage({ width: 1280, height: 900 });
    await page.goto(base + "/footer", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.waitForTimeout(1800);
    const info = await page.evaluate(() => ({
      standalone: Boolean(document.querySelector(".fc-footer--standalone")),
      navBars: document.querySelectorAll(".site-nav, .site-header").length,
      oldFooter: Boolean(document.querySelector(".site-footer")),
      mainSections: document.querySelectorAll("main > section").length,
      bodyOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    console.log("FOOTER_ROUTE", JSON.stringify(info));
    await shot(context, page, "v-footer-route.png");
    await context.close();
  }

  // 3. Mobile footer
  {
    const { context, page } = await newPage({ width: 390, height: 844 });
    await page.goto(base + "/", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.evaluate(() => document.querySelector(".fc-footer")?.scrollIntoView({ block: "end" }));
    await page.waitForTimeout(2200);
    const metrics = await footerMetrics(page);
    console.log("MOBILE", JSON.stringify(metrics));
    await shot(context, page, "v-mobile-footer.png");
    await context.close();
  }

  // 4. Admin editor + save round-trip
  {
    const { context, page } = await newPage({ width: 1440, height: 1100 }, true);
    await page.goto(base + "/admin", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.getByRole("tab", { name: /3D footer/i }).click();
    await page.waitForSelector(".fa-panel", { timeout: 20000 });
    await page.waitForTimeout(2200);
    const stats = await page.evaluate(() => ({
      critters: document.querySelectorAll(".fa-critter").length,
      panels: document.querySelectorAll(".fa-panel").length,
      palettes: document.querySelectorAll(".fa-palette").length,
      previewCanvas: Boolean(document.querySelector(".fa-preview-frame canvas.fc-canvas")),
      tabs: [...document.querySelectorAll(".admin-tabs button")].map((b) => b.textContent?.trim()),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    console.log("ADMIN", JSON.stringify(stats));
    await shot(context, page, "v-admin-footer.png");

    await page.locator(".fa-shape-trigger").first().click();
    await page.waitForSelector(".fa-shape-picker");
    console.log("SHAPE_OPTIONS", await page.locator(".fa-shape-picker .fa-shape-grid button").count());

    const wordmark = page.locator(".fa-input input").first();
    await wordmark.fill("THE BAND BOOTH TESTER");
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: /^Save footer$/ }).first().click();
    await page.waitForSelector(".fa-note", { timeout: 15000 });
    console.log("SAVE_NOTE", (await page.locator(".fa-note").first().innerText()).trim());
    const persisted = await page.evaluate(async () => {
      const response = await fetch("/api/footer");
      return (await response.json()).config.wordmark;
    });
    console.log("PERSISTED", persisted);

    // Restore defaults so the live footer is clean.
    const restored = await page.evaluate(async () => {
      const response = await fetch("/api/admin/footer/reset", { method: "POST", body: "{}", headers: { "Content-Type": "application/json" } });
      return (await response.json()).config.wordmark;
    });
    console.log("RESTORED", restored);
    await context.close();
  }

  console.log("ERRORS", JSON.stringify(errors));
} finally {
  await browser.close();
}
