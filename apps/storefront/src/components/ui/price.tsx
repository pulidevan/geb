import clsx from "clsx"
import { formatINR, percentOff } from "@/lib/format"

/** Card price: 14/700 + MRP struck 12 muted + % off 12/600 discount-text. */
export function CardPrice({ price, mrp }: { price: number; mrp: number }) {
  const off = percentOff(price, mrp)
  return (
    <p className="flex flex-wrap items-baseline gap-x-[6px]">
      <span className="text-[14px] font-bold">{formatINR(price)}</span>
      {off > 0 && (
        <>
          <s className="text-[12px] text-muted">
            <span className="sr-only">MRP </span>
            {formatINR(mrp)}
          </s>
          <span className="text-[12px] font-semibold text-discount-text">{off}% off</span>
        </>
      )}
    </p>
  )
}

/** PDP price block: price, struck MRP, % off and the tax note always shown together. */
export function PriceBlock({ price, mrp, className }: { price: number; mrp: number; className?: string }) {
  const off = percentOff(price, mrp)
  return (
    <div className={clsx("space-y-1", className)}>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-price-l">{formatINR(price)}</span>
        {off > 0 && (
          <>
            <s className="text-[15px] text-muted">MRP {formatINR(mrp)}</s>
            <span className="text-[14px] font-bold text-discount-text">{off}% off</span>
          </>
        )}
      </p>
      <p className="text-[12px] text-muted">Inclusive of all taxes</p>
    </div>
  )
}

export function Rating({ rating, count }: { rating: number; count: number }) {
  if (!rating) {
    return null
  }
  return (
    <p className="flex items-center gap-1 text-[12px] text-muted">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z" />
      </svg>
      <span>
        {rating.toFixed(1)} <span className="sr-only">out of 5 from</span>({count.toLocaleString("en-IN")})
      </span>
    </p>
  )
}
