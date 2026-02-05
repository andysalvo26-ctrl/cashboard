-- ============================================================
-- THREADLINE COMPLETE DATABASE SCHEMA
-- Run this in Supabase SQL Editor to set up all required tables
-- ============================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- THREADS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS threads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  title TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  summary TEXT,
  archived BOOLEAN NOT NULL DEFAULT false
);

-- Add missing columns if table exists but columns don't
ALTER TABLE threads ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE threads ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE threads ADD COLUMN IF NOT EXISTS summary TEXT;
ALTER TABLE threads ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT false;

-- Backfill nulls
UPDATE threads SET updated_at = created_at WHERE updated_at IS NULL;
UPDATE threads SET last_activity_at = created_at WHERE last_activity_at IS NULL;
UPDATE threads SET archived = false WHERE archived IS NULL;

-- Index for listing threads by user
CREATE INDEX IF NOT EXISTS idx_threads_user_id ON threads(user_id);
CREATE INDEX IF NOT EXISTS idx_threads_last_activity ON threads(user_id, last_activity_at DESC);

-- ============================================================
-- MESSAGES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  thread_id UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for listing messages by thread
CREATE INDEX IF NOT EXISTS idx_messages_thread_id ON messages(thread_id);
CREATE INDEX IF NOT EXISTS idx_messages_user_thread ON messages(user_id, thread_id);

-- ============================================================
-- SOURCES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS sources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  title TEXT,
  page_draft JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add missing columns if table exists
ALTER TABLE sources ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE sources ADD COLUMN IF NOT EXISTS page_draft JSONB;

-- Index for listing sources by user
CREATE INDEX IF NOT EXISTS idx_sources_user_id ON sources(user_id);

-- ============================================================
-- SOURCE_THREADS TABLE (provenance: which threads a source came from)
-- ============================================================
CREATE TABLE IF NOT EXISTS source_threads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  source_id UUID NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  thread_id UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(source_id, thread_id)
);

CREATE INDEX IF NOT EXISTS idx_source_threads_source ON source_threads(source_id);
CREATE INDEX IF NOT EXISTS idx_source_threads_thread ON source_threads(thread_id);

-- ============================================================
-- THREAD_SOURCES TABLE (attachment: which sources are attached to a thread)
-- ============================================================
CREATE TABLE IF NOT EXISTS thread_sources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  thread_id UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  source_id UUID NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(thread_id, source_id)
);

CREATE INDEX IF NOT EXISTS idx_thread_sources_thread ON thread_sources(thread_id);
CREATE INDEX IF NOT EXISTS idx_thread_sources_source ON thread_sources(source_id);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- Uncomment and customize if you want user isolation via RLS
-- ============================================================

-- Enable RLS on all tables
-- ALTER TABLE threads ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE sources ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE source_threads ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE thread_sources ENABLE ROW LEVEL SECURITY;

-- Example policies (require auth.uid() = user_id)
-- CREATE POLICY threads_user_isolation ON threads FOR ALL USING (auth.uid() = user_id);
-- CREATE POLICY messages_user_isolation ON messages FOR ALL USING (auth.uid() = user_id);
-- CREATE POLICY sources_user_isolation ON sources FOR ALL USING (auth.uid() = user_id);
-- CREATE POLICY source_threads_user_isolation ON source_threads FOR ALL USING (auth.uid() = user_id);
-- CREATE POLICY thread_sources_user_isolation ON thread_sources FOR ALL USING (auth.uid() = user_id);

-- ============================================================
-- DONE
-- ============================================================
SELECT 'Schema migration complete!' as status;
