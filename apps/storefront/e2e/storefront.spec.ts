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

function randomIndianMobile(): string {
  const nineDigits = String(Math.floor(100_000_000 + Math.random() * 899_999_999))
  return `9${nineDigits}`
}

test.describe("phase 2: phone OTP auth, checkout, payments & tracking", () => {
  test("signs up / signs in with phone OTP and signs out", async ({ page }) => {
    const mobile = randomIndianMobile()
    await page.goto("/account")
    await page.getByLabel("Indian mobile number").fill(mobile)
    await page.getByTestId("send-otp-btn").click()

    const otp = (await page.getByTestId("account-dev-otp").textContent())?.trim() ?? ""
    expect(otp).toMatch(/^[0-9]{6}$/)

    await page.getByLabel("6-digit OTP").fill(otp)
    await page.getByTestId("verify-otp-btn").click()

    await expect(page.getByText("My GEB Account")).toBeVisible()
    await expect(page.getByText(`+91${mobile}`).first()).toBeVisible()

    await page.getByTestId("sign-out-btn").click()
    await expect(page.getByRole("heading", { name: /sign in with your phone/i })).toBeVisible()
  })

  test("prepaid Razorpay checkout, confirmation and guest order tracking", async ({ page }) => {
    const mobile = randomIndianMobile()
    await page.goto("/products/heavy-loopback-hoodie")
    await page.getByRole("radio", { name: /^XL$/ }).click()
    await page.getByRole("button", { name: "Buy now" }).first().click()

    await expect(page).toHaveURL(/\/checkout$/)
    await page.getByLabel(/mobile number/i).fill(mobile)
    await page.getByLabel(/full name/i).fill("Aarav Sharma")
    await page.getByLabel(/pin code/i).fill("560038")
    await expect(page.getByLabel(/city \/ town/i)).toHaveValue("Bengaluru")
    await page.getByLabel(/flat, house no/i).fill("42, 12th Main, Indiranagar")

    await page.getByTestId("place-order-btn").click()
    const gatewayDialog = page.getByRole("dialog", { name: /razorpay test checkout/i })
    await expect(gatewayDialog).toBeVisible()
    await gatewayDialog.getByTestId("approve-test-payment").click()

    await expect(page).toHaveURL(/\/checkout\/confirmation\/order_/)
    await expect(page.getByText("Order locked in")).toBeVisible()
    await expect(page.getByText("Paid · Razorpay")).toBeVisible()

    // Verify GST Tax Invoice page renders GSTIN, HSN and tax split
    await page.getByRole("link", { name: /download gst tax invoice/i }).click()
    await expect(page).toHaveURL(/\/orders\/order_.*\/invoice$/)
    await expect(page.getByRole("heading", { name: "TAX INVOICE" })).toBeVisible()
    await expect(page.getByText(/29AABCG2026K1Z5/)).toBeVisible()
    await page.getByRole("link", { name: /back to order summary/i }).click()
    await expect(page).toHaveURL(/\/checkout\/confirmation\/order_/)

    await page.getByRole("link", { name: /track order/i }).first().click()
    await expect(page).toHaveURL(/\/track\?order=GEB-/)
    await expect(page.getByText("Order placed")).toBeVisible()
    await expect(page.getByText("Packing at Bengaluru warehouse")).toBeVisible()
  })

  test("COD checkout with OTP confirmation and silent account creation", async ({ page }) => {
    const mobile = randomIndianMobile()
    await page.goto("/products/chai-break-oversized-tee")
    await page.getByRole("radio", { name: /^M$/ }).click()
    await page.getByRole("button", { name: "Buy now" }).first().click()

    await expect(page).toHaveURL(/\/checkout$/)
    await page.getByLabel(/mobile number/i).fill(mobile)
    await page.getByLabel(/full name/i).fill("Riya Nair")
    await page.getByLabel(/pin code/i).fill("400001")
    await expect(page.getByLabel(/city \/ town/i)).toHaveValue("Mumbai")
    await page.getByLabel(/flat, house no/i).fill("18 Marine Drive")

    await page.getByRole("radio", { name: /cash on delivery/i }).click()
    await page.getByTestId("place-order-btn").click()

    const codDialog = page.getByRole("dialog", { name: /confirm cash on delivery/i })
    await expect(codDialog).toBeVisible()
    const codOtp = (await codDialog.getByTestId("cod-dev-otp").textContent())?.trim() ?? ""
    expect(codOtp).toMatch(/^[0-9]{6}$/)

    await codDialog.getByPlaceholder("000000").fill(codOtp)
    await codDialog.getByTestId("confirm-cod-otp-btn").click()

    await expect(page).toHaveURL(/\/checkout\/confirmation\/order_/)
    await expect(page.getByText("Cash on Delivery · OTP Verified")).toBeVisible()

    await page.goto("/account")
    await expect(page.getByText("My GEB Account")).toBeVisible()
    await expect(page.getByRole("tab", { name: /orders \(1\)/i })).toBeVisible()

    // Book a self-serve size exchange with automatic reverse pickup AWB
    await page.getByTestId("start-return-btn").first().click()
    const retDialog = page.getByRole("dialog", { name: /return or exchange/i })
    await expect(retDialog).toBeVisible()
    await retDialog.getByTestId("submit-return-btn").click()
    await expect(page.getByText(/Reverse pickup AWB: REV/i)).toBeVisible()
  })
})

test.describe("ai stylist concierge", () => {
  test("opens on PDP with active garment context and returns sizing advice + recommendations", async ({
    page,
  }) => {
    await page.goto("/products/signal-boxy-oversized-tee")
    await page.getByTestId("pdp-ask-stylist").click()

    const dialog = page.getByRole("dialog", { name: "GEB AI Stylist" })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(/Signal Boxy Oversized Tee · Oversized · 240 GSM/i)).toBeVisible()

    await dialog.getByTestId("concierge-input").fill("I am 5'10\" and 74kg, what size should I buy and what cargos pair with this?")
    await dialog.getByTestId("concierge-send").click()

    await expect(dialog.getByTestId("concierge-msg-assistant").first()).toBeVisible({
      timeout: 25_000,
    })
    const replyText = (await dialog.getByTestId("concierge-msg-assistant").first().textContent()) ?? ""
    expect(replyText.length).toBeGreaterThan(25)
  })
})
