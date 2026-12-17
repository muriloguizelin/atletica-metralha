ALTER TABLE users
    ADD COLUMN board_role VARCHAR(40),
    ADD COLUMN board_permissions TEXT;

-- Promove administradores existentes para Presidente (acesso total)
UPDATE users
SET board_role = 'PRESIDENTE'
WHERE role = 'ADMIN' AND board_role IS NULL;

CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(120) NOT NULL,
    actor_email VARCHAR(160) NOT NULL,
    actor_board_role VARCHAR(40),
    action VARCHAR(60) NOT NULL,
    target_type VARCHAR(40) NOT NULL,
    target_id VARCHAR(60),
    summary TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_actor_id ON audit_logs(actor_id);
