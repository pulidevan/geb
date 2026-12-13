"use client"

import { useEffect, useState } from "react"
import { estimateDelivery, type DeliveryEstimate } from "@/lib/delivery"
import { formatDeliveryDate, formatINR } from "@/lib/format"
import { Icon } from "../ui/icon"

const KEY = "geb_pincode"

export function PincodeCheck({ freeShippingThreshold, codFee, price }: { freeShippingThreshold: number; codFee: number; price: number }) {
  const [pin, setPin] = useState("")
  const [result, setResult] = useState<DeliveryEstimate | null>(null)

  useEffect(() => {
    const saved = localStorage.getItem(KEY)
    if (saved) {
      setPin(saved)
      setResult(estimateDelivery(saved))
    }
  }, [])

  return (
    <div className="space-y-3">
      <label htmlFor="pincode" className="label block">
        Check delivery
      </label>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const estimate = estimateDelivery(pin)
          setResult(estimate)
          if (estimate.serviceable) {
            localStorage.setItem(KEY, pin)
          }
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Icon name="pin" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            id="pincode"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            pattern="[0-9]{6}"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="Enter PIN code"
            aria-describedby="pincode-result"
            className="h-input w-full rounded-sm border border-line bg-surface pl-9 pr-3 text-[15px] tracking-wider"
          />
        </div>
        <button type="submit" disabled={pin.length !== 6} className="h-input rounded-sm border-2 border-ink px-4 text-[14px] font-bold disabled:opacity-40">
          Check
        </button>
      </form>
      <div id="pincode-result" aria-live="polite">
        {result && !result.serviceable && <p className="text-[13px] font-semibold text-discount-text">{result.reason}</p>}
        {result && result.serviceable && (
          <ul className="space-y-2 text-[13px]">
            <li className="flex gap-2">
              <Icon name="truck" size={18} className="shrink-0" />
              <span>
                Get it by <strong>{formatDeliveryDate(new Date(result.latest))}</strong>
                {result.minDays <= 2 && <> (as early as {formatDeliveryDate(new Date(result.earliest))})</>}
              </span>
            </li>
            <li className="flex gap-2">
              <Icon name="check" size={18} className="shrink-0 text-success" />
              <span>
                {price >= freeShippingThreshold ? "Free shipping on this order" : `Free shipping on ${formatINR(freeShippingThreshold)} and above`}
              </span>
            </li>
            <li className="flex gap-2">
              <Icon name={result.cod ? "check" : "close"} size={18} className={`shrink-0 ${result.cod ? "text-success" : "text-discount-text"}`} />
              <span>{result.cod ? `Cash on delivery available (+${formatINR(codFee)})` : "Prepaid only for this PIN code"}</span>
            </li>
          </ul>
        )}
      </div>
    </div>
  )
}
