-- migrate:up
ALTER TABLE urls ADD COLUMN access_count INTEGER DEFAULT 0;

-- migrate:down
ALTER TABLE urls DROP COLUMN access_count;
