import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { PrintInvoiceButton } from "@/components/order/print-invoice-button"
import { getGstInvoice } from "@/lib/data/hub"

export const metadata: Metadata = {
  title: "GST Tax Invoice",
  robots: { index: false },
}

export const dynamic = "force-dynamic"

function fmtInr2(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

export default async function GstInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const inv = await getGstInvoice(id)
  if (!inv) {
    notFound()
  }

  return (
    <div className="mx-auto max-w-[920px] px-4 py-8 print:max-w-none print:p-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/checkout/confirmation/${inv.order_id}`}
          className="text-[14px] font-bold underline underline-offset-4"
        >
          Back to order summary
        </Link>
        <PrintInvoiceButton />
      </div>

      <article className="rounded-lg border border-line bg-surface p-6 text-[13px] md:p-8 print:rounded-none print:border-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-5">
          <div>
            <p className="display text-[28px] leading-none">GEB</p>
            <p className="mt-1 font-bold">{inv.seller.legal_name}</p>
            <p className="text-muted">{inv.seller.address}</p>
            <p className="mt-1 font-mono text-[12px] font-bold">
              GSTIN: {inv.seller.gstin} · State: {inv.seller.state} ({inv.seller.state_code})
            </p>
          </div>
          <div className="text-left sm:text-right">
            <h1 className="display text-[20px]">TAX INVOICE</h1>
            <p className="mt-1 font-mono font-bold">{inv.invoice_number}</p>
            <p className="text-muted">Order #{inv.order_number}</p>
            <p className="text-muted">
              Date:{" "}
              {new Date(inv.invoice_date).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </p>
            <p className="text-muted">Payment: {inv.payment_method}</p>
          </div>
        </header>

        <section className="mt-5 grid gap-4 border-b border-line pb-5 sm:grid-cols-2">
          <div>
            <p className="label text-muted">Billed & Shipped To</p>
            <p className="mt-1 font-bold">{inv.buyer.name}</p>
            <p className="text-ink-soft">{inv.buyer.address}</p>
            <p className="text-ink-soft">
              {inv.buyer.city}, {inv.buyer.state} {inv.buyer.pincode}
            </p>
            <p className="text-muted">Phone: {inv.buyer.phone}</p>
            {inv.buyer.gstin && (
              <p className="mt-1 font-mono font-bold">
                Buyer GSTIN: {inv.buyer.gstin}
              </p>
            )}
          </div>
          <div>
            <p className="label text-muted">GST Supply Details</p>
            <p className="mt-1">
              Place of Supply: <strong>{inv.place_of_supply}</strong>
            </p>
            <p className="text-muted">
              Tax Regime:{" "}
              {inv.intra_state
                ? "Intra-State Supply (CGST + SGST)"
                : "Inter-State Supply (IGST)"}
            </p>
            <p className="text-muted">Reverse Charge: No</p>
          </div>
        </section>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-ink bg-table-head font-bold">
                <th className="py-2 pr-3">Description</th>
                <th className="px-2 py-2">HSN</th>
                <th className="px-2 py-2 text-right">Qty</th>
                <th className="px-2 py-2 text-right">Taxable</th>
                <th className="px-2 py-2 text-right">GST %</th>
                {inv.intra_state ? (
                  <>
                    <th className="px-2 py-2 text-right">CGST</th>
                    <th className="px-2 py-2 text-right">SGST</th>
                  </>
                ) : (
                  <th className="px-2 py-2 text-right">IGST</th>
                )}
                <th className="py-2 pl-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {inv.lines.map((line, i) => (
                <tr key={i}>
                  <td className="py-2.5 pr-3">
                    <span className="font-bold">{line.title}</span>
                    {line.variant && (
                      <span className="block text-muted">{line.variant}</span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 font-mono">{line.hsn}</td>
                  <td className="px-2 py-2.5 text-right">{line.quantity}</td>
                  <td className="px-2 py-2.5 text-right">
                    {fmtInr2(line.taxableValueInr)}
                  </td>
                  <td className="px-2 py-2.5 text-right">{line.gstRatePercent}%</td>
                  {inv.intra_state ? (
                    <>
                      <td className="px-2 py-2.5 text-right">
                        {fmtInr2(line.cgstInr)}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        {fmtInr2(line.sgstInr)}
                      </td>
                    </>
                  ) : (
                    <td className="px-2 py-2.5 text-right">
                      {fmtInr2(line.igstInr)}
                    </td>
                  )}
                  <td className="py-2.5 pl-2 text-right font-bold">
                    {fmtInr2(line.grossTotalInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end">
          <dl className="w-full max-w-[320px] space-y-1.5 text-[13px]">
            <div className="flex justify-between">
              <dt className="text-muted">Taxable Subtotal</dt>
              <dd>{fmtInr2(inv.taxable_subtotal_inr)}</dd>
            </div>
            {inv.intra_state ? (
              <>
                <div className="flex justify-between">
                  <dt className="text-muted">Total CGST</dt>
                  <dd>{fmtInr2(inv.total_cgst_inr)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Total SGST</dt>
                  <dd>{fmtInr2(inv.total_sgst_inr)}</dd>
                </div>
              </>
            ) : (
              <div className="flex justify-between">
                <dt className="text-muted">Total IGST</dt>
                <dd>{fmtInr2(inv.total_igst_inr)}</dd>
              </div>
            )}
            {inv.shipping_gross_inr > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">Freight / Shipping (incl. GST)</dt>
                <dd>{fmtInr2(inv.shipping_gross_inr)}</dd>
              </div>
            )}
            {inv.cod_fee_gross_inr > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">COD Handling (incl. GST)</dt>
                <dd>{fmtInr2(inv.cod_fee_gross_inr)}</dd>
              </div>
            )}
            {inv.discount_total_inr > 0 && (
              <div className="flex justify-between text-success-text">
                <dt>Promo Discount Applied</dt>
                <dd>-{fmtInr2(inv.discount_total_inr)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-ink pt-2 text-[16px] font-bold">
              <dt>Invoice Total</dt>
              <dd>{fmtInr2(inv.grand_total_inr)}</dd>
            </div>
          </dl>
        </div>

        <footer className="mt-8 border-t border-line pt-4 text-[11px] text-muted">
          Computer-generated GST tax invoice under Rule 46 of CGST Rules, 2017. No
          physical signature required. Subject to Bengaluru jurisdiction.
        </footer>
      </article>
    </div>
  )
}
