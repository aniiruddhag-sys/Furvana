ALTER TABLE waitlist
ADD COLUMN interest TEXT
CHECK (interest IS NULL OR interest IN ('profiles', 'shopping', 'services', 'insurance', 'all'));
