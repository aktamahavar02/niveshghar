CREATE TABLE "annual_filing" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"financial_year" varchar NOT NULL,
	"status" varchar,
	"submitted_on" date,
	"pdf_uid" varchar
);
--> statement-breakpoint
CREATE TABLE "block_stage" (
	"id" serial PRIMARY KEY NOT NULL,
	"block_id" integer NOT NULL,
	"stage" varchar NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"done_pct" numeric(6, 2) NOT NULL,
	"planned_start" date,
	"planned_end" date
);
--> statement-breakpoint
CREATE TABLE "building_use_permission" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"block_name" varchar,
	"issued_on" date,
	"cert_no" varchar,
	"file_uid" varchar
);
--> statement-breakpoint
CREATE TABLE "filing_certificate" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"type" varchar NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"submitted_on" date,
	"architect_uid" varchar,
	"engineer_uid" varchar,
	"ca_uid" varchar,
	"form8_uid" varchar
);
--> statement-breakpoint
CREATE TABLE "inventory_block_snapshot" (
	"id" serial PRIMARY KEY NOT NULL,
	"snapshot_id" integer NOT NULL,
	"block_name" varchar NOT NULL,
	"booked" integer NOT NULL,
	"unbooked" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_snapshot" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"as_of" date,
	"total" integer NOT NULL,
	"booked" integer NOT NULL,
	"unbooked" integer NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_snapshot_uq" UNIQUE NULLS NOT DISTINCT("project_id","as_of")
);
--> statement-breakpoint
CREATE TABLE "previous_project" (
	"id" serial PRIMARY KEY NOT NULL,
	"promoter_id" integer NOT NULL,
	"name" varchar NOT NULL,
	"status" varchar,
	"address" text
);
--> statement-breakpoint
CREATE TABLE "progress_point" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"label" varchar NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"progress_pct" numeric(6, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project" (
	"id" integer PRIMARY KEY NOT NULL,
	"promoter_id" integer,
	"name" varchar NOT NULL,
	"reg_no" varchar NOT NULL,
	"promoter_name" varchar,
	"promoter_type" varchar,
	"project_type" varchar,
	"status" varchar,
	"description" text,
	"address" text,
	"pin_code" varchar(6),
	"district" varchar,
	"lat" numeric(9, 6),
	"lng" numeric(9, 6),
	"bad_coordinates" boolean DEFAULT false NOT NULL,
	"polygon" jsonb,
	"registration_period" varchar,
	"approving_authority" varchar,
	"affordable_housing" boolean,
	"start_date" date,
	"end_date" date,
	"extended_end_date" date,
	"approved_on" date,
	"land_area_m2" numeric(12, 2),
	"open_area_m2" numeric(12, 2),
	"covered_area_m2" numeric(12, 2),
	"total_carpet_area_m2" numeric(12, 2),
	"covered_parking" integer,
	"block_count" integer,
	"land_cost" numeric(14, 0),
	"estimated_cost" numeric(14, 0),
	"total_cost" numeric(14, 0),
	"unit_area_min_m2" numeric(12, 2),
	"unit_area_max_m2" numeric(12, 2),
	"unit_cost_min" numeric(14, 0),
	"unit_cost_max" numeric(14, 0),
	"cover_image_uid" varchar,
	"certificate_uid" varchar,
	"form_one_id" integer,
	"form_two_id" integer,
	"form_three_id" integer,
	"progress_overall_pct" numeric(6, 2),
	"progress_architect_pct" numeric(6, 2),
	"progress_engineer_pct" numeric(6, 2),
	"time_elapsed_pct" numeric(6, 2),
	"progress_label" varchar,
	"common_amenities_pct" numeric(6, 2),
	"cost_estimated_form2" numeric(14, 0),
	"cost_incurred_form2" numeric(14, 0),
	"cost_incurred_as_of" date,
	"collection_bank_name" varchar,
	"collection_bank_branch" varchar,
	"collection_bank_ifsc" varchar(11),
	"collection_account_holder" varchar,
	"collection_account_no" varchar,
	"rera_account_deposited" numeric(14, 0),
	"rera_account_withdrawn" numeric(14, 0),
	"rera_account_balance" numeric(14, 0),
	"rera_account_statement_to" date,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"detail_fetched_at" timestamp with time zone,
	CONSTRAINT "project_reg_no_unique" UNIQUE("reg_no")
);
--> statement-breakpoint
CREATE TABLE "project_amenity" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"amenity" varchar NOT NULL,
	"done_pct" numeric(6, 2) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_block" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"name" varchar NOT NULL,
	"start_date" date,
	"end_date" date,
	"progress_pct" numeric(6, 2)
);
--> statement-breakpoint
CREATE TABLE "project_document" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"kind" varchar NOT NULL,
	"file_uid" varchar NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_professional" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"role" varchar NOT NULL,
	"name" varchar NOT NULL,
	"licence_no" varchar,
	"years_experience" varchar,
	"address" text
);
--> statement-breakpoint
CREATE TABLE "project_unit" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"block" varchar DEFAULT '' NOT NULL,
	"flat" varchar NOT NULL,
	"usage" varchar,
	"carpet_m2" numeric(12, 2),
	"extra_m2" numeric(12, 2),
	"booked" boolean NOT NULL,
	"agreement_date" date
);
--> statement-breakpoint
CREATE TABLE "promoter" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"type" varchar,
	"address" text,
	"pin_code" varchar(6),
	"incorporated_on" date,
	"registered_on" date,
	"status" varchar,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promoter_partner" (
	"id" serial PRIMARY KEY NOT NULL,
	"promoter_id" integer NOT NULL,
	"name" varchar NOT NULL,
	"is_signatory" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quarter_filing" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"quarter" varchar NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"period" varchar,
	"due_on" date,
	"submitted_on" date,
	"raw_status" varchar
);
--> statement-breakpoint
ALTER TABLE "annual_filing" ADD CONSTRAINT "annual_filing_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "block_stage" ADD CONSTRAINT "block_stage_block_id_project_block_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."project_block"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_use_permission" ADD CONSTRAINT "building_use_permission_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "filing_certificate" ADD CONSTRAINT "filing_certificate_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_block_snapshot" ADD CONSTRAINT "inventory_block_snapshot_snapshot_id_inventory_snapshot_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."inventory_snapshot"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_snapshot" ADD CONSTRAINT "inventory_snapshot_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "previous_project" ADD CONSTRAINT "previous_project_promoter_id_promoter_id_fk" FOREIGN KEY ("promoter_id") REFERENCES "public"."promoter"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_point" ADD CONSTRAINT "progress_point_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_promoter_id_promoter_id_fk" FOREIGN KEY ("promoter_id") REFERENCES "public"."promoter"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_amenity" ADD CONSTRAINT "project_amenity_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_block" ADD CONSTRAINT "project_block_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_document" ADD CONSTRAINT "project_document_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_professional" ADD CONSTRAINT "project_professional_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_unit" ADD CONSTRAINT "project_unit_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promoter_partner" ADD CONSTRAINT "promoter_partner_promoter_id_promoter_id_fk" FOREIGN KEY ("promoter_id") REFERENCES "public"."promoter"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quarter_filing" ADD CONSTRAINT "quarter_filing_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "annual_filing_uq" ON "annual_filing" USING btree ("project_id","financial_year");--> statement-breakpoint
CREATE UNIQUE INDEX "block_stage_uq" ON "block_stage" USING btree ("block_id","stage");--> statement-breakpoint
CREATE INDEX "building_use_permission_project_idx" ON "building_use_permission" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "filing_certificate_uq" ON "filing_certificate" USING btree ("project_id","type","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_block_snapshot_uq" ON "inventory_block_snapshot" USING btree ("snapshot_id","block_name");--> statement-breakpoint
CREATE INDEX "previous_project_promoter_idx" ON "previous_project" USING btree ("promoter_id");--> statement-breakpoint
CREATE UNIQUE INDEX "progress_point_uq" ON "progress_point" USING btree ("project_id","label");--> statement-breakpoint
CREATE INDEX "project_promoter_idx" ON "project" USING btree ("promoter_id");--> statement-breakpoint
CREATE INDEX "project_type_idx" ON "project" USING btree ("project_type");--> statement-breakpoint
CREATE INDEX "project_geo_idx" ON "project" USING btree ("lat","lng");--> statement-breakpoint
CREATE UNIQUE INDEX "project_amenity_uq" ON "project_amenity" USING btree ("project_id","amenity");--> statement-breakpoint
CREATE UNIQUE INDEX "project_block_name_uq" ON "project_block" USING btree ("project_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "project_document_uq" ON "project_document" USING btree ("project_id","file_uid");--> statement-breakpoint
CREATE INDEX "project_professional_project_idx" ON "project_professional" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "project_unit_uq" ON "project_unit" USING btree ("project_id","block","flat");--> statement-breakpoint
CREATE INDEX "promoter_name_idx" ON "promoter" USING btree ("name");--> statement-breakpoint
CREATE INDEX "promoter_partner_promoter_idx" ON "promoter_partner" USING btree ("promoter_id");--> statement-breakpoint
CREATE UNIQUE INDEX "quarter_filing_uq" ON "quarter_filing" USING btree ("project_id","quarter");