CREATE TABLE IF NOT EXISTS college_referral_groups (
  id CHAR(36) NOT NULL PRIMARY KEY,
  college_name VARCHAR(190) NOT NULL,
  event_date DATE NOT NULL,
  assigned_branch VARCHAR(190) NULL,
  assigned_by_email VARCHAR(190) NULL,
  assigned_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_college_referral_group (college_name, event_date),
  KEY ix_college_referral_branch (assigned_branch, event_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS college_referrals (
  id CHAR(36) NOT NULL PRIMARY KEY,
  group_id CHAR(36) NOT NULL,
  full_name VARCHAR(190) NOT NULL,
  contact_number VARCHAR(40) NOT NULL,
  email VARCHAR(190) NOT NULL,
  normalized_email VARCHAR(190) NOT NULL,
  age TINYINT UNSIGNED NOT NULL,
  course_name VARCHAR(190) NOT NULL,
  department_name VARCHAR(190) NOT NULL,
  qualification VARCHAR(60) NOT NULL,
  access_token_hash CHAR(64) NOT NULL,
  access_expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_college_referral_email_day (normalized_email, group_id),
  UNIQUE KEY uq_college_referral_token (access_token_hash),
  KEY ix_college_referral_group (group_id, created_at),
  CONSTRAINT fk_college_referral_group FOREIGN KEY (group_id) REFERENCES college_referral_groups(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS college_learning_activity (
  id CHAR(36) NOT NULL PRIMARY KEY,
  referral_id CHAR(36) NOT NULL,
  activity_type ENUM('aptitude','gamepal','interactive') NOT NULL,
  score INT UNSIGNED NOT NULL DEFAULT 0,
  total INT UNSIGNED NOT NULL DEFAULT 0,
  details_json JSON NULL,
  completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_college_activity_referral (referral_id, activity_type, completed_at),
  CONSTRAINT fk_college_activity_referral FOREIGN KEY (referral_id) REFERENCES college_referrals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
