-- Online RSVP (backup for mailed reply cards). One row per reply card.
-- Apply with: npm run db:init:remote

CREATE TABLE IF NOT EXISTS rsvp_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  names TEXT NOT NULL,                 -- the "M____" line, e.g. "Mr. and Mrs. David Cohen"
  attending TEXT NOT NULL CHECK(attending IN ('accepted', 'declined')),
  guest_count INTEGER NOT NULL DEFAULT 0,
  guests TEXT NOT NULL DEFAULT '[]',   -- JSON: [{"name": "...", "entree": "beef|fish|vegetarian"}]
  welcome_party INTEGER NOT NULL DEFAULT 0,
  breakfast INTEGER NOT NULL DEFAULT 0,
  contact TEXT,                        -- optional email or phone
  notes TEXT,                          -- dietary needs or a note to the couple
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_replies_attending ON rsvp_replies(attending);

-- Admin switches. rsvp_open: 'false' closes the /rsvp page; no row = open.
CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
