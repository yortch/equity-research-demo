package com.example.equity.coverage;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Wire representation for one rating and target-price history entry. */
public final class RatingHistoryDtos {

    private RatingHistoryDtos() {
    }

    public record RatingHistoryEntry(String effectiveDate, Rating rating, String targetPrice) {
        static RatingHistoryEntry of(LocalDate effectiveDate, Rating rating, BigDecimal targetPrice) {
            return new RatingHistoryEntry(effectiveDate.toString(), rating, CoverageDtos.money(targetPrice));
        }
    }
}
