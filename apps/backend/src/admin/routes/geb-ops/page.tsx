import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, Table, Text } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"

type OpsDashboardData = {
  kpis: {
    gross_order_value: number
    order_count: number
    aov: number
    cod_share_percent: number
    registered_customers: number
    pending_shipments: number
    open_returns: number
    open_tickets: number
    back_in_stock_waitlist: number
  }
  recent_orders: Array<{
    id: string
    order_number: string
    created_at: string
    total: number
    payment_method: string
    customer_name: string
    city: string
    pincode: string
    shipped: boolean
    awb: string | null
    courier: string | null
  }>
  returns: Array<{
    id: string
    order_number: string
    item_title: string
    type: string
    refund_destination: string | null
    exchange_size: string | null
    reason: string
    amount: number
    status: string
    pickup_awb: string | null
  }>
  tickets: Array<{
    id: string
    phone: string
    order_number: string | null
    subject: string
    message: string
    status: string
    resolution_note: string | null
  }>
  messages: Array<{
    id: string
    recipient: string
    channel: string
    template: string
    status: string
    created_at: string
  }>
}

const formatInr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(n))

const GebOpsPage = () => {
  const [data, setData] = useState<OpsDashboardData | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await fetch("/admin/geb-ops", { credentials: "include" })
    if (res.ok) {
      const json = (await res.json()) as OpsDashboardData
      setData(json)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const runAction = async (key: string, payload: Record<string, unknown>) => {
    setBusyId(key)
    try {
      await fetch("/admin/geb-ops/actions", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      })
      await load()
    } finally {
      setBusyId(null)
    }
  }

  if (!data) {
    return (
      <Container className="p-6">
        <Text>Loading GEB Ops, Logistics & CRM…</Text>
      </Container>
    )
  }

  const { kpis } = data

  return (
    <div className="flex flex-col gap-y-4">
      <Container className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <Heading level="h1">GEB Ops, Logistics & CRM</Heading>
            <Text className="text-ui-fg-subtle">
              Shiprocket AWB dispatch, reverse-pickup returns & exchanges, support tickets, and WhatsApp/email logs.
            </Text>
          </div>
          <Button variant="secondary" size="small" onClick={load}>
            Refresh
          </Button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-lg border p-4">
            <Text size="small" className="text-ui-fg-subtle">
              Gross Order Value
            </Text>
            <Heading level="h2">{formatInr(kpis.gross_order_value)}</Heading>
            <Text size="xsmall" className="text-ui-fg-muted">
              {kpis.order_count} orders · AOV {formatInr(kpis.aov)}
            </Text>
          </div>
          <div className="rounded-lg border p-4">
            <Text size="small" className="text-ui-fg-subtle">
              COD Share & Customers
            </Text>
            <Heading level="h2">{kpis.cod_share_percent}% COD</Heading>
            <Text size="xsmall" className="text-ui-fg-muted">
              {kpis.registered_customers} verified phone accounts
            </Text>
          </div>
          <div className="rounded-lg border p-4">
            <Text size="small" className="text-ui-fg-subtle">
              Pending AWB Dispatch
            </Text>
            <Heading level="h2">{kpis.pending_shipments}</Heading>
            <Text size="xsmall" className="text-ui-fg-muted">
              {kpis.back_in_stock_waitlist} back-in-stock alerts
            </Text>
          </div>
          <div className="rounded-lg border p-4">
            <Text size="small" className="text-ui-fg-subtle">
              Returns & Tickets
            </Text>
            <Heading level="h2">
              {kpis.open_returns} / {kpis.open_tickets}
            </Heading>
            <Text size="xsmall" className="text-ui-fg-muted">
              Open returns / open tickets
            </Text>
          </div>
        </div>
      </Container>

      <Container className="p-0 overflow-hidden">
        <div className="px-6 py-4">
          <Heading level="h2">Fulfilment & Shiprocket AWB Queue</Heading>
        </div>
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Order</Table.HeaderCell>
              <Table.HeaderCell>Customer & Destination</Table.HeaderCell>
              <Table.HeaderCell>Payment</Table.HeaderCell>
              <Table.HeaderCell>Courier & AWB</Table.HeaderCell>
              <Table.HeaderCell>Action</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.recent_orders.map((o) => (
              <Table.Row key={o.id}>
                <Table.Cell className="font-semibold">
                  #{o.order_number} · {formatInr(o.total)}
                </Table.Cell>
                <Table.Cell>
                  {o.customer_name} ({o.city} {o.pincode})
                </Table.Cell>
                <Table.Cell>
                  <Badge color={o.payment_method === "COD" ? "orange" : "green"}>
                    {o.payment_method}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  {o.awb ? `${o.courier} · ${o.awb}` : "Awaiting AWB"}
                </Table.Cell>
                <Table.Cell>
                  {o.shipped ? (
                    <Badge color="green">Dispatched</Badge>
                  ) : (
                    <Button
                      size="small"
                      isLoading={busyId === o.id}
                      onClick={() =>
                        runAction(o.id, { action: "dispatch_order", order_id: o.id })
                      }
                    >
                      Generate AWB & Ship
                    </Button>
                  )}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Container>

      <Container className="p-0 overflow-hidden">
        <div className="px-6 py-4">
          <Heading level="h2">Returns & Size Exchanges</Heading>
        </div>
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Order & Item</Table.HeaderCell>
              <Table.HeaderCell>Request</Table.HeaderCell>
              <Table.HeaderCell>Reverse AWB</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Action</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.returns.map((r) => (
              <Table.Row key={r.id}>
                <Table.Cell>
                  #{r.order_number} · {r.item_title}
                </Table.Cell>
                <Table.Cell>
                  {r.type === "exchange"
                    ? `Exchange -> Size ${r.exchange_size}`
                    : `Refund (${formatInr(r.amount)} -> ${r.refund_destination})`}
                </Table.Cell>
                <Table.Cell>{r.pickup_awb ?? "-"}</Table.Cell>
                <Table.Cell>
                  <Badge color={r.status === "completed" ? "green" : "blue"}>
                    {r.status}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  {r.status !== "completed" && (
                    <Button
                      size="small"
                      isLoading={busyId === r.id}
                      onClick={() =>
                        runAction(r.id, { action: "approve_return", return_id: r.id })
                      }
                    >
                      Approve & Complete
                    </Button>
                  )}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Container>

      <Container className="p-0 overflow-hidden">
        <div className="px-6 py-4">
          <Heading level="h2">Support Tickets & WhatsApp/Email Timeline</Heading>
        </div>
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Customer</Table.HeaderCell>
              <Table.HeaderCell>Subject & Message</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Action</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.tickets.map((t) => (
              <Table.Row key={t.id}>
                <Table.Cell>
                  {t.phone} {t.order_number ? `(Order #${t.order_number})` : ""}
                </Table.Cell>
                <Table.Cell>
                  <strong>{t.subject}</strong>: {t.message}
                </Table.Cell>
                <Table.Cell>
                  <Badge color={t.status === "resolved" ? "green" : "orange"}>
                    {t.status}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  {t.status !== "resolved" && (
                    <Button
                      size="small"
                      variant="secondary"
                      isLoading={busyId === t.id}
                      onClick={() =>
                        runAction(t.id, {
                          action: "resolve_ticket",
                          ticket_id: t.id,
                          resolution_note: "Resolved by GEB Support",
                        })
                      }
                    >
                      Mark Resolved
                    </Button>
                  )}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "GEB Ops & CRM",
})

export default GebOpsPage
