-- Rating history is append-only and portable across H2 (PostgreSQL mode) and PostgreSQL.
CREATE TABLE rating_history (
    ticker         VARCHAR(5)     NOT NULL REFERENCES company (ticker),
    effective_date DATE           NOT NULL,
    rating         VARCHAR(4)     NOT NULL CHECK (rating IN ('BUY', 'HOLD', 'SELL')),
    target_price   NUMERIC(12, 2) NOT NULL CHECK (target_price >= 0),
    PRIMARY KEY (ticker, effective_date)
);

CREATE INDEX rating_history_effective_date_idx ON rating_history (ticker, effective_date);
