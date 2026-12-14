import { test, expect } from "@playwright/test";
test.skip(process.env.RBC_PRODUCTION_BOUNDARY !== "1", "Requires a default production export.");
test("default production export disables both technical surfaces", async ({ page }) => {
  for (const path of ["/proof", "/proof?visual=1", "/repository-lab"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Page unavailable" })).toBeVisible();
    expect(
      await page.evaluate(() => ({ proof: !!window.rbcProof, lab: !!window.rbcRepositoryLab }))
    ).toEqual({ proof: false, lab: false });
  }
});
test("default export completes real onboarding and restores a returning profile", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/more");
  await expect(page.getByRole("heading", { name: "Know your money" })).toBeVisible();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await page.getByRole("radio", { name: /^Student/ }).check();
  await page.getByLabel("Preferred name").fill("Production review");
  await page.waitForTimeout(380);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByRole("heading", { name: "Hello, Production review" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hello, Production review" })).toBeVisible();
  await page.getByRole("link", { name: "More", exact: true }).click();
  await page.getByRole("link", { name: /^Settings/ }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  const animation = () =>
    page.evaluate(() => {
      const probe = document.createElement("div");
      probe.className = "rbc-intro-page";
      document.body.append(probe);
      const value = getComputedStyle(probe).animationName;
      probe.remove();
      return value;
    });
  expect(await animation()).toBe("none");
  const motion = page.getByRole("group", { name: "Motion" });
  await motion.getByRole("radio", { name: "Full" }).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "full");
  expect(await animation()).toBe("rbc-slide-in");
  await motion.getByRole("radio", { name: "Reduced" }).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  expect(await animation()).toBe("none");
  expect(await page.evaluate(() => !!window.rbcRepositoryLab || !!window.rbcProof)).toBe(false);
  expect(errors).toEqual([]);
});
