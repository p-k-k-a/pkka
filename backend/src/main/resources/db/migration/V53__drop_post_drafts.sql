DELETE FROM posts WHERE status = 'DRAFT';

DROP INDEX idx_posts_status_published_at;

ALTER TABLE posts
    DROP CONSTRAINT chk_posts_status,
    DROP COLUMN status,
    ALTER COLUMN published_at SET NOT NULL;

CREATE INDEX idx_posts_published_at ON posts (published_at DESC);
