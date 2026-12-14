import { test, expect } from "@playwright/test";

async function profile(page, appearance = "Light") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/setup?step=3");
  await page.getByRole("radio", { name: /^Student/ }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("radio", { name: appearance, exact: true }).check();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("dialog keyboard navigation uses the selected radio and wraps at the edges", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await profile(page);
  const trigger = page.getByRole("button", { name: "Income", exact: true });
  await trigger.click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  const close = sheet.getByRole("button", { name: "Close", exact: true });
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  const income = sheet.getByRole("radio", { name: "Income", exact: true });
  await expect(income).toBeFocused();
  await expect(income).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  const expense = sheet.getByRole("radio", { name: "Expense", exact: true });
  await expect(expense).toBeFocused();
  await expect(expense).toBeChecked();
  await page.keyboard.press("Tab");
  const amount = sheet.getByRole("textbox", { name: "Amount" });
  await expect(amount).toBeFocused();
  await amount.fill("3.25");
  await close.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(sheet.getByRole("button", { name: "Save expense" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

async function contrast(locator) {
  return locator.evaluate((button) => {
    const label = button.querySelector(".button__label");
    const luminance = (value) => {
      const [red, green, blue] = value
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number);
      const linear = (component) => {
        const rgb = component / 255;
        return rgb <= 0.04045 ? rgb / 12.92 : ((rgb + 0.055) / 1.055) ** 2.4;
      };
      return linear(red) * 0.2126 + linear(green) * 0.7152 + linear(blue) * 0.0722;
    };
    const a = luminance(getComputedStyle(button).backgroundColor);
    const b = luminance(getComputedStyle(label).color);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
}

test("destructive labels retain contrast in light, dark and system dark themes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await profile(page, "Dark");
  await page.getByRole("link", { name: "More", exact: true }).click();
  await page.getByRole("link", { name: /^Settings/ }).click();
  const name = page.getByLabel("Preferred name");
  const back = page.getByRole("button", { name: "Go back" });
  const dialog = page.getByRole("dialog", { name: "Discard unsaved settings?" });
  for (const appearance of ["Dark", "Light", "System"]) {
    if (appearance !== "Dark") {
      await page
        .getByRole("group", { name: "Appearance" })
        .getByRole("radio", { name: appearance })
        .check();
      await page.getByRole("button", { name: "Save settings" }).click();
    }
    await expect(page.locator("html")).toHaveAttribute("data-appearance", appearance.toLowerCase());
    await name.fill(`Review ${appearance}`);
    await back.click();
    expect(
      await contrast(dialog.getByRole("button", { name: "Discard changes" }))
    ).toBeGreaterThanOrEqual(4.5);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(back).toBeFocused();
  }
});
