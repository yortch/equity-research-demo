package com.example.equity.coverage;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class CompanyRepository {

    private static final String COLUMNS = "ticker, name, sector, rating, price, target_price, currency, "
            + "last_updated, analyst, coverage_initiated, thesis";

    private final JdbcClient jdbc;

    public CompanyRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Filtering is exact and case-sensitive; ordering is intentionally left to {@link SortKey}. */
    public List<Company> find(Sector sector, Rating rating) {
        StringBuilder sql = new StringBuilder("SELECT " + COLUMNS + " FROM company WHERE 1 = 1");
        List<Object> params = new ArrayList<>();
        if (sector != null) {
            sql.append(" AND sector = ?");
            params.add(sector.name());
        }
        if (rating != null) {
            sql.append(" AND rating = ?");
            params.add(rating.name());
        }
        return jdbc.sql(sql.toString()).params(params).query(CompanyRepository::map).list();
    }

    public Optional<Company> findByTicker(String ticker) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM company WHERE ticker = ?")
                .param(ticker)
                .query(CompanyRepository::map)
                .optional();
    }

    public int count() {
        return jdbc.sql("SELECT COUNT(*) FROM company").query(Integer.class).single();
    }

    private static Company map(ResultSet rs, int row) throws SQLException {
        return new Company(
                rs.getString("ticker"),
                rs.getString("name"),
                Sector.valueOf(rs.getString("sector")),
                Rating.valueOf(rs.getString("rating")),
                rs.getBigDecimal("price"),
                rs.getBigDecimal("target_price"),
                rs.getString("currency"),
                rs.getObject("last_updated", java.time.LocalDate.class),
                rs.getString("analyst"),
                rs.getObject("coverage_initiated", java.time.LocalDate.class),
                rs.getString("thesis"));
    }
}
