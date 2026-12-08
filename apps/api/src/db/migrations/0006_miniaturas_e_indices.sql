ALTER TABLE "circuit_media" ADD COLUMN "thumb" "bytea";--> statement-breakpoint
CREATE INDEX "circuit_media_circuit_id_idx" ON "circuit_media" USING btree ("circuit_id");--> statement-breakpoint
CREATE INDEX "circuit_media_url_idx" ON "circuit_media" USING btree ("url");--> statement-breakpoint
CREATE INDEX "circuit_schedules_circuit_id_idx" ON "circuit_schedules" USING btree ("circuit_id");