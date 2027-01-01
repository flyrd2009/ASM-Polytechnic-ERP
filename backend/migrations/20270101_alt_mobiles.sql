-- Optional alternate mobile numbers for student & parent profiles
ALTER TABLE students ADD COLUMN IF NOT EXISTS alt_mobile_self TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS alt_mobile_parent TEXT;
ALTER TABLE parents  ADD COLUMN IF NOT EXISTS alt_mobile TEXT;
