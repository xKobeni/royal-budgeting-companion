import { test, expect } from "@playwright/test";

async function profile(page, reducedMotion = "no-preference") {
  await page.emulateMedia({ reducedMotion });
  await page.addInitScript(() => {
    window.motionProbe = { tabOffsets: [], haptics: 0 };
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, timing) {
      if (this.classList.contains("rbc-route-panel"))
        window.motionProbe.tabOffsets.push(frames[0].translate);
      return animate.call(this, frames, timing);
    };
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: () => {
        window.motionProbe.haptics += 1;
        return true;
      },
    });
  });
  await page.goto("/setup?step=3");
  await page.getByRole("radio", { name: /^Student/ }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/home$/);
}

async function touchDrag(client, start, end) {
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ ...start, id: 1 }],
  });
  for (let step = 1; step <= 10; step += 1) {
    const fraction = step / 10;
    const x = start.x + (end.x - start.x) * fraction;
    const y = start.y + (end.y - start.y) * fraction;
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y, id: 1 }],
    });
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

const left = (client, y = 46) => touchDrag(client, { x: 332, y }, { x: 57, y });
const right = (client, y = 46) => touchDrag(client, { x: 57, y }, { x: 332, y });
const tab = (page, name) => page.getByRole("link", { name, exact: true });

