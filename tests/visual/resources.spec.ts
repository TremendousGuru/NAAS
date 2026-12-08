import { expect, test } from "@playwright/test";

test("public Bible reader navigates chapters and searches verses", async ({ page }) => {
  await page.goto("/resources/bible");
  await expect(page.getByRole("heading", { name: "Read and search scripture" })).toBeVisible();
  await expect(page.locator(".kjv-verses")).toContainText("In the beginning God created the heaven and the earth.");

  await page.getByLabel("Book").selectOption({ label: "John" });
  await page.locator(".kjv-reader-controls select").nth(1).selectOption("3");
  await expect(page.locator(".kjv-verses")).toContainText("For God so loved the world");

  await page.getByLabel("Search scripture").fill("For God so loved the world");
  const searchButton = page.getByRole("button", { name: "Search", exact: true });
  await expect(searchButton).toHaveCSS("font-weight", "550");
  await expect(searchButton).toHaveCSS("font-size", "14px");
  await expect(page.getByLabel("Search scripture")).toHaveCSS("font-size", "14px");
  await searchButton.click();
  const result = page.getByRole("button", { name: /John 3:16/ });
  await expect(result).toBeVisible();
  await result.click();
  await expect(page.locator(".kjv-chapter-heading")).toContainText("John 3");
});

test("public study guide page makes the full quarterly guide available", async ({ page }) => {
  await page.goto("/resources/study-guide");
  await expect(page.getByRole("heading", { name: "Study guide library" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Read the complete quarterly guide" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download the complete guide (PDF)" })).toHaveAttribute(
    "href",
    "/literature/adult-sabbath-school-study-guide-2026-q4.pdf",
  );
  await expect(page.locator(".study-guide-lessons li")).toHaveCount(13);
  await expect(page.getByTitle("Fourth Quarter 2026 Adult Sabbath School Bible Study Guide")).toHaveAttribute(
    "src",
    "/literature/adult-sabbath-school-study-guide-2026-q4.pdf#view=FitH",
  );
  await expect(page.getByText(/If the PDF does not display in your browser/)).toBeVisible();
  const pdfResponse = await page.request.get("/literature/adult-sabbath-school-study-guide-2026-q4.pdf");
  expect(pdfResponse.ok()).toBe(true);
  expect(pdfResponse.headers()["content-type"]).toContain("application/pdf");

  const bodyStyle = await page.locator("body").evaluate(element => ({
    fontFamily: getComputedStyle(element).fontFamily,
    fontSize: getComputedStyle(element).fontSize,
    fontWeight: getComputedStyle(element).fontWeight,
    lineHeight: getComputedStyle(element).lineHeight,
    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
  expect(bodyStyle.fontFamily).toContain("Inter");
  expect(bodyStyle.fontSize).toBe("14px");
  expect(bodyStyle.fontWeight).toBe("450");
  expect(bodyStyle.lineHeight).toBe("20px");
  expect(bodyStyle.horizontalOverflow).toBe(false);
  const interfaceFamilies = await page.locator("body *:not(code):not(pre)").evaluateAll(elements =>
    [...new Set(elements.map(element => getComputedStyle(element).fontFamily))],
  );
  expect(interfaceFamilies.every(fontFamily => fontFamily.includes("Inter"))).toBe(true);
  const headingMetrics = await page.locator("h1, h2, h3").evaluateAll(elements =>
    elements.map(element => ({
      tag: element.tagName.toLowerCase(),
      fontSize: getComputedStyle(element).fontSize,
      fontWeight: getComputedStyle(element).fontWeight,
      lineHeight: getComputedStyle(element).lineHeight,
    })),
  );
  expect(headingMetrics).toContainEqual({ tag: "h1", fontSize: "30px", fontWeight: "650", lineHeight: "32px" });
  expect(headingMetrics).toContainEqual({ tag: "h2", fontSize: "24px", fontWeight: "650", lineHeight: "28px" });
  expect(headingMetrics).toContainEqual({ tag: "h3", fontSize: "20px", fontWeight: "650", lineHeight: "24px" });
});

test("global Inter typography is present on the sign-in interface", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("body")).toBeVisible();
  const typography = await page.locator("body").evaluate(element => ({
    fontFamily: getComputedStyle(element).fontFamily,
    fontSize: getComputedStyle(element).fontSize,
    fontWeight: getComputedStyle(element).fontWeight,
    lineHeight: getComputedStyle(element).lineHeight,
  }));
  expect(typography.fontFamily).toContain("Inter");
  expect(typography.fontSize).toBe("14px");
  expect(typography.fontWeight).toBe("450");
  expect(typography.lineHeight).toBe("20px");
});
