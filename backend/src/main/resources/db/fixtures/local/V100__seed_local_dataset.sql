-- Synthetic dataset synthetic-local-v1. All companies, tickers and people are fictional.
INSERT INTO dataset_info (id, dataset_id, description) VALUES (1, 'synthetic-local-v1', 'Local H2 demo data (fictional)');

INSERT INTO company (ticker, name, sector, rating, price, target_price, currency, last_updated, analyst, coverage_initiated, thesis) VALUES
    ('AURX', 'Aurora Robotics', 'Industrials', 'BUY', 84.20, 101.00, 'USD', DATE '2026-11-28', 'Dana Synthetic', DATE '2024-03-04', 'Fictional warehouse-automation vendor with expanding service margins.'),
    ('BLMD', 'Bluemeadow Health', 'Healthcare', 'HOLD', 42.15, 44.00, 'USD', DATE '2026-11-30', 'Rui Example', DATE '2023-09-12', 'Fictional clinic network; growth priced in after recent rerating.'),
    ('CNDL', 'Candlewick Brands', 'Consumer', 'BUY', 27.80, 33.50, 'USD', DATE '2026-11-25', 'Mira Placeholder', DATE '2025-01-20', 'Fictional home-goods brand gaining shelf space.'),
    ('DRFT', 'Driftwood Energy', 'Energy', 'SELL', 61.40, 52.00, 'USD', DATE '2026-11-21', 'Sam Sample', DATE '2022-06-01', 'Fictional offshore producer facing decline curves.'),
    ('ELMQ', 'Elmquist Capital', 'Financials', 'HOLD', 118.90, 121.00, 'USD', DATE '2026-11-29', 'Dana Synthetic', DATE '2021-11-15', 'Fictional asset manager with flat net flows.'),
    ('FRGE', 'Forgeway Systems', 'Technology', 'BUY', 212.35, 260.00, 'USD', DATE '2026-12-01', 'Rui Example', DATE '2024-07-08', 'Fictional developer-tools platform with strong net retention.'),
    ('GRNT', 'Granite Rail', 'Industrials', 'HOLD', 73.05, 75.00, 'USD', DATE '2026-11-18', 'Sam Sample', DATE '2020-02-03', 'Fictional freight operator; volumes stabilising.'),
    ('HLIX', 'Helix Diagnostics', 'Healthcare', 'BUY', 36.60, 48.00, 'USD', DATE '2026-11-27', 'Mira Placeholder', DATE '2025-05-19', 'Fictional diagnostics firm with new assay approvals.'),
    ('IRNW', 'Ironwood Utilities', 'Energy', 'HOLD', 54.10, 55.25, 'USD', DATE '2026-11-26', 'Sam Sample', DATE '2019-10-10', 'Fictional regulated utility; defensive yield.'),
    ('JSPR', 'Jasper Payments', 'Financials', 'SELL', 14.75, 11.00, 'USD', DATE '2026-11-24', 'Dana Synthetic', DATE '2023-03-27', 'Fictional payments start-up losing take rate.'),
    ('KITE', 'Kite Cloudworks', 'Technology', 'HOLD', 95.00, 99.00, 'USD', DATE '2026-11-30', 'Rui Example', DATE '2022-12-05', 'Fictional cloud host; competition caps upside.'),
    ('LNTR', 'Lantern Grocers', 'Consumer', 'SELL', 19.90, 17.25, 'USD', DATE '2026-11-20', 'Mira Placeholder', DATE '2021-04-14', 'Fictional grocer under margin pressure.');
