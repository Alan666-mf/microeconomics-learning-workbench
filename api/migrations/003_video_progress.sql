CREATE TABLE IF NOT EXISTS video_progress (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id text NOT NULL,
  position_sec integer NOT NULL DEFAULT 0,
  duration_sec integer NOT NULL DEFAULT 0,
  completed_node_ids text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, video_id)
);

CREATE INDEX IF NOT EXISTS video_progress_user_updated_idx
  ON video_progress (user_id, updated_at DESC);
