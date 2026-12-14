import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test("native theme values and dimensions, layered artwork, keypad and keyboard semantics", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/setup");
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Know your money wallet illustration" })
  ).toBeVisible();
  expect(await page.locator(".rbc-illustration svg path").count()).toBeGreaterThanOrEqual(4);
  const dimensions = await page.locator(".rbc-intro-copy h1").evaluate((node) => ({
    size: getComputedStyle(node).fontSize,
    line: getComputedStyle(node).lineHeight,
  }));
  expect(dimensions).toEqual({ size: "24px", line: "30px" });
  expect((await page.locator(".rbc-illustration").boundingBox()).width).toBeCloseTo(220, 2);
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  const student = page.getByRole("radio", { name: /^Student/ });
  await student.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: /^Teacher/ })).toBeChecked();
  await page.getByLabel("Preferred name").fill("Parity");
  await page.waitForTimeout(380);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Make it yours" })).toBeVisible();
  const header = await page.locator(".rbc-setup-top h1").boundingBox();
  const back = await page.getByRole("button", { name: "Back", exact: true }).boundingBox();
  expect(header.x).toBeGreaterThanOrEqual(back.x + back.width + 12);
  const amount = page.getByRole("textbox", { name: "Starting available balance" });
  for (const key of ["1", "2", "Decimal point", "3", "4"])
    await page.getByRole("button", { name: key, exact: true }).click();
  await expect(amount).toHaveValue("12.34");
  await page.getByRole("button", { name: "Backspace", exact: true }).click();
  await expect(amount).toHaveValue("12.3");
  await page.getByRole("button", { name: "Clear amount", exact: true }).click();
  await expect(amount).toHaveValue("");
  const native = readFileSync(new URL("../../../src/global.css", import.meta.url), "utf8");
  for (const mode of ["light", "dark"]) {
    await page
      .getByRole("radio", { name: mode[0].toUpperCase() + mode.slice(1), exact: true })
      .check();
    await expect(page.locator("html")).toHaveAttribute("data-appearance", mode);
    const normalize = (color) =>
      color.replace(/^#([a-f0-9])([a-f0-9])([a-f0-9])$/, "#$1$1$2$2$3$3");
    const values = Object.fromEntries(
      [
        ...native
          .split(`@variant ${mode} {`)[1]
          .split("}")[0]
          .matchAll(/--([\w-]+):\s*([^;]+);/g),
      ].map((m) => [m[1], m[2].toLowerCase()])
    );
    const actual = await page.evaluate(() =>
      Object.fromEntries(
        ["page", "paper", "ink", "subtle", "line", "purple", "lavender", "orchid", "plum"].map(
          (key) => [
            key,
            getComputedStyle(document.documentElement)
              .getPropertyValue(`--${key}`)
              .trim()
              .toLowerCase(),
          ]
        )
      )
    );
    for (const [alias, source] of Object.entries({
      page: "background",
      paper: "surface",
      ink: "foreground",
      subtle: "muted",
      line: "border",
      purple: "accent",
      lavender: "rbc-lavender",
      orchid: "rbc-orchid",
      plum: "rbc-plum",
    }))
      expect(normalize(actual[alias])).toBe(normalize(values[source]));
  }
  await amount.fill("12.34");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator(".rbc-spotlight")).toBeVisible();
  const card = await page.locator(".rbc-tour").boundingBox();
  const nav = await page.locator(".rbc-bottom-nav").boundingBox();
  expect(card.y + card.height).toBeLessThan(nav.y);
  expect(nav.height).toBe(60);
  await page.setViewportSize({ width: 390, height: 400 });
  await expect
    .poll(async () => {
      const box = await page.locator(".rbc-tour").boundingBox();
      return box.y >= 15 && box.y + box.height <= 385;
    })
    .toBe(true);
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.reload();
  await expect(page.getByText("₱12.34", { exact: true })).toBeVisible();
});

test("shared browser dialog, sheet and toast preserve keyboard and focus behavior", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/proof?visual=1");
  await expect(page.getByRole("heading", { name: "Visual component check" })).toBeVisible();
  for (const kind of ["sheet", "dialog"]) {
    const trigger = page.getByRole("button", { name: `Open ${kind}`, exact: true });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const modal = page.getByRole("dialog", { name: `Sample ${kind}` });
    await expect(modal).toBeVisible();
    for (let i = 0; i < 5; i++) await page.keyboard.press("Tab");
    expect(await modal.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    if (kind === "sheet") await page.getByLabel("Sheet input").fill("Keyboard works");
    await page.keyboard.press("Escape");
    await expect(modal).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(modal).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(modal).not.toBeVisible();
  }
  await page.getByRole("button", { name: "Show toast" }).click();
  await expect(page.getByText("Sample saved", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
