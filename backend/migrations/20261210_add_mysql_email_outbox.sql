-- Apply to the shared IPCS MySQL database before running the MySQL mail worker.
-- Idempotent: existing outbox rows and tables are left untouched.
CREATE TABLE IF NOT EXISTS email_outbox (
  id CHAR(36) NOT NULL PRIMARY KEY,
  idempotency_key VARCHAR(190) NOT NULL,
  sender_key VARCHAR(40) NOT NULL,
  email_category VARCHAR(80) NOT NULL,
  encrypted_payload MEDIUMTEXT NOT NULL,
  context_json JSON NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  available_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_error TEXT NULL,
  sent_at DATETIME NULL,
  related_entity_type VARCHAR(100) NULL,
  related_entity_id VARCHAR(100) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_email_idempotency (idempotency_key),
  KEY ix_email_queue (status, available_at, sender_key),
  KEY ix_email_related (related_entity_type, related_entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
