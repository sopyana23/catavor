-- N-70: Master FAQ table for dynamic landing page FAQs managed by Admin Pengelola.
-- Safe on both fresh empty PostgreSQL bootstrap and existing production databases.

CREATE TABLE IF NOT EXISTS platform_faqs (
    id BIGSERIAL PRIMARY KEY,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    category VARCHAR(64) NOT NULL DEFAULT 'umum',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_platform_faqs_active_sort
    ON platform_faqs (is_active, sort_order, id);
