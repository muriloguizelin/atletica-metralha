CREATE TABLE idempotency_keys (
    id BIGSERIAL PRIMARY KEY,
    idem_key VARCHAR(128) NOT NULL,
    user_id BIGINT NOT NULL,
    endpoint VARCHAR(160) NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    response_body TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE UNIQUE INDEX uq_idempotency_key_scope
    ON idempotency_keys(idem_key, endpoint, user_id);
CREATE INDEX idx_idempotency_expires_at ON idempotency_keys(expires_at);

CREATE TABLE webhook_events (
    id BIGSERIAL PRIMARY KEY,
    provider VARCHAR(30) NOT NULL,
    event_key VARCHAR(160) NOT NULL,
    order_code VARCHAR(40),
    status VARCHAR(40),
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX uq_webhook_provider_event
    ON webhook_events(provider, event_key);

UPDATE site_settings
SET setting_value = REPLACE(setting_value, 'Pedro Henrique Krauss', 'Paulo Henrique Kohatsu')
WHERE setting_key = 'footer_about' AND setting_value LIKE '%Pedro Henrique Krauss%';
