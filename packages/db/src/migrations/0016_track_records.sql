CREATE TABLE "project_track" (
	"project_id" integer PRIMARY KEY NOT NULL,
	"start_date" date,
	"end_date" date,
	"qpr_total" integer,
	"qpr_by_status" jsonb,
	"qpr_summary" varchar,
	"end_report_status" varchar,
	"end_report_on" date,
	"complaints" integer,
	"pending_complaints" integer,
	"pending_challans" integer,
	"penalty_amount" numeric(14, 0),
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promoter_track_link" (
	"id" serial PRIMARY KEY NOT NULL,
	"promoter_id" integer NOT NULL,
	"associate_type" varchar NOT NULL,
	"person_name" varchar,
	"project_id" integer NOT NULL,
	"project_name" varchar NOT NULL,
	"reg_no" varchar,
	"project_promoter_id" integer,
	"project_promoter_name" varchar,
	"project_promoter_type" varchar,
	CONSTRAINT "promoter_track_link_uq" UNIQUE NULLS NOT DISTINCT("promoter_id","project_id","associate_type","person_name")
);
--> statement-breakpoint
ALTER TABLE "promoter" ADD COLUMN "track_fetched_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "promoter_track_link" ADD CONSTRAINT "promoter_track_link_promoter_id_promoter_id_fk" FOREIGN KEY ("promoter_id") REFERENCES "public"."promoter"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "promoter_track_link_project_idx" ON "promoter_track_link" USING btree ("project_id");