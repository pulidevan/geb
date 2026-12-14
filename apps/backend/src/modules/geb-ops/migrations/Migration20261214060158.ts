import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214060158 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "geb_back_in_stock" ("id" text not null, "product_handle" text not null, "product_title" text not null, "colour" text not null, "size" text not null, "phone" text not null, "notified_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "geb_back_in_stock_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_geb_back_in_stock_deleted_at" ON "geb_back_in_stock" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "geb_loyalty_entry" ("id" text not null, "customer_id" text not null, "kind" text not null, "delta" integer not null, "reason" text not null, "order_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "geb_loyalty_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_geb_loyalty_entry_deleted_at" ON "geb_loyalty_entry" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "geb_message_log" ("id" text not null, "recipient" text not null, "channel" text not null, "template" text not null, "status" text not null, "order_id" text null, "payload" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "geb_message_log_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_geb_message_log_deleted_at" ON "geb_message_log" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "geb_product_review" ("id" text not null, "product_handle" text not null, "customer_id" text null, "author_name" text not null, "verified_buyer" boolean not null default false, "rating" integer not null, "fit_feedback" text not null, "title" text not null, "body" text not null, "status" text not null default 'approved', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "geb_product_review_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_geb_product_review_deleted_at" ON "geb_product_review" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "geb_return_request" ("id" text not null, "order_id" text not null, "order_number" text not null, "customer_id" text null, "phone" text not null, "line_item_id" text not null, "item_title" text not null, "type" text not null, "refund_destination" text null, "exchange_size" text null, "reason" text not null, "amount" integer not null, "status" text not null default 'pickup_scheduled', "pickup_awb" text null, "pickup_courier" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "geb_return_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_geb_return_request_deleted_at" ON "geb_return_request" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "geb_shipment" ("id" text not null, "order_id" text not null, "order_number" text not null, "courier" text not null, "awb" text not null, "status" text not null default 'manifested', "tracking_url" text null, "ndr_attempts" integer not null default 0, "rto_flag" boolean not null default false, "shipping_cost" integer not null default 65, "events" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "geb_shipment_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_geb_shipment_deleted_at" ON "geb_shipment" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "geb_support_ticket" ("id" text not null, "customer_id" text null, "phone" text not null, "order_number" text null, "subject" text not null, "message" text not null, "status" text not null default 'open', "resolution_note" text null, "sla_due_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "geb_support_ticket_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_geb_support_ticket_deleted_at" ON "geb_support_ticket" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "geb_back_in_stock" cascade;`);

    this.addSql(`drop table if exists "geb_loyalty_entry" cascade;`);

    this.addSql(`drop table if exists "geb_message_log" cascade;`);

    this.addSql(`drop table if exists "geb_product_review" cascade;`);

    this.addSql(`drop table if exists "geb_return_request" cascade;`);

    this.addSql(`drop table if exists "geb_shipment" cascade;`);

    this.addSql(`drop table if exists "geb_support_ticket" cascade;`);
  }

}
