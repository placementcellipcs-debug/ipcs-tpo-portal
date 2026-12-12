-- Live MySQL mail delivery attempts and delivery history.
CREATE TABLE IF NOT EXISTS email_delivery_attempts (
  id CHAR(36) NOT NULL PRIMARY KEY,
  outbox_id CHAR(36) NULL,
  attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sender_key VARCHAR(40) NULL,
  sender_email VARCHAR(254) NULL,
  email_category VARCHAR(80) NULL,
  provider VARCHAR(120) NULL,
  result VARCHAR(40) NOT NULL,
  recipient_count INT UNSIGNED NULL,
  remaining_quota INT UNSIGNED NULL,
  subject VARCHAR(500) NULL,
  provider_message_id VARCHAR(255) NULL,
  error_message TEXT NULL,
  metadata JSON NULL,
  source_key VARCHAR(40) NOT NULL DEFAULT 'live_portal',
  KEY ix_email_attempt_outbox (outbox_id),
  KEY ix_email_attempt_time (attempted_at),
  KEY ix_email_attempt_source (source_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mail_logs (
  id CHAR(36) NOT NULL PRIMARY KEY,
  occurred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  recipient_name VARCHAR(200) NOT NULL,
  recipient_email VARCHAR(254) NOT NULL,
  mail_type VARCHAR(100) NOT NULL,
  subject VARCHAR(500) NOT NULL,
  status VARCHAR(120) NOT NULL,
  sender_key VARCHAR(40) NULL,
  provider VARCHAR(120) NULL,
  outbox_id CHAR(36) NULL,
  metadata JSON NULL,
  source_key VARCHAR(40) NOT NULL DEFAULT 'live_portal',
  KEY ix_mail_logs_outbox (outbox_id),
  KEY ix_mail_logs_occurred (occurred_at),
  KEY ix_mail_logs_source (source_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
