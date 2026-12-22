-- Service providers who ask to join Furvana as partners.
CREATE TABLE IF NOT EXISTS partner_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  business_name TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  city TEXT NOT NULL,
  service TEXT NOT NULL CHECK (service IN ('walking', 'training', 'vet', 'grooming', 'boarding', 'other')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (email, service)
);
