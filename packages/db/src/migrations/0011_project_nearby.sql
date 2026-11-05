CREATE TABLE "project_nearby" (
	"project_id" integer PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"fetched_by" text
);
--> statement-breakpoint
ALTER TABLE "project_nearby" ADD CONSTRAINT "project_nearby_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;