import clsx from "clsx"
import type { ReactNode } from "react"

type ChipVariant = "neutral" | "success" | "warning" | "info" | "solid"

const chipVariants: Record<ChipVariant, string> = {
  neutral: "bg-tile text-ink",
  success: "bg-success-bg text-success-text",
  warning: "bg-warning-bg text-warning-text",
  info: "bg-info-bg text-info-text",
  solid: "bg-ink text-ground",
}

export function Chip({ variant = "neutral", children, className }: { variant?: ChipVariant; children: ReactNode; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center whitespace-nowrap rounded-pill px-2 py-[3px] text-[12px] font-bold",
        chipVariants[variant],
        className
      )}
    >
      {children}
    </span>
  )
}

/** Badges on product tiles: fit (ground) or promo (signal, uppercase). */
export function TileBadge({ variant, children }: { variant: "fit" | "promo"; children: ReactNode }) {
  return (
    <span
      className={clsx(
        "inline-flex rounded-xs px-[7px] py-[3px] text-[11px] font-bold leading-[1.2]",
        variant === "fit" ? "bg-ground text-ink" : "bg-signal uppercase text-ink"
      )}
    >
      {children}
    </span>
  )
}

type NoticeVariant = "success" | "warning" | "offer"

export function Notice({ variant, children, className }: { variant: NoticeVariant; children: ReactNode; className?: string }) {
  return (
    <div
      className={clsx(
        "rounded-sm px-3 py-[10px] text-[13px]",
        variant === "success" && "bg-success-bg text-success-text",
        variant === "warning" && "bg-warning-bg text-warning-text",
        variant === "offer" && "border border-dashed border-ink bg-surface text-ink",
        className
      )}
    >
      {children}
    </div>
  )
}
