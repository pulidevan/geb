"use client"

import { useState, useTransition } from "react"
import {
  submitProductReviewAction,
  type ProductReviewView,
} from "@/lib/data/hub"
import { Button } from "../ui/button"
import { Chip, Notice } from "../ui/chip"
import { Sheet } from "../ui/sheet"

const FIT_LABELS: Record<"small" | "true" | "large", string> = {
  small: "Runs small",
  true: "True to size",
  large: "Runs large",
}

export function ProductReviewsSection({
  productHandle,
  productTitle,
  summary,
  initialReviews,
}: {
  productHandle: string
  productTitle: string
  summary: import("@/lib/data/catalog").ReviewSummary
  initialReviews: ProductReviewView[]
}) {
  const [reviews, setReviews] = useState<ProductReviewView[]>(initialReviews)
  const [open, setOpen] = useState(false)
  const [authorName, setAuthorName] = useState("")
  const [rating, setRating] = useState(5)
  const [fitFeedback, setFitFeedback] = useState<"small" | "true" | "large">("true")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [err, setErr] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const [stats, setStats] = useState(summary)
  const responses = stats.fits.reduce((sum, count) => sum + count, 0)
  const fitSplit = stats.fits.map((count) => responses ? Math.round(100 * count / responses) : 0)
  const labels = ["Runs small", "True to size", "Runs large"]

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    startTransition(async () => {
      const res = await submitProductReviewAction(productHandle, {
        authorName,
        rating,
        fitFeedback,
        title,
        body,
      })
      if (!res.ok) {
        setErr(res.error)
        return
      }
      setStats((prev) => ({
        count: prev.count + 1,
        stars: prev.stars + res.review.rating,
        fits: prev.fits.map((n, i) => n + Number(["small", "true", "large"][i] === res.review.fit_feedback)),
      }))
      setReviews((prev) => [res.review, ...prev])
      setOpen(false)
      setTitle("")
      setBody("")
    })
  }

  return (
    <section
      className="mx-auto max-w-[1280px] px-4 pt-section"
      aria-labelledby="reviews-heading"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="reviews-heading" className="display text-[24px]">
          Reviews
        </h2>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Write a review
        </Button>
      </div>

      {stats.count === 0 ? <p>No reviews yet. Share your experience.</p> : (
        <div className="grid gap-6 rounded-lg bg-surface p-5 md:grid-cols-2">
          <div>
            <p className="display text-[40px] leading-none">
              {(stats.stars / stats.count).toFixed(1)}
            </p>
            <p className="mt-1 text-[13px] text-muted">
              {stats.count} {stats.count === 1 ? "review" : "reviews"}
            </p>
          </div>
          <div className="space-y-2">
            <p className="label">How it fits</p>
            {labels.map((label, i) => (
              <div
                key={label}
                className="grid grid-cols-[100px_1fr_40px] items-center gap-2 text-[13px]"
              >
                <span>{label}</span>
                <span className="h-[6px] overflow-hidden rounded-[3px] bg-tile">
                  <span
                    className="block h-full bg-ink"
                    style={{ width: `${fitSplit[i]}%` }}
                  />
                </span>
                <span className="text-right tabular-nums text-muted">
                  {fitSplit[i]}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {reviews.length > 0 && (
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {reviews.map((rev) => (
            <li
              key={rev.id}
              className="rounded-lg border border-line bg-surface p-4 text-[13px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold">{rev.author_name}</span>
                  {rev.verified_buyer && (
                    <Chip variant="success">Verified Buyer</Chip>
                  )}
                </div>
                <Chip>{FIT_LABELS[rev.fit_feedback] ?? "True to size"}</Chip>
              </div>
              <p className="mt-2 font-bold">
                {"★".repeat(rev.rating)}
                {"☆".repeat(Math.max(0, 5 - rev.rating))} · {rev.title}
              </p>
              <p className="mt-1 text-ink-soft">{rev.body}</p>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`Review ${productTitle}`}
        side="bottom"
      >
        <form
          onSubmit={handleSubmit}
          className="mx-auto max-w-[460px] space-y-4"
        >
          {err && <Notice variant="warning">{err}</Notice>}
          <div>
            <label htmlFor="rev-name" className="mb-1 block text-[12px] font-bold text-muted">
              Your name *
            </label>
            <input
              id="rev-name"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Kabir M."
              className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rev-rating" className="mb-1 block text-[12px] font-bold text-muted">
                Rating
              </label>
              <select
                id="rev-rating"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} / 5 stars
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rev-fit" className="mb-1 block text-[12px] font-bold text-muted">
                How did it fit?
              </label>
              <select
                id="rev-fit"
                value={fitFeedback}
                onChange={(e) =>
                  setFitFeedback(e.target.value as "small" | "true" | "large")
                }
                className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
              >
                <option value="true">True to size</option>
                <option value="small">Runs small</option>
                <option value="large">Runs large</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="rev-title" className="mb-1 block text-[12px] font-bold text-muted">
              Headline *
            </label>
            <input
              id="rev-title"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Heavy cotton, zero shrinkage"
              className="h-input w-full rounded-sm border border-line bg-surface px-3 text-[14px]"
            />
          </div>

          <div>
            <label htmlFor="rev-body" className="mb-1 block text-[12px] font-bold text-muted">
              Review *
            </label>
            <textarea
              id="rev-body"
              required
              minLength={4}
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share fabric feel, sizing, and how it holds up after a wash."
              className="w-full rounded-sm border border-line bg-surface p-3 text-[14px]"
            />
          </div>

          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Posting…" : "Post review"}
          </Button>
        </form>
      </Sheet>
    </section>
  )
}
