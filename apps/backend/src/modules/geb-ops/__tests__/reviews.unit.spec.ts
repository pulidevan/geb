/// <reference types="jest" />
import GebOpsModuleService from "../service"

describe("review summaries", () => {
  it("counts approved ratings and fit votes across pages independently by product", async () => {
    const listProductReviews = jest.fn()
      .mockResolvedValueOnce(Array(500).fill({ product_handle: "tee", rating: 5, fit_feedback: "true" }))
      .mockResolvedValueOnce([
        { product_handle: "tee", rating: 2, fit_feedback: "large" },
        { product_handle: "cap", rating: 3, fit_feedback: "small" },
      ])
    const service = Object.assign(Object.create(GebOpsModuleService.prototype), { listProductReviews })
    expect(await service.reviewSummaries()).toEqual({
      tee: { count: 501, stars: 2502, fits: [0, 500, 1] },
      cap: { count: 1, stars: 3, fits: [1, 0, 0] },
    })
    expect(listProductReviews).toHaveBeenNthCalledWith(2, { status: "approved" }, expect.objectContaining({ skip: 500 }))
  })
})
