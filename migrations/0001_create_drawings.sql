CREATE TABLE IF NOT EXISTS drawings (
	id TEXT PRIMARY KEY,
	author TEXT NOT NULL,
	file TEXT NOT NULL UNIQUE,
	title TEXT,
	alt TEXT,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_drawings_created_at ON drawings (created_at DESC);
