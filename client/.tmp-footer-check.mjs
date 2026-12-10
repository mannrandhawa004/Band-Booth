import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = "http://127.0.0.1:4177";
const token = readFileSync(".data/test-token.txt", "utf8").trim();
const errors = [];

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

async function makePage(viewport) {
  const context = await browser.newContext({ viewport });
  await context.addCookies([
    { name: "band_booth_session", value: token, domain: "127.0.0.1", path: "/" },
  ]);
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  return { context, page };
}

try {
  // Home page footer
  {
    const { context, page } = await makePage({ width: 1440, height: 1000 });
    await page.goto(base + "/", { waitUntil: "networkidle" });
    await page.waitForTimeout(7000);
    const boot = await page.evaluate(() => ({
      url: location.href,
      footers: document.querySelectorAll(".fc-footer").length,
      inert: document.querySelector(".site")?.hasAttribute("inert"),
      body: (document.body.innerText || "").slice(0, 80),
    }));
    console.log("BOOT", JSON.stringify(boot));
    await page.locator(".fc-footer").scrollIntoViewIfNeeded();
    await page.waitForTimeout(2500);
    const info = await page.evaluate(() => {
      const footer = document.querySelector(".fc-footer");
      const canvas = document.querySelector(".fc-footer canvas");
      const wordmark = document.querySelector(".fc-wordmark");
      const rect = footer?.getBoundingClientRect();
      return {
        footer: rect ? { w: Math.round(rect.width), h: Math.round(rect.height) } : null,
        canvas: canvas ? { w: canvas.width, h: canvas.height } : null,
        fontSize: wordmark ? getComputedStyle(wordmark).fontSize : null,
        stage: document.querySelector(".fc-stage")?.getBoundingClientRect().height,
        chips: document.querySelectorAll(".fc-char").length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    console.log("HOME", JSON.stringify(info));
    await page.screenshot({ path: "C:/Users/hp/AppData/Local/Temp/opencode/footer-home.png", fullPage: false });

    // Mobile overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(600);
    const mobile = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      wordmark: parseFloat(getComputedStyle(document.querySelector(".fc-wordmark")).fontSize),
      footerHeight: Math.round(document.querySelector(".fc-footer").getBoundingClientRect().height),
    }));
    console.log("MOBILE", JSON.stringify(mobile));
    await page.screenshot({ path: "C:/Users/hp/AppData/Local/Temp/opencode/footer-mobile.png" });
    await context.close();
  }

  // Footer-only route
  {
    const { context, page } = await makePage({ width: 1280, height: 900 });
    await page.goto(base + "/footer", { waitUntil: "networkidle" });
    await page.waitForSelector(".fc-footer");
    const shell = await page.evaluate(() => ({
      nav: Boolean(document.querySelector("nav.site-nav")),
      footerOnly: Boolean(document.querySelector(".fc-footer--standalone")),
      oldFooter: Boolean(document.querySelector(".site-footer")),
      sections: document.querySelectorAll("main > section").length,
    }));
    console.log("FOOTER ROUTE", JSON.stringify(shell));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: "C:/Users/hp/AppData/Local/Temp/opencode/footer-only.png" });
    await context.close();
  }

  // Admin footer editor
  {
    const { context, page } = await makePage({ width: 1440, height: 1100 });
    await page.goto(base + "/admin", { waitUntil: "networkidle" });
    await page.waitForSelector(".admin-tabs");
    await page.getByRole("tab", { name: /3D footer/i }).click();
    await page.waitForSelector(".fa-panel", { timeout: 15000 });
    await page.waitForTimeout(2000);
    const stats = await page.evaluate(() => ({
      critters: document.querySelectorAll(".fa-critter").length,
      panels: document.querySelectorAll(".fa-panel").length,
      previewCanvas: Boolean(document.querySelector(".fa-preview-frame canvas")),
      presets: document.querySelectorAll(".fa-palette").length,
      invalid: document.querySelectorAll(".fa-alert").length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    console.log("ADMIN", JSON.stringify(stats));
    await page.screenshot({ path: "C:/Users/hp/AppData/Local/Temp/opencode/footer-admin.png", fullPage: false });

    // Open shape picker on the first critter
    await page.locator(".fa-shape-trigger").first().click();
    await page.waitForSelector(".fa-shape-picker");
    const shapeCount = await page.locator(".fa-shape-picker .fa-shape-grid button").count();
    console.log("SHAPE OPTIONS", shapeCount);

    // Edit wordmark and save
    const wordmark = page.locator(".fa-input input").first();
    await wordmark.fill("THE BAND BOOTH TEST");
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: /^Save footer$/ }).first().click();
    await page.waitForSelector(".fa-note", { timeout: 10000 });
    console.log("SAVE NOTE", await page.locator(".fa-note").first().innerText());

    const saved = await page.evaluate(async () => {
      const response = await fetch("/api/footer");
      const data = await response.json();
      return data.config.wordmark;
    });
    console.log("PERSISTED WORDMARK", saved);
    await context.close();
  }
  console.log("ERRORS", JSON.stringify(errors));
} finally {
  await browser.close();
}
