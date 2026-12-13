const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
})

/** ₹1,84,320 with Indian digit grouping, no decimals (design-system rule). */
export function formatINR(amount: number | null | undefined): string {
  return inr.format(Math.round(amount ?? 0))
}

export function percentOff(price: number, mrp: number): number {
  if (!mrp || mrp <= price) {
    return 0
  }
  return Math.round(((mrp - price) / mrp) * 100)
}

/** "Thu, 18 Dec" */
export function formatDeliveryDate(date: Date): string {
  return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })
}

export function addBusinessDays(from: Date, days: number): Date {
  const date = new Date(from)
  let added = 0
  while (added < days) {
    date.setDate(date.getDate() + 1)
    if (date.getDay() !== 0) {
      added += 1
    }
  }
  return date
}
