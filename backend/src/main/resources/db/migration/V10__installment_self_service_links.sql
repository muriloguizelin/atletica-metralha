-- ============================================================
-- V10: Links públicos de auto-agendamento de parcelamento Pix
--      (diretoria define valor + nº de parcelas; pessoa preenche nome + datas)
-- ============================================================

ALTER TABLE installment_plans
    ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE installment_plans
    ADD COLUMN public_token VARCHAR(64),
    ADD COLUMN setup_status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN payer_name   VARCHAR(160),
    ADD COLUMN payer_phone  VARCHAR(30),
    ADD COLUMN max_due_date DATE;

CREATE UNIQUE INDEX idx_installment_plans_public_token
    ON installment_plans(public_token)
    WHERE public_token IS NOT NULL;

CREATE INDEX idx_installment_plans_setup_status
    ON installment_plans(setup_status);
