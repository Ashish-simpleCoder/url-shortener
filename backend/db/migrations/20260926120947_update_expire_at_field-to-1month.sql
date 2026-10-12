-- migrate:up
ALTER TABLE urls ALTER COLUMN expire_at SET DEFAULT (now() + interval '1 month');

-- migrate:down
ALTER TABLE urls ALTER COLUMN expire_at SET DEFAULT (now() + interval '2 minutes');
