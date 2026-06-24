-- migrate:up
CREATE TABLE urls(
    id BIGSERIAL PRIMARY KEY,
    short_code VARCHAR(7) UNIQUE NOT NULL,
    long_url VARCHAR(2048) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_short_code ON urls(short_code);

-- migrate:down
DROP INDEX IF EXISTS idx_short_code;
DROP TABLE IF EXISTS urls;
