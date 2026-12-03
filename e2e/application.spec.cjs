const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const visibleButton = (page, name) =>
  page.getByRole("button", { name, exact: true }).filter({ visible: true });
const visibleText = (page, value) =>
  page.getByText(value, { exact: true }).filter({ visible: true });
const field = (page, name) => page.getByLabel(name, { exact: true }).filter({ visible: true });
async function role(page, label) {
  await visibleButton(page, "Switch workspace").click();
  await page
    .getByRole("radio", { name: `Workspace role: ${label}`, exact: true })
    .filter({ visible: true })
    .click();
  const destination = /owner|agent|reviewer/i.test(label) ? /\/workspace$/ : /\/marketplace$/;
  await expect(page).toHaveURL(destination);
  await expect(
    page.getByRole("radio", { name: /^Workspace role:/ }).filter({ visible: true }),
  ).toHaveCount(0);
  await expect(visibleText(page, label)).toBeVisible();
}
async function screenshot(page, name) {
  const directory =
    process.env.UPDATE_APP_SCREENSHOTS === "true"
      ? path.join(root, "docs/images")
      : path.join(root, "artifacts/screenshots");
  await fs.mkdir(directory, { recursive: true });
  await page.screenshot({ path: path.join(directory, `${name}.png`), fullPage: true });
}

test("guest can browse, inquire, manage leads, review agencies and reset a workspace", async ({
  page,
  browser,
}) => {
  const errors = [],
    failedApi = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.url().includes(":39021/api/") && response.status() >= 400)
      failedApi.push(response.status());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Find a place");
  await page.locator(".hero-cta").click();
  await expect(page).toHaveURL(/\/welcome$/);
  const start = visibleButton(page, "Explore properties");
  await expect(start).toBeVisible();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    const bounds = await start.boundingBox();
    expect(bounds.y + bounds.height).toBeLessThan(1000);
  }
  await expect(
    page
      .getByText(/\b(portfolio|recruiter|demo|showcase|fictional|sample)\b/i)
      .filter({ visible: true }),
  ).toHaveCount(0);
  await screenshot(page, "welcome");
  await start.click();
  await expect(visibleText(page, "Property marketplace")).toBeVisible();
  await expect(
    page
      .getByText(/\b(portfolio|recruiter|demo|showcase|fictional|sample)\b/i)
      .filter({ visible: true }),
  ).toHaveCount(0);
  await visibleButton(page, "Switch workspace").click();
  await expect(
    page.getByRole("radio", { name: /^Workspace role:/ }).filter({ visible: true }),
  ).toHaveCount(5);
  await expect(visibleButton(page, "View listing")).toHaveCount(6);
  await screenshot(page, "marketplace");

  const secondContext = await browser.newContext();
  const second = await secondContext.newPage();
  await second.goto("http://127.0.0.1:4173/welcome");
  await visibleButton(second, "Explore properties").click();
  await expect(visibleButton(second, "View listing")).toHaveCount(6);

  // Filter to a Cairo rental with no seeded inquiry, then send a real isolated API inquiry.
  await field(page, "Country code").fill("EG");
  await page
    .getByRole("radio", { name: "Offer: For rent", exact: true })
    .filter({ visible: true })
    .click();
  await visibleButton(page, "Search properties").click();
  await expect(visibleButton(page, "View listing")).toHaveCount(1);
  await visibleButton(page, "View listing").click();
  await field(page, "Your message").fill("Could we arrange a viewing next week?");
  await visibleButton(page, "Send inquiry").click();
  await expect(
    page.getByText(/Your inquiry is with the agency/).filter({ visible: true }),
  ).toBeVisible();
  await role(page, "Egypt agency owner");
  await page
    .getByRole("radio", { name: "Agency workspace section: Leads", exact: true })
    .filter({ visible: true })
    .click();
  await expect(visibleText(page, "Could we arrange a viewing next week?")).toBeVisible();
  const lead = page
    .getByText("Could we arrange a viewing next week?", { exact: true })
    .filter({ visible: true })
    .locator("..");
  await lead.getByRole("radio", { name: "Lead stage: contacted", exact: true }).click();
  await lead
    .getByLabel("Internal note", { exact: true })
    .fill("Contact recorded; viewing to be arranged.");
  await lead.getByRole("button", { name: "Save lead update", exact: true }).click();
  await expect(visibleText(page, "Contact recorded; viewing to be arranged.")).toBeVisible();

  await role(second, "Egypt agency owner");
  await second
    .getByRole("radio", { name: "Agency workspace section: Leads", exact: true })
    .filter({ visible: true })
    .click();
  await expect(visibleText(second, "Could we arrange a viewing next week?")).toHaveCount(0);

  await role(page, "Buyer");
  await page.goto("/workspace");
  await field(page, "Agency name").fill("Cedar Homes");
  await field(page, "Agency country code").fill("EG");
  await visibleButton(page, "Request agency approval").click();
  await expect(visibleText(page, "Cedar Homes")).toBeVisible();
  await role(page, "Agency reviewer");
  await page
    .getByRole("radio", { name: "Workspace: Agency approvals", exact: true })
    .filter({ visible: true })
    .click();
  await expect(visibleText(page, "Cedar Homes")).toBeVisible();
  await visibleButton(page, "Activate reviewed agency").click();
  await expect(visibleText(page, "No agencies are awaiting review.")).toBeVisible();
  await role(page, "Germany agency owner");
  await expect(visibleText(page, "Berlin Living")).toBeVisible();
  await role(page, "Egypt agency agent");
  await expect(
    page
      .getByRole("radio", { name: "Agency workspace section: Team", exact: true })
      .filter({ visible: true }),
  ).toHaveCount(0);

  await visibleButton(page, "Switch workspace").click();
  await visibleButton(page, "Reset workspace").click();
  await visibleButton(page, "Confirm workspace reset").click();
  await expect(visibleText(page, "Property marketplace")).toBeVisible();
  await expect(visibleButton(page, "View listing")).toHaveCount(6);
  await role(page, "Egypt agency owner");
  await page
    .getByRole("radio", { name: "Agency workspace section: Leads", exact: true })
    .filter({ visible: true })
    .click();
  await expect(visibleText(page, "Could we arrange a viewing next week?")).toHaveCount(0);
  await visibleButton(page, "Switch workspace").click();
  await visibleButton(page, "Sign out").click();
  await visibleButton(page, "Confirm sign out").click();
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(visibleButton(page, "Explore properties")).toBeVisible();
  await secondContext.close();
  expect(errors).toEqual([]);
  expect(failedApi).toEqual([]);
});