test.describe("touch", () => {
  test.use({
    viewport: { width: 390, height: 720 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });

  test("touch scroll and adjacent tab swipes coexist with browser history", async ({
    page,
    context,
  }) => {
    await profile(page);
    const client = await context.newCDPSession(page);
    await page.evaluate(() => window.scrollTo(0, 0));

    await right(client);
    await expect(page).toHaveURL(/\/home$/);
    await touchDrag(client, { x: 10, y: 46 }, { x: 334, y: 46 });
    await expect(page).toHaveURL(/\/home$/);
    await touchDrag(client, { x: 380, y: 46 }, { x: 80, y: 46 });
    await expect(page).toHaveURL(/\/home$/);

    await left(client);
    await expect(page).toHaveURL(/\/activity$/);
    await expect(tab(page, "Activity")).toHaveAttribute("aria-current", "page");
    await left(client);
    await expect(page).toHaveURL(/\/budget$/);
    await right(client);
    await expect(page).toHaveURL(/\/activity$/);
    await expect
      .poll(() => page.evaluate(() => window.motionProbe.tabOffsets))
      .toEqual(["22px", "22px", "-22px"]);
    expect(await page.evaluate(() => window.motionProbe.haptics)).toBe(3);
    expect(
      await page
        .getByRole("navigation", { name: "Main navigation" })
        .evaluate((el) => getComputedStyle(el, "::before").transitionDuration)
    ).toBe("0.2s");

    await tab(page, "More").click();
    await expect(page).toHaveURL(/\/more$/);
    await left(client);
    await expect(page).toHaveURL(/\/more$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/activity$/);
    await tab(page, "Home").click();
    await expect(page).toHaveURL(/\/home$/);
    await touchDrag(client, { x: 185, y: 545 }, { x: 177, y: 200 });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(80);
    await expect(page).toHaveURL(/\/home$/);
  });

  test("inputs, sheets and chart rails keep their touch interactions", async ({
    page,
    context,
  }) => {
    await profile(page);
    const client = await context.newCDPSession(page);
    await tab(page, "Activity").click();
    await expect(page).toHaveURL(/\/activity$/);
    const search = page.getByRole("searchbox", { name: "Search transactions" });
    await search.fill("lunch");
    await left(client);
    await expect(page).toHaveURL(/\/activity$/);
    await expect(search).toHaveValue("lunch");
    await search.evaluate((node) => node.blur());

    const fab = page.getByRole("button", { name: "Quick add transaction" });
    await fab.click();
    const sheet = page.getByRole("dialog", { name: "Add transaction" });
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveCSS("animation-name", "rbc-sheet-in");
    const amount = sheet.getByLabel("Amount");
    await amount.fill("9.81");
    const inputPosition = await amount.boundingBox();
    await left(client, inputPosition.y + inputPosition.height / 2);
    await expect(sheet).toBeVisible();
    await expect(amount).toHaveValue("9.81");
    await expect(page).toHaveURL(/\/activity$/);
    await sheet.getByRole("button", { name: "Save expense" }).click();
    await expect(sheet).toHaveCount(0);

    await tab(page, "Home").click();
    await expect(page).toHaveURL(/\/home$/);
    await page.evaluate(() => window.scrollTo(0, 0));
    await fab.click();
    const handle = sheet.locator(".rbc-sheet-grabber");
    await expect(handle).toBeVisible();
    // The handle's position is stable after the sheet entrance.
    await expect
      .poll(() =>
        sheet.evaluate((el) =>
          el.getAnimations().some((animation) => animation.playState === "running")
        )
      )
      .toBe(false);
    const grip = await handle.boundingBox();
    await touchDrag(
      client,
      { x: grip.x + grip.width / 2, y: grip.y + 9 },
      { x: grip.x + grip.width / 2, y: grip.y + 100 }
    );
    await expect(sheet).toHaveCount(0);
    await expect(fab).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await page.getByRole("button", { name: "Insights", exact: true }).click();
    const rail = page.getByRole("group", { name: "Spending trend dates" });
    await rail.scrollIntoViewIfNeeded();
    const bounds = await rail.boundingBox();
    expect(await rail.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
    await touchDrag(
      client,
      { x: bounds.x + bounds.width - 20, y: bounds.y + 18 },
      { x: bounds.x + 20, y: bounds.y + 18 }
    );
    await expect.poll(() => rail.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
    await expect(page).toHaveURL(/\/analytics$/);
  });

  test("reduced motion keeps gestures and closes overlays immediately", async ({
    page,
    context,
  }) => {
    await profile(page, "reduce");
    const client = await context.newCDPSession(page);
    await left(client);
    await expect(page).toHaveURL(/\/activity$/);
    expect(await page.evaluate(() => window.motionProbe.tabOffsets)).toEqual([]);
    expect(
      await page
        .getByRole("navigation", { name: "Main navigation" })
        .evaluate((el) => getComputedStyle(el, "::before").transitionDuration)
    ).toBe("0s");
    const fab = page.getByRole("button", { name: "Quick add transaction" });
    await fab.click();
    const sheet = page.getByRole("dialog", { name: "Add transaction" });
    await expect(sheet).toHaveCSS("animation-name", "none");
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(fab).toBeFocused();
  });
});

test("desktop mouse and keyboard navigation retain animated dialog dismissal and focus", async ({
  page,
}) => {
  await profile(page);
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, 380);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(80);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(600, 86);
  await page.mouse.down();
  await page.mouse.move(320, 86, { steps: 6 });
  await page.mouse.up();
  await expect(page).toHaveURL(/\/home$/);
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  await tab(page, "More").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/more$/);
  await page.getByRole("link", { name: /^Settings/ }).click();
  await page.getByLabel("Preferred name").fill("Draft");
  const back = page.getByRole("button", { name: "Go back" });
  await back.click();
  const dialog = page.getByRole("dialog", { name: "Discard unsaved settings?" });
  await expect(dialog).toHaveCSS("animation-name", "rbc-dialog-in");
  const [closingAnimation] = await Promise.all([
    dialog.evaluate(
      (element) =>
        new Promise((resolve) => {
          element.addEventListener("animationend", (event) => {
            if (event.target === element && event.animationName === "rbc-dialog-out") {
              resolve(event.animationName);
            }
          });
        })
    ),
    dialog.getByRole("button", { name: "Cancel" }).click(),
  ]);
  expect(closingAnimation).toBe("rbc-dialog-out");
  await expect(dialog).toHaveCount(0);
  await expect(back).toBeFocused();
  await expect(page.getByLabel("Preferred name")).toHaveValue("Draft");
});
