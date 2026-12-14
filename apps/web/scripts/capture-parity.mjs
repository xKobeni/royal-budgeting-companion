import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const phase = process.argv[2] ?? "after";
const browser = await chromium.launch();
const widths = phase === "before" ? [390] : [360, 390, 430, 768, 1440];
const root = "artifacts/phase07d11";
await mkdir(root, { recursive: true });
for (const width of widths) {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const shot = async (name) => {
    await page.screenshot({ path: `${root}/${phase}-${width}-${name}.png`, fullPage: true });
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
      throw new Error(`Overflow: ${width}/${name}`);
  };
  await page.goto("http://127.0.0.1:4173/");
  await page.locator(".rbc-splash").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await shot("splash");
  await page.getByRole("heading", { name: "Know your money" }).waitFor();
  for (let i = 0; i < 3; i++) {
    await shot(`intro-${i + 1}`);
    await page
      .getByRole("button", {
        name:
          phase === "before"
            ? i === 2
              ? "Get started"
              : "Next"
            : i === 2
              ? "Set up my profile"
              : "Continue",
        exact: true,
      })
      .click();
    await page.waitForTimeout(380);
  }
  await shot("profile");
  await page.getByRole("radio", { name: /^Student/ }).check();
  await page.getByRole("textbox", { name: /Display name|Preferred name/ }).fill("Alex");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("heading", { name: "Make it yours" }).waitFor();
  await shot("preferences");
  await page.getByRole("textbox", { name: "Starting available balance" }).fill("123.45");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.getByRole("heading", { name: "Welcome to RBC", exact: true }).waitFor();
  await shot("tutorial");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.waitForTimeout(400);
  await shot("tutorial-navigation");
  await page.getByRole("button", { name: "Skip tour" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await shot("shell");
  await page
    .locator(".rbc-bottom-nav")
    .screenshot({ path: `${root}/${phase}-${width}-navigation.png` });
  await page.getByRole("link", { name: "More", exact: true }).click();
  await page.getByLabel("Appearance", { exact: true }).selectOption("dark");
  await page.waitForFunction(() => document.documentElement.dataset.appearance === "dark");
  await shot("dark");
  await context.close();
}
await browser.close();
if (phase === "after") {
  const names = [
    "splash",
    "intro-1",
    "intro-2",
    "intro-3",
    "profile",
    "preferences",
    "shell",
    "navigation",
    "tutorial",
    "tutorial-navigation",
    "dark",
  ];
  await writeFile(
    `${root}/comparisons.html`,
    `<!doctype html><meta charset="utf-8"><title>07D.1.1 visual comparisons</title><style>body{font:16px system-ui;margin:24px;background:#eee}section{margin-bottom:32px}figure{display:inline-block;vertical-align:top;margin:8px}img{max-width:390px;width:100%}figcaption{padding:8px}h1{font-size:24px}</style><h1>07D.1 → 07D.1.1 web comparison</h1><p>390 × 844 CSS px. Left: previous web. Right: refined web. These are NOT Android screenshots; native-source measurements are documented in the report.</p>${names.map((n) => `<section><h2>${n}</h2>${["before", "after"].map((p) => `<figure><figcaption>${p}</figcaption><img src="${p}-390-${n}.png"></figure>`).join("")}</section>`).join("")}<h2>All requested widths</h2>${widths.map((w) => `<p>${w}px: ${names.map((n) => `<a href="after-${w}-${n}.png">${n}</a>`).join(" · ")}</p>`).join("")}`
  );
}
console.log(`Captured ${phase}: ${widths.join(", ")}px`);
