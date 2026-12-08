import { expect, test } from "@playwright/test";

test("public navigation and portal actions have readable text and touch targets", async ({ page }) => {
  await page.goto("/");
  if ((page.viewportSize()?.width ?? 0) >= 768) {
    const navLinks = page.getByRole("navigation", { name: "Main navigation" }).getByRole("link");
    for (const link of await navLinks.all()) {
      await expect(link).toHaveCSS("font-size", "14px");
      expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
  }

  await page.goto("/portals");
  const portalLinks = page.locator(".portals-grid article > a");
  await expect(portalLinks).toHaveCount(5);
  for (const link of await portalLinks.all()) {
    await expect(link).toHaveCSS("font-size", "14px");
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }

  const columns = await page.locator(".portals-grid").evaluate(element =>
    getComputedStyle(element).gridTemplateColumns.split(" ").length,
  );
  expect(columns).toBe((page.viewportSize()?.width ?? 0) >= 761 ? 2 : 1);
});

test("public pages use the shared forest-green action color", async ({ page }) => {
  await page.goto("/");
  const homepageActionColor = await page.locator(".public-primary").first().evaluate(element =>
    getComputedStyle(element).backgroundColor,
  );
  await expect(page.locator(".public-site-join")).toHaveCSS("background-color", homepageActionColor);

  await page.goto("/about");
  await expect(page.locator(".public-content-page a.bg-blue-900")).toHaveCSS("background-color", homepageActionColor);
});

test("organization directory header fits narrow mobile screens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/organizations");

  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(widths.content).toBeLessThanOrEqual(widths.viewport);
});

test("login secondary links remain readable and comfortably tappable", async ({ page }) => {
  await page.goto("/login");

  for (const selector of [".auth-back", ".auth-inline a", ".auth-switch a"]) {
    const link = page.locator(selector);
    await expect(link).toHaveCSS("font-size", "14px");
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }

  await expect(page.locator(".auth-security")).toHaveCSS("font-size", "14px");
});

test("administrator copy, table text, and navigation remain readable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(() => {
    const shell = document.createElement("main");
    shell.className = "naas-admin-shell";
    shell.innerHTML = `
      <aside class="naas-admin-sidebar"><nav><a href="#"><span>A deliberately long administrator navigation destination</span></a></nav></aside>
      <section class="admin-page-heading"><div><h1>Administrator workspace</h1><p>A long explanatory paragraph must remain readable and wrap inside the page.</p></div><span class="admin-scope-chip">National administrator scope</span></section>
      <table class="admin-table"><tbody><tr><td><b>Member with a longer display name</b><small>Institution, course, and regional details</small></td><td>Pending review</td></tr></tbody></table>
      <nav class="naas-admin-bottom-nav"><a href="#"><span>Members</span></a></nav>`;
    document.body.append(shell);
  });

  await expect(page.locator(".naas-admin-shell p")).toHaveCSS("font-size", "14px");
  await expect(page.locator(".naas-admin-shell .admin-scope-chip")).toHaveCSS("font-size", "12px");
  await expect(page.locator(".naas-admin-shell .admin-table td").first()).toHaveCSS("font-size", "14px");
  await expect(page.locator(".naas-admin-shell .admin-table td small")).toHaveCSS("font-size", "12px");
  await expect(page.locator(".naas-admin-shell .naas-admin-sidebar nav a")).toHaveCSS("font-size", "14px");
  await expect(page.locator(".naas-admin-shell .naas-admin-bottom-nav a")).toHaveCSS("font-size", "12px");
});
