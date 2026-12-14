"use client"

import Link from "next/link"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  askConciergeAction,
  type ConciergeRecommendedProduct,
} from "@/lib/data/concierge"
import { formatINR } from "@/lib/format"
import { Icon } from "../ui/icon"
import { Sheet } from "../ui/sheet"
import { TeeArt } from "../ui/tee-art"

export type ConciergeProductContext = {
  productHandle: string
  productTitle: string
  fit: string
  gsm: number | null
  selectedColour?: string | null
  selectedSize?: string | null
}

type UiMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  recommendedProducts?: ConciergeRecommendedProduct[]
  model?: string
  mode?: "live" | "fallback"
}

type ConciergeContextValue = {
  open: boolean
  setOpen: (open: boolean) => void
  productContext: ConciergeProductContext | null
  setProductContext: (ctx: ConciergeProductContext | null) => void
  openStylist: (opts?: {
    context?: ConciergeProductContext | null
    initialPrompt?: string
  }) => void
}

const ConciergeContext = createContext<ConciergeContextValue | null>(null)

const SESSION_KEY = "geb_ai_concierge_v1"

const DEFAULT_STARTERS = [
  "What size fits 5'10\" 74kg?",
  "Build an outfit under ₹2,500",
  "How do COD & 7-day exchanges work?",
  "Track or exchange an order",
]

export function useAiConcierge() {
  const ctx = useContext(ConciergeContext)
  if (!ctx) {
    throw new Error("useAiConcierge must be used inside AiConciergeProvider")
  }
  return ctx
}

export function AiConciergeProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [productContext, setProductContext] =
    useState<ConciergeProductContext | null>(null)
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null)

  const openStylist = useCallback(
    (opts?: {
      context?: ConciergeProductContext | null
      initialPrompt?: string
    }) => {
      if (opts?.context !== undefined) {
        setProductContext(opts.context)
      }
      if (opts?.initialPrompt) {
        setQueuedPrompt(opts.initialPrompt)
      }
      setOpen(true)
    },
    []
  )

  return (
    <ConciergeContext.Provider
      value={{
        open,
        setOpen,
        productContext,
        setProductContext,
        openStylist,
      }}
    >
      {children}
      <AiStylistDrawer
        queuedPrompt={queuedPrompt}
        onConsumePrompt={() => setQueuedPrompt(null)}
      />
    </ConciergeContext.Provider>
  )
}

