-- Stores sender quota observations used by the MySQL-backed mail service.
-- Idempotent so deployment can safely run this more than once.
CREATE TABLE IF NOT EXISTS email_quota_usage (
  id CHAR(36) NOT NULL PRIMARY KEY,
  sender_key VARCHAR(40) NOT NULL,
  email_category VARCHAR(80) NOT NULL,
  sender_email VARCHAR(254) NOT NULL,
  provider VARCHAR(120) NOT NULL,
  recipient_count INT UNSIGNED NOT NULL DEFAULT 0,
  tracked_remaining INT UNSIGNED NOT NULL DEFAULT 0,
  apps_script_remaining INT UNSIGNED NULL,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  metadata JSON NULL,
  KEY ix_email_quota_sender_time (sender_key, sent_at),
  KEY ix_email_quota_sent_at (sent_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
