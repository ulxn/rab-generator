-- Explicit component availability and administrative identity; no manual user amounts.
ALTER TABLE routes ADD COLUMN options_json TEXT NOT NULL DEFAULT '{}';
