import { ImageResponse } from "next/og"
import { getProduct } from "@/lib/data/catalog"

export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function OgImage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params
  const product = await getProduct(handle)
  const photo = product?.thumbnail || product?.images[0]
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#F4F2EE", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", width: 630, height: 630, background: "#E9E6DF", alignItems: "center", justifyContent: "center" }}>
          {photo ? (
            <img src={photo} width={630} height={630} style={{ objectFit: "contain" }} alt="" />
          ) : (
            <div style={{ fontSize: 180, fontWeight: 900, color: "#FF5A1F" }}>GEB</div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: 56, flex: 1 }}>
          <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: 2 }}>GEB</div>
          <div style={{ fontSize: 56, fontWeight: 900, textTransform: "uppercase", lineHeight: 1, marginTop: 24 }}>{product?.title ?? "GEB"}</div>
          {product && <div style={{ fontSize: 36, fontWeight: 700, marginTop: 28 }}>{`₹${product.price.toLocaleString("en-IN")}`}</div>}
        </div>
      </div>
    ),
    size
  )
}
