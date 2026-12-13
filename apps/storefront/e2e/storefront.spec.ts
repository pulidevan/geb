import { expect, test } from "@playwright/test"

test.describe("home", () => {
  test("renders hero, rails and structured data", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/loud clothes/i)
    await expect(page.getByRole("link", { name: /shop the drop/i }).first()).toBeVisible()
    await expect(page.getByTestId("product-card").first()).toBeVisible()
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent()
    expect(JSON.parse(ld ?? "{}")["@type"]).toBe("Organization")
  })
})

test.describe("product page", () => {
  test("shows price block with MRP, % off and tax note", async ({ page }) => {
    await page.goto("/products/signal-boxy-oversized-tee")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/signal boxy oversized tee/i)
    await expect(page.getByText("₹899").first()).toBeVisible()
    await expect(page.getByText("MRP ₹1,499")).toBeVisible()
    await expect(page.getByText("40% off").first()).toBeVisible()
    await expect(page.getByText("Inclusive of all taxes")).toBeVisible()
  })

  test("sold-out size offers Notify me instead of add to bag", async ({ page }) => {
    await page.goto("/products/signal-boxy-oversized-tee")
    await page.getByRole("radio", { name: "XS, sold out" }).click()
    await expect(page.getByRole("button", { name: "Notify me" })).toBeVisible()
    await expect(page.getByTestId("add-to-cart")).toBeDisabled()
  })

  test("pincode check shows delivery date and COD", async ({ page }) => {
    await page.goto("/products/night-shift-cuban-shirt")
    await page.getByPlaceholder("Enter PIN code").fill("560038")
    await page.getByRole("button", { name: "Check", exact: true }).click()
    await expect(page.getByText(/get it by/i)).toBeVisible()
    await expect(page.getByText(/cash on delivery available/i)).toBeVisible()
  })

  test("size chart opens with cm/in toggle", async ({ page }) => {
    await page.goto("/products/heavy-loopback-hoodie")
    await page.getByRole("button", { name: /size chart/i }).click()
    const dialog = page.getByRole("dialog", { name: "Size chart" })
    await expect(dialog.getByRole("cell").first()).toBeVisible()
    await dialog.getByRole("radio", { name: "cm" }).click()
    await expect(dialog.getByRole("radio", { name: "cm" })).toHaveAttribute("aria-checked", "true")
  })
})

test.describe("cart", () => {
  test("add to bag, change quantity, apply FIRST10, remove", async ({ page }) => {
    await page.goto("/products/chai-break-oversized-tee")
    await page.getByTestId("add-to-cart").click()
    await expect(page.getByText(/pick a size first/i)).toBeVisible()

    await page.getByRole("radio", { name: /^L$/ }).click()
    await page.getByTestId("add-to-cart").click()

    const drawer = page.getByRole("dialog", { name: /your bag/i })
    await expect(drawer).toBeVisible()
    await expect(drawer.getByText("Chai Break Oversized Tee")).toBeVisible()
    await expect(drawer.getByText("Bone · Size L")).toBeVisible()
    await expect(drawer.getByText(/away from free shipping/i)).toBeVisible()

    await drawer.getByRole("button", { name: /increase quantity/i }).click()
    await expect(drawer.getByText(/free shipping unlocked/i)).toBeVisible()

    await drawer.getByLabel("Coupon code").fill("first10")
    await drawer.getByRole("button", { name: "Apply" }).click()
    await expect(drawer.getByText("FIRST10 applied.")).toBeVisible()

    await drawer.getByRole("button", { name: "Remove" }).click()
    await expect(drawer.getByText(/your bag is feeling light/i)).toBeVisible()
  })
})

test.describe("collection page", () => {
  test("filters by fit and clears", async ({ page }) => {
    await page.goto("/shop?fit=Oversized")
    await expect(page.getByText("Oversized", { exact: true }).first()).toBeVisible()
    const cards = page.getByTestId("product-card")
    await expect(cards.first()).toBeVisible()
    for (const badge of await cards.locator("span", { hasText: /^(Regular|Relaxed)$/ }).all()) {
      await expect(badge).toHaveCount(0)
    }
    await page.getByRole("button", { name: "Clear all" }).click()
    await expect(page).toHaveURL(/\/shop$/)
  })

  test("unknown collection is a 404", async ({ page }) => {
    const res = await page.goto("/collections/does-not-exist")
    expect(res?.status()).toBe(404)
    await expect(page.getByText(/this page left the chat/i)).toBeVisible()
  })
})
