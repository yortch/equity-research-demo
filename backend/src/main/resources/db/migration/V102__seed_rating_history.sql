-- V102 runs after the environment-specific V100 company fixture in every profile.
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT ticker, last_updated, rating, target_price
FROM company;

-- Local dataset: earlier rating and target-price changes, including a downgrade.
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT 'AURX', DATE '2025-01-15', 'SELL', 80.00 WHERE EXISTS (SELECT 1 FROM company WHERE ticker = 'AURX');
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT 'AURX', DATE '2025-08-20', 'HOLD', 95.00 WHERE EXISTS (SELECT 1 FROM company WHERE ticker = 'AURX');
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT 'BLMD', DATE '2025-07-01', 'BUY', 51.00 WHERE EXISTS (SELECT 1 FROM company WHERE ticker = 'BLMD');
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT 'CNDL', DATE '2026-03-10', 'HOLD', 30.00 WHERE EXISTS (SELECT 1 FROM company WHERE ticker = 'CNDL');

-- Dev dataset: a three-step history and a downgrade.
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT 'CBLT', DATE '2024-01-10', 'SELL', 70.00 WHERE EXISTS (SELECT 1 FROM company WHERE ticker = 'CBLT');
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT 'CBLT', DATE '2025-06-02', 'HOLD', 95.00 WHERE EXISTS (SELECT 1 FROM company WHERE ticker = 'CBLT');
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT 'ARCQ', DATE '2025-09-17', 'BUY', 41.00 WHERE EXISTS (SELECT 1 FROM company WHERE ticker = 'ARCQ');

-- Test dataset: AURX has three entries; HRBR demonstrates a downgrade from BUY to HOLD.
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT 'HRBR', DATE '2025-06-12', 'BUY', 72.00 WHERE EXISTS (SELECT 1 FROM company WHERE ticker = 'HRBR');
INSERT INTO rating_history (ticker, effective_date, rating, target_price)
SELECT 'KLVN', DATE '2025-03-05', 'HOLD', 55.00 WHERE EXISTS (SELECT 1 FROM company WHERE ticker = 'KLVN');
