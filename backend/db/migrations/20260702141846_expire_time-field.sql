-- migrate:up
ALTER TABLE urls ADD COLUMN expire_at TIMESTAMP WITH TIME ZONE DEFAULT (now() + interval '2 minutes');

-- migrate:down
ALTER TABLE url DROP COLUMN expire_at;
