import type { Metadata } from "next"
import { AccountClient } from "@/components/account/account-client"
import { getCurrentCustomer } from "@/lib/data/auth"
import { listProducts } from "@/lib/data/catalog"
import { getMyOrders } from "@/lib/data/orders"

export const metadata: Metadata = {
  title: "Account",
  robots: { index: false },
}

export const dynamic = "force-dynamic"

export default async function AccountPage() {
  const [customer, catalog] = await Promise.all([
    getCurrentCustomer(),
    listProducts(),
  ])
  const orders = customer ? await getMyOrders() : []

  return (
    <AccountClient
      initialCustomer={customer}
      initialOrders={orders}
      catalog={catalog}
    />
  )
}
