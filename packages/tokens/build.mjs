// Compiles geb.tokens.json into src/theme.css (Tailwind v4 @theme) and src/index.ts.
// geb.tokens.json is the source of truth: edit it, then run `pnpm --filter @geb/tokens build`.
import { readFileSync, writeFileSync } from "node:fs"

const t = JSON.parse(readFileSync(new URL("./geb.tokens.json", import.meta.url), "utf8"))
const v = (node) => node.$value

const lines = []
const add = (name, value) => lines.push(`  --${name}: ${value};`)

// Colours: flatten every group into --color-<name>. Base and neutral names are unique; others are prefixed.
for (const [name, node] of Object.entries(t.color.base)) add(`color-${name}`, v(node))
for (const [name, node] of Object.entries(t.color.neutral)) add(`color-${name}`, v(node))
for (const [name, node] of Object.entries(t.color.dark)) add(`color-dark-${name}`, v(node))
for (const [name, node] of Object.entries(t.color.accent)) add(`color-${name}`, v(node))
for (const [name, node] of Object.entries(t.color.feedback)) add(`color-${name}`, v(node))
for (const [name, node] of Object.entries(t.color["product-swatch"])) add(`color-swatch-${name}`, v(node))

add("font-display", `"Archivo Black", var(--font-archivo), sans-serif`)
add("font-body", `var(--font-inter), Inter, sans-serif`)
add("font-sans", `var(--font-inter), Inter, sans-serif`)
add("font-mono", v(t.font.family.mono))

for (const [name, node] of Object.entries(t.radius)) add(`radius-${name}`, v(node))
add("shadow-fab", v(t.shadow.fab))
add("ease-geb", `cubic-bezier(${v(t.motion.easing).join(", ")})`)
add("duration-fast", v(t.motion["duration-fast"]))
add("duration-base", v(t.motion["duration-base"]))

// Typography scale -> text-<name> utilities with paired line-height / tracking / weight.
for (const [name, node] of Object.entries(t.typography)) {
  const s = node.$value
  add(`text-${name}`, s.fontSize)
  if (s.lineHeight !== undefined) add(`text-${name}--line-height`, String(s.lineHeight))
  if (s.letterSpacing) add(`text-${name}--letter-spacing`, s.letterSpacing)
  if (s.fontWeight) add(`text-${name}--font-weight`, String(s.fontWeight))
}

const css = `/* Generated from geb.tokens.json by build.mjs. Do not edit by hand. */
@theme {
${lines.join("\n")}
}
`
writeFileSync(new URL("./src/theme.css", import.meta.url), css)

const ts = `// Generated from geb.tokens.json by build.mjs. Do not edit by hand.
import tokens from "../geb.tokens.json" with { type: "json" }

export const swatches = ${JSON.stringify(Object.fromEntries(Object.entries(t.color["product-swatch"]).map(([k, n]) => [k, v(n)])), null, 2)} as const
export type SwatchName = keyof typeof swatches
export const tshirtPath = ${JSON.stringify(t.illustration["tshirt-path"])}
export default tokens
`
writeFileSync(new URL("./src/index.ts", import.meta.url), ts)
console.log(`theme.css: ${lines.length} variables`)