test("remote listing photos render from their HTTPS image host", async ({ page }) => {
  const imageUrl = "https://res.cloudinary.com/test/image/upload/v1/property.jpg";
  const photo = await fs.readFile(path.join(root, "apps/api/assets/showcase/property.jpg"));
  let remoteRequests = 0;
  await page.route(imageUrl, async (route) => {
    remoteRequests++;
    await route.fulfill({
      status: 200,
      contentType: "image/jpeg",
      body: photo,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  });
  await page.route(/\/api\/marketplace\/listings(?:\?|$)/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.data?.length) body.data[0].images = [imageUrl];
    await route.fulfill({ response, json: body });
  });
  await page.goto("/welcome");
  await visibleButton(page, "Explore properties").click();
  await expect(visibleButton(page, "View listing")).toHaveCount(6);
  await expect.poll(() => remoteRequests).toBeGreaterThan(0);
  await expect
    .poll(() =>
      page.evaluate(
        (url) =>
          Array.from(document.images).some(
            (image) => image.src === url && image.complete && image.naturalWidth > 0,
          ),
        imageUrl,
      ),
    )
    .toBe(true);
});

test("landing navigation is responsive, keyboard accessible and respects reduced motion", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Find a place");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    const bounds = await page.locator(".hero-cta").boundingBox();
    expect(bounds.y + bounds.height).toBeLessThan(844);
  }
  await expect(page.locator("[data-android-link]")).toHaveAttribute(
    "href",
    "https://github.com/iTzFady/Real-Estate-Project/releases/latest/download/real-estate.apk",
  );
  await expect(page.locator("[data-android-link]")).toContainText("Download Android APK");
  await expect(page.locator("#get-app")).toContainText("iOS Simulator");
  await page.setViewportSize({ width: 390, height: 844 });
  const toggle = page.getByRole("button", { name: "Open navigation" });
  await toggle.click();
  await expect(page.getByRole("dialog", { name: "Navigation", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("link", { name: "Questions", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.locator("summary").first().click();
  await expect(
    page.getByText("Yes. The marketplace supports both sale and rental listings.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.querySelector("h1")).animationName))
    .toBe("none");
  await expect(page.locator("html")).not.toHaveClass(/motion/);
  expect(errors).toEqual([]);
});
