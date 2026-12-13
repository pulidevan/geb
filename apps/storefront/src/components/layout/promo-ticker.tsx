const MESSAGES = [
  "Drop 12 is live",
  "Free shipping on ₹999+",
  "Use FIRST10 for 10% off your first order",
  "7-day easy exchanges",
  "COD available across India",
]

/** Admin-editable in Phase 4 (start/end dates); static for now. */
export function PromoTicker() {
  const items = [...MESSAGES, ...MESSAGES]
  return (
    <div className="overflow-hidden bg-ink text-ground" role="region" aria-label="Offers">
      <p className="sr-only">{MESSAGES.join(". ")}</p>
      <div className="flex w-max animate-ticker py-[9px]" aria-hidden="true">
        {items.map((msg, i) => (
          <span key={i} className="flex items-center whitespace-nowrap px-4 text-[12px] font-semibold uppercase tracking-[0.04em]">
            {msg}
            <span className="ml-8 inline-block h-1 w-1 bg-signal" />
          </span>
        ))}
      </div>
    </div>
  )
}
