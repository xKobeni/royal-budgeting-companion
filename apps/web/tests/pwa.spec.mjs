import { test, expect } from "@playwright/test";
import http from "node:http";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

const prefix = "rbc-pwa-release-";
const dist = path.resolve("dist");
const more = (page) => page.getByRole("link", { name: "More", exact: true });

async function profile(page, origin = "") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin + "/setup?step=3");
  await page.getByRole("radio", { name: /^Student/ }).check();
  await page.getByLabel("Preferred name").fill("Offline review");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("textbox", { name: "Starting available balance" }).fill("40.00");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.getByRole("button", { name: "Skip tour" }).click();
  await more(page).click();
  await expect(page.getByRole("heading", { name: "Install and offline" })).toBeVisible();
  const reload = page.getByRole("button", { name: "Reload for offline access" });
  await expect(reload).toBeVisible();
  await reload.click();
  await expect(page.getByText("Offline access is ready in this tab.")).toBeVisible();
}

test("production manifest and icon sizes are installable and the install control uses the browser prompt", async ({
  page,
  context,
  request,
}) => {
  await profile(page);
  const manifest = await (await request.get("/manifest.json")).json();
  expect(manifest).toMatchObject({
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    short_name: "RBC",
  });
  expect(manifest.icons.map(({ sizes, purpose }) => [sizes, purpose])).toEqual([
    ["192x192", "any"],
    ["512x512", "any"],
    ["512x512", "maskable"],
  ]);
  for (const icon of manifest.icons) {
    const result = await request.get(icon.src);
    expect(result.headers()["content-type"]).toBe("image/png");
    const png = await result.body();
    const size = Number(icon.sizes.split("x")[0]);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
  }
  const client = await context.newCDPSession(page);
  expect((await client.send("Page.getInstallabilityErrors")).installabilityErrors).toEqual([]);

  await page.evaluate(() => {
    window.installCalls = 0;
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        window.installCalls++;
      },
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    window.dispatchEvent(event);
  });
  await page.getByRole("button", { name: "Install RBC" }).click();
  await expect(page.getByText("RBC is installed.")).toBeVisible();
  expect(await page.evaluate(() => window.installCalls)).toBe(1);
});

test("cached routes and fonts open offline, and offline financial writes survive reload", async ({
  page,
  context,
}) => {
  test.slow();
  const fixture = await previewFixture();
  try {
    await profile(page, fixture.origin);
    await page.getByText("Install on iPhone or iPad", { exact: true }).click();
    await expect(page.getByText(/Tap Share, then Add to Home Screen/)).toBeVisible();
    fixture.disconnect();
    await context.setOffline(true);
    await page.goto(fixture.origin + "/activity");
    await expect(
      page.getByRole("heading", { name: "Activity", exact: true, level: 1 })
    ).toBeVisible();
    await expect(
      page.getByText("Offline. You can keep working with your local records.")
    ).toBeVisible();
    expect(
      await page.evaluate(() =>
        Array.from(document.fonts).some(
          (face) => face.family.includes("PlusJakarta") && face.status === "loaded"
        )
      )
    ).toBe(true);

    await page.getByRole("button", { name: "Quick add transaction" }).click();
    const entry = page.getByRole("dialog", { name: "Add transaction" });
    await entry.getByLabel("Amount").fill("9.81");
    await entry.getByRole("button", { name: "Save expense" }).click();
    await expect(entry).toHaveCount(0);

    await page.goto(fixture.origin + "/budget");
    await page.getByRole("button", { name: "Create budget", exact: true }).click();
    const budget = page.getByRole("dialog", { name: "Create budget" });
    await budget.getByLabel("Spending limit").fill("25");
    await budget.getByRole("button", { name: "Create budget", exact: true }).click();
    await expect(page.getByRole("region", { name: "Overall spending" })).toContainText("₱15.19 left");
    await page.goto(fixture.origin + "/analytics");
    await expect(page.getByRole("region", { name: "Income and expenses" })).toContainText("₱9.81");
    await page.goto(fixture.origin + "/home");
    await expect(page.locator(".rbc-balance-total")).toHaveText("₱30.19");
    await page.reload();
    await expect(page.locator(".rbc-balance-total")).toHaveText("₱30.19");
    await page.goto(fixture.origin + "/privacy");
    await expect(page.getByRole("heading", { name: "Privacy", exact: true, level: 1 })).toBeVisible();
    const response = await page.goto(fixture.origin + "/offline-unknown-page");
    expect(response.status()).toBe(503);
    await expect(page.getByRole("heading", { name: "RBC could not open this page" })).toBeVisible();
  } finally {
    await fixture.close();
  }
});

