CREATE TABLE IF NOT EXISTS mastery_records (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('section', 'chart', 'term')),
  item_id text NOT NULL,
  mastered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_type, item_id)
);

CREATE INDEX IF NOT EXISTS mastery_records_user_type_idx
  ON mastery_records (user_id, item_type, mastered_at DESC);
