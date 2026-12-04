CREATE TABLE "loans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"borrower" text NOT NULL,
	"contact" text DEFAULT '' NOT NULL,
	"amount" bigint NOT NULL,
	"repaid_amount" bigint DEFAULT 0 NOT NULL,
	"lent_on" date NOT NULL,
	"due_on" date,
	"remind_days_before" integer DEFAULT 3 NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "loans" ADD CONSTRAINT "loans_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "loans_user_due_idx" ON "loans" USING btree ("user_id","due_on");