PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS sbm_editions (
  year INTEGER PRIMARY KEY,
  regulation_number TEXT NOT NULL,
  label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0,1)),
  published_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_sbm_year ON sbm_editions(is_active) WHERE is_active = 1;
CREATE TABLE IF NOT EXISTS daily_rates (
  year INTEGER NOT NULL REFERENCES sbm_editions(year) ON DELETE CASCADE,
  province TEXT NOT NULL,
  rate INTEGER NOT NULL CHECK (rate >= 0),
  PRIMARY KEY (year, province)
);
CREATE TABLE IF NOT EXISTS hotel_rates (
  year INTEGER NOT NULL REFERENCES sbm_editions(year) ON DELETE CASCADE,
  province TEXT NOT NULL,
  grade_iv_rate INTEGER NOT NULL CHECK (grade_iv_rate >= 0),
  grade_i_iii_rate INTEGER NOT NULL CHECK (grade_i_iii_rate >= 0),
  PRIMARY KEY (year, province)
);
CREATE TABLE IF NOT EXISTS airport_transport_rates (
  year INTEGER NOT NULL REFERENCES sbm_editions(year) ON DELETE CASCADE,
  province TEXT NOT NULL,
  one_way_rate INTEGER NOT NULL CHECK (one_way_rate >= 0),
  PRIMARY KEY (year, province)
);
CREATE TABLE IF NOT EXISTS flight_rates (
  year INTEGER NOT NULL REFERENCES sbm_editions(year) ON DELETE CASCADE,
  destination TEXT NOT NULL,
  business_round_trip_rate INTEGER NOT NULL CHECK (business_round_trip_rate >= 0),
  economy_round_trip_rate INTEGER NOT NULL CHECK (economy_round_trip_rate >= 0),
  PRIMARY KEY (year, destination)
);
CREATE TABLE IF NOT EXISTS routes (
  year INTEGER NOT NULL REFERENCES sbm_editions(year) ON DELETE CASCADE,
  route_id TEXT NOT NULL,
  route_type TEXT NOT NULL CHECK (route_type IN ('direct_air','manual_direct','air_ground','manual_ground','direct_ground')),
  label TEXT NOT NULL,
  aliases_json TEXT NOT NULL DEFAULT '[]',
  province TEXT NOT NULL,
  gateway TEXT,
  capital TEXT,
  ground_one_way_rate INTEGER CHECK (ground_one_way_rate >= 0),
  route_label TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  PRIMARY KEY (year, route_id)
);
CREATE INDEX IF NOT EXISTS routes_year_province_label ON routes(year, province, label);
