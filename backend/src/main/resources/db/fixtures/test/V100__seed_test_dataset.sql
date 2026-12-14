-- Synthetic dataset synthetic-test-v1. All companies, tickers and people are fictional.
INSERT INTO dataset_info (id, dataset_id, description) VALUES (1, 'synthetic-test-v1', 'Deterministic test data with edge cases (fictional)');

INSERT INTO company (ticker, name, sector, rating, price, target_price, currency, last_updated, analyst, coverage_initiated, thesis) VALUES
    ('AURX', 'Aurora Robotics', 'Industrials', 'BUY', 84.20, 101.00, 'USD', DATE '2026-11-28', 'Test Analyst A', DATE '2024-03-04', 'TEST: baseline BUY row.'),
    ('BLMD', 'Bluemeadow Health', 'Healthcare', 'HOLD', 42.15, 44.00, 'USD', DATE '2026-11-30', 'Test Analyst B', DATE '2023-09-12', 'TEST: baseline HOLD row.'),
    ('CRSK', 'Cresk Energy', 'Energy', 'SELL', 18.40, 15.00, 'USD', DATE '2026-11-21', 'Test Analyst C', DATE '2022-06-01', 'TEST: negative upside (target below price).'),
    ('DLTA', 'delta Quarry Labs', 'Industrials', 'HOLD', 25.00, 25.00, 'USD', DATE '2026-11-22', 'Test Analyst A', DATE '2021-01-11', 'TEST: lower-case name; zero upside; price tie with DLTB.'),
    ('DLTB', 'Delta Quarry Holdings', 'Financials', 'BUY', 25.00, 30.00, 'USD', DATE '2026-11-22', 'Test Analyst B', DATE '2021-01-12', 'TEST: price tie with DLTA (tie-break by ticker).'),
    ('EMBR', 'Emberline Foods', 'Consumer', 'BUY', 3.00, 3.10, 'USD', DATE '2026-11-23', 'Test Analyst C', DATE '2025-02-02', 'TEST: repeating-decimal upside 3.333...%.'),
    ('FNXA', 'Fenix Analytics', 'Technology', 'BUY', 1200000000.00, 1380000000.00, 'USD', DATE '2026-11-24', 'Test Analyst A', DATE '2020-05-05', 'TEST: very large values; exactly 15.00% upside.'),
    ('GLWS', 'Glasswing Software', 'Technology', 'BUY', 0.01, 0.02, 'USD', DATE '2026-11-25', 'Test Analyst B', DATE '2024-10-10', 'TEST: smallest price; 100% upside.'),
    ('HRBR', 'Harbor Point Bank', 'Financials', 'HOLD', 61.75, 64.84, 'USD', DATE '2026-11-26', 'Test Analyst C', DATE '2019-09-09', 'TEST: upside just above 5% (5.004...).'),
    ('IVRY', 'Ivory Mutual', 'Financials', 'HOLD', 61.75, 64.83, 'USD', DATE '2026-11-26', 'Test Analyst A', DATE '2019-09-10', 'TEST: upside just below 5% (4.987...).'),
    ('JADE', 'Jadeport Logistics', 'Industrials', 'SELL', 12.00, 11.99, 'USD', DATE '2026-11-27', 'Test Analyst B', DATE '2023-12-01', 'TEST: tiny negative upside.'),
    ('KLVN', 'Kelvin Grid', 'Energy', 'BUY', 47.50, 59.38, 'USD', DATE '2026-11-28', 'Test Analyst C', DATE '2022-02-22', 'TEST: upside 25.0105...%.'),
    ('LMWL', 'Lumawell Pharma', 'Healthcare', 'BUY', 150.00, 195.00, 'USD', DATE '2026-11-29', 'Test Analyst A', DATE '2024-04-04', 'TEST: exactly 30.00% upside.'),
    ('MOSS', 'Mossbank Retail', 'Consumer', 'HOLD', 22.22, 24.44, 'USD', DATE '2026-11-30', 'Test Analyst B', DATE '2025-06-06', 'TEST: exactly 10.00% upside.');
