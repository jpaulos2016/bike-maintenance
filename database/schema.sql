-- Schema Relacional de Referência (PostgreSQL / Supabase / SQLite compatível)
-- Entregável técnico para persistência das entidades principais da Oficina MTB.

CREATE TABLE IF NOT EXISTS bikes (
  id                TEXT PRIMARY KEY,
  owner_id          TEXT NOT NULL,
  name              VARCHAR(80) NOT NULL,
  model             VARCHAR(100) NOT NULL DEFAULT '',
  category          VARCHAR(40) NOT NULL CHECK (category IN ('MTB Trail', 'MTB XC', 'Enduro', 'Gravel', 'Speed')),
  odometer_km       NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (odometer_km >= 0),
  total_elevation_m NUMERIC(12, 1) NOT NULL DEFAULT 0 CHECK (total_elevation_m >= 0),
  image_url         VARCHAR(300),
  notes             VARCHAR(400),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS components (
  id                       TEXT PRIMARY KEY,
  owner_id                 TEXT NOT NULL,
  bike_id                  TEXT NOT NULL REFERENCES bikes(id) ON DELETE CASCADE,
  name                     VARCHAR(100) NOT NULL,
  category                 VARCHAR(40) NOT NULL CHECK (category IN ('Transmissão', 'Suspensão', 'Freios', 'Rodas/Pneus', 'Rolamentos', 'Outro')),
  current_km               NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (current_km >= 0),
  interval_km              NUMERIC(10, 2) NOT NULL CHECK (interval_km > 0),
  active                   BOOLEAN NOT NULL DEFAULT TRUE,
  last_service_date        VARCHAR(40),
  last_service_odometer_km NUMERIC(10, 2) CHECK (last_service_odometer_km IS NULL OR last_service_odometer_km >= 0),
  notes                    VARCHAR(300),
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activities_log (
  id               TEXT PRIMARY KEY,
  owner_id         TEXT NOT NULL,
  bike_id          TEXT NOT NULL REFERENCES bikes(id) ON DELETE CASCADE,
  source           VARCHAR(16) NOT NULL CHECK (source IN ('fit', 'gpx', 'manual')),
  title            VARCHAR(120) NOT NULL,
  file_name        VARCHAR(180) NOT NULL DEFAULT '',
  fingerprint      VARCHAR(180) NOT NULL,
  activity_date    VARCHAR(40) NOT NULL,
  distance_km      NUMERIC(10, 2) NOT NULL CHECK (distance_km > 0),
  moving_time_sec  INTEGER NOT NULL DEFAULT 0 CHECK (moving_time_sec >= 0),
  elevation_gain_m NUMERIC(10, 1) NOT NULL DEFAULT 0 CHECK (elevation_gain_m >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, bike_id, fingerprint)
);

CREATE TABLE IF NOT EXISTS maintenance_history (
  id                 TEXT PRIMARY KEY,
  owner_id           TEXT NOT NULL,
  bike_id            TEXT NOT NULL REFERENCES bikes(id) ON DELETE CASCADE,
  component_id       TEXT NOT NULL,
  component_name     VARCHAR(100) NOT NULL,
  component_category VARCHAR(40) NOT NULL CHECK (component_category IN ('Transmissão', 'Suspensão', 'Freios', 'Rodas/Pneus', 'Rolamentos', 'Outro')),
  service_type       VARCHAR(30) NOT NULL CHECK (service_type IN ('Limpeza/Ajuste', 'Troca de Peça')),
  service_date       VARCHAR(40) NOT NULL,
  odometer_km        NUMERIC(10, 2) NOT NULL CHECK (odometer_km >= 0),
  previous_km        NUMERIC(10, 2) NOT NULL CHECK (previous_km >= 0),
  notes              VARCHAR(400) NOT NULL DEFAULT '',
  cost_brl           NUMERIC(10, 2) CHECK (cost_brl IS NULL OR cost_brl >= 0),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bikes_owner ON bikes (owner_id);
CREATE INDEX IF NOT EXISTS idx_components_bike ON components (owner_id, bike_id);
CREATE INDEX IF NOT EXISTS idx_activities_bike_date ON activities_log (owner_id, bike_id, activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_history_bike_date ON maintenance_history (owner_id, bike_id, service_date DESC);
