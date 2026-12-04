const { test, expect } = require("@playwright/test");

test("unknown routes offer a branded recovery path on small screens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/this-page-does-not-exist");
  await expect(page.getByRole("heading", { name: "This address has no home." })).toBeVisible();
  await expect(page.getByText("404", { exact: true })).toBeVisible();
  await page.screenshot({ path: "artifacts/screenshots/not-found-mobile.png", fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Return to the app", exact: true }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole("button", { name: "Explore properties", exact: true })).toBeVisible();
});

test("a route load failure shows safe recovery and retries successfully", async ({ page }) => {
  await page.route(/\/_expo\/static\/js\/web\/welcome-[^/]+\.js$/, async (route) => {
    await route.fulfill({ contentType: "application/javascript", body: "throw new Error('Private implementation detail');" });
  }, { times: 1 });
  await page.goto("/welcome");
  await expect(page.getByRole("heading", { name: "Let’s get you back on track." })).toBeVisible();
  await page.screenshot({ path: "artifacts/screenshots/app-error-recovery.png", fullPage: true });
  await expect(page.getByText("Private implementation detail", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Reload the app", exact: true }).click();
  await expect(page.getByRole("button", { name: "Explore properties", exact: true })).toBeVisible();
});

test("reduced motion keeps the welcome action visible and usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/welcome");
  await expect(page.getByText("Find a place for your next chapter.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Explore properties", exact: true }).click();
  await expect(page.getByText("Property marketplace", { exact: true }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Switch workspace", exact: true }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("button", { name: "Confirm sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/welcome$/);
});

test("browser sessions survive reload without a JavaScript-stored bearer credential", async ({page})=>{
 await page.goto("/app");
 await page.getByRole("button",{name:"Explore properties",exact:true}).click();
 await expect(page.getByText("Property marketplace",{exact:true}).filter({visible:true})).toBeVisible();
 expect((await page.evaluate(()=>Object.keys(localStorage))).some(key=>/userToken/i.test(key))).toBe(false);
 const metadata=(await page.context().cookies()).map(({name,httpOnly,sameSite})=>({name,httpOnly,sameSite}));
 expect(metadata).toContainEqual({name:"realestate_session",httpOnly:true,sameSite:"Lax"});
 await page.reload();
 await expect(page.getByText("Property marketplace",{exact:true}).filter({visible:true})).toBeVisible();
 await page.getByRole("button",{name:"Switch workspace",exact:true}).filter({visible:true}).click();
 await page.getByRole("button",{name:"Sign out",exact:true}).click();
 await page.getByRole("button",{name:"Confirm sign out",exact:true}).click();
 await expect(page).toHaveURL(/\/welcome$/);
 await page.reload();
 await expect(page.getByRole("button",{name:"Explore properties",exact:true})).toBeVisible();
});


test("an interrupted initial script download offers recovery before React starts", async ({page})=>{
 const bundles=/\/_expo\/static\/js\/web\/(?:entry|__common)-[^/]+\.js$/;
 await page.clock.install();
 await page.route(bundles,route=>route.abort("internetdisconnected"));
 await page.goto("/app",{waitUntil:"domcontentloaded"});
 await page.clock.fastForward(16000);
 await expect(page.getByRole("heading",{name:"We couldn’t open the app."})).toBeVisible();
 await page.screenshot({path:"artifacts/screenshots/bootstrap-recovery.png",fullPage:true});
 await page.unroute(bundles);
 await page.getByRole("button",{name:"Try again",exact:true}).click();
 await expect(page.getByRole("button",{name:"Explore properties",exact:true})).toBeVisible();
 await expect(page.locator("#app-bootstrap-recovery")).toHaveCount(0);
});
