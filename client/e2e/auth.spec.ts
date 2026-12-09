import { expect, test, type Page } from "@playwright/test";

async function capture(page: Page, path: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const visibleImages = [...document.images].filter((image) => image.getClientRects().length > 0);
    await Promise.all(visibleImages.map((image) => image.decode()));
  });
  await page.screenshot({ path });
}

test("signup verifies email, confirms password, and offers the welcome handoff", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 903 });
  const requests: string[] = [];
  await page.route("**/api/auth/*", async (route) => {
    const action = new URL(route.request().url()).pathname.split("/").at(-1) ?? "";
    requests.push(action);
    await route.fulfill({ json: action === "setup" ? { firstName: "Ada" } : { ok: true } });
  });

  await page.goto("/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await capture(page, testInfo.outputPath("landing-desktop.png"));
  await page.getByRole("button", { name: "Get Started" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await capture(page, testInfo.outputPath("signup-desktop.png"));
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Get Started" })).toBeFocused();
  await page.getByRole("button", { name: "Get Started" }).click();
  await page.getByLabel("First Name").fill("Ada");
  await page.getByLabel("Last Name").fill("Example");
  await page.getByLabel("Email", { exact: true }).fill("ada@example.com");
  await page.getByRole("button", { name: "Confirm" }).click();
  const codeInput = page.getByLabel("Verification code");
  const codeSlots = page.locator(".code-boxes span");
  await expect(codeInput).toBeFocused();
  await expect(codeSlots.nth(0)).toHaveCSS("outline-style", "solid");
  await codeInput.press("0");
  await expect(codeSlots.nth(0)).toHaveCSS("outline-style", "none");
  await expect(codeSlots.nth(1)).toHaveCSS("outline-style", "solid");
  await codeInput.press("Tab");
  await expect(codeSlots.nth(1)).toHaveCSS("outline-style", "none");
  await codeInput.focus();
  await codeInput.evaluate((input) => {
    const data = new DataTransfer();
    data.setData("text/plain", "012 345");
    input.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
  });
  await expect(codeInput).toHaveValue("012345");
  await page.getByRole("button", { name: "Verify email" }).click();
  await page.getByLabel("Password", { exact: true }).fill("Strong1!");
  await page.getByLabel("Confirm password", { exact: true }).fill("Different1!");
  await page.getByRole("button", { name: "Create password" }).click();
  await expect(page.getByText("Passwords must match.")).toBeVisible();
  await page.getByLabel("Confirm password", { exact: true }).fill("Strong1!");
  await page.getByRole("button", { name: "Create password" }).click();
  await expect(page.getByRole("heading", { name: "Welcome to PaySplit, Ada" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue to KYC" })).toHaveAttribute("href", "/onboarding/kyc");
  await expect(page.getByRole("link", { name: "Go to Dashboard" })).toHaveAttribute("href", "/dashboard");
  await capture(page, testInfo.outputPath("welcome-desktop.png"));
  expect(requests).toEqual(["signup", "verify", "setup"]);
});

test("mobile recovery keeps the dialog usable after a verification error", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/auth/forgot", (route) => route.fulfill({ json: { ok: true } }));
  await page.route("**/api/auth/verifyReset", (route) => route.fulfill({
    status: 401, json: { message: "That code is invalid or expired." },
  }));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Get Started" })).toBeVisible();
  await capture(page, testInfo.outputPath("landing-mobile.png"));
  await page.getByRole("button", { name: "Login" }).click();
  await page.getByRole("button", { name: "Forgot password" }).click();
  await page.getByLabel("Email", { exact: true }).fill("ada@example.com");
  await page.getByRole("button", { name: "Send reset code" }).click();
  await expect(page.getByRole("status")).toContainText("If an account exists");
  await page.getByLabel("Verification code").fill("012345");
  await page.getByRole("button", { name: "Verify reset code" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toHaveText("That code is invalid or expired.");
  expect((await dialog.boundingBox())?.width).toBeLessThan(390);
  await capture(page, testInfo.outputPath("recovery-mobile.png"));
});
