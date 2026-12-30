-- ============================================================
-- V11: Normalização para produção
--      Remove contas, lançamentos, eventos, promoters e cupons
--      de demonstração; mantém catálogo de produtos, planos,
--      configurações do site e modalidades esportivas.
-- ============================================================

DELETE FROM cash_entries
WHERE reference_code IN ('CAIXA-INICIAL', 'ESP-001');

DELETE FROM events
WHERE slug = 'cervejada-med-ufmt-2026';

DELETE FROM promoters
WHERE code IN ('BATERIA', 'CALOUROS');

DELETE FROM coupons
WHERE code = 'CALOURO2026';

DELETE FROM users
WHERE lower(email) IN ('diretoria@atleticametralha.com.br', 'aluno@ufmt.br');
