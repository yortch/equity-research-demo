-- Synthetic dataset synthetic-dev-v1. All companies, tickers and people are fictional.
INSERT INTO dataset_info (id, dataset_id, description) VALUES (1, 'synthetic-dev-v1', 'Dev PostgreSQL integration data (fictional)');

INSERT INTO company (ticker, name, sector, rating, price, target_price, currency, last_updated, analyst, coverage_initiated, thesis) VALUES
    ('ARCQ', 'Arcquill Media', 'Consumer', 'HOLD', 31.20, 32.00, 'USD', DATE '2026-10-30', 'Dev Analyst One', DATE '2024-01-08', 'DEV dataset: fictional streaming studio.'),
    ('BRZE', 'Breezeline Wind', 'Energy', 'BUY', 22.45, 29.00, 'USD', DATE '2026-11-02', 'Dev Analyst Two', DATE '2023-05-15', 'DEV dataset: fictional wind developer.'),
    ('CBLT', 'Cobalt Ledger', 'Financials', 'BUY', 88.00, 104.50, 'USD', DATE '2026-11-03', 'Dev Analyst One', DATE '2022-09-19', 'DEV dataset: fictional custody bank.'),
    ('DUNE', 'Dunefield Mining', 'Industrials', 'SELL', 9.85, 7.50, 'USD', DATE '2026-10-28', 'Dev Analyst Three', DATE '2021-03-02', 'DEV dataset: fictional miner.'),
    ('ECHO', 'Echofield Labs', 'Healthcare', 'HOLD', 140.10, 145.00, 'USD', DATE '2026-11-01', 'Dev Analyst Two', DATE '2024-08-26', 'DEV dataset: fictional biotech.'),
    ('FLUX', 'Fluxgate Semis', 'Technology', 'BUY', 305.75, 380.00, 'USD', DATE '2026-11-04', 'Dev Analyst Three', DATE '2020-12-14', 'DEV dataset: fictional chip designer.'),
    ('GLYD', 'Glydepath Air', 'Industrials', 'HOLD', 47.30, 49.00, 'USD', DATE '2026-10-31', 'Dev Analyst One', DATE '2023-11-06', 'DEV dataset: fictional regional airline.'),
    ('HVST', 'Harvestline Farms', 'Consumer', 'BUY', 12.60, 15.10, 'USD', DATE '2026-10-29', 'Dev Analyst Three', DATE '2025-02-10', 'DEV dataset: fictional agri brand.'),
    ('INKW', 'Inkwell Software', 'Technology', 'SELL', 58.90, 49.00, 'USD', DATE '2026-11-05', 'Dev Analyst Two', DATE '2022-04-04', 'DEV dataset: fictional legacy software.'),
    ('JOLT', 'Jolt Medical', 'Healthcare', 'BUY', 76.40, 92.00, 'USD', DATE '2026-11-03', 'Dev Analyst One', DATE '2021-07-21', 'DEV dataset: fictional device maker.');
