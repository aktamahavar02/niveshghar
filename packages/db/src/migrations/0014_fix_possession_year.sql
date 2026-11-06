-- 0013 lost the backslashes in its regex, so the year was never read from registration_period.
ALTER TABLE "project" DROP COLUMN "possession_year";--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "possession_year" integer GENERATED ALWAYS AS (coalesce(extract(year from extended_end_date), extract(year from end_date), substring(registration_period from '([0-9]{4})[[:space:]]*$')::int)::int) STORED;
