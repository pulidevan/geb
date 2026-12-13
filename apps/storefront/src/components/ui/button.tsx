import clsx from "clsx"
import Link from "next/link"
import type { ButtonHTMLAttributes, ComponentProps } from "react"

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost-dark"

const base =
  "inline-flex items-center justify-center gap-2 rounded-pill px-6 text-[15px] font-bold transition-colors duration-150 ease-geb disabled:cursor-not-allowed disabled:opacity-50 select-none"

const variants: Record<ButtonVariant, string> = {
  // Main action on light screens: Buy now, Checkout, Pay
  primary: "bg-ink text-ground hover:bg-ink-soft",
  // Main action on dark sections. Signal always carries ink text.
  accent: "bg-signal text-ink hover:brightness-95",
  // Add to cart, Load more
  secondary: "border-2 border-ink text-ink hover:bg-ink hover:text-ground",
  "ghost-dark": "border border-dark-line-strong text-dark-text hover:border-dark-text",
}

export function buttonClass(variant: ButtonVariant = "primary", className?: string, size: "md" | "lg" = "md") {
  return clsx(base, variants[variant], size === "lg" ? "h-[56px]" : "h-cta", className)
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: "md" | "lg" }

export function Button({ variant = "primary", size = "md", className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, className, size)} {...rest} />
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: ButtonVariant }

export function LinkButton({ variant = "primary", className, ...rest }: LinkButtonProps) {
  return <Link className={buttonClass(variant, className)} {...rest} />
}

/** 44px icon-only button. aria-label is required. */
export function IconButton({
  className,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { "aria-label": string }) {
  return (
    <button
      type={type}
      className={clsx(
        "relative inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-pill transition-colors duration-150 hover:bg-tile",
        className
      )}
      {...rest}
    />
  )
}
