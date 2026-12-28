-- ============================================================
-- V9: Módulo Financeiro (Livro-Caixa, Parcelamento Pix, PDV/Turnos)
--     e Módulo de Eventos (Lotes automáticos, Portaria QR, Promoters)
-- ============================================================

-- 1. Turnos de Caixa (PDV Presencial)
CREATE TABLE pos_shifts (
    id                  BIGSERIAL PRIMARY KEY,
    operator_id         BIGINT      NOT NULL REFERENCES users(id),
    status              VARCHAR(20) NOT NULL DEFAULT 'OPEN', -- OPEN | CLOSED
    opening_float_cents INTEGER     NOT NULL DEFAULT 0,
    expected_cash_cents INTEGER     NOT NULL DEFAULT 0,
    counted_cash_cents  INTEGER,
    notes               TEXT,
    opened_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at           TIMESTAMPTZ
);

CREATE INDEX idx_pos_shifts_status ON pos_shifts(status);

-- 2. Vendas Presenciais (PDV / Maquininha)
CREATE TABLE pos_sales (
    id              BIGSERIAL PRIMARY KEY,
    shift_id        BIGINT       NOT NULL REFERENCES pos_shifts(id),
    operator_id     BIGINT       NOT NULL REFERENCES users(id),
    buyer_name      VARCHAR(120),
    payment_method  VARCHAR(24)  NOT NULL, -- CASH | PIX | CARD_DEBIT | CARD_CREDIT
    gross_cents     INTEGER      NOT NULL,
    fee_cents       INTEGER      NOT NULL DEFAULT 0,
    net_cents       INTEGER      NOT NULL,
    items_summary   TEXT         NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pos_sales_shift ON pos_sales(shift_id);

-- 3. Livro-Caixa e Conciliação
CREATE TABLE cash_entries (
    id              BIGSERIAL PRIMARY KEY,
    entry_type      VARCHAR(16)  NOT NULL, -- INCOME | EXPENSE
    cost_center     VARCHAR(32)  NOT NULL, -- LOJINHA | EVENTOS | VIAGENS | ESPORTES | BATERIA | ASSOCIACAO | ADMINISTRATIVO
    payment_method  VARCHAR(24)  NOT NULL, -- PIX | CASH | CARD_DEBIT | CARD_CREDIT | TRANSFER
    gross_cents     INTEGER      NOT NULL,
    fee_cents       INTEGER      NOT NULL DEFAULT 0,
    net_cents       INTEGER      NOT NULL,
    description     VARCHAR(255) NOT NULL,
    entry_date      DATE         NOT NULL DEFAULT CURRENT_DATE,
    reference_code  VARCHAR(80),
    shift_id        BIGINT       REFERENCES pos_shifts(id),
    created_by_id   BIGINT       REFERENCES users(id),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cash_entries_date ON cash_entries(entry_date DESC);
CREATE INDEX idx_cash_entries_center ON cash_entries(cost_center);

-- 4. Parcelamento Especial em Pix (Planos e Parcelas)
CREATE TABLE installment_plans (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             BIGINT       NOT NULL REFERENCES users(id),
    title               VARCHAR(160) NOT NULL,
    description         TEXT,
    total_cents         INTEGER      NOT NULL,
    installments_count  INTEGER      NOT NULL,
    created_by_id       BIGINT       REFERENCES users(id),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_installment_plans_user ON installment_plans(user_id);

CREATE TABLE installments (
    id                   BIGSERIAL PRIMARY KEY,
    plan_id              BIGINT      NOT NULL REFERENCES installment_plans(id) ON DELETE CASCADE,
    installment_number   INTEGER     NOT NULL,
    amount_cents         INTEGER     NOT NULL,
    paid_cents           INTEGER     NOT NULL DEFAULT 0,
    due_date             DATE        NOT NULL,
    status               VARCHAR(20) NOT NULL DEFAULT 'OPEN', -- OPEN | SUBMITTED | PARTIAL | PAID | REJECTED
    receipt_url          VARCHAR(500),
    receipt_submitted_at TIMESTAMPTZ,
    review_notes         TEXT,
    reviewed_by_id       BIGINT      REFERENCES users(id),
    reviewed_at          TIMESTAMPTZ,
    UNIQUE(plan_id, installment_number)
);

CREATE INDEX idx_installments_status ON installments(status);
CREATE INDEX idx_installments_due_date ON installments(due_date);

-- 5. Eventos, Lotes/Combos, Promoters e Ingressos QR
CREATE TABLE events (
    id          BIGSERIAL PRIMARY KEY,
    slug        VARCHAR(120) NOT NULL UNIQUE,
    title       VARCHAR(160) NOT NULL,
    description TEXT,
    venue       VARCHAR(180) NOT NULL,
    event_date  TIMESTAMPTZ  NOT NULL,
    banner_url  VARCHAR(500),
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE event_batches (
    id                 BIGSERIAL PRIMARY KEY,
    event_id           BIGINT       NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name               VARCHAR(120) NOT NULL,
    batch_order        INTEGER      NOT NULL DEFAULT 1,
    price_cents        INTEGER      NOT NULL,
    member_price_cents INTEGER      NOT NULL,
    quantity_total     INTEGER      NOT NULL,
    quantity_sold      INTEGER      NOT NULL DEFAULT 0,
    is_combo           BOOLEAN      NOT NULL DEFAULT FALSE,
    combo_size         INTEGER      NOT NULL DEFAULT 1,
    active             BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE INDEX idx_event_batches_event ON event_batches(event_id, batch_order);

CREATE TABLE promoters (
    id                 BIGSERIAL PRIMARY KEY,
    name               VARCHAR(120) NOT NULL,
    code               VARCHAR(40)  NOT NULL UNIQUE,
    email              VARCHAR(160),
    phone              VARCHAR(30),
    commission_percent INTEGER      NOT NULL DEFAULT 10,
    active             BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE event_tickets (
    id               BIGSERIAL PRIMARY KEY,
    event_id         BIGINT       NOT NULL REFERENCES events(id),
    batch_id         BIGINT       NOT NULL REFERENCES event_batches(id),
    buyer_user_id    BIGINT       NOT NULL REFERENCES users(id),
    promoter_id      BIGINT       REFERENCES promoters(id),
    holder_name      VARCHAR(120) NOT NULL,
    holder_cpf       VARCHAR(18),
    holder_email     VARCHAR(160),
    qr_token         VARCHAR(80)  NOT NULL UNIQUE,
    unit_price_cents INTEGER      NOT NULL,
    status           VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE', -- ACTIVE | CHECKED_IN | CANCELLED
    checked_in_at    TIMESTAMPTZ,
    checked_in_by_id BIGINT       REFERENCES users(id),
    transferred_at   TIMESTAMPTZ,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_event_tickets_event ON event_tickets(event_id);
CREATE INDEX idx_event_tickets_buyer ON event_tickets(buyer_user_id);
CREATE INDEX idx_event_tickets_promoter ON event_tickets(promoter_id);

-- ============================================================
-- Seeds iniciais de demonstração
-- ============================================================
INSERT INTO events (slug, title, description, venue, event_date, banner_url, active)
VALUES (
    'cervejada-med-ufmt-2026',
    'Cervejada Medicina UFMT 2026',
    'Open bar universitário oficial da Atlética Metralha com Bateria Metralha ao vivo, DJs convidados e estrutura completa.',
    'Chácara das Palmeiras • Cuiabá/MT',
    NOW() + INTERVAL '21 days',
    '/logo-metralha.png',
    TRUE
);

INSERT INTO event_batches (event_id, name, batch_order, price_cents, member_price_cents, quantity_total, quantity_sold, is_combo, combo_size, active)
SELECT e.id, v.name, v.batch_order, v.price_cents, v.member_price_cents, v.quantity_total, 0, v.is_combo, v.combo_size, TRUE
FROM events e
CROSS JOIN (VALUES
    ('1º Lote Promocional', 1, 5500, 4000, 120, FALSE, 1),
    ('2º Lote Oficial',     2, 7000, 5500, 200, FALSE, 1),
    ('Combo 4 Ingressos',   3, 19000, 15000, 40, TRUE, 4)
) AS v(name, batch_order, price_cents, member_price_cents, quantity_total, is_combo, combo_size)
WHERE e.slug = 'cervejada-med-ufmt-2026';

INSERT INTO promoters (name, code, phone, commission_percent, active) VALUES
    ('Bateria Metralha', 'BATERIA', '(65) 99999-1001', 10, TRUE),
    ('Comissão Calouros 2026', 'CALOUROS', '(65) 99999-2002', 8, TRUE);

INSERT INTO cash_entries (entry_type, cost_center, payment_method, gross_cents, fee_cents, net_cents, description, entry_date, reference_code)
VALUES
    ('INCOME', 'ASSOCIACAO', 'PIX', 45000, 0, 45000, 'Saldo inicial de caixa — Gestão 2026', CURRENT_DATE, 'CAIXA-INICIAL'),
    ('EXPENSE', 'ESPORTES', 'PIX', 12000, 0, 12000, 'Compra de bolas oficiais e coletes para treinos', CURRENT_DATE, 'ESP-001');
