CREATE TABLE "stock_prices" (
	"symbol" text PRIMARY KEY NOT NULL,
	"price_vnd" bigint NOT NULL,
	"price_date" date NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
