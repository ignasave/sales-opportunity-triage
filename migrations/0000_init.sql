CREATE TABLE "changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prospect_id" text,
	"kind" text NOT NULL,
	"role" text NOT NULL,
	"summary" text NOT NULL,
	"before" jsonb NOT NULL,
	"after" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prospects" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"potential_acv_usd" integer NOT NULL,
	"fit" text NOT NULL,
	"fit_reason" text,
	"facts" jsonb NOT NULL,
	"next_action" jsonb,
	"version" integer NOT NULL,
	CONSTRAINT "prospects_potential_acv_usd_positive" CHECK ("prospects"."potential_acv_usd" > 0)
);
--> statement-breakpoint
CREATE TABLE "workspace" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"sample_day" date NOT NULL,
	"seeded_at" timestamp with time zone NOT NULL,
	"revision" integer NOT NULL,
	"plan" jsonb,
	CONSTRAINT "workspace_single_row" CHECK ("workspace"."id" = 1)
);
