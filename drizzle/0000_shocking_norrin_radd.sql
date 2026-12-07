CREATE TABLE `hipaa_audit_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`hook_instance` text NOT NULL,
	`hook_name` text NOT NULL,
	`service_id` text NOT NULL,
	`patient_id` text NOT NULL,
	`user_id` text,
	`fhir_server` text,
	`prefetch_status` text NOT NULL,
	`fallback_used` integer DEFAULT false NOT NULL,
	`cards_returned` integer DEFAULT 0 NOT NULL,
	`latency_ms` real NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_hipaa_audit_patient_id` ON `hipaa_audit_logs` (`patient_id`);--> statement-breakpoint
CREATE INDEX `idx_hipaa_audit_hook_instance` ON `hipaa_audit_logs` (`hook_instance`);