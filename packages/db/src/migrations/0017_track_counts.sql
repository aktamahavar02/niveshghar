ALTER TABLE "project_track" ADD COLUMN "gujrera_complaint_count" integer;--> statement-breakpoint
ALTER TABLE "project_track" ADD COLUMN "authority_actions" integer;--> statement-breakpoint
ALTER TABLE "project_track" ADD COLUMN "open_authority_actions" integer;--> statement-breakpoint
ALTER TABLE "project_track" ADD COLUMN "penalty_notices_by_status" jsonb;