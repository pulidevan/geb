import { tshirtPath } from "@geb/tokens"

/** Light products sit on the deeper tile so the silhouette still reads. */
const LIGHT = new Set(["#D9D1C2", "#FFFFFF", "#F4F2EE"])

/**
 * Product placeholder from the design system: a flat T-shirt silhouette in the
 * product colour on a tile background, used until real photography is added.
 */
export function TeeArt({
  hex,
  label,
  className,
  view = "front",
}: {
  hex: string
  label?: string
  className?: string
  view?: "front" | "back"
}) {
  const light = LIGHT.has(hex.toUpperCase())
  return (
    <div
      className={className}
      style={{ background: light ? "var(--color-tile-deep)" : "var(--color-tile)" }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        <g transform="translate(15 12) scale(0.7)">
          <path d={tshirtPath} fill={hex} />
          {view === "back" ? (
            <rect x="38" y="36" width="24" height="16" fill={light ? "#111111" : "#F4F2EE"} opacity="0.85" />
          ) : (
            <text
              x="50"
              y="38"
              textAnchor="middle"
              fontFamily="var(--font-display)"
              fontSize="7"
              fill={light ? "#111111" : "#F4F2EE"}
            >
              GEB
            </text>
          )}
        </g>
      </svg>
    </div>
  )
}
