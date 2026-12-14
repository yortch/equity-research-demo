-- Portable DDL: must run unchanged on H2 (MODE=PostgreSQL) and PostgreSQL 17.
CREATE TABLE dataset_info (
    id          SMALLINT     NOT NULL PRIMARY KEY CHECK (id = 1),
    dataset_id  VARCHAR(64)  NOT NULL,
    description VARCHAR(255) NOT NULL
);

CREATE TABLE company (
    ticker             VARCHAR(5)     NOT NULL PRIMARY KEY,
    name               VARCHAR(120)   NOT NULL,
    sector             VARCHAR(20)    NOT NULL CHECK (sector IN ('Consumer', 'Energy', 'Financials', 'Healthcare', 'Industrials', 'Technology')),
    rating             VARCHAR(4)     NOT NULL CHECK (rating IN ('BUY', 'HOLD', 'SELL')),
    price              NUMERIC(12, 2) NOT NULL CHECK (price > 0),
    target_price       NUMERIC(12, 2) NOT NULL CHECK (target_price >= 0),
    currency           VARCHAR(3)     NOT NULL CHECK (currency = 'USD'),
    last_updated       DATE           NOT NULL,
    analyst            VARCHAR(80)    NOT NULL,
    coverage_initiated DATE           NOT NULL,
    thesis             VARCHAR(1000)  NOT NULL
);

CREATE INDEX company_sector_rating_idx ON company (sector, rating);