function AiStylistDrawer({
  queuedPrompt,
  onConsumePrompt,
}: {
  queuedPrompt: string | null
  onConsumePrompt: () => void
}) {
  const { open, setOpen, productContext } = useAiConcierge()
  const [messages, setMessages] = useState<UiMessage[]>([])
  const [followUps, setFollowUps] = useState<string[]>(DEFAULT_STARTERS)
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [activeModel, setActiveModel] = useState<string>("Claude · OpenRouter")
  const scrollEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as {
          messages?: UiMessage[]
          followUps?: string[]
          activeModel?: string
        }
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          setMessages(parsed.messages)
        }
        if (Array.isArray(parsed.followUps) && parsed.followUps.length > 0) {
          setFollowUps(parsed.followUps)
        }
        if (parsed.activeModel) {
          setActiveModel(parsed.activeModel)
        }
      }
    } catch {
      /* ignore sessionStorage read issues */
    }
  }, [])

  useEffect(() => {
    try {
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ messages, followUps, activeModel })
      )
    } catch {
      /* ignore sessionStorage write issues */
    }
  }, [messages, followUps, activeModel])

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages, busy, open])

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const text = rawText.trim()
      if (!text || busy) {
        return
      }
      const userTurn: UiMessage = {
        id: `u_${Date.now()}`,
        role: "user",
        content: text,
      }
      const nextMessages = [...messages, userTurn]
      setMessages(nextMessages)
      setDraft("")
      setBusy(true)

      const response = await askConciergeAction({
        messages: nextMessages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        productHandle: productContext?.productHandle ?? null,
        selectedColour: productContext?.selectedColour ?? null,
        selectedSize: productContext?.selectedSize ?? null,
      })

      const label =
        response.mode === "live"
          ? response.model.replace(/^anthropic\//, "")
          : "GEB Concierge"
      setActiveModel(label)

      const assistantTurn: UiMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content: response.reply,
        recommendedProducts: response.recommendedProducts,
        model: response.model,
        mode: response.mode,
      }
      setMessages((prev) => [...prev, assistantTurn])
      if (response.followUps.length > 0) {
        setFollowUps(response.followUps)
      }
      setBusy(false)
    },
    [busy, messages, productContext]
  )

  useEffect(() => {
    if (open && queuedPrompt && !busy) {
      onConsumePrompt()
      void sendPrompt(queuedPrompt)
    }
  }, [open, queuedPrompt, busy, onConsumePrompt, sendPrompt])

  const contextStarters = productContext
    ? [
        `What size in ${productContext.productTitle} fits 5'10" 74kg?`,
        `What pairs best with ${productContext.productTitle}?`,
        productContext.gsm
          ? `How heavy does ${productContext.gsm} GSM feel?`
          : `How do I care for ${productContext.productTitle}?`,
      ]
    : DEFAULT_STARTERS

  const activeChips = messages.length === 0 ? contextStarters : followUps

  function resetChat() {
    setMessages([])
    setFollowUps(DEFAULT_STARTERS)
    try {
      sessionStorage.removeItem(SESSION_KEY)
    } catch {
      /* ignore */
    }
  }

  return (
    <Sheet
      open={open}
      onClose={() => setOpen(false)}
      title="GEB AI Stylist"
      side="right"
      footer={
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void sendPrompt(draft)
          }}
          className="space-y-2"
        >
          <div className="flex gap-2">
            <label htmlFor="concierge-input" className="sr-only">
              Ask GEB AI Stylist
            </label>
            <input
              id="concierge-input"
              data-testid="concierge-input"
              data-autofocus
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={busy}
              placeholder="Ask size, fit, outfits, COD or exchanges…"
              className="h-input min-w-0 flex-1 rounded-sm border border-line bg-surface px-3 text-[14px]"
            />
            <button
              type="submit"
              data-testid="concierge-send"
              disabled={busy || !draft.trim()}
              className="h-input rounded-pill bg-ink px-4 text-[13px] font-bold text-ground disabled:opacity-45"
            >
              {busy ? "…" : "Ask"}
            </button>
          </div>
        </form>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-sm border border-line-panel bg-surface px-3 py-2 text-[12px]">
          <span
            data-testid="concierge-model-badge"
            className="inline-flex items-center gap-1.5 font-semibold text-ink"
          >
            <span className="inline-block h-2 w-2 rounded-pill bg-signal" />
            Powered by {activeModel}
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={resetChat}
              className="font-semibold text-muted underline underline-offset-2 hover:text-ink"
            >
              Clear
            </button>
          )}
        </div>

        {productContext && (
          <div className="rounded-sm border border-line bg-tile px-3 py-2 text-[12px]">
            <p className="eyebrow text-muted">Currently viewing</p>
            <p className="mt-0.5 font-semibold">
              {productContext.productTitle} · {productContext.fit}
              {productContext.gsm ? ` · ${productContext.gsm} GSM` : ""}
              {productContext.selectedColour
                ? ` · ${productContext.selectedColour}`
                : ""}
              {productContext.selectedSize
                ? ` (${productContext.selectedSize})`
                : ""}
            </p>
          </div>
        )}

        {messages.length === 0 && (
          <div className="rounded-md border border-line-panel bg-surface p-4">
            <p className="display text-[17px] leading-snug">
              Sizing, outfits, or order help — straight answers.
            </p>
            <p className="mt-1.5 text-[13px] text-ink-soft">
              Drop your height and weight for exact chest-fit sizing across our
              240–420 GSM cuts, build a head-to-toe fit under budget, or ask
              about COD, GST invoices, and 7-day exchanges.
            </p>
          </div>
        )}

        <div className="space-y-4" aria-live="polite">
          {messages.map((msg) => (
            <div
              key={msg.id}
              data-testid={`concierge-msg-${msg.role}`}
              className={
                msg.role === "user" ? "flex justify-end" : "space-y-2.5"
              }
            >
              <div
                className={
                  msg.role === "user"
                    ? "max-w-[85%] rounded-md bg-ink px-3.5 py-2.5 text-[14px] text-ground"
                    : "rounded-md border border-line-panel bg-surface px-3.5 py-3 text-[14px] leading-relaxed whitespace-pre-line"
                }
              >
                {msg.content}
              </div>

              {msg.recommendedProducts && msg.recommendedProducts.length > 0 && (
                <div className="space-y-2">
                  <p className="eyebrow text-muted">Stylist picks</p>
                  {msg.recommendedProducts.map((item) => (
                    <Link
                      key={item.handle}
                      href={`/products/${item.handle}`}
                      data-testid="concierge-product-card"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-sm border border-line-panel bg-surface p-2.5 transition-colors hover:border-ink"
                    >
                      <div className="h-14 w-12 shrink-0 overflow-hidden rounded-xs border border-line-soft">
                        <TeeArt
                          hex={item.swatchHex}
                          view="front"
                          label={item.title}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold">
                          {item.title}
                        </p>
                        <p className="text-[12px] text-muted">
                          {item.fit} · {item.gsm} GSM · {item.colour}
                        </p>
                        <p className="mt-0.5 text-[13px] font-bold">
                          {formatINR(item.price)}{" "}
                          <span className="text-[11px] font-normal text-muted line-through">
                            {formatINR(item.mrp)}
                          </span>
                        </p>
                      </div>
                      <Icon name="arrow-right" size={16} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}

          {busy && (
            <div
              data-testid="concierge-thinking"
              className="rounded-md border border-line-panel bg-surface px-3.5 py-3 text-[13px] font-semibold text-muted"
            >
              Claude is checking the rack…
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {!busy && activeChips.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className="eyebrow text-muted">
              {messages.length === 0 ? "Try asking" : "Quick follow-ups"}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {activeChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  data-testid="concierge-prompt-chip"
                  onClick={() => void sendPrompt(chip)}
                  className="rounded-pill border border-line bg-surface px-3 py-1.5 text-left text-[12px] font-semibold transition-colors hover:border-ink hover:bg-tile"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}
