-- Short-lived counters used to limit repeated waitlist submissions.
CREATE TABLE IF NOT EXISTS waitlist_rate_limit (
  ip_hash TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_hash, window_start)
);
