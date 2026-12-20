import { CATALOG, skuCode, skuFor } from "../geb-catalog"

describe("skuCode", () => {
  it("builds GEB-<style>-<colour>-<size>", () => {
    expect(skuCode("night-shift-cuban-shirt", "Black", "M")).toBe("GEB-NSCS-BLA-M")
    expect(skuCode("geb-dad-cap", "Bone", "One Size")).toBe("GEB-GDC-BON-ONESIZE")
    expect(skuCode("smoke-tee", "Dark Grey", "3XL")).toBe("GEB-ST-DAR-3XL")
  })

  it("matches the codes already seeded for the launch catalog", () => {
    const product = CATALOG.find((p) => p.handle === "night-shift-cuban-shirt")!
    expect(skuFor(product, "Navy", "XL")).toBe("GEB-NSCS-NAV-XL")
  })

  it("gives every launch SKU a unique code", () => {
    const codes = CATALOG.flatMap((p) =>
      p.colours.flatMap((c) =>
        (p.oneSize ? ["One Size"] : ["XS", "S", "M", "L", "XL", "XXL", "3XL"]).map((s) => skuFor(p, c, s))
      )
    )
    expect(new Set(codes).size).toBe(codes.length)
  })
})
