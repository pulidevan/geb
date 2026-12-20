import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, AdminProduct } from "@medusajs/framework/types"
import { Container, Heading, Text, Toaster } from "@medusajs/ui"
import { PublishButton } from "../components/publish-button"

/** Product page: push the latest images, prices and stock to the live store now. */
const ProductPublishWidget = ({ data }: DetailWidgetProps<AdminProduct>) => (
  <Container className="flex items-center justify-between gap-4 px-6 py-4">
    <Toaster />
    <div>
      <Heading level="h2">Storefront</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        {data.status === "published"
          ? "Saved changes go live automatically within seconds. Press publish to push them now."
          : "This product is a draft, so shoppers can't see it. Set status to Published first."}
      </Text>
    </div>
    <PublishButton productId={data.id} />
  </Container>
)

export const config = defineWidgetConfig({
  zone: "product.details.before",
})

export default ProductPublishWidget
