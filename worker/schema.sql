CREATE TABLE IF NOT EXISTS trips (
 owner TEXT NOT NULL,
 id TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)),
 updated_at TEXT NOT NULL,
 PRIMARY KEY(owner,id)
);
CREATE INDEX IF NOT EXISTS trips_owner_updated ON trips(owner,updated_at DESC);