async function previewFixture() {
  const html = await readFile(path.join(dist, "index.html"), "utf8");
  const original = await readFile(path.join(dist, "sw.js"), "utf8");
  const [releaseLine, listLine, ...implementation] = original.split("\n");
  const initial = JSON.parse(releaseLine.slice("const RELEASE = ".length, -1));
  const files = JSON.parse(listLine.slice("const FILES = ".length, -1));
  let shell = html;
  let worker = original;
  let disconnected = false;
  const mime = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".png": "image/png",
    ".ttf": "font/ttf",
    ".svg": "image/svg+xml",
  };
  const server = http.createServer(async (req, res) => {
    if (disconnected) {
      req.socket.destroy();
      return;
    }
    try {
      const url = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
      const ext = path.posix.extname(url);
      const file = path.resolve(dist, "." + url);
      if (!file.startsWith(dist + path.sep) && file !== dist) {
        res.writeHead(403).end();
        return;
      }
      const body =
        url === "/sw.js" ? worker : url === "/index.html" || !ext ? shell : await readFile(file);
      res.writeHead(200, { "Content-Type": mime[ext] ?? "text/html", "Cache-Control": "no-store" });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    initial,
    disconnect() {
      disconnected = true;
    },
    update(release, valid) {
      shell = html.replace("</head>", `<meta name="review-release" content="${release}"></head>`);
      const integrity =
        "sha256-" +
        createHash("sha256")
          .update(valid ? shell : html)
          .digest("base64");
      const next = files.map((file) =>
        file.url === "/index.html" ? { ...file, integrity } : file
      );
      worker = [
        `const RELEASE = ${JSON.stringify(release)};`,
        `const FILES = ${JSON.stringify(next)};`,
        ...implementation,
      ].join("\n");
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test("an incomplete update rolls back its cache and a valid update waits for open tabs", async ({
  page,
  context,
}) => {
  test.slow();
  const fixture = await previewFixture();
  try {
    await profile(page, fixture.origin);
    await page.evaluate(() => caches.open("another-feature-cache"));
    await page.getByRole("link", { name: /^Settings/ }).click();
    const name = page.getByLabel("Preferred name");
    await name.fill("Unsaved draft");
    const other = await context.newPage();
    await other.goto(fixture.origin + "/home");
    await expect(other.locator(".rbc-balance-total")).toHaveText("₱40.00");

    fixture.update("test-incomplete", false);
    const failedState = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      const next = new Promise((resolve) =>
        registration.addEventListener(
          "updatefound",
          () => {
            const installing = registration.installing;
            installing.addEventListener("statechange", () => {
              if (["redundant", "installed"].includes(installing.state)) resolve(installing.state);
            });
          },
          { once: true }
        )
      );
      await registration.update();
      return next;
    });
    expect(failedState).toBe("redundant");
    expect(await page.evaluate(() => caches.keys())).not.toContain(prefix + "test-incomplete");
    await expect(name).toHaveValue("Unsaved draft");

    fixture.update("test-next", true);
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await expect(page.getByText(/An RBC update is ready/)).toBeVisible();
    await expect(name).toHaveValue("Unsaved draft");
    expect(await page.evaluate(() => caches.keys())).toEqual(
      expect.arrayContaining([prefix + fixture.initial, prefix + "test-next"])
    );
    await other.goto(fixture.origin + "/activity");
    await expect(other.getByRole("heading", { name: "Activity", level: 1 })).toBeVisible();
    expect(await other.locator('meta[name="review-release"]').count()).toBe(0);

    await page.close();
    await other.close();
    const fresh = await context.newPage();
    await fresh.goto(fixture.origin + "/home");
    await expect(fresh.locator(".rbc-balance-total")).toHaveText("₱40.00");
    await expect(fresh.locator('meta[name="review-release"]')).toHaveAttribute(
      "content",
      "test-next"
    );
    await expect
      .poll(() => fresh.evaluate(() => caches.keys()))
      .toEqual(expect.arrayContaining(["another-feature-cache", prefix + "test-next"]));
    await expect
      .poll(() => fresh.evaluate(() => caches.keys()))
      .not.toContain(prefix + fixture.initial);
  } finally {
    await fixture.close();
  }
});

test("a first load with unavailable JavaScript offers a retry", async ({ page }) => {
  await page.route("**/_expo/static/js/**", (route) => route.abort());
  await page.goto("/home");
  const startup = page.locator("#rbc-first-load");
  await expect(startup.getByText("Opening RBC")).toBeVisible();
  await expect(startup.getByRole("link", { name: "Retry" })).toBeVisible();
});
