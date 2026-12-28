CREATE TABLE sports (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(20) NOT NULL,
    gender VARCHAR(20) NOT NULL,
    schedule_info VARCHAR(240),
    director_name VARCHAR(120),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sport_enrollments (
    id BIGSERIAL PRIMARY KEY,
    sport_id BIGINT NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    photo_id_url VARCHAR(500),
    enrollment_proof_url VARCHAR(500),
    notes VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX uq_sport_enrollment_user ON sport_enrollments(sport_id, user_id);
CREATE INDEX idx_sport_enrollments_user ON sport_enrollments(user_id);

CREATE TABLE training_sessions (
    id BIGSERIAL PRIMARY KEY,
    sport_id BIGINT NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
    session_date DATE NOT NULL,
    title VARCHAR(160) NOT NULL,
    created_by_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_by_name VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_training_sessions_sport_date ON training_sessions(sport_id, session_date DESC);

CREATE TABLE training_attendances (
    id BIGSERIAL PRIMARY KEY,
    session_id BIGINT NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
    enrollment_id BIGINT NOT NULL REFERENCES sport_enrollments(id) ON DELETE CASCADE,
    present BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE UNIQUE INDEX uq_training_attendance ON training_attendances(session_id, enrollment_id);

-- Atualiza diretores de Esportes já cadastrados para incluir permissão SPORTS
UPDATE users
SET board_permissions = CASE
    WHEN board_permissions IS NULL OR board_permissions = '' THEN 'SPORTS,CATALOG'
    WHEN board_permissions NOT LIKE '%SPORTS%' THEN board_permissions || ',SPORTS'
    ELSE board_permissions
END
WHERE board_role = 'ESPORTES';

-- Seed das modalidades oficiais da Atlética Metralha
INSERT INTO sports (slug, name, category, gender, schedule_info, active) VALUES
    ('handebol-masculino', 'Handebol Masculino', 'COLLECTIVE', 'MASCULINO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('handebol-feminino', 'Handebol Feminino', 'COLLECTIVE', 'FEMININO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('basquete-masculino', 'Basquete Masculino', 'COLLECTIVE', 'MASCULINO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('basquete-feminino', 'Basquete Feminino', 'COLLECTIVE', 'FEMININO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('volei-masculino', 'Vôlei Masculino', 'COLLECTIVE', 'MASCULINO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('volei-feminino', 'Vôlei Feminino', 'COLLECTIVE', 'FEMININO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('futsal-masculino', 'Futsal Masculino', 'COLLECTIVE', 'MASCULINO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('futsal-feminino', 'Futsal Feminino', 'COLLECTIVE', 'FEMININO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('society-masculino', 'Society Masculino', 'COLLECTIVE', 'MASCULINO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('society-feminino', 'Society Feminino', 'COLLECTIVE', 'FEMININO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('natacao', 'Natação', 'INDIVIDUAL', 'MISTO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('atletismo', 'Atletismo', 'INDIVIDUAL', 'MISTO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('peteca', 'Peteca', 'INDIVIDUAL', 'MISTO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('sinuca', 'Sinuca', 'INDIVIDUAL', 'MISTO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('tenis', 'Tênis', 'INDIVIDUAL', 'MISTO', 'Horários divulgados pela Diretoria de Esportes', TRUE),
    ('tenis-de-mesa', 'Tênis de Mesa', 'INDIVIDUAL', 'MISTO', 'Horários divulgados pela Diretoria de Esportes', TRUE)
ON CONFLICT (slug) DO NOTHING;
