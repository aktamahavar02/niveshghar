CREATE TABLE "place" (
	"id" varchar PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"alt_names" text,
	"kind" varchar NOT NULL,
	"context" varchar,
	"lat" numeric(9, 6) NOT NULL,
	"lng" numeric(9, 6) NOT NULL,
	"south" numeric(9, 6) NOT NULL,
	"north" numeric(9, 6) NOT NULL,
	"west" numeric(9, 6) NOT NULL,
	"east" numeric(9, 6) NOT NULL,
	"weight" integer DEFAULT 0 NOT NULL,
	"search_text" text GENERATED ALWAYS AS (regexp_replace(lower(coalesce(name, '') || ' ' || coalesce(alt_names, '') || ' ' || coalesce(context, '')), '[^[:alnum:]]+', ' ', 'g')) STORED,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "place_search_trgm_idx" ON "place" USING gin ("search_text" gin_trgm_ops);