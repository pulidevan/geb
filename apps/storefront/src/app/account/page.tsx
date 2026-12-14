import type { Metadata } from "next"
import { AccountClient } from "@/components/account/account-client"
import { getCurrentCustomer } from "@/lib/data/auth"
import { listProducts } from "@/lib/data/catalog"
import { getCustomerHub } from "@/lib/data/hub"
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
  const [orders, hub] = customer
    ? await Promise.all([getMyOrders(), getCustomerHub()])
    : [[], null]

  return (
    <AccountClient
      initialCustomer={customer}
      initialOrders={orders}
      initialHub={hub}
      catalog={catalog}
    />
  )
}
