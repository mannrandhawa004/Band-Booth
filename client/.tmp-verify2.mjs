import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = "http://127.0.0.1:4177";
const token = readFileSync(".data/test-token.txt", "utf8").trim();
const out = "C:/Users/hp/AppData/Local/Temp/opencode";
const errors = [];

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
  await page
    .waitForFunction(
      () => {
        const site = document.querySelector(".site");
        return site && !site.hasAttribute("inert") && !document.querySelector(".loading-screen");
      },
      undefined,
      { timeout: 20000 },
    )
    .catch(() => {});
}

async function shot(context, page, file) {
  const cdp = await context.newCDPSession(page);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${out}/${file}`, Buffer.from(data, "base64"));
  await cdp.detach();
}

async function metrics(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".fcf-root");
    const word = document.querySelector(".fcf-word");
    const canvas = document.querySelector(".fcf-stage canvas");
    const cs = root ? getComputedStyle(root) : null;
    return {
      exists: Boolean(root),
      bg: cs?.backgroundColor,
      color: cs?.color,
      rootH: root ? Math.round(root.getBoundingClientRect().height) : 0,
      stageH: document.querySelector(".fcf-stage")
        ? Math.round(document.querySelector(".fcf-stage").getBoundingClientRect().height)
        : 0,
      canvas: canvas ? { w: canvas.clientWidth, h: canvas.clientHeight, bw: canvas.width } : null,
      wordmarkW: word ? Math.round(word.getBoundingClientRect().width) : 0,
      wordmarkFont: word ? getComputedStyle(word).fontSize : null,
      critterText: document.querySelector(".fcf-sr")?.textContent?.trim().slice(0, 60),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

try {
  // 1. Home footer
  {
    const { context, page } = await newPage({ width: 1440, height: 1000 });
    await page.goto(base + "/", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.evaluate(() =>
      document.querySelector(".fcf-root")?.scrollIntoView({ block: "end" }),
    );
    await page.waitForTimeout(2600);
    console.log("HOME", JSON.stringify(await metrics(page)));
    await shot(context, page, "v2-home-footer.png");
    await context.close();
  }

  // 2. Footer-only route
  {
    const { context, page } = await newPage({ width: 1280, height: 900 });
    await page.goto(base + "/footer", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.waitForTimeout(1800);
    const info = await page.evaluate(() => ({
      footer: Boolean(document.querySelector(".fcf-root")),
      nav: document.querySelectorAll(".site-nav, header").length,
      mainSections: document.querySelectorAll("main > section").length,
      rootH: document.querySelector(".fcf-root")
        ? Math.round(document.querySelector(".fcf-root").getBoundingClientRect().height)
        : 0,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    console.log("FOOTER_ROUTE", JSON.stringify(info));
    await shot(context, page, "v2-footer-route.png");
    await context.close();
  }

  // 3. Mobile
  {
    const { context, page } = await newPage({ width: 390, height: 844 });
    await page.goto(base + "/", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.evaluate(() =>
      document.querySelector(".fcf-root")?.scrollIntoView({ block: "end" }),
    );
    await page.waitForTimeout(2200);
    console.log("MOBILE", JSON.stringify(await metrics(page)));
    await shot(context, page, "v2-mobile-footer.png");
    await context.close();
  }

  // 4. Admin editor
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
      previewCanvas: Boolean(document.querySelector(".fa-preview-frame canvas")),
      previewRoot: Boolean(document.querySelector(".fa-preview-frame .fcf-root")),
      tabs: [...document.querySelectorAll(".admin-tabs button")].map((b) => b.textContent?.trim()),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    console.log("ADMIN", JSON.stringify(stats));
    await shot(context, page, "v2-admin-footer.png");

    await page.locator(".fa-shape-trigger").first().click();
    await page.waitForSelector(".fa-shape-picker");
    console.log("SHAPE_OPTIONS", await page.locator(".fa-shape-picker .fa-shape-grid button").count());

    const wordmark = page.locator(".fa-input input").first();
    await wordmark.fill("THE BAND BOOTH TESTER");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /^Save footer$/ }).first().click();
    await page.waitForSelector(".fa-note", { timeout: 15000 });
    console.log("SAVE_NOTE", (await page.locator(".fa-note").first().innerText()).trim());
    const persisted = await page.evaluate(async () => {
      const response = await fetch("/api/footer");
      return (await response.json()).config.wordmark;
    });
    console.log("PERSISTED", persisted);
    const restored = await page.evaluate(async () => {
      const response = await fetch("/api/admin/footer/reset", {
        method: "POST",
        body: "{}",
        headers: { "Content-Type": "application/json" },
      });
      return (await response.json()).config.wordmark;
    });
    console.log("RESTORED", restored);
    await context.close();
  }

  console.log("ERRORS", JSON.stringify(errors));
} finally {
  await browser.close();
}
