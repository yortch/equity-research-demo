package com.example.equity.coverage;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;

import com.example.equity.coverage.RatingHistoryDtos.RatingHistoryEntry;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class RatingHistoryRepository {

    private final JdbcClient jdbc;

    public RatingHistoryRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Date ordering is portable, and the composite key makes the newest-first order total. */
    public List<RatingHistoryEntry> findByTickerNewestFirst(String ticker) {
        return jdbc.sql("SELECT effective_date, rating, target_price FROM rating_history "
                        + "WHERE ticker = ? ORDER BY effective_date DESC")
                .param(ticker)
                .query(RatingHistoryRepository::map)
                .list();
    }

    private static RatingHistoryEntry map(ResultSet rs, int row) throws SQLException {
        return RatingHistoryEntry.of(
                rs.getObject("effective_date", LocalDate.class),
                Rating.valueOf(rs.getString("rating")),
                rs.getBigDecimal("target_price"));
    }
}
