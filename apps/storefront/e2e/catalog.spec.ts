import { expect, test } from "@playwright/test"

test("campaign and catalog images load without horizontal overflow", async ({ page }) => {
  await page.goto("/")
  await expect(page.locator('img[src="/monsoon.jpg"]')).toHaveJSProperty("complete", true)
  await expect(page.locator('a[href="/journal"], a[href="/stores"]')).toHaveCount(0)
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await page.getByRole("button", { name: "Open menu" }).click()
    await page.getByRole("button", { name: "AI Stylist", exact: true }).click()
    await expect(page.getByRole("dialog", { name: "GEB AI Stylist" })).toBeVisible()
  }
  await page.goto("/shop")
  const images = page.getByTestId("product-card").locator("img")
  expect(await images.count()).toBeGreaterThan(0)
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded()
    await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
  }
  expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true)
})

test("product gallery switches between all supplied views", async ({ page }) => {
  await page.goto("/products/heavy-loopback-hoodie")
  const gallery = page.getByRole("region", { name: "Product images" })
  const buttons = gallery.getByRole("button")
  expect(await buttons.count()).toBeGreaterThan(1)
  for (const button of await buttons.all()) {
    await button.click()
    await expect(button).toHaveAttribute("aria-pressed", "true")
    await expect(gallery.locator("img").first()).toHaveAttribute("src", (await button.locator("img").getAttribute("src"))!)
  }
})

test("monsoon acid wash tee renders AI Brown variant lookbook and switches colourway images", async ({ page }) => {
  await page.goto("/products/monsoon-acid-wash-tee")
  const gallery = page.getByRole("region", { name: "Product images" })
  const heroImg = gallery.locator("img").first()

  await expect(page.getByRole("radio", { name: "Brown" })).toHaveAttribute("aria-checked", "true")
  await expect(heroImg).toHaveAttribute("src", "/looks/monsoon-acid-wash-tee-brown-0.webp")
  await expect.poll(() => heroImg.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)

  await page.getByRole("radio", { name: "Ash" }).click()
  await expect(heroImg).toHaveAttribute("src", "/looks/monsoon-acid-wash-tee-ash-0.webp")
  await expect.poll(() => heroImg.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
})
